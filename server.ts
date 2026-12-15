import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import type { CourseIconKey } from './src/types/models.ts';

interface FirebaseAppletConfig {
  apiKey: string;
  projectId: string;
}

interface VerifiedUser {
  uid: string;
  email: string;
}

interface AuthedRequest extends Request {
  authUser?: VerifiedUser;
}

interface CatalogCourse {
  code: string;
  title: string;
  section: string;
  instructor: string;
  credits: number;
  schedule: string;
  room: string;
  iconKey: CourseIconKey;
}

const PORT = 3000;
const HOST = '0.0.0.0';
const MAX_URL_LENGTH = 500;
const MAX_HTML_BYTES = 256 * 1024;
const FETCH_TIMEOUT_MS = 6000;

const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(path.resolve(process.cwd(), 'firebase-applet-config.json'), 'utf8'),
);

const COURSE_CATALOG: CatalogCourse[] = [
  {
    code: 'MA101',
    title: 'คณิตศาสตร์',
    section: 'sec_001',
    instructor: 'อ.สมชาย ใจดี',
    credits: 3,
    schedule: 'จันทร์ 09:00–12:00',
    room: 'อาคาร 5 ห้อง 502',
    iconKey: 'math',
  },
  {
    code: 'PH102',
    title: 'ฟิสิกส์',
    section: 'sec_001',
    instructor: 'ผศ.ดร.วิภา รุ่งเรือง',
    credits: 3,
    schedule: 'อังคาร 13:00–16:00',
    room: 'อาคารวิทยาศาสตร์ ห้อง 301',
    iconKey: 'physics',
  },
  {
    code: 'EN103',
    title: 'ภาษาอังกฤษ',
    section: 'sec_001',
    instructor: 'อ.Emily Carter',
    credits: 2,
    schedule: 'พุธ 10:00–12:00',
    room: 'อาคารภาษา ห้อง 204',
    iconKey: 'english',
  },
  {
    code: 'CS104',
    title: 'เขียนโปรแกรม',
    section: 'sec_001',
    instructor: 'อ.ธนากร พัฒนา',
    credits: 3,
    schedule: 'พฤหัสบดี 13:00–16:00',
    room: 'ห้องปฏิบัติการคอมฯ 2',
    iconKey: 'code',
  },
  {
    code: 'BRS312',
    title: 'sec_xxx',
    section: 'sec_xxx',
    instructor: 'อ.(รอระบุชื่อผู้สอน)',
    credits: 3,
    schedule: '(รอระบุวัน-เวลา)',
    room: '(รอระบุห้อง)',
    iconKey: 'book',
  },
  {
    code: 'ST201',
    title: 'สถิติประยุกต์',
    section: 'sec_002',
    instructor: 'รศ.ดร.กิตติพงษ์ สถิต',
    credits: 3,
    schedule: 'ศุกร์ 09:00–12:00',
    room: 'อาคาร 3 ห้อง 308',
    iconKey: 'math',
  },
  {
    code: 'AI301',
    title: 'พื้นฐานปัญญาประดิษฐ์',
    section: 'sec_001',
    instructor: 'ผศ.ดร.ณัฐพล ฉลาดล้ำ',
    credits: 3,
    schedule: 'พุธ 13:00–16:00',
    room: 'อาคารนวัตกรรม ห้อง 405',
    iconKey: 'code',
  },
];

// Simple in-memory per-user rate limiter for link inspection
const inspectRateMap = new Map<string, { count: number; resetAt: number }>();

function checkInspectRateLimit(uid: string): boolean {
  const now = Date.now();
  const entry = inspectRateMap.get(uid);
  if (!entry || now > entry.resetAt) {
    inspectRateMap.set(uid, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  if (entry.count >= 30) {
    return false;
  }
  entry.count += 1;
  return true;
}

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0) return true; // 0.0.0.0/8
  if (a === 10) return true; // 10.0.0.0/8
  if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
  if (a === 127) return true; // 127.0.0.0/8 loopback
  if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local / metadata
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 0 && parts[2] === 0) return true; // 192.0.0.0/24
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 198 && (b === 18 || b === 19)) return true; // 198.18.0.0/15
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (net.isIPv4(normalized)) {
    return isPrivateOrReservedIpv4(normalized);
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // fc00::/7
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) return isPrivateOrReservedIpv4(mapped);
    }
    return false;
  }
  return true;
}

