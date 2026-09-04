const BASE_URL = import.meta.env.VITE_API_URL || '/api'; // Configured with Vite dev proxy to backend port 5000

let accessToken = null;
let refreshPromise = null;
let logoutCallback = null;

export const setAccessToken = (token) => {
  accessToken = token;
};

export const getAccessToken = () => accessToken;

export const setLogoutCallback = (cb) => {
  logoutCallback = cb;
};

/**
 * Handle API token refresh
 */
const performTokenRefresh = async () => {
  try {
    const response = await fetch(`${BASE_URL}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
    });

    if (!response.ok) {
      throw new Error('Refresh token invalid or expired');
    }

    const data = await response.json();
    setAccessToken(data.accessToken);
    return data.accessToken;
  } catch (error) {
    setAccessToken(null);
    if (logoutCallback) {
      logoutCallback();
    }
    throw error;
  }
};

/**
 * Custom fetch wrapper with authorization headers and automatic token refresh retry logic.
 */
export const apiFetch = async (endpoint, options = {}) => {
  const url = endpoint.startsWith('http') ? endpoint : `${BASE_URL}${endpoint}`;
  
  // Set default headers
  const headers = {
    ...options.headers,
  };

  // Skip JSON Content-Type if it is a FormData instance (e.g. for uploads)
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = headers['Content-Type'] || 'application/json';
  }

  // Attach access token if present
  if (accessToken) {
    headers['Authorization'] = `Bearer ${accessToken}`;
  }

  const fetchOptions = {
    ...options,
    headers,
    credentials: 'include',
  };

  let response = await fetch(url, fetchOptions);

  // If unauthorized due to token expiration, try refreshing
  if (response.status === 401) {
    const clone = response.clone();
    try {
      const errorData = await clone.json();
      if (errorData.error === 'TokenExpired') {
        // Debounce simultaneous refresh requests
        if (!refreshPromise) {
          refreshPromise = performTokenRefresh().finally(() => {
            refreshPromise = null;
          });
        }
        
        const newToken = await refreshPromise;
        
        // Retry the original request with the new token
        fetchOptions.headers['Authorization'] = `Bearer ${newToken}`;
        response = await fetch(url, fetchOptions);
      }
    } catch {
      // JSON parsing or refresh failed, pass through original response
    }
  }

  return response;
};
