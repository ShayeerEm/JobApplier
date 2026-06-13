import { useEffect, useRef, useState } from 'react';
import useStore from './store/index.js';
import { createWebSocket } from './api/ws.js';
import { getSettings, getAgentStatus, getActivity, getJobs } from './api/client.js';

import { CadTitleBar, CadSidebar } from './components/shell.jsx';
import { CadNotifPanel } from './components/notif-panel.jsx';
import { CadOnboarding } from './components/onboarding.jsx';
import { CadFitModal, CadApiUsageModal, CadApiErrorModal, CadAppDetail } from './components/modals.jsx';

import Dashboard    from './screens/Dashboard.jsx';
import Automatic    from './screens/Automatic.jsx';
import CadManual    from './screens/Manual.jsx';
import Resume       from './screens/Resume.jsx';
import CadCover     from './screens/Cover.jsx';
import CadHistory   from './screens/History.jsx';
import CadAnalytics from './screens/Analytics.jsx';
import CadBrowserView from './screens/BrowserView.jsx';
import CadSettings  from './screens/Settings.jsx';

// ── Theme bootstrap (runs once before first render) ───────────────────────
(function initTheme() {
  const root = document.documentElement;
  const dark  = localStorage.getItem('cad-dark');
  const theme = localStorage.getItem('cad-theme') || 'evergreen';
  const font  = localStorage.getItem('cad-font')  || 'inter';
  if (dark !== null) root.setAttribute('data-mode',  dark === '1' ? 'dark' : 'light');
  root.setAttribute('data-theme', theme);
  root.setAttribute('data-font',  font);
})();

// ── Screen router ─────────────────────────────────────────────────────────
function ScreenRouter({ screen, resumeLayout }) {
  switch (screen) {
    case 'dashboard':   return <Dashboard />;
    case 'automatic':   return <Automatic />;
    case 'manual':      return <CadManual />;
    case 'resume':      return <Resume resumeLayout={resumeLayout} />;
    case 'cover':       return <CadCover />;
    case 'history':     return <CadHistory />;
    case 'analytics':   return <CadAnalytics />;
    case 'livebrowser': return <CadBrowserView />;
    case 'settings':    return <CadSettings />;
    default:            return <Dashboard />;
  }
}

// ── Badge counts for sidebar ──────────────────────────────────────────────
function useSidebarCounts(jobs) {
  const flagged  = jobs.filter((j) => j.status === 'needs-decision').length;
  const queued   = jobs.filter((j) => j.status === 'queued').length;
  const applied  = jobs.filter((j) => j.status === 'applied').length;
  return {
    automatic:   flagged > 0 ? flagged : undefined,
    history:     applied > 0 ? applied : undefined,
  };
}

