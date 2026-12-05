import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import axios from 'axios';
import API_URL from '../config/api';

const StudentAuthContext = createContext(null);
const TOKEN_STORAGE_KEY = 'innovoice_student_jwt_token';
const USER_STORAGE_KEY = 'innovoice_student_profile';

const parseTimeMs = (value) => {
  if (!value) return 0;
  const ms = new Date(value).getTime();
  return Number.isNaN(ms) ? 0 : ms;
};

const getReportAdminStatusUpdatedMs = (report) => {
  if (!report) return 0;

  if (report.lastStatusUpdatedAt) {
    return parseTimeMs(report.lastStatusUpdatedAt);
  }

  let latestMs = 0;

  if (Array.isArray(report.statusHistory)) {
    for (const entry of report.statusHistory) {
      if (!entry) continue;
      if (entry.status === 'submitted' && !entry.changedBy) continue;
      const ms = parseTimeMs(entry.changedAt);
      if (ms > latestMs) latestMs = ms;
    }
  }

  if (report.isDismissed && report.dismissedAt) {
    const dismissedMs = parseTimeMs(report.dismissedAt);
    if (dismissedMs > latestMs) latestMs = dismissedMs;
  }

  if (latestMs === 0 && report.status && report.status !== 'submitted') {
    latestMs = parseTimeMs(report.updatedAt || report.createdAt);
  }

  return latestMs;
};

const getLatestAdminStatusUpdateMs = (reports = []) => {
  let latestMs = 0;
  for (const r of reports) {
    const ms = getReportAdminStatusUpdatedMs(r);
    if (ms > latestMs) latestMs = ms;
  }
  return latestMs;
};

