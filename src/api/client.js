import axios from 'axios';

const client = axios.create({
  baseURL: 'http://localhost:8765/api',
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor
client.interceptors.request.use(
  (config) => config,
  (error) => Promise.reject(error)
);

// Response interceptor for error handling
client.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;
      const message = data?.detail || data?.message || `HTTP ${status}`;
      return Promise.reject(new Error(message));
    } else if (error.request) {
      return Promise.reject(new Error('Backend not reachable — is the server running?'));
    }
    return Promise.reject(error);
  }
);

// ── Job endpoints ──────────────────────────────────────────

export const getJobs = (params) => client.get('/jobs', { params });

export const getJob = (id) => client.get(`/jobs/${id}`);

export const addManualJob = (url) => client.post('/jobs/manual', { url });

// ── Agent endpoints ────────────────────────────────────────

export const startAgent = () => client.post('/agent/start');

export const pauseAgent = () => client.post('/agent/pause');

export const resumeAgent = () => client.post('/agent/resume');

export const getAgentStatus = () => client.get('/agent/status');

export const decideFlagged = (jobId, decision) =>
  client.post(`/agent/decide/${jobId}`, { decision });

// ── Activity endpoint ──────────────────────────────────────

export const getActivity = () => client.get('/activity');

// ── Settings endpoints ─────────────────────────────────────

export const getSettings = () => client.get('/settings');

export const updateSettings = (data) => client.put('/settings', data);

export const testApiKey = (key) => client.post('/settings/test-api', { key });

// ── Resume endpoints ───────────────────────────────────────

export const getResumes = () => client.get('/resumes');

export const uploadResume = (file) => {
  const form = new FormData();
  form.append('file', file);
  return client.post('/resumes/upload', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
};

// ── Cover endpoints ────────────────────────────────────────

export const getCovers = () => client.get('/covers');

// ── Browser endpoint ───────────────────────────────────────

export const getBrowserScreenshot = () => client.get('/browser/screenshot');

export default client;
