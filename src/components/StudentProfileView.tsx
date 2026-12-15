import { useEffect, useState } from 'react';
import { ArrowRight, CheckCircle2, Save } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { LIMITS } from '../lib/validation';

export function StudentProfileView({
  onContinueToLibrary,
}: {
  onContinueToLibrary: () => void;
}) {
  const { user, profile, saveStudentProfile } = useFirebase();

  const [studentId, setStudentId] = useState(profile?.studentId ?? '');
  const [fullName, setFullName] = useState(
    profile?.fullName || user?.displayName || '',
  );
  const [primaryCourseCode, setPrimaryCourseCode] = useState(
    profile?.primaryCourseCode ?? '',
  );
  const [section, setSection] = useState(profile?.section ?? '');
  const [instructor, setInstructor] = useState(profile?.instructor ?? '');

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setStudentId(profile.studentId || '');
    setFullName(profile.fullName || user?.displayName || '');
    setPrimaryCourseCode(profile.primaryCourseCode || '');
    setSection(profile.section || '');
    setInstructor(profile.instructor || '');
  }, [profile, user?.displayName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavedNotice(false);

    if (!studentId.trim() || !fullName.trim()) {
      setFormError('กรุณากรอกรหัสนักศึกษาและชื่อ-นามสกุล');
      return;
    }

    setSaving(true);
    try {
      await saveStudentProfile({
        studentId,
        fullName,
        primaryCourseCode,
        section,
        instructor,
      });
      setSavedNotice(true);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกข้อมูลได้',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748b]">
        <span className="inline-flex items-center gap-1 text-[#059669] font-medium">
          <CheckCircle2 className="w-3.5 h-3.5" />
          เข้าสู่ระบบแล้ว ({user?.email})
        </span>
        <span aria-hidden="true">·</span>
        <span className="font-semibold text-[#1d4ed8]">2. ข้อมูลนักศึกษา</span>
        <span aria-hidden="true">·</span>
        <span>3. คลังวิดีโอ</span>
      </div>

      <section className="bg-white border border-[#e2e8f0] rounded-xl p-6 sm:p-8 space-y-6">
        <div className="space-y-1">
          <h1 className="text-xl font-bold text-[#0f172a]">ข้อมูลนักศึกษา</h1>
          <p className="text-sm text-[#475569]">
            กรอกข้อมูลเพื่อผูกคลังวิดีโอกับรายวิชาของคุณ
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="student-id"
                className="block text-sm font-medium text-[#0f172a]"
              >
                รหัสนักศึกษา
              </label>
              <input
                id="student-id"
                type="text"
                maxLength={LIMITS.studentIdMaxLength}
                value={studentId}
                onChange={(e) => {
                  setStudentId(e.target.value);
                  setSavedNotice(false);
                }}
                placeholder="เช่น 6601234567"
                className="w-full px-3.5 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8] tabular-nums"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="full-name"
                className="block text-sm font-medium text-[#0f172a]"
              >
                ชื่อ-นามสกุล
              </label>
              <input
                id="full-name"
                type="text"
                maxLength={LIMITS.fullNameMaxLength}
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  setSavedNotice(false);
                }}
                placeholder="เช่น นศ. สมหมาย ตั้งใจเรียน"
                className="w-full px-3.5 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <label
                htmlFor="primary-course"
                className="block text-sm font-medium text-[#0f172a]"
              >
                วิชา
              </label>
              <input
                id="primary-course"
                type="text"
                maxLength={LIMITS.courseCodeMaxLength}
                value={primaryCourseCode}
                onChange={(e) => {
                  setPrimaryCourseCode(e.target.value);
                  setSavedNotice(false);
                }}
                placeholder="เช่น MA101"
                className="w-full px-3.5 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="student-section"
                className="block text-sm font-medium text-[#0f172a]"
              >
                Section
              </label>
              <input
                id="student-section"
                type="text"
                maxLength={LIMITS.sectionMaxLength}
                value={section}
                onChange={(e) => {
                  setSection(e.target.value);
                  setSavedNotice(false);
                }}
                placeholder="เช่น sec_001"
                className="w-full px-3.5 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="student-instructor"
                className="block text-sm font-medium text-[#0f172a]"
              >
                ผู้สอน
              </label>
              <input
                id="student-instructor"
                type="text"
                maxLength={LIMITS.instructorMaxLength}
                value={instructor}
                onChange={(e) => {
                  setInstructor(e.target.value);
                  setSavedNotice(false);
                }}
                placeholder="เช่น อ.สมชาย ใจดี"
                className="w-full px-3.5 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
              />
            </div>
          </div>

          {formError && (
            <div
              role="alert"
              className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3.5 py-2.5"
            >
              {formError}
            </div>
          )}

          {savedNotice && (
            <div className="flex items-start gap-2.5 bg-[#ecfdf5] border border-[#a7f3d0] rounded-lg px-4 py-3 text-sm text-[#065f46]">
              <CheckCircle2 className="w-5 h-5 text-[#059669] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">บันทึกข้อมูลแล้ว</p>
                <p className="text-xs text-[#047857]">
                  ตรวจสอบความถูกต้องก่อนไปต่อ — ข้อมูลถูกซิงก์ไปยัง Cloud Firestore เรียบร้อยแล้ว
                </p>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-60 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4" />
              {saving ? 'กำลังบันทึก...' : 'บันทึกข้อมูลนักศึกษา'}
            </button>

            <button
              type="button"
              onClick={onContinueToLibrary}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#0f172a] bg-[#f8fafc] hover:bg-[#f1f5f9] border border-[#cbd5e1] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              ไปยังคลังวิดีโอ
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
