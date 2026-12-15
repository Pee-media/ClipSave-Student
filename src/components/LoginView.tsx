import { GraduationCap, LogIn, ShieldCheck } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';

export function LoginView() {
  const { signInWithGoogle, authBusy, authError } = useFirebase();

  return (
    <div className="min-h-screen bg-[#f8fafc] flex flex-col justify-center px-4 py-12">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#1d4ed8] text-white mx-auto">
            <GraduationCap className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0f172a]">
            ClipSave Student
          </h1>
          <p className="text-sm text-[#475569]">
            เข้าสู่ระบบเพื่อเปิดคลังวิดีโอเรียนของคุณ
          </p>
        </div>

        <div className="flex items-center justify-center gap-3 text-xs text-[#64748b]">
          <span className="font-semibold text-[#1d4ed8]">1. เข้าสู่ระบบ</span>
          <span aria-hidden="true">·</span>
          <span>2. ข้อมูลนักศึกษา</span>
          <span aria-hidden="true">·</span>
          <span>3. คลังวิดีโอ</span>
        </div>

        <section className="bg-white border border-[#e2e8f0] rounded-xl p-6 sm:p-7 space-y-5">
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-[#0f172a]">
              เข้าสู่ระบบด้วยบัญชี Google มหาวิทยาลัย
            </h2>
            <p className="text-xs text-[#64748b] leading-relaxed">
              เชื่อมต่อ Firebase Authentication และฐานข้อมูล Firestore ส่วนตัวเพื่อจัดเก็บรายวิชาและคลิปบทเรียนของคุณข้ามอุปกรณ์
            </p>
          </div>

          {authError && (
            <div
              role="alert"
              className="text-xs text-[#b91c1c] bg-[#fef2f2] border border-[#fecaca] rounded-lg px-3.5 py-2.5 leading-relaxed"
            >
              {authError}
            </div>
          )}

          <button
            type="button"
            onClick={signInWithGoogle}
            disabled={authBusy}
            className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-semibold text-white bg-[#1d4ed8] hover:bg-[#1e40af] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            {authBusy ? 'กำลังเชื่อมต่อ Google...' : 'ดำเนินการต่อด้วย Google'}
          </button>

          <div className="border-t border-[#f1f5f9] pt-4 flex items-start gap-2.5 text-xs text-[#64748b] leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0 mt-0.5" />
            <p>
              ข้อมูลนักศึกษา รายวิชา และลิงก์บทเรียนจะถูกบันทึกไว้ในบัญชีของคุณเท่านั้นผ่านกฎความปลอดภัยของ Cloud Firestore
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
