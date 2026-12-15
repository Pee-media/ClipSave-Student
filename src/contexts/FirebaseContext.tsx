import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../lib/firebase';
import { SAMPLE_CLIPS, SAMPLE_COURSES } from '../lib/sampleData';
import {
  clampNumber,
  isValidFirestoreId,
  LIMITS,
  normalizeVideoUrl,
  sanitizeIconKey,
  truncateString,
} from '../lib/validation';
import type {
  Clip,
  Course,
  NewClipInput,
  NewCourseInput,
  StudentProfileInput,
  UserProfile,
} from '../types/models';

interface FirebaseContextValue {
  authReady: boolean;
  user: User | null;
  profile: UserProfile | null;
  courses: Course[];
  clips: Clip[];
  dataLoading: boolean;
  authBusy: boolean;
  authError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  saveStudentProfile: (input: StudentProfileInput) => Promise<void>;
  seedDemoData: () => Promise<void>;
  addCourse: (input: NewCourseInput) => Promise<string>;
  deleteCourse: (courseId: string) => Promise<void>;
  addClip: (input: NewClipInput) => Promise<void>;
  updateClipNotes: (clipId: string, notes: string) => Promise<void>;
  deleteClip: (clipId: string) => Promise<void>;
}

const FirebaseContext = createContext<FirebaseContextValue | null>(null);

