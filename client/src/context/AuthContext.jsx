import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { authApi, notificationApi } from '../services/api';

const AuthContext = createContext(null);

const ADMIN_TOKEN_KEY = 'campuscare_admin_token';
const ADMIN_USER_KEY = 'campuscare_admin_user';

const LEGACY_STUDENT_STORAGE_KEYS = [
  'campuscare_token',
  'campuscare_user',
  'campuscare_student_token',
  'campuscare_student_user',
  'campuscare_saved_email',
  'campuscare_saved_accounts',
];

function clearLegacyStudentStorage() {
  for (const key of LEGACY_STUDENT_STORAGE_KEYS) {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch {
      // ignore storage access errors
    }
  }
}

function readAdminJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const location = useLocation();
  const isAdminRoute = location.pathname.startsWith('/admin');

  const [studentUser, setStudentUser] = useState(null);
  const [adminUser, setAdminUser] = useState(() => readAdminJson(ADMIN_USER_KEY));
  const [loading, setLoading] = useState(true);
  const [unreadCount, setUnreadCount] = useState(0);

  const user = isAdminRoute ? adminUser : studentUser;

  const refreshUnreadCount = useCallback(async () => {
    const onAdmin = window.location.pathname.startsWith('/admin');
    if (onAdmin && !localStorage.getItem(ADMIN_TOKEN_KEY)) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await notificationApi.getAll();
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // ignore unauthenticated or transient errors
    }
  }, []);

  const loadSessions = useCallback(async () => {
    // Clear any previously saved student credentials/tokens from localStorage & sessionStorage
    clearLegacyStudentStorage();

    const verifyStudentCookieSession = async () => {
      try {
        const data = await authApi.meStudent();
        if (data.user && data.user.role !== 'admin') {
          setStudentUser(data.user);
        } else {
          setStudentUser(null);
        }
      } catch {
        setStudentUser(null);
      }
    };

    const verifyAdminSession = async () => {
      const aToken = localStorage.getItem(ADMIN_TOKEN_KEY);
      if (!aToken) {
        setAdminUser(null);
        return;
      }
      try {
        const data = await authApi.me(aToken);
        if (data.user?.role !== 'admin') {
          throw Object.assign(new Error('Invalid admin role'), { status: 403 });
        }
        setAdminUser(data.user);
        localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(data.user));
      } catch (err) {
        if (err.status === 401 || err.status === 403) {
          localStorage.removeItem(ADMIN_TOKEN_KEY);
          localStorage.removeItem(ADMIN_USER_KEY);
          setAdminUser(null);
        }
      }
    };

    await Promise.all([verifyStudentCookieSession(), verifyAdminSession()]);
    await refreshUnreadCount();
    setLoading(false);
  }, [refreshUnreadCount]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  const login = async (email, password, rememberMe = false) => {
    clearLegacyStudentStorage();
    const data = await authApi.login({ email, password, rememberMe: Boolean(rememberMe) });
    setStudentUser(data.user);
    await refreshUnreadCount();
    return data.user;
  };

  const adminLogin = async (identifier, password, rememberMe = true) => {
    const data = await authApi.adminLogin({
      identifier,
      email: identifier,
      password,
      rememberMe,
    });
    localStorage.setItem(ADMIN_TOKEN_KEY, data.token);
    localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(data.user));
    setAdminUser(data.user);
    await refreshUnreadCount();
    return data.user;
  };

  const register = async (payload) => {
    clearLegacyStudentStorage();
    const data = await authApi.register(payload);
    if (data.requiresEmailVerification || !data.token) {
      return data;
    }
    setStudentUser(data.user);
    await refreshUnreadCount();
    return data;
  };

  const logout = async (scope) => {
    const target = scope || (window.location.pathname.startsWith('/admin') ? 'admin' : 'student');
    if (target === 'admin') {
      localStorage.removeItem(ADMIN_TOKEN_KEY);
      localStorage.removeItem(ADMIN_USER_KEY);
      setAdminUser(null);
    } else {
      try {
        await authApi.logout();
      } catch {
        // ignore network error on logout
      }
      clearLegacyStudentStorage();
      sessionStorage.removeItem('campuscare_portal_visited');
      setStudentUser(null);
    }
    setUnreadCount(0);
  };

  const updateUserState = (updatedUser) => {
    if (updatedUser?.role === 'admin') {
      setAdminUser(updatedUser);
      localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(updatedUser));
    } else {
      setStudentUser(updatedUser);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        studentUser,
        adminUser,
        loading,
        unreadCount,
        setUnreadCount,
        refreshUnreadCount,
        login,
        adminLogin,
        register,
        logout,
        updateUserState,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
