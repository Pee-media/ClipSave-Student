import type { CourseIconKey } from '../types/models';

export interface SampleCourseTemplate {
  id: string;
  code: string;
  title: string;
  section: string;
  instructor: string;
  credits: number;
  schedule: string;
  room: string;
  iconKey: CourseIconKey;
}

export interface SampleClipTemplate {
  id: string;
  courseId: string;
  courseCode: string;
  title: string;
  videoUrl: string;
  instructor: string;
  section: string;
  fileFormat: string;
  sizeMb: number;
  notes: string;
  iconKey: CourseIconKey;
}

export const SAMPLE_COURSES: SampleCourseTemplate[] = [
  {
    id: 'course_ma101',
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
    id: 'course_ph102',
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
    id: 'course_en103',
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
    id: 'course_cs104',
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
    id: 'course_brs312',
    code: 'BRS312',
    title: 'sec_xxx',
    section: 'sec_xxx',
    instructor: 'อ.(รอระบุชื่อผู้สอน)',
    credits: 3,
    schedule: '(รอระบุวัน-เวลา)',
    room: '(รอระบุห้อง)',
    iconKey: 'book',
  },
];

export const SAMPLE_CLIPS: SampleClipTemplate[] = [
  {
    id: 'clip_ma101_limits',
    courseId: 'course_ma101',
    courseCode: 'MA101',
    title: 'ตัวอย่าง: ลิมิตเบื้องต้น',
    videoUrl: 'https://example.edu/lessons/ma101-limits',
    instructor: 'อ.สมชาย ใจดี',
    section: 'sec_001',
    fileFormat: 'MP4 720p',
    sizeMb: 85,
    notes: 'ทบทวนก่อนสอบกลางภาค',
    iconKey: 'math',
  },
  {
    id: 'clip_ph102_newton',
    courseId: 'course_ph102',
    courseCode: 'PH102',
    title: 'ตัวอย่าง: กฎของนิวตัน',
    videoUrl: 'https://example.edu/lessons/ph102-newton',
    instructor: 'ผศ.ดร.วิภา รุ่งเรือง',
    section: 'sec_001',
    fileFormat: 'MP4 720p',
    sizeMb: 120,
    notes: '',
    iconKey: 'physics',
  },
];
