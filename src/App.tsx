import { useEffect, useState } from 'react';
import { LogOut } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { StudentProfileView } from './components/StudentProfileView';
import { VideoLibraryView } from './components/VideoLibraryView';
import { FirebaseProvider, useFirebase } from './contexts/FirebaseContext';

type ActiveTab = 'profile' | 'library';

function AppShell() {
  const { authReady, user, profile, dataLoading, signOutUser } = useFirebase();
  const [activeTab, setActiveTab] = useState<ActiveTab>('library');
  const [didAutoRoute, setDidAutoRoute] = useState(false);

  // Route first-time students without a studentId to the profile screen once
  useEffect(() => {
    if (!user) {
      setDidAutoRoute(false);
      return;
    }
    if (!dataLoading && profile && !didAutoRoute) {
      setDidAutoRoute(true);
      if (!profile.studentId.trim()) {
        setActiveTab('profile');
      } else {
        setActiveTab('library');
      }
    }
  }, [user, profile, dataLoading, didAutoRoute]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center px-4">
        <p className="text-sm text-[#475569]">กำลังตรวจสอบสถานะการเข้าสู่ระบบ...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginView />;
  }

  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#0f172a]">
      <header className="bg-white border-b border-[#e2e8f0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#library"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('library');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-[#0f172a] whitespace-nowrap shrink-0"
          >
            ClipSave Student
          </a>

          <nav className="flex items-center gap-6 text-sm font-medium">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'profile'
                  ? 'text-[#1d4ed8] border-[#1d4ed8] font-semibold'
                  : 'text-[#475569] border-transparent hover:text-[#0f172a]'
              }`}
            >
              ข้อมูลนักศึกษา
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('library')}
              className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'library'
                  ? 'text-[#1d4ed8] border-[#1d4ed8] font-semibold'
                  : 'text-[#475569] border-transparent hover:text-[#0f172a]'
              }`}
            >
              คลังวิดีโอ
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={signOutUser}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#0f172a] bg-[#f8fafc] hover:bg-[#f1f5f9] border border-[#cbd5e1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              ออกจากระบบ
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-8">
        {activeTab === 'profile' ? (
          <StudentProfileView
            onContinueToLibrary={() => setActiveTab('library')}
          />
        ) : (
          <VideoLibraryView />
        )}
      </main>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <AppShell />
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
