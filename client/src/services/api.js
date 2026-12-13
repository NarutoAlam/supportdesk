import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api';

const readCookie = (name) => {
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.split('=')[1]) : '';
};

export const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

let cachedCsrfToken = '';
let csrfPromise = null;

export const setCachedCsrfToken = (token) => {
  if (token) cachedCsrfToken = token;
};

export const ensureCsrfToken = async (force = false) => {
  const fromCookie = readCookie('XSRF-TOKEN');
  if (fromCookie && !force) {
    cachedCsrfToken = fromCookie;
    return fromCookie;
  }
  if (cachedCsrfToken && !force) {
    return cachedCsrfToken;
  }
  if (!csrfPromise || force) {
    csrfPromise = api
      .get('/auth/csrf-token')
      .then((res) => {
        const token = res.data?.data?.csrfToken || readCookie('XSRF-TOKEN') || '';
        if (token) cachedCsrfToken = token;
        return token;
      })
      .finally(() => {
        csrfPromise = null;
      });
  }
  return csrfPromise;
};

api.interceptors.request.use(async (config) => {
  const method = (config.method || 'get').toLowerCase();
  if (['post', 'put', 'patch', 'delete'].includes(method)) {
    const token = await ensureCsrfToken();
    if (token) {
      config.headers['X-CSRF-Token'] = token;
    }
  }
  return config;
});

let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

api.interceptors.response.use(
  (response) => {
    const csrfFromBody = response?.data?.data?.csrfToken;
    if (csrfFromBody) {
      cachedCsrfToken = csrfFromBody;
    }
    return response;
  },
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const isAuthCheck =
      url.includes('/auth/me') ||
      url.includes('/auth/login') ||
      url.includes('/auth/register');

    if (status === 401 && !isAuthCheck && typeof unauthorizedHandler === 'function') {
      unauthorizedHandler();
    }
    return Promise.reject(error);
  }
);
