import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ExternalLink,
  FolderPlus,
  Link2,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import {
  fetchCourseCatalogApi,
  inspectVideoLinkApi,
  type CatalogCourseItem,
} from '../lib/api';
import { isSafeHttpUrl, LIMITS, normalizeVideoUrl } from '../lib/validation';
import type { CourseIconKey } from '../types/models';
import { CourseIcon } from './CourseIcon';

const FILE_FORMAT_OPTIONS = [
  { label: 'MP4 720p', defaultMb: 85 },
  { label: 'MP4 1080p', defaultMb: 165 },
  { label: 'MP4 480p', defaultMb: 48 },
  { label: 'WebM 720p', defaultMb: 72 },
  { label: 'MKV 1080p', defaultMb: 190 },
] as const;

export function VideoLibraryView() {
  const {
    user,
    profile,
    courses,
    clips,
    dataLoading,
    seedDemoData,
    addCourse,
    deleteCourse,
    addClip,
    updateClipNotes,
    deleteClip,
  } = useFirebase();

  const [selectedCourseFilter, setSelectedCourseFilter] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Add Clip form state
  const [videoUrl, setVideoUrl] = useState('');
  const [clipTitle, setClipTitle] = useState('');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [clipInstructor, setClipInstructor] = useState('');
  const [clipSection, setClipSection] = useState('');
  const [fileFormat, setFileFormat] = useState<string>('MP4 720p');
  const [sizeMb, setSizeMb] = useState<number>(85);
  const [notes, setNotes] = useState('');
  const [prepProgress, setPrepProgress] = useState<number | null>(null);
  const [clipError, setClipError] = useState<string | null>(null);
  const [inspectBusy, setInspectBusy] = useState(false);
  const [inspectNote, setInspectNote] = useState<string | null>(null);

  // Add Course form state
  const [showAddCourse, setShowAddCourse] = useState(false);
  const [catalogCourses, setCatalogCourses] = useState<CatalogCourseItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [newCourseSection, setNewCourseSection] = useState('sec_001');
  const [newCourseInstructor, setNewCourseInstructor] = useState('');
  const [newCourseCredits, setNewCourseCredits] = useState(3);
  const [newCourseSchedule, setNewCourseSchedule] = useState('');
  const [newCourseRoom, setNewCourseRoom] = useState('');
  const [newCourseIcon, setNewCourseIcon] = useState<CourseIconKey>('book');
  const [courseBusy, setCourseBusy] = useState(false);
  const [courseError, setCourseError] = useState<string | null>(null);

  // Sample seeding state
  const [seeding, setSeeding] = useState(false);

  // Inline note editing state
  const [editingClipId, setEditingClipId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState('');

  // Auto-select first course when courses load
  useEffect(() => {
    if (courses.length === 0) {
      setSelectedCourseId('');
      return;
    }
    const stillExists = courses.some((c) => c.id === selectedCourseId);
    if (!stillExists) {
      const first = courses[0];
      setSelectedCourseId(first.id);
      setClipInstructor(first.instructor);
      setClipSection(first.section);
    }
  }, [courses, selectedCourseId]);

  const selectedCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) ?? null,
    [courses, selectedCourseId],
  );

  const handleCourseSelectChange = (nextCourseId: string) => {
    setSelectedCourseId(nextCourseId);
    const found = courses.find((c) => c.id === nextCourseId);
    if (found) {
      setClipInstructor(found.instructor);
      setClipSection(found.section);
    }
  };

  const handleFormatChange = (nextFormat: string) => {
    setFileFormat(nextFormat);
    const preset = FILE_FORMAT_OPTIONS.find((f) => f.label === nextFormat);
    if (preset) setSizeMb(preset.defaultMb);
  };

  const handleInspectLink = async () => {
    setClipError(null);
    setInspectNote(null);
    const normalized = normalizeVideoUrl(videoUrl);
    if (!normalized) {
      setClipError('กรุณากรอกลิงก์วิดีโอก่อนดึงข้อมูล');
      return;
    }

    setInspectBusy(true);
    try {
      const metadata = await inspectVideoLinkApi(normalized);
      setVideoUrl(normalized);
      if (metadata.title) setClipTitle(metadata.title);
      if (metadata.author) setClipInstructor(metadata.author);
      if (metadata.fileFormat) setFileFormat(metadata.fileFormat);
      if (metadata.estimatedSizeMb > 0) setSizeMb(metadata.estimatedSizeMb);
      setInspectNote(`ดึงข้อมูลจาก ${metadata.provider} สำเร็จ`);
    } catch (err) {
      setClipError(
        err instanceof Error ? err.message : 'ไม่สามารถดึงข้อมูลจากลิงก์ได้',
      );
    } finally {
      setInspectBusy(false);
    }
  };

  useEffect(() => {
    if (!showAddCourse || catalogCourses.length > 0) return;
    let active = true;
    setCatalogLoading(true);
    fetchCourseCatalogApi()
      .then((items) => {
        if (active) setCatalogCourses(items);
      })
      .catch(() => {
        // Optional catalog enhancement; manual entry still works
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, [showAddCourse, catalogCourses.length]);

  const handleAddClip = async (e: React.FormEvent) => {
    e.preventDefault();
    setClipError(null);
    setInspectNote(null);

    if (!selectedCourseId) {
      setClipError('กรุณาเพิ่มหรือเลือกรายวิชาก่อนเพิ่มคลิป');
      return;
    }
    if (!videoUrl.trim() || !clipTitle.trim()) {
      setClipError('กรุณากรอกลิงก์วิดีโอและชื่อคลิปบทเรียน');
      return;
    }

    setPrepProgress(0);
    for (const step of [25, 60, 88, 100]) {
      await new Promise((r) => setTimeout(r, 90));
      setPrepProgress(step);
    }

    try {
      await addClip({
        courseId: selectedCourseId,
        title: clipTitle,
        videoUrl,
        instructor: clipInstructor,
        section: clipSection,
        fileFormat,
        sizeMb,
        notes,
      });
      setVideoUrl('');
      setClipTitle('');
      setNotes('');
    } catch (err) {
      setClipError(
        err instanceof Error ? err.message : 'ไม่สามารถบันทึกคลิปได้',
      );
    } finally {
      setPrepProgress(null);
    }
  };

  const handleAddCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setCourseError(null);
    if (!newCourseCode.trim() || !newCourseTitle.trim()) {
      setCourseError('กรุณาระบุรหัสวิชาและชื่อวิชา');
      return;
    }

    setCourseBusy(true);
    try {
      const createdId = await addCourse({
        code: newCourseCode,
        title: newCourseTitle,
        section: newCourseSection,
        instructor: newCourseInstructor,
        credits: newCourseCredits,
        schedule: newCourseSchedule,
        room: newCourseRoom,
        iconKey: newCourseIcon,
      });
      setNewCourseCode('');
      setNewCourseTitle('');
      setNewCourseInstructor('');
      setNewCourseSchedule('');
      setNewCourseRoom('');
      setShowAddCourse(false);
      handleCourseSelectChange(createdId);
    } catch (err) {
      setCourseError(
        err instanceof Error ? err.message : 'ไม่สามารถเพิ่มรายวิชาได้',
      );
    } finally {
      setCourseBusy(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      await seedDemoData();
    } finally {
      setSeeding(false);
    }
  };

  const totalSizeMb = useMemo(
    () => clips.reduce((acc, clip) => acc + (clip.sizeMb || 0), 0),
    [clips],
  );

  const filteredClips = useMemo(() => {
    const queryText = searchTerm.trim().toLowerCase();
    return clips.filter((clip) => {
      const matchesCourse =
        selectedCourseFilter === 'all' || clip.courseId === selectedCourseFilter;
      if (!matchesCourse) return false;
      if (!queryText) return true;
      return (
        clip.title.toLowerCase().includes(queryText) ||
        clip.courseCode.toLowerCase().includes(queryText) ||
        clip.notes.toLowerCase().includes(queryText) ||
        clip.instructor.toLowerCase().includes(queryText)
      );
    });
  }, [clips, selectedCourseFilter, searchTerm]);

  const greetingName =
    profile?.fullName?.trim() || user?.displayName?.trim() || 'นักศึกษา';

  return (
    <div className="space-y-8">
      {/* Greeting & KPI Strip */}
      <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#e2e8f0] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-medium text-[#64748b]">
            {profile?.studentId ? `รหัสนักศึกษา ${profile.studentId}` : user?.email}
            {profile?.primaryCourseCode ? ` · วิชาหลัก ${profile.primaryCourseCode}` : ''}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0f172a]">
            สวัสดี {greetingName}
          </h1>
          <p className="text-sm text-[#475569]">คลังวิดีโอเรียนของฉัน</p>
        </div>

        <div className="grid grid-cols-3 divide-x divide-[#e2e8f0] bg-white border border-[#e2e8f0] rounded-xl overflow-hidden shrink-0">
          <div className="px-5 py-3.5 text-center sm:text-left">
            <div className="text-2xl font-bold text-[#0f172a] tabular-nums">
              {clips.length}
            </div>
            <div className="text-xs text-[#64748b] whitespace-nowrap">
              คลิปทั้งหมด
            </div>
          </div>
          <div className="px-5 py-3.5 text-center sm:text-left">
            <div className="text-2xl font-bold text-[#0f172a] tabular-nums">
              {courses.length}
            </div>
            <div className="text-xs text-[#64748b] whitespace-nowrap">
              รายวิชา
            </div>
          </div>
          <div className="px-5 py-3.5 text-center sm:text-left">
            <div className="text-2xl font-bold text-[#0f172a] tabular-nums">
              {totalSizeMb}
            </div>
            <div className="text-xs text-[#64748b] whitespace-nowrap">
              MB ที่ใช้
            </div>
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Add Clip + Courses */}
        <div className="lg:col-span-5 space-y-6">
          {/* Add Lesson Clip */}
          <section className="bg-white border border-[#e2e8f0] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0f172a]">
                เพิ่มคลิปบทเรียน
              </h2>
              <Video className="w-4 h-4 text-[#64748b]" />
            </div>

            <form onSubmit={handleAddClip} className="space-y-3.5">
              <div className="space-y-1">
                <label
                  htmlFor="clip-url"
                  className="block text-xs font-medium text-[#334155]"
                >
                  ลิงก์วิดีโอ
                </label>
                <div className="flex gap-2">
                  <input
                    id="clip-url"
                    type="text"
                    maxLength={LIMITS.videoUrlMaxLength}
                    value={videoUrl}
                    onChange={(e) => {
                      setVideoUrl(e.target.value);
                      setInspectNote(null);
                    }}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="flex-1 min-w-0 px-3 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
                  />
                  <button
                    type="button"
                    onClick={handleInspectLink}
                    disabled={inspectBusy || !videoUrl.trim()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1d4ed8] bg-[#eff6ff] hover:bg-[#dbeafe] disabled:opacity-50 border border-[#bfdbfe] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    {inspectBusy ? 'กำลังดึง...' : 'ดึงข้อมูล'}
                  </button>
                </div>
                {inspectNote && (
                  <p className="text-xs text-[#059669] pt-0.5">{inspectNote}</p>
                )}
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="clip-title"
                  className="block text-xs font-medium text-[#334155]"
                >
                  ชื่อคลิปบทเรียน
                </label>
                <input
                  id="clip-title"
                  type="text"
                  maxLength={LIMITS.clipTitleMaxLength}
                  value={clipTitle}
                  onChange={(e) => setClipTitle(e.target.value)}
                  placeholder="เช่น บทที่ 1 ลิมิตและความต่อเนื่อง"
                  className="w-full px-3 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
                />
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="clip-course"
                  className="block text-xs font-medium text-[#334155]"
                >
                  เลือกรายวิชา
                </label>
                <select
                  id="clip-course"
                  value={selectedCourseId}
                  onChange={(e) => handleCourseSelectChange(e.target.value)}
                  disabled={courses.length === 0}
                  className="w-full px-3 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
                >
                  {courses.length === 0 ? (
                    <option value="">ยังไม่มีรายวิชา (เพิ่มรายวิชาด้านล่าง)</option>
                  ) : (
                    courses.map((course) => (
                      <option key={course.id} value={course.id}>
                        {course.code} — {course.title}
                      </option>
                    ))
                  )}
                </select>
                {selectedCourse && (
                  <p className="text-xs text-[#64748b] pt-0.5">
                    {selectedCourse.code} · ผู้สอน {selectedCourse.instructor} ·{' '}
                    {selectedCourse.schedule}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="clip-instructor"
                    className="block text-xs font-medium text-[#334155]"
                  >
                    อาจารย์ผู้สอน
                  </label>
                  <input
                    id="clip-instructor"
                    type="text"
                    maxLength={LIMITS.instructorMaxLength}
                    value={clipInstructor}
                    onChange={(e) => setClipInstructor(e.target.value)}
                    placeholder="เช่น อ.สมชาย ใจดี"
                    className="w-full px-3 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="clip-section"
                    className="block text-xs font-medium text-[#334155]"
                  >
                    Section
                  </label>
                  <input
                    id="clip-section"
                    type="text"
                    maxLength={LIMITS.sectionMaxLength}
                    value={clipSection}
                    onChange={(e) => setClipSection(e.target.value)}
                    placeholder="sec_001"
                    className="w-full px-3 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label
                    htmlFor="clip-format"
                    className="block text-xs font-medium text-[#334155]"
                  >
                    ไฟล์วิดีโอ (ประเภทไฟล์และคุณภาพ)
                  </label>
                  <select
                    id="clip-format"
                    value={fileFormat}
                    onChange={(e) => handleFormatChange(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
                  >
                    {FILE_FORMAT_OPTIONS.map((opt) => (
                      <option key={opt.label} value={opt.label}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="clip-size"
                    className="block text-xs font-medium text-[#334155]"
                  >
                    ขนาดโดยประมาณ (MB)
                  </label>
                  <input
                    id="clip-size"
                    type="number"
                    min={LIMITS.sizeMbMin}
                    max={LIMITS.sizeMbMax}
                    value={sizeMb}
                    onChange={(e) => setSizeMb(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8] tabular-nums"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label
                  htmlFor="clip-notes"
                  className="block text-xs font-medium text-[#334155]"
                >
                  โน้ตสั้น ๆ (ไม่บังคับ)
                </label>
                <textarea
                  id="clip-notes"
                  rows={2}
                  maxLength={LIMITS.notesMaxLength}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="เช่น ทบทวนก่อนสอบกลางภาค"
                  className="w-full px-3 py-2 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
                />
              </div>

              {prepProgress !== null && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-[#1d4ed8] font-medium tabular-nums">
                    <span>กำลังเตรียม...</span>
                    <span>{prepProgress}%</span>
                  </div>
                  <div className="h-1.5 bg-[#e2e8f0] rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#1d4ed8] transition-all duration-150"
                      style={{ width: `${prepProgress}%` }}
                    />
                  </div>
                </div>
              )}

              {clipError && (
                <div
                  role="alert"
                  className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3 py-2"
                >
                  {clipError}
                </div>
              )}

              <button
                type="submit"
                disabled={prepProgress !== null || courses.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                บันทึกคลิปเข้าคลัง
              </button>

              <p className="text-xs text-[#64748b] leading-relaxed">
                โหมดจำลองเพื่อการเรียนรู้ ไม่ได้ดาวน์โหลดไฟล์จริง โปรดใช้กับวิดีโอที่ได้รับอนุญาตเท่านั้น
              </p>
            </form>
          </section>

          {/* Courses Directory */}
          <section className="bg-white border border-[#e2e8f0] rounded-xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0f172a]">
                รายวิชาของฉัน
              </h2>
              <button
                type="button"
                onClick={() => setShowAddCourse((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1d4ed8] hover:bg-[#eff6ff] border border-[#bfdbfe] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                {showAddCourse ? 'ปิดฟอร์ม' : 'เพิ่มรายวิชา'}
              </button>
            </div>

            {!profile?.seededDemo && (
              <div className="bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs text-[#475569]">
                  เริ่มต้นอย่างรวดเร็วด้วยรายวิชาและคลิปตัวอย่าง (5 รายวิชา, 2 คลิป)
                </p>
                <button
                  type="button"
                  onClick={handleSeedDemo}
                  disabled={seeding}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0f172a] bg-white hover:bg-[#f1f5f9] border border-[#cbd5e1] rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#1d4ed8]" />
                  {seeding ? 'กำลังโหลด...' : 'โหลดข้อมูลตัวอย่าง'}
                </button>
              </div>
            )}

            {showAddCourse && (
              <form
                onSubmit={handleAddCourse}
                className="bg-[#f8fafc] border border-[#e2e8f0] rounded-lg p-4 space-y-3"
              >
                <div className="space-y-1">
                  <label
                    htmlFor="course-catalog-select"
                    className="block text-xs font-medium text-[#475569]"
                  >
                    เลือกจากแค็ตตาล็อกรายวิชา (API) หรือกรอกเองด้านล่าง
                  </label>
                  <select
                    id="course-catalog-select"
                    defaultValue=""
                    disabled={catalogLoading}
                    onChange={(e) => {
                      const chosen = catalogCourses.find(
                        (item) => item.code === e.target.value,
                      );
                      if (!chosen) return;
                      setNewCourseCode(chosen.code);
                      setNewCourseTitle(chosen.title);
                      setNewCourseSection(chosen.section);
                      setNewCourseInstructor(chosen.instructor);
                      setNewCourseCredits(chosen.credits);
                      setNewCourseSchedule(chosen.schedule);
                      setNewCourseRoom(chosen.room);
                      setNewCourseIcon(chosen.iconKey);
                    }}
                    className="w-full px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md"
                  >
                    <option value="">
                      {catalogLoading
                        ? 'กำลังโหลดแค็ตตาล็อกรายวิชา...'
                        : '— เลือกรายวิชาจากระบบ —'}
                    </option>
                    {catalogCourses.map((item) => (
                      <option key={item.code} value={item.code}>
                        {item.code} · {item.title} ({item.instructor})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={LIMITS.courseCodeMaxLength}
                    value={newCourseCode}
                    onChange={(e) => setNewCourseCode(e.target.value)}
                    placeholder="รหัสวิชา (เช่น CS105)"
                    className="px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md"
                  />
                  <input
                    type="text"
                    maxLength={LIMITS.courseTitleMaxLength}
                    value={newCourseTitle}
                    onChange={(e) => setNewCourseTitle(e.target.value)}
                    placeholder="ชื่อวิชา"
                    className="px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={LIMITS.instructorMaxLength}
                    value={newCourseInstructor}
                    onChange={(e) => setNewCourseInstructor(e.target.value)}
                    placeholder="อาจารย์ผู้สอน"
                    className="px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md"
                  />
                  <input
                    type="text"
                    maxLength={LIMITS.sectionMaxLength}
                    value={newCourseSection}
                    onChange={(e) => setNewCourseSection(e.target.value)}
                    placeholder="Section"
                    className="px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    min={LIMITS.creditsMin}
                    max={LIMITS.creditsMax}
                    value={newCourseCredits}
                    onChange={(e) => setNewCourseCredits(Number(e.target.value))}
                    placeholder="หน่วยกิต"
                    className="px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md tabular-nums"
                  />
                  <input
                    type="text"
                    maxLength={LIMITS.scheduleMaxLength}
                    value={newCourseSchedule}
                    onChange={(e) => setNewCourseSchedule(e.target.value)}
                    placeholder="วัน-เวลา"
                    className="col-span-2 px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    maxLength={LIMITS.roomMaxLength}
                    value={newCourseRoom}
                    onChange={(e) => setNewCourseRoom(e.target.value)}
                    placeholder="อาคาร / ห้องเรียน"
                    className="px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md"
                  />
                  <select
                    value={newCourseIcon}
                    onChange={(e) =>
                      setNewCourseIcon(e.target.value as CourseIconKey)
                    }
                    className="px-3 py-1.5 text-sm bg-white border border-[#cbd5e1] rounded-md"
                  >
                    <option value="math">คณิตศาสตร์</option>
                    <option value="physics">วิทยาศาสตร์</option>
                    <option value="english">ภาษา</option>
                    <option value="code">เขียนโปรแกรม</option>
                    <option value="book">ทั่วไป</option>
                  </select>
                </div>

                {courseError && (
                  <p className="text-xs text-[#b91c1c]">{courseError}</p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddCourse(false)}
                    className="px-3 py-1.5 text-xs font-medium text-[#475569] hover:text-[#0f172a] cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={courseBusy}
                    className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] rounded-md cursor-pointer"
                  >
                    {courseBusy ? 'กำลังเพิ่ม...' : 'บันทึกรายวิชา'}
                  </button>
                </div>
              </form>
            )}

            {dataLoading && courses.length === 0 ? (
              <div className="space-y-2.5">
                <div className="h-14 bg-[#f1f5f9] rounded-lg animate-pulse" />
                <div className="h-14 bg-[#f1f5f9] rounded-lg animate-pulse" />
              </div>
            ) : courses.length === 0 ? (
              <p className="text-sm text-[#64748b] py-3">
                ยังไม่มีรายวิชา กด "เพิ่มรายวิชา" หรือ "โหลดข้อมูลตัวอย่าง" เพื่อเริ่มต้น
              </p>
            ) : (
              <ul className="divide-y divide-[#f1f5f9]">
                {courses.map((course) => {
                  const isActive = selectedCourseFilter === course.id;
                  return (
                    <li
                      key={course.id}
                      className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setSelectedCourseFilter(isActive ? 'all' : course.id)
                        }
                        className="flex items-start gap-3 text-left flex-1 min-w-0 group cursor-pointer"
                      >
                        <div
                          className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                            isActive
                              ? 'bg-[#1d4ed8] text-white'
                              : 'bg-[#f1f5f9] text-[#334155] group-hover:bg-[#e2e8f0]'
                          }`}
                        >
                          <CourseIcon iconKey={course.iconKey} className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-semibold text-[#0f172a] truncate">
                            {course.code} {course.title}
                          </div>
                          <div className="text-xs text-[#475569] truncate">
                            ผู้สอน: {course.instructor} ·{' '}
                            <span className="tabular-nums">{course.credits}</span>{' '}
                            หน่วยกิต
                          </div>
                          <div className="text-xs text-[#64748b] truncate">
                            {course.schedule} · {course.room}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => deleteCourse(course.id)}
                        title="ลบรายวิชา"
                        className="p-1.5 text-[#94a3b8] hover:text-[#dc2626] rounded-md transition-colors cursor-pointer shrink-0"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Right Column: Filter & Saved Clips */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#e2e8f0] rounded-xl p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#0f172a]">
                คลิปบทเรียนที่บันทึกไว้
              </h2>

              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="ค้นหาชื่อคลิปหรือโน้ต..."
                  className="w-full pl-9 pr-3 py-1.5 text-sm bg-[#f8fafc] border border-[#cbd5e1] rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1d4ed8]/20 focus:border-[#1d4ed8]"
                />
              </div>
            </div>

            {/* Interactive Course Filter Bar */}
            {courses.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 border-b border-[#f1f5f9] pb-4">
                <button
                  type="button"
                  onClick={() => setSelectedCourseFilter('all')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selectedCourseFilter === 'all'
                      ? 'bg-[#0f172a] text-white'
                      : 'bg-[#f1f5f9] text-[#475569] hover:text-[#0f172a]'
                  }`}
                >
                  ทั้งหมด ({clips.length})
                </button>
                {courses.map((course) => {
                  const count = clips.filter((c) => c.courseId === course.id).length;
                  const active = selectedCourseFilter === course.id;
                  return (
                    <button
                      key={course.id}
                      type="button"
                      onClick={() => setSelectedCourseFilter(course.id)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                        active
                          ? 'bg-[#1d4ed8] text-white'
                          : 'bg-[#f1f5f9] text-[#475569] hover:text-[#0f172a]'
                      }`}
                    >
                      {course.code} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {/* Clips List */}
            {dataLoading && clips.length === 0 ? (
              <div className="space-y-3">
                <div className="h-20 bg-[#f1f5f9] rounded-lg animate-pulse" />
                <div className="h-20 bg-[#f1f5f9] rounded-lg animate-pulse" />
              </div>
            ) : filteredClips.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="text-sm font-medium text-[#475569]">
                  ยังไม่มีคลิปในวิชานี้
                </p>
                <p className="text-xs text-[#94a3b8]">
                  เพิ่มคลิปบทเรียนใหม่จากฟอร์มด้านซ้าย หรือเลือกดูรายวิชาอื่น
                </p>
              </div>
            ) : (
              <ul className="divide-y divide-[#e2e8f0]">
                {filteredClips.map((clip) => {
                  const isEditing = editingClipId === clip.id;
                  const safeLink = isSafeHttpUrl(clip.videoUrl);

                  return (
                    <li key={clip.id} className="py-4 first:pt-1 last:pb-1 space-y-2.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3.5 min-w-0">
                          <div className="w-10 h-10 rounded-lg bg-[#f1f5f9] text-[#1d4ed8] flex items-center justify-center shrink-0 mt-0.5">
                            <CourseIcon iconKey={clip.iconKey} className="w-5 h-5" />
                          </div>
                          <div className="min-w-0 space-y-1">
                            <h3 className="text-sm font-semibold text-[#0f172a] break-words">
                              {clip.title}
                            </h3>
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[#475569] tabular-nums">
                              <span className="font-medium text-[#1d4ed8]">
                                {clip.courseCode}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{clip.sizeMb} MB</span>
                              <span aria-hidden="true">·</span>
                              <span>{clip.instructor}</span>
                              <span aria-hidden="true">·</span>
                              <span>ไฟล์: {clip.fileFormat}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          {safeLink && (
                            <a
                              href={clip.videoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="เปิดลิงก์วิดีโอ"
                              className="p-1.5 text-[#475569] hover:text-[#1d4ed8] rounded-md transition-colors"
                            >
                              <ExternalLink className="w-4 h-4" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingClipId(clip.id);
                              setEditingNotes(clip.notes);
                            }}
                            title="แก้ไขโน้ต"
                            className="p-1.5 text-[#475569] hover:text-[#0f172a] rounded-md transition-colors cursor-pointer"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteClip(clip.id)}
                            title="ลบคลิป"
                            className="p-1.5 text-[#94a3b8] hover:text-[#dc2626] rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {isEditing ? (
                        <div className="pl-13 flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={LIMITS.notesMaxLength}
                            value={editingNotes}
                            onChange={(e) => setEditingNotes(e.target.value)}
                            placeholder="เพิ่มโน้ตสั้น ๆ..."
                            className="flex-1 px-3 py-1.5 text-xs bg-[#f8fafc] border border-[#cbd5e1] rounded-md"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await updateClipNotes(clip.id, editingNotes);
                              setEditingClipId(null);
                            }}
                            className="p-1.5 text-[#059669] hover:bg-[#ecfdf5] rounded-md cursor-pointer"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClipId(null)}
                            className="p-1.5 text-[#64748b] hover:bg-[#f1f5f9] rounded-md cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        clip.notes && (
                          <p className="pl-13 text-xs text-[#475569] leading-relaxed">
                            {clip.notes}
                          </p>
                        )
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
