import type { Timestamp } from 'firebase/firestore';

export type CourseIconKey = 'math' | 'physics' | 'english' | 'code' | 'book';

export interface UserProfile {
  uid: string;
  email: string;
  studentId: string;
  fullName: string;
  primaryCourseCode: string;
  section: string;
  instructor: string;
  seededDemo: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Course {
  id: string;
  ownerId: string;
  code: string;
  title: string;
  section: string;
  instructor: string;
  credits: number;
  schedule: string;
  room: string;
  iconKey: CourseIconKey;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Clip {
  id: string;
  ownerId: string;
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
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudentProfileInput {
  studentId: string;
  fullName: string;
  primaryCourseCode: string;
  section: string;
  instructor: string;
}

export interface NewCourseInput {
  code: string;
  title: string;
  section: string;
  instructor: string;
  credits: number;
  schedule: string;
  room: string;
  iconKey: CourseIconKey;
}

export interface NewClipInput {
  courseId: string;
  title: string;
  videoUrl: string;
  instructor: string;
  section: string;
  fileFormat: string;
  sizeMb: number;
  notes: string;
}