async function assertPublicHttpUrl(rawUrl: string): Promise<URL> {
  if (typeof rawUrl !== 'string') {
    throw new Error('ลิงก์วิดีโอไม่ถูกต้อง');
  }
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) {
    throw new Error('ความยาวลิงก์ต้องอยู่ระหว่าง 1 ถึง 500 ตัวอักษร');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new Error('รูปแบบ URL ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://)');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('อนุญาตเฉพาะลิงก์ https:// หรือ http:// เท่านั้น');
  }
  if (parsed.username || parsed.password) {
    throw new Error('ไม่อนุญาตให้มีข้อมูลยืนยันตัวตนใน URL');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('ไม่อนุญาตให้เชื่อมต่อโฮสต์ภายในเครือข่าย');
  }

  if (net.isIP(host)) {
    if (isPrivateOrReservedIp(host)) {
      throw new Error('ไม่อนุญาตให้เชื่อมต่อ IP ภายในเครือข่าย');
    }
    return parsed;
  }

  let resolved: { address: string; family: number }[];
  try {
    resolved = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('ไม่พบชื่อโดเมนนี้ในระบบ DNS');
  }

  if (!resolved.length || resolved.some((entry) => isPrivateOrReservedIp(entry.address))) {
    throw new Error('ไม่อนุญาตให้เชื่อมต่อปลายทางภายในเครือข่าย');
  }

  return parsed;
}

async function safeExternalFetch(
  rawUrl: string,
  method: 'GET' | 'HEAD' = 'GET',
): Promise<globalThis.Response> {
  let currentUrl = await assertPublicHttpUrl(rawUrl);

  for (let hop = 0; hop <= 2; hop += 1) {
    const response = await fetch(currentUrl.toString(), {
      method,
      redirect: 'manual',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': 'ClipSaveStudent/1.0 (+educational-metadata-lookup)',
        Accept: 'application/json, text/html, */*;q=0.8',
      },
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location || hop === 2) {
        throw new Error('ปลายทางมีการเปลี่ยนเส้นทางมากเกินไป');
      }
      const nextAbsolute = new URL(location, currentUrl).toString();
      currentUrl = await assertPublicHttpUrl(nextAbsolute);
      continue;
    }

    return response;
  }

  throw new Error('ไม่สามารถดึงข้อมูลจากลิงก์นี้ได้');
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractHtmlTitle(html: string): string {
  const ogMatch = html.match(
    /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']{1,300})["']/i,
  );
  if (ogMatch?.[1]) {
    return decodeHtmlEntities(ogMatch[1]).slice(0, 160);
  }
  const titleMatch = html.match(/<title[^>]*>([^<]{1,300})<\/title>/i);
  if (titleMatch?.[1]) {
    return decodeHtmlEntities(titleMatch[1]).slice(0, 160);
  }
  return '';
}