export const StudentAuthProvider = ({ children }) => {
  // Initialize student from localStorage so state persists immediately across refreshes
  const [student, setStudent] = useState(() => {
    try {
      const cached = localStorage.getItem(USER_STORAGE_KEY);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });

  const [isLoading, setIsLoading] = useState(true);
  const [savedReports, setSavedReports] = useState([]);
  const [isReportsLoading, setIsReportsLoading] = useState(false);
  const [isMyReportsOpen, setIsMyReportsOpen] = useState(false);
  const [lastSeenReportActivityAt, setLastSeenReportActivityAt] = useState(() => {
    try {
      const cached = localStorage.getItem(USER_STORAGE_KEY);
      const parsed = cached ? JSON.parse(cached) : null;
      return parsed?.lastSeenReportActivityAt || null;
    } catch {
      return null;
    }
  });
  const activeStudentKeyRef = useRef(null);
  const lastVisibilityFetchRef = useRef(0);

  const studentIdentityKey = useMemo(() => {
    const id = student?.email || student?.id || student?._id;
    return id ? String(id).toLowerCase() : null;
  }, [student?.email, student?.id, student?._id]);

  // Helper to retrieve auth header
  const getAuthHeaders = useCallback(() => {
    try {
      const token = localStorage.getItem(TOKEN_STORAGE_KEY);
      return token ? { Authorization: `Bearer ${token}` } : {};
    } catch {
      return {};
    }
  }, []);

  // Sync persisted seen timestamp whenever the active student changes
  useEffect(() => {
    if (activeStudentKeyRef.current !== studentIdentityKey) {
      activeStudentKeyRef.current = studentIdentityKey;
      setLastSeenReportActivityAt(student?.lastSeenReportActivityAt || null);
      return;
    }

    if (student?.lastSeenReportActivityAt) {
      const incomingMs = parseTimeMs(student.lastSeenReportActivityAt);
      setLastSeenReportActivityAt((prev) => {
        const prevMs = parseTimeMs(prev);
        return incomingMs > prevMs ? student.lastSeenReportActivityAt : prev;
      });
    }
  }, [studentIdentityKey, student?.lastSeenReportActivityAt]);

  const latestStatusUpdateMs = useMemo(
    () => getLatestAdminStatusUpdateMs(savedReports),
    [savedReports]
  );

  const lastSeenMs = useMemo(
    () => parseTimeMs(lastSeenReportActivityAt),
    [lastSeenReportActivityAt]
  );

  const hasUnseenReportActivity = Boolean(
    student &&
      latestStatusUpdateMs > 0 &&
      latestStatusUpdateMs > lastSeenMs
  );

  const markReportsAsSeen = useCallback(async () => {
    if (!studentIdentityKey) return;

    const optimisticIso = latestStatusUpdateMs > 0
      ? new Date(latestStatusUpdateMs).toISOString()
      : new Date().toISOString();

    // Optimistically clear the badge immediately without waiting on network
    setLastSeenReportActivityAt((prev) => {
      const prevMs = parseTimeMs(prev);
      return parseTimeMs(optimisticIso) > prevMs ? optimisticIso : prev;
    });

    try {
      const res = await axios.post(
        `${API_URL}/api/student/reports/mark-seen`,
        {},
        {
          headers: getAuthHeaders(),
          withCredentials: true
        }
      );

      if (res.data?.success && res.data.lastSeenReportActivityAt) {
        const serverIso = res.data.lastSeenReportActivityAt;
        setLastSeenReportActivityAt((prev) => {
          const prevMs = parseTimeMs(prev);
          return parseTimeMs(serverIso) >= prevMs ? serverIso : prev;
        });
        setStudent((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, lastSeenReportActivityAt: serverIso };
          try {
            localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(updated));
          } catch {
            // ignore storage errors
          }
          return updated;
        });
      }
    } catch (err) {
      console.error('Failed to persist seen report status', err);
    }
  }, [studentIdentityKey, latestStatusUpdateMs, getAuthHeaders]);

  // Persist seen state whenever the student views My Saved Reports with unseen admin updates
  useEffect(() => {
    if (isMyReportsOpen && studentIdentityKey && latestStatusUpdateMs > lastSeenMs) {
      markReportsAsSeen();
    }
  }, [isMyReportsOpen, studentIdentityKey, latestStatusUpdateMs, lastSeenMs, markReportsAsSeen]);

  // Check auth session on mount or refresh
  const checkAuthStatus = useCallback(async () => {
    try {
      setIsLoading(true);
      const res = await axios.get(`${API_URL}/api/auth/student/me`, {
        headers: getAuthHeaders(),
        withCredentials: true
      });

      if (res.data?.success && res.data.student) {
        setStudent(res.data.student);
        try {
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.data.student));
        } catch (e) {}
      } else if (res.data?.success && res.data.student === null) {
        // Token was invalid or revoked on server
        setStudent(null);
        setLastSeenReportActivityAt(null);
        try {
          localStorage.removeItem(USER_STORAGE_KEY);
          localStorage.removeItem(TOKEN_STORAGE_KEY);
        } catch (e) {}
      }
    } catch (err) {
      // On network error, keep cached profile so offline/flicker doesn't kick user out
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    checkAuthStatus();
  }, [checkAuthStatus]);

  // Fetch reports when student is authenticated
  const fetchMyReports = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!studentIdentityKey && !token) {
      setSavedReports([]);
      return [];
    }

    try {
      setIsReportsLoading(true);
      const res = await axios.get(`${API_URL}/api/student/my-reports`, {
        headers: getAuthHeaders(),
        withCredentials: true
      });
      if (res.data?.success) {
        setSavedReports(res.data.data || []);
        if (res.data.lastSeenReportActivityAt !== undefined) {
          const serverSeenIso = res.data.lastSeenReportActivityAt;
          setLastSeenReportActivityAt((prev) => {
            const prevMs = parseTimeMs(prev);
            const serverMs = parseTimeMs(serverSeenIso);
            return serverMs > prevMs ? serverSeenIso : prev;
          });
        }
        return res.data.data;
      }
      return [];
    } catch (err) {
      console.error('Failed to fetch saved reports', err);
      return [];
    } finally {
      setIsReportsLoading(false);
    }
  }, [studentIdentityKey, getAuthHeaders]);

  useEffect(() => {
    if (studentIdentityKey) {
      fetchMyReports();
    } else {
      setSavedReports([]);
    }
  }, [studentIdentityKey, fetchMyReports]);

  // Refresh reports when student returns to the tab (throttled to 30s) so new admin status updates appear
  useEffect(() => {
    if (!studentIdentityKey) return undefined;

    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (now - lastVisibilityFetchRef.current < 30000) return;
      lastVisibilityFetchRef.current = now;
      fetchMyReports();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange);
  }, [student, fetchMyReports]);

  // Login with Google ID token (credential string) or OAuth access token ({ accessToken })
  const loginWithGoogle = async (authInput) => {
    try {
      const payload = typeof authInput === 'string'
        ? { credential: authInput }
        : {
            ...(authInput?.credential ? { credential: authInput.credential } : {}),
            ...(authInput?.accessToken ? { accessToken: authInput.accessToken } : {}),
          };

      const res = await axios.post(`${API_URL}/api/auth/student/google`,
        payload,
        { withCredentials: true }
      );

      if (res.data?.success && res.data.student) {
        setStudent(res.data.student);
        try {
          if (res.data.token) {
            localStorage.setItem(TOKEN_STORAGE_KEY, res.data.token);
          }
          localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(res.data.student));
        } catch (e) {
          console.warn('LocalStorage unavailable', e);
        }
        return { success: true, student: res.data.student };
      }
      return { success: false, message: res.data?.message || 'Login failed' };
    } catch (err) {
      const message = err.response?.data?.message || 'Failed to sign in with Google';
      return { success: false, message };
    }
  };

  // Logout
  const logout = async () => {
    try {
      await axios.post(`${API_URL}/api/auth/student/logout`, {}, {
        headers: getAuthHeaders(),
        withCredentials: true
      });
    } catch (err) {
      console.error('Logout error', err);
    } finally {
      try {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
        localStorage.removeItem(USER_STORAGE_KEY);
      } catch (e) {}
      setStudent(null);
      setSavedReports([]);
      setLastSeenReportActivityAt(null);
      setIsMyReportsOpen(false);
    }
  };

  // Manually bookmark a tracking code
  const bookmarkCode = async (trackingCode) => {
    if (!student) return { success: false, message: 'Please sign in first' };
    try {
      const res = await axios.post(`${API_URL}/api/student/save-code`, 
        { trackingCode },
        { 
          headers: getAuthHeaders(),
          withCredentials: true 
        }
      );
      if (res.data?.success) {
        await fetchMyReports();
        return { success: true, message: res.data.message };
      }
      return { success: false, message: res.data?.message || 'Failed to save code' };
    } catch (err) {
      return { 
        success: false, 
        message: err.response?.data?.message || 'Failed to save code' 
      };
    }
  };

  // Remove a saved tracking code
  const removeSavedCode = async (trackingCode) => {
    if (!student) return { success: false };
    try {
      const res = await axios.delete(`${API_URL}/api/student/save-code/${trackingCode}`, {
        headers: getAuthHeaders(),
        withCredentials: true
      });
      if (res.data?.success) {
        setSavedReports(prev => prev.filter(r => r.trackingCode !== trackingCode));
        return { success: true };
      }
      return { success: false };
    } catch (err) {
      return { success: false, message: err.response?.data?.message || 'Failed to remove' };
    }
  };

  return (
    <StudentAuthContext.Provider
      value={{
        student,
        isLoading,
        savedReports,
        isReportsLoading,
        isMyReportsOpen,
        setIsMyReportsOpen,
        hasUnseenReportActivity,
        markReportsAsSeen,
        loginWithGoogle,
        logout,
        fetchMyReports,
        bookmarkCode,
        removeSavedCode,
        checkAuthStatus,
        getAuthHeaders
      }}
    >
      {children}
    </StudentAuthContext.Provider>
  );
};

export const useStudentAuth = () => {
  const context = useContext(StudentAuthContext);
  if (!context) {
    throw new Error('useStudentAuth must be used within a StudentAuthProvider');
  }
  return context;
};

export default StudentAuthContext;
