import type { CourseIconKey } from '../types/models';

export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;

export const ALLOWED_ICON_KEYS: readonly CourseIconKey[] = [
  'math',
  'physics',
  'english',
  'code',
  'book',
] as const;

export const LIMITS = {
  idMaxLength: 128,
  emailMaxLength: 200,
  studentIdMaxLength: 32,
  fullNameMaxLength: 120,
  courseCodeMinLength: 1,
  courseCodeMaxLength: 32,
  courseTitleMinLength: 1,
  courseTitleMaxLength: 120,
  sectionMaxLength: 32,
  instructorMaxLength: 120,
  creditsMin: 0,
  creditsMax: 12,
  scheduleMaxLength: 120,
  roomMaxLength: 120,
  clipTitleMinLength: 1,
  clipTitleMaxLength: 160,
  videoUrlMinLength: 1,
  videoUrlMaxLength: 500,
  fileFormatMinLength: 1,
  fileFormatMaxLength: 40,
  sizeMbMin: 0,
  sizeMbMax: 50000,
  notesMaxLength: 500,
} as const;

export function truncateString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

export function sanitizeIconKey(key: string): CourseIconKey {
  if (ALLOWED_ICON_KEYS.includes(key as CourseIconKey)) {
    return key as CourseIconKey;
  }
  return 'book';
}

export function isValidFirestoreId(id: string): boolean {
  return id.length >= 1 && id.length <= LIMITS.idMaxLength && ID_PATTERN.test(id);
}

export function isSafeHttpUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function normalizeVideoUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed.slice(0, LIMITS.videoUrlMaxLength);
  }
  return `https://${trimmed}`.slice(0, LIMITS.videoUrlMaxLength);
}
