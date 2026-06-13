import { create } from 'zustand';

const useStore = create((set) => ({
  // Navigation
  screen: 'dashboard',

  // Agent state
  running: false,
  pace: 6,
  runMode: 'paced',

  // Data
  jobs: [],
  activity: [],
  settings: {},

  // API status
  apiStatus: {
    connected: false,
    model: 'Claude Sonnet 4.6',
    todaySpend: 0,
  },

  // Notifications
  notifications: [],
  notifOpen: false,

  // Modals
  modalJob: null,
  detailJob: null,
  apiModal: null,

  // Onboarding
  showOnboarding: false,

  // Browser screenshot
  browserScreenshot: null,

  // ── Actions ──────────────────────────────────────────────

  setScreen: (screen) => set({ screen }),

  setRunning: (running) => set({ running }),

  setPace: (pace) => set({ pace }),

  setRunMode: (runMode) => set({ runMode }),

  setJobs: (jobs) => set({ jobs }),

  addActivity: (item) =>
    set((state) => ({
      activity: [item, ...state.activity].slice(0, 50),
    })),

  setActivity: (activity) => set({ activity }),

  setSettings: (settings) => set({ settings }),

  setApiStatus: (apiStatus) => set({ apiStatus }),

  addNotification: (notif) =>
    set((state) => ({
      notifications: [notif, ...state.notifications].slice(0, 100),
    })),

  openJob: (job) => set({ modalJob: job }),

  closeJob: () => set({ modalJob: null }),

  openDetail: (job) => set({ detailJob: job }),

  closeDetail: () => set({ detailJob: null }),

  openApiModal: (kind) => set({ apiModal: kind }),

  closeApiModal: () => set({ apiModal: null }),

  toggleNotif: () => set((state) => ({ notifOpen: !state.notifOpen })),

  setShowOnboarding: (showOnboarding) => set({ showOnboarding }),

  setBrowserScreenshot: (browserScreenshot) => set({ browserScreenshot }),
}));

export default useStore;
