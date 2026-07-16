import React, { createContext, useState, useEffect, useContext } from 'react';
import { apiFetch, setAccessToken, setLogoutCallback } from '../utils/api.js';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Sync logout from API interceptor
  const handleForceLogout = () => {
    setUser(null);
    setAccessToken(null);
    setLoading(false);
  };

  useEffect(() => {
    setLogoutCallback(handleForceLogout);
    
    // Attempt silent refresh on initial app load
    const initializeAuth = async () => {
      try {
        const refreshResponse = await fetch('/api/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
        });

        if (refreshResponse.ok) {
          const data = await refreshResponse.json();
          setAccessToken(data.accessToken);

          // Get user details
          const meResponse = await fetch('/api/auth/me', {
            headers: {
              'Authorization': `Bearer ${data.accessToken}`,
              'Content-Type': 'application/json',
            },
            credentials: 'include',
          });

          if (meResponse.ok) {
            const meData = await meResponse.json();
            setUser(meData.data);
          }
        }
      } catch (err) {
        console.error('Silent login initialization failed:', err);
      } finally {
        setLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const login = async (email, password) => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Login failed');
      }

      setAccessToken(data.accessToken);
      setUser(data.user);
      return data.user;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (username, email, password, role) => {
    setError(null);
    setLoading(true);
    try {
      const res = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ username, email, password, role }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      setAccessToken(data.accessToken);
      setUser(data.user);
      return data.user;
    } catch (err) {
      setError(err.message);
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch (err) {
      console.error('Logout API request failed:', err);
    } finally {
      setUser(null);
      setAccessToken(null);
      setLoading(false);
    }
  };

  const fetchProfile = async () => {
    try {
      const res = await apiFetch('/auth/me');
      const data = await res.json();
      if (res.ok) {
        setUser(data.data);
      }
    } catch (err) {
      console.error('Failed to sync profile:', err);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        error,
        login,
        register,
        logout,
        fetchProfile,
        setError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
