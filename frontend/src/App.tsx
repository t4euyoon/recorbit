import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, type Streamer } from './services/api';
import {
  LayoutDashboard, Settings as SettingsIcon,
  Video,
  ExternalLink, LogOut, Globe,
  Activity, Users, PlayCircle, Library
} from 'lucide-react';
import { SettingsView } from './views/SettingsView';
import { LogViewer } from './components/records/LogViewer';
import { LoginView } from './views/LoginView';
import { DashboardView } from './views/DashboardView';
import { StreamersView } from './views/StreamersView';
import { BrowserRouter, Routes, Route, Navigate, NavLink, useLocation } from 'react-router-dom';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { useSSE } from './hooks/useSSE';



export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function ProtectedRoute({ isAuthenticated, children }: { isAuthenticated: boolean; children: React.ReactNode }) {
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}

function MainLayout() {
  const { t, i18n } = useTranslation();
  const [selectedStreamer, setSelectedStreamer] = useState<Streamer | null>(null);

  // Single Unified SSE Connection Hook
  const recentLog = useSSE(selectedStreamer?.ID?.toString());



  const { data: streamers } = useQuery({
    queryKey: ['streamers'],
    queryFn: api.getStreamers,
  });

  const totalStreamers = streamers?.length || 0;
  const activeStreamers = streamers?.filter(s => s.IsActive).length || 0;
  const recordingStreamers = streamers?.filter(s => s.isRecording).length || 0;
  const totalPlatforms = new Set(streamers?.map(s => s.Platform)).size;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-200 selection:bg-chzzk/30 flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-40 bg-zinc-950/80 backdrop-blur-md border-b border-zinc-900 px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center">

          {/* Left: Branding & Status */}
          <div className="flex-1 flex justify-start items-center gap-3">
            <div className="bg-zinc-900/50 p-1 rounded-xl shadow-lg shadow-chzzk/5 shrink-0">
              <img src="/recorbit.svg" alt="Recorbit" className="w-10 h-10 drop-shadow-[0_0_8px_rgba(0,255,163,0.2)]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-tight leading-none mb-1">Recorbit</h1>
              <div className="flex items-center gap-3">
                {/* Server Status */}
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse shrink-0" />
                  <span className="text-[10px] font-medium text-zinc-400 uppercase tracking-widest font-sans leading-none">{t('common.server_active', 'Server Active')}</span>
                </div>
                <div className="w-px h-3 bg-zinc-800 shrink-0"></div>

                {/* Global Metrics */}
                <div className="flex items-center gap-4 text-xs font-medium text-zinc-500">
                  <div className="group relative flex items-center gap-1.5">
                    <Library className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="text-zinc-300 font-mono tracking-tight">{totalPlatforms}</span>
                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2 py-1 text-[10px] font-semibold text-white bg-zinc-800 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                      {t('dashboard.total_platforms', 'Registered Platforms')}
                    </div>
                  </div>
                  <div className="group relative flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-zinc-400" />
                    <span className="text-zinc-300 font-mono tracking-tight">{totalStreamers}</span>
                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2 py-1 text-[10px] font-semibold text-white bg-zinc-800 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                      {t('dashboard.total_streamers', 'Total Streamers')}
                    </div>
                  </div>
                  <div className="group relative flex items-center gap-1.5">
                    <Activity className={`w-3.5 h-3.5 ${activeStreamers > 0 ? 'text-emerald-400' : 'text-zinc-600'}`} />
                    <span className={`font-mono tracking-tight ${activeStreamers > 0 ? 'text-emerald-400 font-bold' : 'text-zinc-500'}`}>{activeStreamers}</span>
                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2 py-1 text-[10px] font-semibold text-white bg-zinc-800 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                      {t('dashboard.active_streamers', 'Active Tasks')}
                    </div>
                  </div>
                  <div className="group relative flex items-center gap-1.5">
                    <PlayCircle className={`w-3.5 h-3.5 ${recordingStreamers > 0 ? 'text-red-400 animate-pulse' : 'text-zinc-600'}`} />
                    <span className={`font-mono tracking-tight ${recordingStreamers > 0 ? 'text-red-400 font-bold' : 'text-zinc-500'}`}>
                      {recordingStreamers}
                    </span>
                    <div className="absolute top-full left-1/2 -translate-x-1/2 mt-1.5 px-2 py-1 text-[10px] font-semibold text-white bg-zinc-800 rounded shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-50">
                      {t('dashboard.recording_streamers', 'Recording Now')}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Center: Navigation */}
          <nav className="flex-none flex bg-zinc-900/50 p-1 rounded-xl border border-zinc-800/50">
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              {t('dashboard.title', 'Dashboard')}
            </NavLink>
            <NavLink
              to="/streamers"
              className={({ isActive }) => `flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                }`}
            >
              <Video className="w-4 h-4" />
              {t('dashboard.streamers', 'Streamers')}
            </NavLink>
            <NavLink
              to="/settings"
              className={({ isActive }) => `flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${isActive ? 'bg-zinc-800 text-white shadow-sm' : 'text-zinc-500 hover:text-zinc-300'
                }`}
            >
              <SettingsIcon className="w-4 h-4" />
              {t('settings.title')}
            </NavLink>
          </nav>

          {/* Right: Utilities */}
          <div className="flex-1 flex justify-end items-center gap-1">
            {/* Language Switch */}
            <button
              onClick={() => i18n.changeLanguage(i18n.language.startsWith('ko') ? 'en' : 'ko')}
              className="h-10 min-w-10 px-3 flex items-center justify-center gap-1.5 rounded-lg bg-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors"
              title={i18n.language.startsWith('ko') ? 'Switch to English' : '한국어로 변경'}
            >
              <Globe className="w-5 h-5" strokeWidth={1.5} />
              <span className="text-sm font-medium tracking-wide">
                {i18n.language.startsWith('ko') ? 'KO' : 'EN'}
              </span>
            </button>

            {/* GitHub Link */}
            <a
              href="https://github.com/t4euyoon/recorbit"
              target="_blank"
              rel="noreferrer"
              className="h-10 min-w-10 px-3 flex items-center justify-center rounded-lg bg-transparent text-zinc-400 hover:text-zinc-200 hover:bg-white/10 transition-colors"
              title="GitHub Repository"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 fill-current" stroke="none">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </a>

            {/* Logout Button */}
            <button
              onClick={() => api.logout()}
              className="h-10 min-w-10 px-3 flex items-center justify-center rounded-lg bg-transparent text-zinc-400 hover:text-red-400 hover:bg-red-500/10 transition-colors group"
              title={t('common.logout') || 'Logout'}
            >
              <LogOut className="w-5 h-5 group-hover:rotate-12 transition-transform" strokeWidth={1.5} />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full p-6 pb-20">
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<DashboardView onViewLogs={setSelectedStreamer} />} />
          <Route path="/streamers" element={<StreamersView onViewLogs={setSelectedStreamer} />} />
          <Route path="/settings" element={
            <div className="w-full animate-in fade-in slide-in-from-bottom-2 duration-500">
              <div className="mb-8">
                <h1 className="text-2xl font-bold text-white mb-1">{t('settings.title')}</h1>
                <p className="text-zinc-400 text-sm">{t('settings.desc')}</p>
              </div>
              <SettingsView />
            </div>
          } />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-900 py-8 px-6 text-center">
        <div className="max-w-7xl mx-auto flex flex-col items-center gap-4">
          <p className="text-zinc-500 text-xs">
            {t('footer.copyright')}
          </p>
          <div className="flex items-center gap-6">
            <a href="https://github.com/t4euyoon/recorbit" target="_blank" rel="noopener noreferrer" className="text-zinc-600 hover:text-white text-xs flex items-center gap-1 transition-colors">
              GitHub
              <svg viewBox="0 0 24 24" className="w-3 h-3 fill-current" stroke="none">
                <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
              </svg>
            </a>
          </div>
        </div>
      </footer>

      {/* Log Modal overlay */}
      {selectedStreamer && (
        <LogViewer streamer={selectedStreamer} onClose={() => setSelectedStreamer(null)} newLog={recentLog} />
      )}
    </div>
  );
}

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  useEffect(() => {
    const checkAuth = async () => {
      try {
        await api.verifyAuth();
        setIsAuthenticated(true);
      } catch {
        setIsAuthenticated(false);
      }
    };

    checkAuth();

    const handleAuth = () => setIsAuthenticated(false);
    const handleLogin = () => setIsAuthenticated(true);

    window.addEventListener('auth_required', handleAuth);
    window.addEventListener('login_success', handleLogin);
    // login sets state inside itself, but to cleanly trigger re-render on success it can emit login_success,
    // though the best path is react-router redirects. If App unmounts/remounts the state resets.

    return () => {
      window.removeEventListener('auth_required', handleAuth);
      window.removeEventListener('login_success', handleLogin);
    };
  }, []);

  if (isAuthenticated === null) {
    return <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-zinc-500 font-mono tracking-widest text-sm animate-pulse">LOADING...</div>;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={
          isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginView />
        } />
        <Route path="/*" element={
          <ProtectedRoute isAuthenticated={isAuthenticated}>
            <MainLayout />
          </ProtectedRoute>
        } />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
