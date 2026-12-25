const API_BASE = (
  import.meta.env.VITE_API_BASE_URL || (import.meta.env.DEV ? '/api' : '')
).replace(/\/$/, '');

const TOKEN_KEY = 'neutrilin_token';
const USER_KEY = 'neutrilin_user';
let memorySession = null;

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function removeStorage(key) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Browser privacy settings can disable storage; in-memory app use still works.
  }
}

export class ApiError extends Error {
  constructor(message, { status = 0, code = 'API_ERROR', details = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

function publicErrorMessage(message, status) {
  const text = String(message || 'Something went wrong. Please try again.');
  if (/gemini|google.?genai|neutrilin ai|usda|api key|api server|database server|postgres|prisma|not configured/i.test(text)) {
    if (/usda/i.test(text)) return 'Food search isn’t available right now. Try a meal estimate or enter calories yourself.';
    if (/suggestion/i.test(text)) return 'Daily ideas aren’t available right now. Your meals and nutrition notes are still here.';
    if (/gemini|google.?genai|neutrilin ai|meal analysis|meal estimate|not configured/i.test(text)) return 'Meal estimates aren’t available right now. You can still search food references or enter calories yourself.';
    if (/api key/i.test(text)) return 'That feature isn’t available right now. Please try another way to add your meal.';
    return 'Neutrilin can’t connect right now. Please try again in a moment.';
  }
  if (/request failed \(\d+\)/i.test(text)) return 'That didn’t work just now. Please try again.';
  if (status >= 500) return 'Neutrilin ran into a problem. Please try again in a moment.';
  return text;
}

export function getStoredSession() {
  const token = readStorage(TOKEN_KEY) || memorySession?.token || null;
  if (!token) return { token: null, user: null };
  try {
    const rawUser = readStorage(USER_KEY);
    return { token, user: rawUser ? JSON.parse(rawUser) : memorySession?.user || null };
  } catch {
    return { token, user: memorySession?.user || null };
  }
}

export function setStoredSession({ token, user }) {
  memorySession = { token: token || memorySession?.token || null, user: user || memorySession?.user || null };
  if (token) writeStorage(TOKEN_KEY, token);
  if (user) writeStorage(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession() {
  memorySession = null;
  removeStorage(TOKEN_KEY);
  removeStorage(USER_KEY);
}

export async function api(path, options = {}) {
  const token = readStorage(TOKEN_KEY) || memorySession?.token;
  const { timeoutMs = 45000, signal: callerSignal, ...fetchOptions } = options;
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  let response;
  const controller = new AbortController();
  const abortFromCaller = () => controller.abort(callerSignal?.reason);
  if (callerSignal?.aborted) abortFromCaller();
  else callerSignal?.addEventListener('abort', abortFromCaller, { once: true });
  const timeout = timeoutMs > 0 ? window.setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...fetchOptions, headers, signal: controller.signal });
  } catch (error) {
    if (controller.signal.aborted && (!callerSignal?.aborted || controller.signal.reason?.name === 'TimeoutError')) {
      throw new ApiError('This request took too long. Please try again.', { status: 0, code: 'REQUEST_TIMEOUT' });
    }
    if (callerSignal?.aborted) throw error;
    throw new ApiError(
      'Neutrilin can’t connect right now. Please check your connection and try again.',
      { status: 0, code: 'NETWORK_ERROR' },
    );
  } finally {
    if (timeout !== null) window.clearTimeout(timeout);
    callerSignal?.removeEventListener('abort', abortFromCaller);
  }

  let data = null;
  if (response.status !== 204) {
    try {
      data = await response.json();
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    if (response.status === 401 && token) {
      clearStoredSession();
      window.dispatchEvent(new CustomEvent('neutrilin:session-expired'));
    }
    throw new ApiError(publicErrorMessage(data?.error || `Request failed (${response.status})`, response.status), {
      status: response.status,
      code: data?.code || 'HTTP_ERROR',
      details: data?.details || null,
    });
  }

  return data;
}

export { API_BASE };