function generateSafeId(prefix: string): string {
  const random =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${random}`;
}

export function FirebaseProvider({ children }: { children: React.ReactNode }) {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [courses, setCourses] = useState<Course[]>([]);
  const [clips, setClips] = useState<Clip[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  const ensuredUidRef = useRef<string | null>(null);

  if (fatalError) {
    throw fatalError;
  }

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        ensuredUidRef.current = null;
        setProfile(null);
        setCourses([]);
        setClips([]);
        setDataLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  const uid = user?.uid ?? null;

  useEffect(() => {
    if (!authReady || !uid || !user) return;

    let cancelled = false;
    setDataLoading(true);

    async function ensureUserProfileDoc(currentUser: User) {
      if (ensuredUidRef.current === currentUser.uid) return;
      const userPath = `users/${currentUser.uid}`;
      const userRef = doc(db, 'users', currentUser.uid);
      try {
        const snap = await getDoc(userRef);
        if (!snap.exists() && !cancelled) {
          const initialPayload = {
            uid: currentUser.uid,
            email: truncateString(currentUser.email ?? '', LIMITS.emailMaxLength),
            studentId: '',
            fullName: truncateString(currentUser.displayName ?? '', LIMITS.fullNameMaxLength),
            primaryCourseCode: '',
            section: '',
            instructor: '',
            seededDemo: false,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, initialPayload);
        }
        ensuredUidRef.current = currentUser.uid;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.WRITE, userPath);
        } catch (wrapped) {
          if (!cancelled && wrapped instanceof Error) {
            setFatalError(wrapped);
          }
        }
      }
    }

    void ensureUserProfileDoc(user);

    const profilePath = `users/${uid}`;
    const unsubProfile = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setProfile(snap.data() as UserProfile);
        }
        setDataLoading(false);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, profilePath);
        } catch (wrapped) {
          if (wrapped instanceof Error) setFatalError(wrapped);
        }
      },
    );

    const coursesPath = `users/${uid}/courses`;
    const coursesQuery = query(
      collection(db, 'users', uid, 'courses'),
      where('ownerId', '==', uid),
      limit(50),
    );
    const unsubCourses = onSnapshot(
      coursesQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Course, 'id'>),
        }));
        items.sort((a, b) => {
          const tA = a.createdAt?.toMillis() ?? 0;
          const tB = b.createdAt?.toMillis() ?? 0;
          return tA - tB;
        });
        setCourses(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, coursesPath);
        } catch (wrapped) {
          if (wrapped instanceof Error) setFatalError(wrapped);
        }
      },
    );

    const clipsPath = `users/${uid}/clips`;
    const clipsQuery = query(
      collection(db, 'users', uid, 'clips'),
      where('ownerId', '==', uid),
      limit(100),
    );
    const unsubClips = onSnapshot(
      clipsQuery,
      (snap) => {
        const items = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<Clip, 'id'>),
        }));
        items.sort((a, b) => {
          const tA = b.createdAt?.toMillis() ?? 0;
          const tB = a.createdAt?.toMillis() ?? 0;
          return tA - tB;
        });
        setClips(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, clipsPath);
        } catch (wrapped) {
          if (wrapped instanceof Error) setFatalError(wrapped);
        }
      },
    );

    return () => {
      cancelled = true;
      unsubProfile();
      unsubCourses();
      unsubClips();
    };
  }, [authReady, uid, user]);

  const signInWithGoogle = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'เข้าสู่ระบบไม่สำเร็จ';
      if (message.includes('popup-closed-by-user')) {
        setAuthError('คุณปิดหน้าต่างเข้าสู่ระบบก่อนเสร็จสิ้น กรุณาลองอีกครั้ง');
      } else if (message.includes('popup-blocked')) {
        setAuthError('เบราว์เซอร์บล็อกป๊อปอัป กรุณาอนุญาตป๊อปอัปแล้วลองใหม่อีกครั้ง');
      } else {
        setAuthError(message);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const signOutUser = async () => {
    setAuthError(null);
    await signOut(auth);
  };

  const saveStudentProfile = async (input: StudentProfileInput) => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนบันทึกข้อมูล');
    const path = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    const sanitized = {
      email: truncateString(user.email ?? '', LIMITS.emailMaxLength),
      studentId: truncateString(input.studentId, LIMITS.studentIdMaxLength),
      fullName: truncateString(input.fullName, LIMITS.fullNameMaxLength),
      primaryCourseCode: truncateString(
        input.primaryCourseCode.toUpperCase(),
        LIMITS.courseCodeMaxLength,
      ),
      section: truncateString(input.section, LIMITS.sectionMaxLength),
      instructor: truncateString(input.instructor, LIMITS.instructorMaxLength),
      updatedAt: serverTimestamp(),
    };

    try {
      const existingSnap = await getDoc(userRef);
      if (existingSnap.exists()) {
        await updateDoc(userRef, sanitized);
      } else {
        await setDoc(userRef, {
          uid: user.uid,
          ...sanitized,
          seededDemo: false,
          createdAt: serverTimestamp(),
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, path);
    }
  };

  const seedDemoData = async () => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนโหลดข้อมูลตัวอย่าง');
    if (profile?.seededDemo) return;

    const batchPath = `users/${user.uid}`;
    const batch = writeBatch(db);
    const userRef = doc(db, 'users', user.uid);

    if (!profile) {
      batch.set(userRef, {
        uid: user.uid,
        email: truncateString(user.email ?? '', LIMITS.emailMaxLength),
        studentId: '',
        fullName: truncateString(user.displayName ?? 'นักศึกษา', LIMITS.fullNameMaxLength),
        primaryCourseCode: 'MA101',
        section: 'sec_001',
        instructor: 'อ.สมชาย ใจดี',
        seededDemo: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(userRef, {
        seededDemo: true,
        updatedAt: serverTimestamp(),
      });
    }

    for (const course of SAMPLE_COURSES) {
      const courseRef = doc(db, 'users', user.uid, 'courses', course.id);
      batch.set(courseRef, {
        ownerId: user.uid,
        code: truncateString(course.code, LIMITS.courseCodeMaxLength),
        title: truncateString(course.title, LIMITS.courseTitleMaxLength),
        section: truncateString(course.section, LIMITS.sectionMaxLength),
        instructor: truncateString(course.instructor, LIMITS.instructorMaxLength),
        credits: clampNumber(course.credits, LIMITS.creditsMin, LIMITS.creditsMax),
        schedule: truncateString(course.schedule, LIMITS.scheduleMaxLength),
        room: truncateString(course.room, LIMITS.roomMaxLength),
        iconKey: sanitizeIconKey(course.iconKey),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    for (const clip of SAMPLE_CLIPS) {
      const clipRef = doc(db, 'users', user.uid, 'clips', clip.id);
      batch.set(clipRef, {
        ownerId: user.uid,
        courseId: clip.courseId,
        courseCode: truncateString(clip.courseCode, LIMITS.courseCodeMaxLength),
        title: truncateString(clip.title, LIMITS.clipTitleMaxLength),
        videoUrl: truncateString(clip.videoUrl, LIMITS.videoUrlMaxLength),
        instructor: truncateString(clip.instructor, LIMITS.instructorMaxLength),
        section: truncateString(clip.section, LIMITS.sectionMaxLength),
        fileFormat: truncateString(clip.fileFormat, LIMITS.fileFormatMaxLength),
        sizeMb: clampNumber(clip.sizeMb, LIMITS.sizeMbMin, LIMITS.sizeMbMax),
        notes: truncateString(clip.notes, LIMITS.notesMaxLength),
        iconKey: sanitizeIconKey(clip.iconKey),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, batchPath);
    }
  };

  const addCourse = async (input: NewCourseInput): Promise<string> => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนเพิ่มรายวิชา');
    const courseId = generateSafeId('course');
    if (!isValidFirestoreId(courseId)) throw new Error('Invalid course ID');

    const code = truncateString(input.code.toUpperCase(), LIMITS.courseCodeMaxLength);
    const title = truncateString(input.title, LIMITS.courseTitleMaxLength);
    if (!code || !title) {
      throw new Error('กรุณาระบุรหัสวิชาและชื่อวิชา');
    }

    const path = `users/${user.uid}/courses/${courseId}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'courses', courseId), {
        ownerId: user.uid,
        code,
        title,
        section: truncateString(input.section || 'sec_001', LIMITS.sectionMaxLength),
        instructor: truncateString(input.instructor || 'อ.(รอระบุชื่อผู้สอน)', LIMITS.instructorMaxLength),
        credits: clampNumber(input.credits, LIMITS.creditsMin, LIMITS.creditsMax),
        schedule: truncateString(input.schedule || '(รอระบุวัน-เวลา)', LIMITS.scheduleMaxLength),
        room: truncateString(input.room || '(รอระบุห้อง)', LIMITS.roomMaxLength),
        iconKey: sanitizeIconKey(input.iconKey),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return courseId;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const deleteCourse = async (courseId: string) => {
    if (!user || !isValidFirestoreId(courseId)) return;
    const path = `users/${user.uid}/courses/${courseId}`;
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', user.uid, 'courses', courseId));
    const relatedClips = clips.filter((c) => c.courseId === courseId);
    for (const clip of relatedClips) {
      batch.delete(doc(db, 'users', user.uid, 'clips', clip.id));
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  const addClip = async (input: NewClipInput) => {
    if (!user) throw new Error('กรุณาเข้าสู่ระบบก่อนเพิ่มคลิป');
    const targetCourse = courses.find((c) => c.id === input.courseId);
    if (!targetCourse || !isValidFirestoreId(targetCourse.id)) {
      throw new Error('กรุณาเลือกรายวิชาที่ถูกต้อง');
    }

    const clipId = generateSafeId('clip');
    const title = truncateString(input.title, LIMITS.clipTitleMaxLength);
    const videoUrl = normalizeVideoUrl(input.videoUrl);
    if (!title || !videoUrl) {
      throw new Error('กรุณาระบุชื่อคลิปและลิงก์วิดีโอ');
    }

    const path = `users/${user.uid}/clips/${clipId}`;
    try {
      await setDoc(doc(db, 'users', user.uid, 'clips', clipId), {
        ownerId: user.uid,
        courseId: targetCourse.id,
        courseCode: truncateString(targetCourse.code, LIMITS.courseCodeMaxLength),
        title,
        videoUrl,
        instructor: truncateString(
          input.instructor || targetCourse.instructor,
          LIMITS.instructorMaxLength,
        ),
        section: truncateString(
          input.section || targetCourse.section,
          LIMITS.sectionMaxLength,
        ),
        fileFormat: truncateString(input.fileFormat || 'MP4 720p', LIMITS.fileFormatMaxLength),
        sizeMb: clampNumber(input.sizeMb, LIMITS.sizeMbMin, LIMITS.sizeMbMax),
        notes: truncateString(input.notes, LIMITS.notesMaxLength),
        iconKey: sanitizeIconKey(targetCourse.iconKey),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  };

  const updateClipNotes = async (clipId: string, notes: string) => {
    if (!user || !isValidFirestoreId(clipId)) return;
    const path = `users/${user.uid}/clips/${clipId}`;
    try {
      await updateDoc(doc(db, 'users', user.uid, 'clips', clipId), {
        notes: truncateString(notes, LIMITS.notesMaxLength),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, path);
    }
  };

  const deleteClip = async (clipId: string) => {
    if (!user || !isValidFirestoreId(clipId)) return;
    const path = `users/${user.uid}/clips/${clipId}`;
    try {
      await deleteDoc(doc(db, 'users', user.uid, 'clips', clipId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, path);
    }
  };

  return (
    <FirebaseContext.Provider
      value={{
        authReady,
        user,
        profile,
        courses,
        clips,
        dataLoading,
        authBusy,
        authError,
        signInWithGoogle,
        signOutUser,
        saveStudentProfile,
        seedDemoData,
        addCourse,
        deleteCourse,
        addClip,
        updateClipNotes,
        deleteClip,
      }}
    >
      {children}
    </FirebaseContext.Provider>
  );
}

export function useFirebase(): FirebaseContextValue {
  const ctx = useContext(FirebaseContext);
  if (!ctx) {
    throw new Error('useFirebase must be used inside FirebaseProvider');
  }
  return ctx;
}