// ── Main App ──────────────────────────────────────────────────────────────
export default function App() {
  const {
    screen, setScreen,
    running, setRunning, setPace, setRunMode,
    jobs, setJobs,
    activity, addActivity, setActivity,
    settings, setSettings,
    apiStatus, setApiStatus,
    notifications,
    notifOpen, toggleNotif, addNotification,
    modalJob, closeJob,
    detailJob, closeDetail,
    apiModal, closeApiModal,
    showOnboarding, setShowOnboarding,
    setBrowserScreenshot,
  } = useStore();

  const wsRef = useRef(null);
  const counts = useSidebarCounts(jobs);

  // ── Theme ──────────────────────────────────────────────────────────────
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem('cad-dark') === '1' ? 'dark' : 'light');
  const [themeAccent, setThemeAccent] = useState(() => localStorage.getItem('cad-theme') || 'evergreen');
  const [themeFont, setThemeFont] = useState(() => localStorage.getItem('cad-font') || 'grotesk');
  const [resumeLayout, setResumeLayout] = useState(() => localStorage.getItem('cad-resume-layout') || 'sidebyside');

  // Keep DOM attrs in sync with state (Settings screen also mutates these directly)
  useEffect(() => {
    const handler = () => {
      const dm = localStorage.getItem('cad-dark');
      const th = localStorage.getItem('cad-theme');
      const fn = localStorage.getItem('cad-font');
      const rl = localStorage.getItem('cad-resume-layout');
      if (dm !== null) setThemeMode(dm === '1' ? 'dark' : 'light');
      if (th) setThemeAccent(th);
      if (fn) setThemeFont(fn);
      if (rl) setResumeLayout(rl);
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }, []);

  // ── WebSocket ──────────────────────────────────────────────────────────
  useEffect(() => {
    const ws = createWebSocket();
    wsRef.current = ws;

    const unsub = ws.subscribe((msg) => {
      if (msg.type === 'status') {
        const d = msg.data || {};
        setRunning(!!d.running);
        if (d.pace != null) setPace(d.pace);
        if (d.mode)         setRunMode(d.mode);
      } else if (msg.type === 'activity') {
        const d = msg.data || {};
        addActivity({ kind: d.kind, message: d.message, timestamp: d.timestamp || new Date().toISOString(), jobId: d.job_id });
        addNotification({ kind: d.kind, message: d.message, timestamp: d.timestamp || new Date().toISOString() });
        // Refresh jobs list on key events
        if (['applied', 'skipped', 'flagged', 'queued'].includes(d.kind)) {
          getJobs().then(setJobs).catch(() => {});
        }
      } else if (msg.type === 'screenshot') {
        const shot = msg.data?.screenshot;
        if (shot) setBrowserScreenshot(shot);
      }
    });

    return () => {
      unsub();
      ws.disconnect();
      wsRef.current = null;
    };
  }, []);

  // ── Initial data fetch ─────────────────────────────────────────────────
  useEffect(() => {
    getSettings().then((s) => {
      setSettings(s || {});
      if (s?.api_key) {
        setApiStatus({ connected: true, model: s.model || 'Claude Sonnet 4.6', todaySpend: 0 });
      } else {
        setShowOnboarding(true);
      }
    }).catch(() => {
      setShowOnboarding(true);
    });

    getAgentStatus().then((s) => {
      if (s) {
        setRunning(!!s.running);
        if (s.pace != null) setPace(s.pace);
      }
    }).catch(() => {});

    getActivity().then((list) => {
      if (Array.isArray(list)) setActivity(list);
    }).catch(() => {});
  }, []);

  // ── Poll agent status every 5s ─────────────────────────────────────────
  useEffect(() => {
    const poll = () => {
      getAgentStatus().then((s) => {
        if (!s) return;
        setRunning(!!s.running);
        if (s.pace != null) setPace(s.pace);
        setApiStatus({
          connected: true,
          model: s.model || 'Claude Sonnet 4.6',
          todaySpend: s.today_spend ?? 0,
        });
      }).catch(() => {
        setApiStatus({ connected: false, model: 'Claude Sonnet 4.6', todaySpend: 0 });
      });
    };
    const id = setInterval(poll, 5000);
    return () => clearInterval(id);
  }, []);

  const userName     = settings?.user_name || 'User';
  const userInitials = userName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'U';
  const unreadCount  = notifications.filter((n) => n.unread && !n.read).length;

  return (
    <div
      id="cad-window"
      data-mode={themeMode}
      data-theme={themeAccent}
      data-font={themeFont}
      style={{ display: 'flex', flexDirection: 'column', height: '100vh', overflow: 'hidden', background: 'var(--canvas)', color: 'var(--ink)', fontFamily: 'var(--font-ui)' }}
    >
      {/* Title bar */}
      <CadTitleBar
        running={running}
        notifUnread={unreadCount}
        onNotif={toggleNotif}
        onOnboarding={() => setShowOnboarding(true)}
      />

      {/* Body */}
      <div style={{ flex: 1, display: 'flex', overflow: 'hidden' }}>
        <CadSidebar
          screen={screen}
          setScreen={setScreen}
          running={running}
          counts={counts}
          apiStatus={apiStatus}
          userName={userName}
          userInitials={userInitials}
          onApiClick={() => useStore.getState().openApiModal('usage')}
        />

        {/* Main content area */}
        <div
          id="cad-main"
          className="cad-scroll"
        >
          <ScreenRouter screen={screen} resumeLayout={resumeLayout} />
        </div>
      </div>

      {/* Notification panel (always mounted, slides in/out) */}
      <CadNotifPanel
        open={notifOpen}
        onClose={toggleNotif}
      />

      {/* Modals */}
      {modalJob && (
        <CadFitModal
          job={modalJob}
          onClose={closeJob}
        />
      )}

      {detailJob && (
        <CadAppDetail
          job={detailJob}
          onClose={closeDetail}
        />
      )}

      {apiModal === 'usage' && (
        <CadApiUsageModal
          onClose={closeApiModal}
          onPreviewError={() => {
            closeApiModal();
            useStore.getState().openApiModal('error');
          }}
        />
      )}

      {apiModal === 'error' && (
        <CadApiErrorModal onClose={closeApiModal} />
      )}

      {/* Onboarding wizard */}
      {showOnboarding && (
        <CadOnboarding onFinish={() => setShowOnboarding(false)} />
      )}
    </div>
  );
}
