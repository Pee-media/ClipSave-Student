import { auth } from './firebase';
import type { CourseIconKey } from '../types/models';

export interface InspectedVideoMetadata {
  title: string;
  author: string;
  provider: string;
  fileFormat: string;
  estimatedSizeMb: number;
  contentType: string;
  inspectedAt: string;
}

export interface CatalogCourseItem {
  code: string;
  title: string;
  section: string;
  instructor: string;
  credits: number;
  schedule: string;
  room: string;
  iconKey: CourseIconKey;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('กรุณาเข้าสู่ระบบก่อนใช้งาน API');
  }
  const token = await user.getIdToken();
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
  };
}

export async function inspectVideoLinkApi(
  url: string,
): Promise<InspectedVideoMetadata> {
  const headers = await getAuthHeaders();
  const res = await fetch('/api/videos/inspect', {
    method: 'POST',
    headers,
    body: JSON.stringify({ url }),
  });

  const payload = (await res.json()) as
    | InspectedVideoMetadata
    | { error?: string };

  if (!res.ok) {
    const message =
      'error' in payload && payload.error
        ? payload.error
        : 'ไม่สามารถดึงข้อมูลจากลิงก์ได้';
    throw new Error(message);
  }

  return payload as InspectedVideoMetadata;
}

export async function fetchCourseCatalogApi(
  queryText = '',
): Promise<CatalogCourseItem[]> {
  const headers = await getAuthHeaders();
  const params = queryText.trim()
    ? `?q=${encodeURIComponent(queryText.trim())}`
    : '';
  const res = await fetch(`/api/courses/catalog${params}`, {
    method: 'GET',
    headers,
  });

  const payload = (await res.json()) as
    | { courses?: CatalogCourseItem[]; error?: string };

  if (!res.ok) {
    throw new Error(payload.error || 'ไม่สามารถโหลดแค็ตตาล็อกรายวิชาได้');
  }

  return payload.courses ?? [];
}