async function readBoundedText(response: globalThis.Response): Promise<string> {
  if (!response.body) return '';
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (total < MAX_HTML_BYTES) {
    const { value, done } = await reader.read();
    if (done || !value) break;
    const remaining = MAX_HTML_BYTES - total;
    const slice = value.byteLength > remaining ? value.subarray(0, remaining) : value;
    chunks.push(slice);
    total += slice.byteLength;
    if (total >= MAX_HTML_BYTES) {
      await reader.cancel();
      break;
    }
  }

  return Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf8');
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedUser> {
  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(
    firebaseConfig.apiKey,
  )}`;
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
    signal: AbortSignal.timeout(5000),
  });

  if (!res.ok) {
    throw new Error('Invalid or expired authentication token');
  }

  const data = (await res.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
  };
  const account = data.users?.[0];
  if (!account?.localId || !account.emailVerified) {
    throw new Error('Verified Firebase account is required');
  }

  return {
    uid: account.localId,
    email: account.email ?? '',
  };
}

async function requireFirebaseAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction,
): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนใช้งาน API' });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token || token.length > 4096) {
    res.status(401).json({ error: 'โทเค็นยืนยันตัวตนไม่ถูกต้อง' });
    return;
  }

  try {
    req.authUser = await verifyFirebaseIdToken(token);
    next();
  } catch {
    res.status(401).json({ error: 'เซสชันหมดอายุหรือโทเค็นไม่ถูกต้อง' });
  }
}

async function inspectVideoUrl(rawUrl: string) {
  const parsed = await assertPublicHttpUrl(rawUrl);
  const host = parsed.hostname.toLowerCase();

  // YouTube oEmbed
  if (
    host === 'youtube.com' ||
    host === 'www.youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'youtu.be'
  ) {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      parsed.toString(),
    )}&format=json`;
    const ytRes = await safeExternalFetch(oembedUrl, 'GET');
    if (ytRes.ok) {
      const payload = (await ytRes.json()) as {
        title?: string;
        author_name?: string;
        provider_name?: string;
      };
      return {
        title: (payload.title ?? '').slice(0, 160),
        author: (payload.author_name ?? '').slice(0, 120),
        provider: payload.provider_name ?? 'YouTube',
        fileFormat: 'MP4 720p',
        estimatedSizeMb: 95,
        contentType: 'video/youtube-oembed',
        inspectedAt: new Date().toISOString(),
      };
    }
  }

  // Vimeo oEmbed
  if (host === 'vimeo.com' || host === 'www.vimeo.com') {
    const oembedUrl = `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(
      parsed.toString(),
    )}`;
    const vimeoRes = await safeExternalFetch(oembedUrl, 'GET');
    if (vimeoRes.ok) {
      const payload = (await vimeoRes.json()) as {
        title?: string;
        author_name?: string;
        provider_name?: string;
      };
      return {
        title: (payload.title ?? '').slice(0, 160),
        author: (payload.author_name ?? '').slice(0, 120),
        provider: payload.provider_name ?? 'Vimeo',
        fileFormat: 'MP4 1080p',
        estimatedSizeMb: 140,
        contentType: 'video/vimeo-oembed',
        inspectedAt: new Date().toISOString(),
      };
    }
  }

  // Generic HEAD then bounded GET fallback
  let response = await safeExternalFetch(parsed.toString(), 'HEAD');
  if (response.status === 405 || response.status === 403) {
    response = await safeExternalFetch(parsed.toString(), 'GET');
  }

  const contentType = (response.headers.get('content-type') ?? '').toLowerCase();
  const contentLengthHeader = response.headers.get('content-length');
  const contentLengthBytes = contentLengthHeader ? Number.parseInt(contentLengthHeader, 10) : 0;

  let estimatedSizeMb = 85;
  if (Number.isFinite(contentLengthBytes) && contentLengthBytes > 0) {
    estimatedSizeMb = Math.max(1, Math.min(50000, Math.round(contentLengthBytes / (1024 * 1024))));
  }

  let fileFormat = 'MP4 720p';
  if (contentType.includes('webm') || parsed.pathname.toLowerCase().endsWith('.webm')) {
    fileFormat = 'WebM 720p';
  } else if (contentType.includes('matroska') || parsed.pathname.toLowerCase().endsWith('.mkv')) {
    fileFormat = 'MKV 1080p';
  }

  let title = '';
  if (contentType.includes('text/html')) {
    const htmlRes =
      response.bodyUsed || response.status === 200
        ? await safeExternalFetch(parsed.toString(), 'GET')
        : response;
    const html = await readBoundedText(htmlRes);
    title = extractHtmlTitle(html);
  }

  if (!title) {
    const lastSegment = decodeURIComponent(
      parsed.pathname.split('/').filter(Boolean).pop() ?? '',
    ).replace(/\.(mp4|webm|mkv|m4v|html?)$/i, '');
    title = lastSegment.replace(/[-_]+/g, ' ').trim().slice(0, 160);
  }

  return {
    title: title || `บทเรียนจาก ${host}`,
    author: '',
    provider: host,
    fileFormat,
    estimatedSizeMb,
    contentType: contentType.split(';')[0] || 'unknown',
    inspectedAt: new Date().toISOString(),
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '16kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      service: 'clipsave-student-api',
      projectId: firebaseConfig.projectId,
    });
  });

  app.get(
    '/api/courses/catalog',
    requireFirebaseAuth,
    (req: AuthedRequest, res: Response) => {
      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const courses = q
        ? COURSE_CATALOG.filter(
            (c) =>
              c.code.toLowerCase().includes(q) ||
              c.title.toLowerCase().includes(q) ||
              c.instructor.toLowerCase().includes(q),
          )
        : COURSE_CATALOG;
      res.json({ courses });
    },
  );

  app.post(
    '/api/videos/inspect',
    requireFirebaseAuth,
    async (req: AuthedRequest, res: Response) => {
      const uid = req.authUser?.uid;
      if (!uid || !checkInspectRateLimit(uid)) {
        res.status(429).json({ error: 'เรียกตรวจสอบลิงก์ถี่เกินไป กรุณารอสักครู่' });
        return;
      }

      const body = req.body as { url?: unknown } | undefined;
      if (!body || typeof body.url !== 'string') {
        res.status(400).json({ error: 'กรุณาระบุฟิลด์ url เป็นข้อความ' });
        return;
      }

      try {
        const metadata = await inspectVideoUrl(body.url);
        res.json(metadata);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจากลิงก์วิดีโอได้';
        res.status(400).json({ error: message });
      }
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.use((_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, HOST, () => {
    console.log(`ClipSave Student server listening on http://${HOST}:${PORT}`);
  });
}

void startServer();
