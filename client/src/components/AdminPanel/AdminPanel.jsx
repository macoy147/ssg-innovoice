import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { GoogleLogin } from '@react-oauth/google';
import { useStudentAuth } from '../../context/StudentAuthContext';
import {
  IconLayoutDashboard,
  IconInbox,
  IconHistory,
  IconArrowLeft,
  IconLogout,
  IconSun,
  IconMoon,
  IconRefresh,
  IconSearch,
  IconX,
  IconCheck,
  IconTrash,
  IconArchive,
  IconShieldLock,
  IconUser,
  IconMail,
  IconEye,
  IconEyeOff,
  IconChevronDown,
  IconChevronRight,
  IconChevronLeft,
  IconSparkles,
  IconCalendar,
  IconFilter,
  IconSchool,
  IconShieldCheck,
  IconShield,
  IconTrendingUp,
  IconAlertTriangle,
  IconClock,
  IconExternalLink,
  IconChecklist,
  IconBellRinging,
  IconVolume,
  IconVolumeOff,
  IconArrowBackUp,
  IconTrashX,
  IconArchiveOff,
  IconTable,
  IconTimeline,
  IconDownload,
  IconFileSpreadsheet,
  IconFlame,
  IconInfoCircle,
  IconActivity,
  IconArrowsExchange,
  IconLogin,
  IconDevices,
  IconFileText,
  IconBuildingSkyscraper,
  IconUsers,
  IconUserCheck,
  IconPhoto,
  IconSortDescending,
  IconSortAscending,
  IconTrendingDown,
  IconFolder,
  IconSettings
} from '@tabler/icons-react';
import NotFound from '../NotFound/NotFound';
import AdminDashboard from './AdminDashboard';
import AdminSettings from './AdminSettings';
import AdminSuggestions from './AdminSuggestions';
import AdminActivityLogs from './AdminActivityLogs';
import AdminTwoFactorChallenge from './AdminTwoFactorChallenge';
import './AdminPanel.scss';
import API_URL from '../../config/api';
import { useBodyScrollLock } from '../../utils/scrollLock';

const STATUS_OPTIONS = [
  { value: 'submitted', label: 'Submitted', color: '#374151', bg: '#F3F4F6', text: '#374151', border: '#D1D5DB' },
  { value: 'under_review', label: 'Under Review', color: '#92400E', bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' },
  { value: 'forwarded', label: 'Forwarded', color: '#374151', bg: '#E5E7EB', text: '#374151', border: '#D1D5DB' },
  { value: 'action_taken', label: 'Action Taken', color: '#9F1239', bg: '#FCE7F3', text: '#9F1239', border: 'rgba(159, 18, 57, 0.25)' },
  { value: 'resolved', label: 'Resolved', color: '#03543F', bg: '#DEF7EC', text: '#03543F', border: '#BCF0DA' },
  { value: 'rejected', label: 'Rejected', color: '#B91C1C', bg: '#FEE2E2', text: '#B91C1C', border: '#F8B4B4' }
];

const REJECTION_PRESETS = [
  { label: 'Duplicate report', text: 'Duplicate submission — this issue is already actively being addressed by SSG.' },
  { label: 'Outside SSG scope', text: 'This concern falls outside SSG jurisdiction and has been forwarded directly to university administration.' },
  { label: 'Policy / budget limits', text: 'Currently infeasible due to school term budget or institutional policy guidelines.' },
  { label: 'Insufficient details', text: 'Insufficient details provided to take actionable steps. Please submit again with more context or proof.' }
];

const TRASH_PRESETS = [
  { label: 'Duplicate entry', text: 'Duplicate submission' },
  { label: 'Spam / test', text: 'Test or invalid submission' },
  { label: 'Out of scope', text: 'Forwarded to external university office' },
  { label: 'Resolved previously', text: 'Already resolved in prior semester' }
];

const CATEGORY_OPTIONS = [
  { value: 'all', label: 'All Categories' },
  { value: 'academic', label: 'Academic' },
  { value: 'administrative', label: 'Administrative' },
  { value: 'extracurricular', label: 'Extracurricular' },
  { value: 'general', label: 'General' }
];

const renderCategoryIcon = (category, size = 16) => {
  switch (category) {
    case 'academic': return <IconSchool size={size} />;
    case 'administrative': return <IconBuildingSkyscraper size={size} />;
    case 'extracurricular': return <IconFlame size={size} />;
    case 'general': return <IconInfoCircle size={size} />;
    default: return <IconFolder size={size} />;
  }
};

const renderIdentityIcon = (identity, size = 16) => {
  switch (identity) {
    case 'anonymous': return <IconShieldLock size={size} />;
    case 'identified': return <IconUserCheck size={size} />;
    default: return <IconUsers size={size} />;
  }
};

const renderSortIcon = (sortValue, size = 16) => {
  switch (sortValue) {
    case 'oldest': return <IconSortAscending size={size} />;
    case 'recently_updated': return <IconRefresh size={size} />;
    case 'priority_high': return <IconTrendingUp size={size} />;
    case 'priority_low': return <IconTrendingDown size={size} />;
    default: return <IconSortDescending size={size} />;
  }
};

// Helper to get category info with Tabler SVG icon
const getCategoryInfo = (category) => {
  const cat = CATEGORY_OPTIONS.find(c => c.value === category);
  return {
    label: cat?.label || category || 'General',
    icon: renderCategoryIcon(category)
  };
};

const PRIORITY_OPTIONS = [
  { value: 'low', label: 'Low', color: '#374151', bg: '#F3F4F6', text: '#374151', border: '#D1D5DB' },
  { value: 'medium', label: 'Medium', color: '#92400E', bg: '#FEF3C7', text: '#92400E', border: '#FDE68A' },
  { value: 'high', label: 'High', color: '#B91C1C', bg: '#FEE2E2', text: '#B91C1C', border: '#F8B4B4' },
  { value: 'urgent', label: 'Urgent', color: '#B91C1C', bg: '#FEE2E2', text: '#B91C1C', border: '#F8B4B4' }
];

const DATE_PRESETS = [
  { value: 'all', label: 'All Time', icon: 'infinity', desc: 'View everything' },
  { value: 'today', label: 'Today', icon: 'sun', desc: 'Just today' },
  { value: 'yesterday', label: 'Yesterday', icon: 'clock', desc: 'Previous day' },
  { value: 'week', label: 'This Week', icon: 'week', desc: 'Last 7 days' },
  { value: 'month', label: 'This Month', icon: 'calendar', desc: 'Current month' },
  { value: 'quarter', label: 'This Quarter', icon: 'quarter', desc: '3 months' },
  { value: 'year', label: 'This Year', icon: 'year', desc: 'Since January' },
  { value: 'custom', label: 'Custom Range', icon: 'custom', desc: 'Pick dates' }
];

const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest First' },
  { value: 'oldest', label: 'Oldest First' },
  { value: 'recently_updated', label: 'Recently Updated' },
  { value: 'priority_high', label: 'Priority (High to Low)' },
  { value: 'priority_low', label: 'Priority (Low to High)' }
];

const IDENTITY_OPTIONS = [
  { value: 'all', label: 'All Submissions' },
  { value: 'anonymous', label: 'Anonymous Only' },
  { value: 'identified', label: 'Identified Only' }
];

// Helper to get date range from preset
const getDateRange = (preset) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (preset) {
    case 'today':
      return { from: today.toISOString(), to: now.toISOString() };
    case 'yesterday':
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);
      return { from: yesterday.toISOString(), to: today.toISOString() };
    case 'week':
      const weekStart = new Date(today);
      weekStart.setDate(weekStart.getDate() - weekStart.getDay());
      return { from: weekStart.toISOString(), to: now.toISOString() };
    case 'month':
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: monthStart.toISOString(), to: now.toISOString() };
    case 'quarter':
      const quarterMonth = Math.floor(now.getMonth() / 3) * 3;
      const quarterStart = new Date(now.getFullYear(), quarterMonth, 1);
      return { from: quarterStart.toISOString(), to: now.toISOString() };
    case 'year':
      const yearStart = new Date(now.getFullYear(), 0, 1);
      return { from: yearStart.toISOString(), to: now.toISOString() };
    default:
      return { from: null, to: null };
  }
};

const ADMIN_CACHE_KEY = 'innovoice_admin_cache_v1';
const ADMIN_TAB_KEY = 'innovoice_admin_active_tab';
const ADMIN_CACHE_TTL_MS = 2 * 60 * 1000; // 2 minutes fresh cache window
const VALID_ADMIN_TABS = ['dashboard', 'suggestions', 'activity', 'settings'];

const isCacheFresh = (ts) => Boolean(ts && Date.now() - ts < ADMIN_CACHE_TTL_MS);

const readAdminCache = () => {
  try {
    if (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('fresh') === '1') {
      sessionStorage.removeItem(ADMIN_CACHE_KEY);
      return null;
    }
    const raw = sessionStorage.getItem(ADMIN_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !isCacheFresh(parsed.savedAt)) {
      sessionStorage.removeItem(ADMIN_CACHE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
};

const patchAdminCache = (patch) => {
  try {
    const existingRaw = sessionStorage.getItem(ADMIN_CACHE_KEY);
    const existing = existingRaw ? JSON.parse(existingRaw) : {};
    const next = {
      ...existing,
      ...patch,
      savedAt: Date.now()
    };
    sessionStorage.setItem(ADMIN_CACHE_KEY, JSON.stringify(next));
  } catch {
    // Ignore quota or private-mode sessionStorage errors
  }
};

const clearAdminCache = () => {
  try {
    sessionStorage.removeItem(ADMIN_CACHE_KEY);
    sessionStorage.removeItem(ADMIN_TAB_KEY);
  } catch {
    // Ignore storage errors
  }
};

function AdminPanel() {
  const navigate = useNavigate();
  const { student, logout, loginWithGoogle, isLoading: isAuthLoading } = useStudentAuth();
  const initialCacheRef = useRef(undefined);
  if (initialCacheRef.current === undefined) {
    initialCacheRef.current = readAdminCache();
  }
  const initialCache = initialCacheRef.current;

  const initialCachedAdmin = (() => {
    try {
      const savedAdmin = sessionStorage.getItem('adminInfo');
      const hasJwt = Boolean(localStorage.getItem('innovoice_student_jwt_token'));
      if (savedAdmin && hasJwt && initialCache?.authVerifiedAt && isCacheFresh(initialCache.authVerifiedAt)) {
        return JSON.parse(savedAdmin);
      }
    } catch {
      // Ignore parse errors
    }
    return null;
  })();

  const [isAuthenticated, setIsAuthenticated] = useState(() => Boolean(initialCachedAdmin));
  const [authChecked, setAuthChecked] = useState(() => Boolean(initialCachedAdmin));
  const [requires2FA, setRequires2FA] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [twoFactorChallenge, setTwoFactorChallenge] = useState({ method: 'totp', emailMasked: '' });
  const [loginError, setLoginError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Refresh loading states
  const [dashboardRefreshing, setDashboardRefreshing] = useState(false);
  const [activityRefreshing, setActivityRefreshing] = useState(false);
  const [lastSynced, setLastSynced] = useState(() =>
    initialCache?.savedAt ? new Date(initialCache.savedAt) : new Date()
  );

  // Real-time live alerts and notification sounds
  const [liveAlerts, setLiveAlerts] = useState([]);
  const [soundEnabled, setSoundEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem('adminSoundEnabled');
      return saved !== null ? JSON.parse(saved) : true;
    } catch {
      return true;
    }
  });

  // Synthesize a pleasant two-tone melodic chime via Web Audio API
  const playNotificationChime = () => {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gainNode = ctx.createGain();

      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now); // D5
      osc1.frequency.exponentialRampToValueAtTime(880, now + 0.15); // A5

      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(440, now); // A4
      osc2.frequency.exponentialRampToValueAtTime(659.25, now + 0.15); // E5

      gainNode.gain.setValueAtTime(0.01, now);
      gainNode.gain.linearRampToValueAtTime(0.18, now + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.0001, now + 0.6);

      osc1.connect(gainNode);
      osc2.connect(gainNode);
      gainNode.connect(ctx.destination);

      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + 0.65);
      osc2.stop(now + 0.65);
    } catch {
      // Audio playback gracefully suppressed if not yet interacted
    }
  };

  // Browser desktop notification for background tab monitoring
  const triggerDesktopNotification = (suggestion) => {
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        const n = new Notification('SSG InnoVoice • New Suggestion Received', {
          body: `[${(suggestion.priority || 'Normal').toUpperCase()}] ${suggestion.title || 'New feedback received'}\nCategory: ${suggestion.category || 'General'}`,
          icon: '/ssg-logo.png',
          badge: '/ssg-logo.png',
          tag: suggestion.trackingCode || 'innovoice-notification',
          renotify: true
        });
        n.onclick = () => {
          window.focus();
          setActiveTab('suggestions');
          setSelectedSuggestion(suggestion);
        };
      }
    } catch {
      // Notification suppressed
    }
  };

  const formatSyncedTime = (date) => {
    if (!date) return 'Just now';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  // Admin info (role, label, color)
  const [adminInfo, setAdminInfo] = useState(() => initialCachedAdmin);

  // Online admins state
  const [onlineAdmins, setOnlineAdmins] = useState(() =>
    Array.isArray(initialCache?.onlineAdmins) ? initialCache.onlineAdmins : []
  );

  // Activity logs state
  const [activityLogs, setActivityLogs] = useState(() =>
    Array.isArray(initialCache?.activityLogs) ? initialCache.activityLogs : []
  );
  const [activityStats, setActivityStats] = useState(() => initialCache?.activityStats || null);
  const [activityLoading, setActivityLoading] = useState(() => !Array.isArray(initialCache?.activityLogs));
  const [statsLoading, setStatsLoading] = useState(() => !initialCache?.stats);
  const [activityFilters, setActivityFilters] = useState({
    adminRole: 'all',
    action: 'all',
    datePreset: 'all',
    dateFrom: '',
    dateTo: '',
    search: ''
  });
  const [activityPagination, setActivityPagination] = useState(() =>
    initialCache?.activityPagination || { page: 1, pages: 1, total: 0, limit: 50 }
  );
  const [activityDateDropdownOpen, setActivityDateDropdownOpen] = useState(false);
  const [activityDateModalOpen, setActivityDateModalOpen] = useState(false);
  const [activityTempDateFrom, setActivityTempDateFrom] = useState('');
  const [activitySearchExpanded, setActivitySearchExpanded] = useState(false);
  const [activityViewMode, setActivityViewMode] = useState('timeline'); // 'timeline' | 'table'
  const [inspectingLog, setInspectingLog] = useState(null);
  const [activityCategoryFilter, setActivityCategoryFilter] = useState('all');

  // Dashboard state
  const [suggestions, setSuggestions] = useState(() =>
    Array.isArray(initialCache?.suggestions) ? initialCache.suggestions : []
  );
  const [suggestionsError, setSuggestionsError] = useState('');
  const [stats, setStats] = useState(() =>
    initialCache?.stats || {
      total: 0,
      recentCount: 0,
      anonymousCount: 0,
      identifiedCount: 0,
      unreadCount: 0,
      activeCount: 0,
      byCategory: [],
      byStatus: [],
      byPriority: []
    }
  );
  const [selectedSuggestion, setSelectedSuggestion] = useState(null);
  const [filters, setFilters] = useState({
    category: 'all',
    status: 'all',
    priority: 'all',
    unread: false,
    search: '',
    datePreset: 'all',
    dateFrom: '',
    dateTo: '',
    sort: 'newest',
    view: 'active',
    identity: 'all'
  });
  const [pagination, setPagination] = useState(() =>
    initialCache?.pagination || { page: 1, pages: 1, total: 0, limit: 20 }
  );
  const [activeTab, setActiveTab] = useState(() => {
    try {
      const savedTab = sessionStorage.getItem(ADMIN_TAB_KEY);
      return VALID_ADMIN_TABS.includes(savedTab) ? savedTab : 'dashboard';
    } catch {
      return 'dashboard';
    }
  });
  const [notification, setNotification] = useState(null);

  // Track whether initial mount can reuse fresh cached data without firing redundant fetches
  const skipInitialFetchRef = useRef({
    stats: isCacheFresh(initialCache?.statsAt) && Boolean(initialCache?.stats),
    suggestions: isCacheFresh(initialCache?.suggestionsAt) && Array.isArray(initialCache?.suggestions)
  });

  // Persist active tab across refreshes within the same session
  useEffect(() => {
    try {
      sessionStorage.setItem(ADMIN_TAB_KEY, activeTab);
    } catch {
      // Ignore storage errors
    }
  }, [activeTab]);

  // Dropdown & sidebar states
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const [sortDropdownOpen, setSortDropdownOpen] = useState(false);
  const [identityDropdownOpen, setIdentityDropdownOpen] = useState(false);
  const [dateRangeModalOpen, setDateRangeModalOpen] = useState(false);
  const [tempDateFrom, setTempDateFrom] = useState('');
  const [tempDateTo, setTempDateTo] = useState('');
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const isSidebarExpanded = sidebarHovered;
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [searchExpanded, setSearchExpanded] = useState(false);

  // Bulk selection state
  const [selectedIds, setSelectedIds] = useState([]);
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [bulkActionType, setBulkActionType] = useState('trash'); // 'trash' | 'restore' | 'permanent'
  const [bulkSelectMode, setBulkSelectMode] = useState(false);

  // Cascading filter state
  const [filterDropdownOpen, setFilterDropdownOpen] = useState(false);
  const [hoveredCategory, setHoveredCategory] = useState(null);

  const [darkMode, setDarkMode] = useState(() => {
    const saved = localStorage.getItem('adminDarkMode');
    return saved !== null ? JSON.parse(saved) : false;
  });

  // Status update modal state
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [pendingStatus, setPendingStatus] = useState(null);
  const [statusNote, setStatusNote] = useState('');

  // Delete & Trash confirmation modal state
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleteModalAction, setDeleteModalAction] = useState('trash'); // 'trash' | 'permanent'
  const [pendingDelete, setPendingDelete] = useState(null);
  const [emptyTrashModalOpen, setEmptyTrashModalOpen] = useState(false);
  const [trashReason, setTrashReason] = useState('');

  // Cleanup logs modal state
  const [cleanupModalOpen, setCleanupModalOpen] = useState(false);
  const [cleanupLoading, setCleanupLoading] = useState(false);
  const [deprecatedLogsCount, setDeprecatedLogsCount] = useState(null);

  // Sync refs to avoid stale closures in SSE listeners and polling intervals
  const filtersRef = useRef(filters);
  const paginationRef = useRef(pagination);
  const activityFiltersRef = useRef(activityFilters);
  const activityPaginationRef = useRef(activityPagination);
  const activeTabRef = useRef(activeTab);
  const soundEnabledRef = useRef(soundEnabled);
  const suggestionsAbortRef = useRef(null);
  const suggestionsReqIdRef = useRef(0);
  const prevSearchRef = useRef(filters.search);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  // Helper to update suggestion filters while always resetting to page 1
  const updateFilters = (updater) => {
    setFilters(prev => (typeof updater === 'function' ? updater(prev) : updater));
    setPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  };

  // Helper to update activity filters while always resetting to page 1
  const updateActivityFilters = (updater) => {
    setActivityFilters(prev => (typeof updater === 'function' ? updater(prev) : updater));
    setActivityPagination(prev => (prev.page === 1 ? prev : { ...prev, page: 1 }));
  };

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  useEffect(() => {
    paginationRef.current = pagination;
  }, [pagination]);

  useEffect(() => {
    activityFiltersRef.current = activityFilters;
  }, [activityFilters]);

  useEffect(() => {
    activityPaginationRef.current = activityPagination;
  }, [activityPagination]);

  // Authenticated Admin Fetch helper (attaches Bearer token + 2FA session / trusted device headers)
  const adminFetch = useCallback(async (url, options = {}) => {
    const token = localStorage.getItem('innovoice_student_jwt_token');
    const twoFactorToken = sessionStorage.getItem('innovoice_admin_2fa_token');
    const trustToken = localStorage.getItem('innovoice_admin_trust_token');
    const res = await fetch(url, {
      ...options,
      credentials: 'include',
      headers: {
        ...(options.headers || {}),
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        ...(twoFactorToken ? { 'X-Admin-2FA-Token': twoFactorToken } : {}),
        ...(trustToken ? { 'X-Admin-Trust-Token': trustToken } : {})
      }
    });

    if (res.status === 403) {
      try {
        const cloned = await res.clone().json();
        if (cloned?.code === 'TWO_FACTOR_REQUIRED') {
          setTwoFactorChallenge({
            method: cloned.twoFactorMethod || 'totp',
            emailMasked: cloned.emailMasked || ''
          });
          setTwoFactorEnabled(true);
          setRequires2FA(true);
          setIsAuthenticated(false);
        }
      } catch {
        // non-JSON 403
      }
    }

    return res;
  }, []);

  // Save theme & sound preferences locally
  useEffect(() => {
    localStorage.setItem('adminDarkMode', JSON.stringify(darkMode));
  }, [darkMode]);

  useEffect(() => {
    localStorage.setItem('adminSoundEnabled', JSON.stringify(soundEnabled));
  }, [soundEnabled]);

  const handleTwoFactorStatusChange = useCallback((enabled) => {
    setTwoFactorEnabled(Boolean(enabled));
  }, []);

  // Calculate unread count - use stats if available, otherwise count from suggestions
  const unreadCount = stats?.unreadCount !== undefined
    ? stats.unreadCount
    : suggestions.filter(s => !s.isRead).length;

  // Mark suggestion as read (server-side)
  const markAsRead = async (suggestionId) => {
    // Find the suggestion and check if already read
    const suggestion = suggestions.find(s => s._id === suggestionId);

    const isReadNormalized =
      suggestion &&
      (suggestion.isRead === true || suggestion.isRead === 'true');

    if (isReadNormalized) {
      return;
    }

    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${suggestionId}/read`, {
        method: 'PUT'
      });

      if (res.ok) {
        const data = await res.json();
        console.log('Mark as read response:', data);

        // Update local state immediately for responsiveness
        setSuggestions(prev => prev.map(s =>
          s._id === suggestionId ? { ...s, isRead: true, readAt: new Date().toISOString(), readBy: data.data?.readBy } : s
        ));
        // Update stats
        if (stats?.unreadCount > 0) {
          setStats(prev => ({ ...prev, unreadCount: prev.unreadCount - 1 }));
        }

        console.log('Local state updated successfully');
      } else {
        const error = await res.json();
        console.error('Failed to mark as read:', error);
      }
    } catch (error) {
      console.error('Error marking as read:', error);
    }
  };

  // Check if suggestion is unread
  const isUnread = (suggestionId) => {
    const suggestion = suggestions.find(s => s._id === suggestionId);
    if (!suggestion) return false;

    const isReadNormalized =
      suggestion.isRead === true || suggestion.isRead === 'true';

    return !isReadNormalized;
  };

  useEffect(() => {
    let cancelled = false;

    // Hydrate officer display metadata quickly while validating session & 2FA state with server
    if (student?.isAdmin) {
      const officerInfo = {
        role: student.adminRole || 'executive',
        label: student.adminLabel || 'SSG Officer',
        color: student.adminColor || '#8b5cf6',
        email: student.email,
        name: student.name,
        picture: student.picture
      };
      setAdminInfo(officerInfo);
      sessionStorage.setItem('adminInfo', JSON.stringify(officerInfo));
    } else {
      const savedAdminInfo = sessionStorage.getItem('adminInfo');
      if (savedAdminInfo) {
        try {
          setAdminInfo(JSON.parse(savedAdminInfo));
        } catch {
          // ignore
        }
      }
    }

    // Always validate session / Bearer token AND 2FA requirement with the server
    (async () => {
      try {
        const res = await adminFetch(`${API_URL}/api/admin/me`);
        const data = await res.json();
        if (cancelled) return;

        if (data.success && data.admin) {
          setAdminInfo(data.admin);
          sessionStorage.setItem('adminInfo', JSON.stringify(data.admin));
          setTwoFactorEnabled(Boolean(data.twoFactorEnabled));

          // Hydrate server-saved preferences if not yet explicitly set in localStorage
          if (data.preferences) {
            if (localStorage.getItem('adminSoundEnabled') === null && typeof data.preferences.soundEnabled === 'boolean') {
              setSoundEnabled(data.preferences.soundEnabled);
            }
            if (localStorage.getItem('adminDarkMode') === null && typeof data.preferences.darkMode === 'boolean') {
              setDarkMode(data.preferences.darkMode);
            }
          }

          if (data.requires2FA) {
            clearAdminCache();
            setTwoFactorChallenge({
              method: data.twoFactorMethod || 'totp',
              emailMasked: data.emailMasked || ''
            });
            setRequires2FA(true);
            setIsAuthenticated(false);
          } else {
            patchAdminCache({ authVerifiedAt: Date.now() });
            setRequires2FA(false);
            setIsAuthenticated(true);
          }
        } else {
          clearAdminCache();
          setRequires2FA(false);
          setIsAuthenticated(false);
        }
      } catch {
        if (!cancelled) {
          clearAdminCache();
          setRequires2FA(false);
          setIsAuthenticated(false);
        }
      } finally {
        if (!cancelled) {
          setAuthChecked(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [student, adminFetch]);

  // Fetch dashboard stats & online admins on authentication (uses fresh session cache on F5 refresh)
  useEffect(() => {
    if (isAuthenticated) {
      if (skipInitialFetchRef.current.stats) {
        skipInitialFetchRef.current.stats = false;
        return;
      }
      fetchStats();
      fetchOnlineAdmins();
    }
  }, [isAuthenticated]);

  // Fetch suggestions when authenticated, filters, or page change (debounced for search typing)
  useEffect(() => {
    if (!isAuthenticated) return;

    if (skipInitialFetchRef.current.suggestions) {
      skipInitialFetchRef.current.suggestions = false;
      return;
    }

    const searchChanged = prevSearchRef.current !== filters.search;
    prevSearchRef.current = filters.search;

    if (searchChanged) {
      const debounceTimer = setTimeout(() => {
        fetchSuggestions();
      }, 280);
      return () => clearTimeout(debounceTimer);
    }

    fetchSuggestions();
  }, [isAuthenticated, filters, pagination.page]);

  // Clean up any in-flight suggestion request on unmount
  useEffect(() => {
    return () => {
      if (suggestionsAbortRef.current) {
        suggestionsAbortRef.current.abort();
      }
    };
  }, []);

  // Reset mobile drawer, hover state, and open dropdowns when crossing the mobile/desktop breakpoint
  // (e.g. toggling Chrome DevTools F12 mobile emulation on and off)
  useEffect(() => {
    let wasMobile = window.innerWidth <= 900;
    const handleResize = () => {
      const isNowMobile = window.innerWidth <= 900;
      if (isNowMobile !== wasMobile) {
        wasMobile = isNowMobile;
        setMobileSidebarOpen(false);
        setSidebarHovered(false);
        closeAllDropdowns();
        setActivityDateDropdownOpen(false);
      }
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Heartbeat and online admins synchronization - only when tab is visible
  useEffect(() => {
    if (!isAuthenticated) return;

    let heartbeatInterval;

    const performHeartbeat = async () => {
      try {
        const res = await adminFetch(`${API_URL}/api/admin/heartbeat`, {
          method: 'POST'
        });
        if (res.ok) {
          const data = await res.json();
          if (data.onlineAdmins) {
            setOnlineAdmins(data.onlineAdmins);
          }
        }
      } catch (err) {
        console.error('Heartbeat error:', err);
      }
    };

    const startPolling = () => {
      if (heartbeatInterval) clearInterval(heartbeatInterval);

      // Send heartbeat and sync online admins every 30 seconds
      heartbeatInterval = setInterval(() => {
        if (document.visibilityState === 'visible') {
          performHeartbeat();
        }
      }, 30000);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        performHeartbeat();
      }
    };

    // Handle tab/browser close - notify server admin went offline
    const handleBeforeUnload = () => {
      const data = JSON.stringify({});
      navigator.sendBeacon(
        `${API_URL}/api/admin/logout-beacon`,
        data
      );
    };

    // Initial heartbeat sync
    performHeartbeat();

    // Start polling
    startPolling();

    // Listen for visibility changes and tab close
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      clearInterval(heartbeatInterval);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isAuthenticated]);

  // Real-time EventSource (SSE) Live Stream & Notification Listener
  useEffect(() => {
    if (!isAuthenticated) return;

    // Request desktop notification permission once if unprompted
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }

    let cancelled = false;
    let eventSource = null;

    const connectLiveStream = async () => {
      try {
        // Request a short-lived (30s) single-use opaque ticket via authenticated headers
        // so long-lived JWT & 2FA tokens are never placed in URL query strings
        let sseUrl = `${API_URL}/api/admin/live-stream`;
        try {
          const ticketRes = await adminFetch(`${API_URL}/api/admin/live-stream/ticket`, {
            method: 'POST'
          });
          if (ticketRes.ok) {
            const ticketData = await ticketRes.json();
            if (ticketData?.success && ticketData.ticket) {
              sseUrl = `${API_URL}/api/admin/live-stream?ticket=${encodeURIComponent(ticketData.ticket)}`;
            }
          }
        } catch {
          // Fall back to HttpOnly session cookie connection
        }

        if (cancelled) return;

        eventSource = new EventSource(sseUrl, { withCredentials: true });

        eventSource.addEventListener('new_suggestion', (e) => {
          try {
            const newSuggestion = JSON.parse(e.data);

            // 1. Play audio chime if sound is enabled
            if (soundEnabledRef.current) {
              playNotificationChime();
            }

            // 2. Trigger desktop notification if tab is in background
            if (document.visibilityState === 'hidden') {
              triggerDesktopNotification(newSuggestion);
            }

            // 3. Add to live toast alert queue (keep max 3)
            const alertItem = {
              ...newSuggestion,
              alertId: Date.now() + Math.random()
            };
            setLiveAlerts(prev => [alertItem, ...prev.slice(0, 2)]);

            // 4. Update sync timestamp and refresh stats & suggestions list
            setLastSynced(new Date());
            fetchStats();
            fetchSuggestions();
          } catch (err) {
            console.error('Error processing real-time suggestion event:', err);
          }
        });
      } catch (err) {
        console.error('Failed to establish EventSource connection:', err);
      }
    };

    connectLiveStream();

    // Smart background live polling fallback (every 30 seconds, scoped to active tabs)
    const liveSyncInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        const currentTab = activeTabRef.current;
        if (currentTab === 'dashboard' || currentTab === 'suggestions') {
          fetchStats();
          fetchSuggestions();
        }
      }
    }, 30000);

    return () => {
      cancelled = true;
      if (eventSource) {
        eventSource.close();
      }
      clearInterval(liveSyncInterval);
    };
  }, [isAuthenticated, adminFetch]);

  // Auto-dismiss live alerts after 9 seconds
  useEffect(() => {
    if (liveAlerts.length === 0) return;
    const timer = setTimeout(() => {
      setLiveAlerts(prev => prev.slice(0, prev.length - 1));
    }, 9000);
    return () => clearTimeout(timer);
  }, [liveAlerts]);

  // Fetch activity stats only when entering activity tab (reuses fresh session cache on default view)
  useEffect(() => {
    if (isAuthenticated && activeTab === 'activity') {
      const cached = readAdminCache();
      if (isCacheFresh(cached?.activityStatsAt) && cached?.activityStats) {
        setActivityStats(cached.activityStats);
        return;
      }
      fetchActivityStats();
    }
  }, [isAuthenticated, activeTab, activityFilters.adminRole, activityFilters.action]);

  // Fetch activity logs when on activity tab and filters or pagination page change
  useEffect(() => {
    if (isAuthenticated && activeTab === 'activity') {
      const isDefaultActivityQuery =
        activityPagination.page === 1 &&
        activityFilters.adminRole === 'all' &&
        activityFilters.action === 'all' &&
        activityFilters.datePreset === 'all' &&
        !activityFilters.search;

      if (isDefaultActivityQuery) {
        const cached = readAdminCache();
        if (isCacheFresh(cached?.activityLogsAt) && Array.isArray(cached?.activityLogs)) {
          setActivityLogs(cached.activityLogs);
          if (cached.activityPagination) {
            setActivityPagination(prev => ({ ...prev, ...cached.activityPagination }));
          }
          setActivityLoading(false);
          return;
        }
      }
      fetchActivityLogs();
    }
  }, [isAuthenticated, activeTab, activityFilters, activityPagination.page]);

  // Close mobile sidebar and all dropdowns when tab changes
  useEffect(() => {
    setMobileSidebarOpen(false);
    // Close all dropdowns from Suggestions panel
    closeAllDropdowns();
    // Close Activity panel dropdowns
    setActivityDateDropdownOpen(false);
    setActivitySearchExpanded(false);
  }, [activeTab]);

  const handleClose = () => {
    navigate('/');
  };

  const showNotification = (message, type = 'success') => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  const closeAllDropdowns = () => {
    setCategoryDropdownOpen(false);
    setStatusDropdownOpen(false);
    setDateDropdownOpen(false);
    setSortDropdownOpen(false);
    setIdentityDropdownOpen(false);
    setFilterDropdownOpen(false);
    setHoveredCategory(null);
  };

  // Close filter dropdowns when clicking outside
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (filterDropdownOpen || dateDropdownOpen || sortDropdownOpen || identityDropdownOpen) {
        if (!e.target.closest('.cascading-filter') && !e.target.closest('.custom-select')) {
          closeAllDropdowns();
        }
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [filterDropdownOpen, dateDropdownOpen, sortDropdownOpen, identityDropdownOpen]);

  // Toggle bulk select mode
  const toggleBulkSelectMode = () => {
    if (bulkSelectMode) {
      // Exiting bulk mode - clear selections
      setSelectedIds([]);
    }
    setBulkSelectMode(!bulkSelectMode);
  };

  // Fetch activity logs
  const fetchActivityLogs = async () => {
    setActivityLoading(true);
    const activeFilters = activityFiltersRef.current;
    const activePagination = activityPaginationRef.current;
    try {
      // Get date range from preset or custom dates
      let dateFrom = activeFilters.dateFrom;
      let dateTo = activeFilters.dateTo;

      if (activeFilters.datePreset !== 'all' && activeFilters.datePreset !== 'custom') {
        const range = getDateRange(activeFilters.datePreset);
        dateFrom = range.from;
        dateTo = range.to;
      }

      const params = new URLSearchParams({
        page: activePagination.page,
        limit: activePagination.limit,
        ...(activeFilters.adminRole !== 'all' && { adminRole: activeFilters.adminRole }),
        ...(activeFilters.action !== 'all' && { action: activeFilters.action }),
        ...(activeFilters.search && { search: activeFilters.search }),
        ...(dateFrom && { dateFrom }),
        ...(dateTo && { dateTo })
      });

      const res = await adminFetch(`${API_URL}/api/admin/activity-logs?${params}`);

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setActivityLogs(data.data);
        setActivityPagination(prev => ({ ...prev, ...data.pagination }));

        const isDefaultActivityQuery =
          activePagination.page === 1 &&
          activeFilters.adminRole === 'all' &&
          activeFilters.action === 'all' &&
          activeFilters.datePreset === 'all' &&
          !activeFilters.search;

        if (isDefaultActivityQuery) {
          patchAdminCache({
            activityLogs: data.data,
            activityPagination: data.pagination,
            activityLogsAt: Date.now()
          });
        }
      }
    } catch (error) {
      console.error('Error fetching activity logs:', error);
    } finally {
      setActivityLoading(false);
    }
  };

  // Fetch activity stats
  const fetchActivityStats = async () => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/activity-logs/stats`);

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setActivityStats(data.data);
        patchAdminCache({
          activityStats: data.data,
          activityStatsAt: Date.now()
        });
      }
    } catch (error) {
      console.error('Error fetching activity stats:', error);
    }
  };

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const res = await adminFetch(`${API_URL}/api/admin/stats`);

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setStats(data.data);
        setLastSynced(new Date());
        patchAdminCache({
          stats: data.data,
          statsAt: Date.now()
        });
      }
    } catch (error) {
      console.error('Error fetching stats:', error);
    } finally {
      setStatsLoading(false);
    }
  };

  const fetchOnlineAdmins = async () => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/online`);

      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setOnlineAdmins(data.data);
        patchAdminCache({ onlineAdmins: data.data });
      }
    } catch (error) {
      console.error('Error fetching online admins:', error);
    }
  };

  const fetchSuggestions = async (overrideFilters = null) => {
    if (suggestionsAbortRef.current) {
      suggestionsAbortRef.current.abort();
    }
    const controller = new AbortController();
    suggestionsAbortRef.current = controller;
    const reqId = ++suggestionsReqIdRef.current;

    setIsLoading(true);
    setSuggestionsError('');
    const activeFilters = overrideFilters || filtersRef.current;
    const activePagination = paginationRef.current;
    try {
      // Get date range from preset or custom dates
      let dateFrom = activeFilters.dateFrom;
      let dateTo = activeFilters.dateTo;

      if (activeFilters.datePreset !== 'all' && activeFilters.datePreset !== 'custom') {
        const range = getDateRange(activeFilters.datePreset);
        dateFrom = range.from;
        dateTo = range.to;
      }

      const params = new URLSearchParams({
        page: activePagination.page,
        limit: activePagination.limit,
        sort: activeFilters.sort,
        view: activeFilters.view || 'active',
        ...(activeFilters.category !== 'all' && { category: activeFilters.category }),
        ...(activeFilters.status !== 'all' && { status: activeFilters.status }),
        ...(activeFilters.priority && activeFilters.priority !== 'all' && { priority: activeFilters.priority }),
        ...(activeFilters.unread && { unread: 'true' }),
        ...(activeFilters.search && { search: activeFilters.search }),
        ...(activeFilters.identity !== 'all' && { identity: activeFilters.identity }),
        ...(dateFrom && { dateFrom }),
        ...(dateTo && { dateTo })
      });

      const res = await adminFetch(`${API_URL}/api/admin/suggestions?${params}`, {
        signal: controller.signal
      });
      if (!res.ok) {
        throw new Error(`HTTP error! status: ${res.status}`);
      }
      const data = await res.json();

      if (reqId !== suggestionsReqIdRef.current) return;

      if (data.success && Array.isArray(data.data)) {
        setSuggestions(data.data);
        setPagination(prev => ({ ...prev, ...data.pagination }));

        const isDefaultSuggestionsQuery =
          activePagination.page === 1 &&
          (activeFilters.view || 'active') === 'active' &&
          activeFilters.category === 'all' &&
          activeFilters.status === 'all' &&
          (!activeFilters.priority || activeFilters.priority === 'all') &&
          !activeFilters.unread &&
          !activeFilters.search &&
          activeFilters.datePreset === 'all' &&
          activeFilters.identity === 'all' &&
          activeFilters.sort === 'newest';

        if (isDefaultSuggestionsQuery) {
          patchAdminCache({
            suggestions: data.data,
            pagination: data.pagination,
            suggestionsAt: Date.now()
          });
        }
      } else {
        setSuggestionsError(data.message || 'Unable to load suggestions.');
      }
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error('Error fetching suggestions:', error);
      if (reqId === suggestionsReqIdRef.current) {
        setSuggestionsError('Failed to load suggestions. Please try again.');
      }
    } finally {
      if (reqId === suggestionsReqIdRef.current) {
        setIsLoading(false);
      }
    }
  };

  const archiveSuggestion = async (id) => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${id}/archive`, {
        method: 'PUT'
      });

      const data = await res.json();
      if (data.success) {
        showNotification(data.message);
        if (selectedSuggestion?._id === id) {
          setSelectedSuggestion(data.data);
        }
        fetchSuggestions();
        fetchStats();
      } else {
        showNotification(data.message || 'Error updating archive status', 'error');
      }
    } catch (error) {
      console.error('Archive error:', error);
      showNotification('Error updating archive status', 'error');
    }
  };

  const moveToTrash = async (id, reason = '') => {
    try {
      const finalReason = reason || trashReason || '';
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${id}/trash`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: finalReason })
      });

      const data = await res.json();
      if (data.success) {
        showNotification('Suggestion moved to trash');
        if (selectedSuggestion?._id === id) setSelectedSuggestion(null);
        setDeleteModalOpen(false);
        setPendingDelete(null);
        setTrashReason('');
        fetchSuggestions();
        fetchStats();
      } else {
        showNotification(data.message || 'Failed to move to trash', 'error');
      }
    } catch (error) {
      console.error('Move to trash error:', error);
      showNotification('Error moving suggestion to trash', 'error');
    }
  };

  const restoreSuggestion = async (id) => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${id}/restore`, {
        method: 'PUT'
      });

      const data = await res.json();
      if (data.success) {
        showNotification('Suggestion restored to inbox');
        if (selectedSuggestion?._id === id) setSelectedSuggestion(null);
        fetchSuggestions();
        fetchStats();
      } else {
        showNotification(data.message || 'Failed to restore suggestion', 'error');
      }
    } catch (error) {
      console.error('Restore error:', error);
      showNotification('Error restoring suggestion', 'error');
    }
  };

  const permanentDeleteSuggestion = async (id) => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${id}/permanent`, {
        method: 'DELETE'
      });

      const data = await res.json();
      if (data.success) {
        showNotification('Suggestion permanently deleted');
        if (selectedSuggestion?._id === id) setSelectedSuggestion(null);
        setDeleteModalOpen(false);
        setPendingDelete(null);
        fetchSuggestions();
        fetchStats();
      } else {
        showNotification(data.message || 'Failed to delete permanently', 'error');
      }
    } catch (error) {
      console.error('Permanent delete error:', error);
      showNotification('Error permanently deleting suggestion', 'error');
    }
  };

  const handleEmptyTrash = async () => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/empty-trash`, {
        method: 'POST'
      });

      const data = await res.json();
      if (data.success) {
        showNotification(data.message);
        setEmptyTrashModalOpen(false);
        fetchSuggestions();
        fetchStats();
      } else {
        showNotification(data.message || 'Failed to empty trash', 'error');
      }
    } catch (error) {
      console.error('Empty trash error:', error);
      showNotification('Error emptying trash', 'error');
    }
  };

  const updateStatus = async (id, status, notes = '') => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ status, notes })
      });

      const data = await res.json();
      if (data.success) {
        if (data.emailNotification?.queued && data.emailNotification?.recipient) {
          showNotification(`Status updated · Email sent to ${data.emailNotification.recipient}`);
        } else {
          showNotification('Status updated successfully');
        }
        patchAdminCache({ activityLogsAt: 0, activityStatsAt: 0 });
        fetchSuggestions();
        fetchStats();
        if (selectedSuggestion?._id === id) {
          setSelectedSuggestion(data.data);
        }
      }
    } catch (error) {
      showNotification('Error updating status', 'error');
    }
  };

  const addInternalNote = async (id, content) => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${id}/internal-notes`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ content })
      });
      const data = await res.json();
      if (data.success && data.data) {
        showNotification('Private officer note added');
        setSuggestions(prev => {
          const next = prev.map(s => (s._id === id ? data.data : s));
          patchAdminCache({ suggestions: next, suggestionsAt: Date.now(), activityLogsAt: 0, activityStatsAt: 0 });
          return next;
        });
        if (selectedSuggestion?._id === id) {
          setSelectedSuggestion(data.data);
        }
        return { success: true };
      }
      showNotification(data.message || 'Failed to add internal note', 'error');
      return { success: false };
    } catch (error) {
      showNotification('Error adding internal note', 'error');
      return { success: false };
    }
  };

  const deleteInternalNote = async (id, noteId) => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${id}/internal-notes/${noteId}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success && data.data) {
        showNotification('Internal note deleted');
        setSuggestions(prev => {
          const next = prev.map(s => (s._id === id ? data.data : s));
          patchAdminCache({ suggestions: next, suggestionsAt: Date.now(), activityLogsAt: 0, activityStatsAt: 0 });
          return next;
        });
        if (selectedSuggestion?._id === id) {
          setSelectedSuggestion(data.data);
        }
        return { success: true };
      }
      showNotification(data.message || 'Failed to delete internal note', 'error');
      return { success: false };
    } catch (error) {
      showNotification('Error deleting internal note', 'error');
      return { success: false };
    }
  };

  const updatePriority = async (id, priority) => {
    try {
      const res = await adminFetch(`${API_URL}/api/admin/suggestions/${id}/priority`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ priority })
      });

      const data = await res.json();
      if (data.success) {
        showNotification('Priority updated');
        fetchSuggestions();
        if (selectedSuggestion?._id === id) {
          setSelectedSuggestion(data.data);
        }
      }
    } catch (error) {
      showNotification('Error updating priority', 'error');
    }
  };

  // Bulk selection functions
  const toggleSelectItem = (id) => {
    setSelectedIds(prev =>
      prev.includes(id)
        ? prev.filter(item => item !== id)
        : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === suggestions.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(suggestions.map(s => s._id));
    }
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  const handleBulkAction = async () => {
    if (selectedIds.length === 0) return;

    try {
      if (bulkActionType === 'restore') {
        const res = await adminFetch(`${API_URL}/api/admin/suggestions/bulk-restore`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: selectedIds })
        });
        const data = await res.json();
        if (data.success) {
          showNotification(`${selectedIds.length} suggestion(s) restored to inbox`);
          setSelectedIds([]);
          setBulkSelectMode(false);
          setBulkDeleteModalOpen(false);
          fetchSuggestions();
          fetchStats();
        }
      } else if (bulkActionType === 'permanent') {
        const res = await adminFetch(`${API_URL}/api/admin/suggestions/bulk-delete`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: selectedIds })
        });
        const data = await res.json();
        if (data.success) {
          showNotification(`${selectedIds.length} suggestion(s) permanently deleted`);
          setSelectedIds([]);
          setBulkSelectMode(false);
          setBulkDeleteModalOpen(false);
          fetchSuggestions();
          fetchStats();
        }
      } else {
        // Bulk Move to Trash (soft delete)
        const res = await adminFetch(`${API_URL}/api/admin/suggestions/bulk-trash`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: selectedIds })
        });
        const data = await res.json();
        if (data.success) {
          showNotification(`${selectedIds.length} suggestion(s) moved to trash`);
          setSelectedIds([]);
          setBulkSelectMode(false);
          setBulkDeleteModalOpen(false);
          fetchSuggestions();
          fetchStats();
        }
      }
    } catch (error) {
      showNotification('Error performing bulk operation', 'error');
    }
  };

  const handleLogout = async () => {
    // Log logout activity to server (records audit log and sets admin presence offline)
    try {
      await adminFetch(`${API_URL}/api/admin/logout`, {
        method: 'POST'
      });
    } catch (error) {
      console.error('Error logging logout:', error);
    }

    // Clear student auth & Google session
    if (logout) {
      await logout();
    }

    // Clear admin session data (including session-scoped 2FA token and cached admin snapshot)
    clearAdminCache();
    sessionStorage.removeItem('adminInfo');
    sessionStorage.removeItem('innovoice_admin_2fa_token');
    setIsAuthenticated(false);
    setRequires2FA(false);
    setTwoFactorEnabled(false);
    setAdminInfo(null);

    // Redirect to home page
    navigate('/');
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  };

  const getStatusInfo = (status) => STATUS_OPTIONS.find(s => s.value === status) || STATUS_OPTIONS[0];
  const getPriorityInfo = (priority) => PRIORITY_OPTIONS.find(p => p.value === priority) || PRIORITY_OPTIONS[1];

  // Helper to get admin color by role (honors env-configured hex color, falls back to deterministic institutional palette)
  const getAdminColor = (role, explicitColor) => {
    if (explicitColor && /^#[0-9a-fA-F]{3,8}$/.test(String(explicitColor).trim())) {
      return String(explicitColor).trim();
    }
    const colors = {
      'executive': '#9F1239',         // Burgundy (Institutional Primary)
      'developer': '#374151',         // Dark Slate
      'press_secretary': '#475569',   // Medium Slate
      'network_secretary': '#64748B'  // Neutral Slate
    };
    if (colors[role]) return colors[role];

    const fallbackPalette = ['#0F766E', '#1D4ED8', '#6D28D9', '#B45309', '#4338CA', '#0369A1'];
    const key = String(role || '');
    let hash = 0;
    for (let i = 0; i < key.length; i += 1) {
      hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
    }
    return fallbackPalette[hash % fallbackPalette.length] || '#475569';
  };

  // Helper to format action names
  const formatAction = (action) => {
    const actionLabels = {
      'login': 'logged in',
      'logout': 'logged out',
      'session_ended': 'session ended (tab closed)',
      'view_suggestion': 'viewed suggestion',
      'update_status': 'updated status',
      'update_priority': 'updated priority',
      'archive_suggestion': 'archived suggestion',
      'unarchive_suggestion': 'unarchived suggestion',
      'delete_suggestion': 'deleted suggestion',
      'bulk_delete': 'bulk deleted suggestions',
      'restore_suggestion': 'restored suggestion',
      'permanent_delete': 'permanently deleted',
      'empty_trash': 'emptied trash',
      'mark_read': 'marked as read',
      'add_internal_note': 'added internal officer note',
      'delete_internal_note': 'deleted internal officer note',
      '2fa_enabled': 'enabled two-factor authentication',
      '2fa_disabled': 'disabled two-factor authentication',
      '2fa_verified': 'verified 2FA sign-in',
      '2fa_devices_revoked': 'revoked trusted 2FA devices'
    };
    return actionLabels[action] || action;
  };

  // Helper to get structured badge info for an action (Strictly Semantic & Neutral)
  const getActionBadge = (action) => {
    switch (action) {
      case 'update_status':
        return { label: 'Status Changed', color: '#03543F', bg: '#DEF7EC', border: '#BCF0DA', icon: <IconArrowsExchange size={14} />, category: 'status' };
      case 'update_priority':
        return { label: 'Priority Changed', color: '#92400E', bg: '#FEF3C7', border: '#FDE68A', icon: <IconFlame size={14} />, category: 'status' };
      case 'archive_suggestion':
        return { label: 'Archived', color: '#374151', bg: '#F1F5F9', border: '#CBD5E1', icon: <IconArchive size={14} />, category: 'triage' };
      case 'unarchive_suggestion':
        return { label: 'Unarchived', color: '#374151', bg: '#F1F5F9', border: '#CBD5E1', icon: <IconArchiveOff size={14} />, category: 'triage' };
      case 'delete_suggestion':
        return { label: 'Moved to Trash', color: '#B91C1C', bg: '#FEE2E2', border: '#F8B4B4', icon: <IconTrash size={14} />, category: 'triage' };
      case 'restore_suggestion':
        return { label: 'Restored from Trash', color: '#03543F', bg: '#DEF7EC', border: '#BCF0DA', icon: <IconArrowBackUp size={14} />, category: 'triage' };
      case 'permanent_delete':
      case 'empty_trash':
        return { label: 'Permanently Deleted', color: '#B91C1C', bg: '#FEE2E2', border: '#F8B4B4', icon: <IconTrashX size={14} />, category: 'triage' };
      case 'bulk_delete':
        return { label: 'Permanently Deleted (Bulk)', color: '#B91C1C', bg: '#FEE2E2', border: '#F8B4B4', icon: <IconChecklist size={14} />, category: 'bulk' };
      case 'login':
        return { label: 'Officer Signed In', color: '#9F1239', bg: '#FCE7F3', border: 'rgba(159, 18, 57, 0.25)', icon: <IconLogin size={14} />, category: 'auth' };
      case 'logout':
        return { label: 'Officer Signed Out', color: '#475569', bg: '#F1F5F9', border: '#CBD5E1', icon: <IconLogout size={14} />, category: 'auth' };
      case 'session_ended':
        return { label: 'Session Ended', color: '#64748B', bg: '#F8FAFC', border: '#E2E8F0', icon: <IconClock size={14} />, category: 'auth' };
      case 'view_suggestion':
        return { label: 'Viewed Suggestion', color: '#374151', bg: '#F1F5F9', border: '#CBD5E1', icon: <IconEye size={14} />, category: 'status' };
      case 'mark_read':
        return { label: 'Marked as Read', color: '#374151', bg: '#F1F5F9', border: '#CBD5E1', icon: <IconCheck size={14} />, category: 'status' };
      case 'add_internal_note':
        return { label: 'Internal Note Added', color: '#B45309', bg: '#FEF3C7', border: '#FDE68A', icon: <IconShieldLock size={14} />, category: 'status' };
      case 'delete_internal_note':
        return { label: 'Internal Note Deleted', color: '#475569', bg: '#F1F5F9', border: '#CBD5E1', icon: <IconTrash size={14} />, category: 'triage' };
      case '2fa_enabled':
        return { label: '2FA Enabled', color: '#03543F', bg: '#DEF7EC', border: '#BCF0DA', icon: <IconShieldCheck size={14} />, category: 'auth' };
      case '2fa_disabled':
        return { label: '2FA Disabled', color: '#B91C1C', bg: '#FEE2E2', border: '#F8B4B4', icon: <IconShieldLock size={14} />, category: 'auth' };
      case '2fa_verified':
        return { label: '2FA Verified', color: '#9F1239', bg: '#FCE7F3', border: 'rgba(159, 18, 57, 0.25)', icon: <IconShieldCheck size={14} />, category: 'auth' };
      case '2fa_devices_revoked':
        return { label: 'Trusted Devices Revoked', color: '#92400E', bg: '#FEF3C7', border: '#FDE68A', icon: <IconDevices size={14} />, category: 'auth' };
      default:
        return { label: formatAction(action), color: '#475569', bg: '#F1F5F9', border: '#CBD5E1', icon: <IconActivity size={14} />, category: 'other' };
    }
  };

  // Helper for human-friendly relative time
  const formatRelativeTime = (dateString) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now - date;
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffSec < 45) return 'Just now';
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHour < 24) return `${diffHour}h ago`;
    if (diffDay < 7) return `${diffDay}d ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getLogAdminAvatar = (log) => {
    if (!log) return null;
    if (log.adminPicture) return log.adminPicture;

    const email = (log.adminEmail || '').toLowerCase().trim();

    if (student?.picture && ((email && email === student?.email?.toLowerCase()) || log.adminRole === adminInfo?.role || log.adminLabel === adminInfo?.label)) {
      return student.picture;
    }
    if (adminInfo?.picture && ((email && email === adminInfo?.email?.toLowerCase()) || log.adminRole === adminInfo?.role || log.adminLabel === adminInfo?.label)) {
      return adminInfo.picture;
    }

    // Check online admins
    const matchedOnline = onlineAdmins.find(a => 
      (email && a.email && a.email.toLowerCase() === email) || 
      (a.role && a.role === log.adminRole) || 
      (a.label && a.label === log.adminLabel)
    );
    if (matchedOnline?.picture) return matchedOnline.picture;

    return null;
  };

  const getLogAdminName = (log) => {
    if (!log) return 'SSG Admin';
    if (log.adminName) return log.adminName;

    const email = (log.adminEmail || '').toLowerCase().trim();

    if (student?.name && ((email && email === student?.email?.toLowerCase()) || log.adminRole === adminInfo?.role || log.adminLabel === adminInfo?.label)) {
      return student.name;
    }
    if (adminInfo?.name && (log.adminRole === adminInfo?.role || log.adminLabel === adminInfo?.label)) {
      return adminInfo.name;
    }

    return log.adminLabel || log.adminRole?.replace('_', ' ') || 'SSG Admin';
  };

  // Skeleton Loaders for Panel Items
  const renderDashboardSkeleton = () => (
    <div className="dashboard-skeleton-wrapper">
      <div className="banner-skeleton-card skeleton-box" />
      <div className="stats-grid-skeleton">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="stat-skeleton-card skeleton-box" />
        ))}
      </div>
      <div className="charts-row-skeleton">
        <div className="chart-skeleton-card skeleton-box" />
        <div className="chart-skeleton-card skeleton-box" />
      </div>
    </div>
  );

  const renderSuggestionsSkeleton = () => (
    <div className="suggestions-skeleton-wrapper">
      <div className="list-skeleton-col">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="card-skeleton-item skeleton-box" />
        ))}
      </div>
      <div className="detail-skeleton-col desktop-only">
        <div className="panel-skeleton-item skeleton-box" />
        <div className="panel-skeleton-item skeleton-box" />
      </div>
    </div>
  );

  const renderActivityLogsSkeleton = () => (
    <div className="activity-skeleton-wrapper">
      <div className="stats-skeleton-row">
        {[1, 2, 3].map(i => (
          <div key={i} className="stat-skeleton-item skeleton-box" />
        ))}
      </div>
      <div className="timeline-skeleton-list">
        {[1, 2, 3, 4, 5].map(i => (
          <div key={i} className="timeline-skeleton-item skeleton-box" />
        ))}
      </div>
    </div>
  );

  // Export Activity Logs as CSV (exports full filtered dataset up to 1,000 logs)
  const exportActivityLogsCSV = async () => {
    try {
      showNotification('Preparing CSV export...', 'info');

      const activeFilters = activityFiltersRef.current;
      let dateFrom = activeFilters.dateFrom;
      let dateTo = activeFilters.dateTo;
      if (activeFilters.datePreset !== 'all' && activeFilters.datePreset !== 'custom') {
        const range = getDateRange(activeFilters.datePreset);
        dateFrom = range.from;
        dateTo = range.to;
      }

      const params = new URLSearchParams({
        page: 1,
        limit: 1000,
        ...(activeFilters.adminRole !== 'all' && { adminRole: activeFilters.adminRole }),
        ...(activeFilters.action !== 'all' && { action: activeFilters.action }),
        ...(activeFilters.search && { search: activeFilters.search }),
        ...(dateFrom && { dateFrom }),
        ...(dateTo && { dateTo })
      });

      const res = await adminFetch(`${API_URL}/api/admin/activity-logs?${params}`);
      const data = await res.json();
      const logsToExport = (data.success && data.data && data.data.length > 0) ? data.data : activityLogs;

      if (!logsToExport || logsToExport.length === 0) {
        showNotification('No activity logs match the selected filter to export', 'error');
        return;
      }

      const headers = ['Timestamp', 'Officer Name', 'Officer Email', 'Officer Role', 'Officer Label', 'Action Type', 'Tracking Code', 'Suggestion Title', 'Details'];
      const rows = logsToExport.map(log => {
        const adminName = getLogAdminName(log);
        const adminEmail = log.adminEmail || '';
        const detailsStr = log.details ? JSON.stringify(log.details).replace(/"/g, '""') : '';
        return [
          `"${new Date(log.createdAt).toISOString()}"`,
          `"${(adminName || '').replace(/"/g, '""')}"`,
          `"${adminEmail.replace(/"/g, '""')}"`,
          `"${log.adminRole || ''}"`,
          `"${log.adminLabel || ''}"`,
          `"${formatAction(log.action)}"`,
          `"${log.suggestionTrackingCode || ''}"`,
          `"${(log.suggestionTitle || '').replace(/"/g, '""')}"`,
          `"${detailsStr}"`
        ].join(',');
      });

      const csvContent = [headers.join(','), ...rows].join('\n');
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.setAttribute('href', url);
      link.setAttribute('download', `innovice-activity-logs-${new Date().toISOString().split('T')[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showNotification(`Exported ${logsToExport.length} activity log(s) to CSV successfully!`, 'success');
    } catch (err) {
      console.error('Error exporting CSV:', err);
      showNotification('Failed to export activity logs to CSV', 'error');
    }
  };

  // Lock body scroll safely via shared ref-counted utility when modals or mobile drawer are open
  useBodyScrollLock(Boolean(
    inspectingLog ||
    cleanupModalOpen ||
    bulkDeleteModalOpen ||
    statusModalOpen ||
    deleteModalOpen ||
    photoModalOpen ||
    dateRangeModalOpen ||
    emptyTrashModalOpen ||
    activityDateModalOpen ||
    mobileSidebarOpen
  ));

  // Open suggestion directly from an activity log item
  const handleOpenReportFromLog = async (log) => {
    const rawTrackingCode = log.suggestionTrackingCode;
    const cleanTrackingCode = rawTrackingCode ? rawTrackingCode.replace(/^#/, '').trim() : '';
    const reportId = log.suggestionId;
    if (!cleanTrackingCode && !reportId) {
      showNotification('This event is not linked to a specific suggestion', 'info');
      return;
    }

    setInspectingLog(null);
    setActiveTab('suggestions');

    // First check in-memory suggestions list
    const match = suggestions.find(s => 
      (cleanTrackingCode && (s.trackingCode === cleanTrackingCode || s.trackingCode === rawTrackingCode)) || 
      (reportId && s._id === reportId)
    );

    if (match) {
      setSelectedSuggestion(match);
      markAsRead(match._id);
      if (cleanTrackingCode) {
        updateFilters(prev => ({ ...prev, search: cleanTrackingCode, view: 'active', category: 'all', status: 'all' }));
      }
      showNotification(`Viewing report #${match.trackingCode || 'selected'}`, 'success');
      return;
    }

    // Direct lookup by ID if available, otherwise fallback to search
    try {
      if (reportId) {
        const idRes = await adminFetch(`${API_URL}/api/admin/suggestions/${reportId}`);
        if (idRes.ok) {
          const idData = await idRes.json();
          if (idData.success && idData.data) {
            const found = idData.data;
            setSelectedSuggestion(found);
            markAsRead(found._id);
            setSuggestions(prev => {
              const exists = prev.some(p => p._id === found._id);
              return exists ? prev : [found, ...prev];
            });
            showNotification(`Viewing report #${found.trackingCode || 'selected'}`, 'success');
            return;
          }
        }
      }

      // Search by tracking code
      if (cleanTrackingCode) {
        const res = await adminFetch(`${API_URL}/api/admin/suggestions?search=${encodeURIComponent(cleanTrackingCode)}&view=all&limit=10`);
        if (res.ok) {
          const data = await res.json();
          if (data.success && data.data && data.data.length > 0) {
            const found = data.data.find(s => 
              s.trackingCode === cleanTrackingCode || 
              (reportId && s._id === reportId)
            ) || data.data[0];

            setSelectedSuggestion(found);
            markAsRead(found._id);
            setSuggestions(prev => {
              const exists = prev.some(p => p._id === found._id);
              return exists ? prev : [found, ...prev];
            });
            updateFilters(prev => ({ ...prev, search: cleanTrackingCode, view: 'active', category: 'all', status: 'all' }));
            showNotification(`Viewing report #${found.trackingCode || 'selected'}`, 'success');
            return;
          }
        }
      }
      showNotification(`Report #${cleanTrackingCode || 'selected'} opened`, 'info');
    } catch (err) {
      console.error('Error opening report from log:', err);
    }
  };

  // While validating student session/token or server 2FA status on initial mount, avoid flashing the login card
  if (!isAuthenticated && !requires2FA && (!authChecked || (isAuthLoading && !student))) {
    return (
      <div className="admin-page">
        <div className="admin-login-page">
          <div className="login-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: 320, gap: '1rem' }}>
            <span className="lock-icon"><IconShieldCheck size={48} color="#9F1239" /></span>
            <p style={{ color: '#64748b', fontSize: '0.95rem' }}>Verifying administrative credentials...</p>
          </div>
        </div>
      </div>
    );
  }

  // Two-Factor Authentication Verification Gate
  if (requires2FA && !isAuthenticated) {
    return (
      <AdminTwoFactorChallenge
        adminInfo={adminInfo}
        method={twoFactorChallenge.method}
        emailMasked={twoFactorChallenge.emailMasked}
        adminFetch={adminFetch}
        onVerified={(msg) => {
          setRequires2FA(false);
          setIsAuthenticated(true);
          showNotification(msg || 'Two-factor verification successful');
        }}
        onSignOut={handleLogout}
        onBackHome={() => navigate('/')}
      />
    );
  }

  // Login Screen / Google Officer Access Guard
  if (!isAuthenticated) {
    return (
      <div className="admin-page">
        <div className="admin-login-page">
          <div className="login-card">
            <button className="back-home-btn" onClick={() => navigate('/')}>
              ← Back to Student View
            </button>
            <div className="login-header">
              <span className="lock-icon"><IconShieldCheck size={48} color="#6366f1" /></span>
              <h2>SSG Officer Portal</h2>
              <p>Restricted access for authorized SSG Officers & Administrators</p>
            </div>

            {student ? (
              <div className="admin-restricted-notice">
                <div className="restricted-badge">
                  <IconAlertTriangle size={20} color="#f59e0b" />
                  <span>Access Restricted</span>
                </div>
                <p className="restricted-desc">
                  You are signed in as <strong>{student.email}</strong>, but this account is not in the authorized SSG Officer directory.
                </p>
                <div className="restricted-actions">
                  <button 
                    type="button" 
                    className="switch-account-btn" 
                    onClick={async () => {
                      await logout();
                    }}
                  >
                    Switch Google Account
                  </button>
                  <button 
                    type="button" 
                    className="return-home-btn" 
                    onClick={() => navigate('/')}
                  >
                    Return to Student Portal
                  </button>
                </div>
              </div>
            ) : (
              <div className="admin-google-auth-box">
                <p className="auth-instructions">
                  Please sign in with your official CTU / SSG Google Account to verify your administrative credentials.
                </p>
                <div className="google-login-center">
                  <GoogleLogin
                    onSuccess={async (credentialResponse) => {
                      if (credentialResponse?.credential) {
                        setIsLoading(true);
                        setLoginError('');
                        const res = await loginWithGoogle(credentialResponse.credential);
                        setIsLoading(false);
                        if (!res.success) {
                          setLoginError(res.message || 'Authentication failed');
                        }
                      }
                    }}
                    onError={() => {
                      setLoginError('Google sign-in was canceled or failed.');
                    }}
                    theme="filled_blue"
                    size="large"
                    shape="pill"
                    text="continue_with"
                    locale="en"
                  />
                </div>
                {loginError && <div className="error-msg">{loginError}</div>}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Admin Dashboard with Sidebar
  return (
    <div className={`admin-page ${darkMode ? 'dark-mode' : 'light-mode'}`}>
      <div className={`admin-layout ${sidebarHovered ? 'sidebar-hovered' : 'sidebar-collapsed'}`}>
        {notification && (
          <div className={`admin-notification ${notification.type}`}>
            {notification.message}
          </div>
        )}

        {/* Real-time Incoming Live Suggestion Toast Alerts */}
        <div className="live-alert-container">
          {liveAlerts.map((alert) => (
            <div key={alert.alertId} className={`live-alert-toast priority-${alert.priority || 'medium'}`}>
              <div className="live-alert-icon-wrap">
                <span className="live-alert-ping" />
                <IconBellRinging size={20} className="bell-svg" />
              </div>
              <div className="live-alert-body">
                <div className="live-alert-header">
                  <span className="live-alert-tag"><IconFlame size={13} /> NEW SUBMISSION</span>
                  <span className="live-alert-time">Just now</span>
                </div>
                <h4 className="live-alert-title">{alert.title}</h4>
                <div className="live-alert-meta">
                  <span className="meta-pill cat">{alert.category}</span>
                  <span className={`meta-pill pri pri-${alert.priority}`}>{alert.priority}</span>
                  <span className="meta-sub">
                    {alert.isAnonymous ? (
                      <span className="sub-tag"><IconShieldLock size={13} /> Anonymous</span>
                    ) : (
                      <span className="sub-tag"><IconUser size={13} /> {alert.submitterName || 'Verified Student'}</span>
                    )}
                  </span>
                </div>
              </div>
              <div className="live-alert-actions">
                <button
                  type="button"
                  className="btn-view-alert"
                  onClick={() => {
                    setActiveTab('suggestions');
                    setSelectedSuggestion(alert);
                    setLiveAlerts(prev => prev.filter(a => a.alertId !== alert.alertId));
                  }}
                >
                  View
                </button>
                <button
                  type="button"
                  className="btn-dismiss-alert"
                  onClick={() => setLiveAlerts(prev => prev.filter(a => a.alertId !== alert.alertId))}
                  title="Dismiss alert"
                >
                  <IconX size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Date Range Modal */}
        {dateRangeModalOpen && (
          <div className="date-modal-overlay" onClick={() => setDateRangeModalOpen(false)}>
            <div className="date-range-modal" onClick={(e) => e.stopPropagation()}>
              <div className="date-modal-header">
                <h3>
                  <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                    <path d="M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20a2 2 0 002 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 16H5V9h14v11z" />
                  </svg>
                  Select Date Range
                </h3>
                <button className="close-modal-btn" onClick={() => setDateRangeModalOpen(false)}>
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                    <path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
                  </svg>
                </button>
              </div>

              <div className="date-modal-body">
                <div className="date-range-visual">
                  {/* From Date */}
                  <div className={`date-picker-card ${tempDateFrom ? 'has-date' : ''}`}>
                    <div className="date-card-header">
                      <span className="date-label">FROM</span>
                      <div className="date-icon">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                          <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10 10-4.5 10-10S17.5 2 12 2zm4.2 14.2L11 13V7h1.5v5.2l4.5 2.7-.8 1.3z" />
                        </svg>
                      </div>
                    </div>
                    <input
                      type="date"
                      value={tempDateFrom}
                      onChange={(e) => setTempDateFrom(e.target.value)}
                      max={tempDateTo || undefined}
                    />
                    <div className="date-preview">
                      {tempDateFrom ? (
                        <>
                          <span className="day">{new Date(tempDateFrom + 'T00:00:00').getDate()}</span>
                          <span className="month-year">
                            {new Date(tempDateFrom + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                          </span>
                        </>
                      ) : (
                        <span className="placeholder">Select start date</span>
                      )}
                    </div>
                  </div>

                  {/* Connection Line */}
                  <div className="date-connection">
                    <div className="connection-line">
                      <div className={`line-fill ${tempDateFrom && tempDateTo ? 'active' : ''}`} />
                    </div>
                    <div className={`connection-icon ${tempDateFrom && tempDateTo ? 'active' : ''}`}>
                      <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
                        <path d="M16.01 11H4v2h12.01v3L20 12l-3.99-4z" />
                      </svg>
                    </div>
                    {tempDateFrom && tempDateTo && (
                      <div className="days-between">
                        {Math.ceil((new Date(tempDateTo) - new Date(tempDateFrom)) / (1000 * 60 * 60 * 24))} days
                      </div>
                    )}
                  </div>

                  {/* To Date */}
                  <div className={`date-picker-card ${tempDateTo ? 'has-date' : ''}`}>
                    <div className="date-card-header">
                      <span className="date-label">TO</span>
                      <div className="date-icon">
                        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
                          <path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z" />
                        </svg>
                      </div>
                    </div>
                    <input
                      type="date"
                      value={tempDateTo}
                      onChange={(e) => setTempDateTo(e.target.value)}
                      min={tempDateFrom || undefined}
                    />
                    <div className="date-preview">
                      {tempDateTo ? (
                        <>
                          <span className="day">{new Date(tempDateTo + 'T00:00:00').getDate()}</span>
                          <span className="month-year">
                            {new Date(tempDateTo + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                          </span>
                        </>
                      ) : (
                        <span className="placeholder">Select end date</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Quick Presets */}
                <div className="quick-presets">
                  <span className="presets-label">Quick select:</span>
                  <div className="preset-buttons">
                    {[
                      { label: 'Last 7 days', days: 7 },
                      { label: 'Last 30 days', days: 30 },
                      { label: 'Last 90 days', days: 90 },
                      { label: 'This year', days: 'year' }
                    ].map(preset => (
                      <button
                        key={preset.label}
                        className="preset-btn"
                        onClick={() => {
                          const to = new Date();
                          const from = new Date();
                          if (preset.days === 'year') {
                            from.setMonth(0, 1);
                          } else {
                            from.setDate(from.getDate() - preset.days);
                          }
                          setTempDateFrom(from.toISOString().split('T')[0]);
                          setTempDateTo(to.toISOString().split('T')[0]);
                        }}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="date-modal-footer">
                <button
                  className="clear-btn"
                  onClick={() => {
                    setTempDateFrom('');
                    setTempDateTo('');
                  }}
                >
                  Clear
                </button>
                <button
                  className="apply-btn"
                  disabled={!tempDateFrom && !tempDateTo}
                  onClick={() => {
                    updateFilters(prev => ({
                      ...prev,
                      datePreset: 'custom',
                      dateFrom: tempDateFrom ? new Date(tempDateFrom).toISOString() : '',
                      dateTo: tempDateTo ? new Date(tempDateTo + 'T23:59:59').toISOString() : ''
                    }));
                    setDateRangeModalOpen(false);
                  }}
                >
                  Apply Range
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Mobile Header */}
        <div className="mobile-header">
          <button className="menu-toggle" onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}>
            <svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor">
              <path d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z" />
            </svg>
          </button>
          <div className="mobile-brand">
            <div className="brand-logos-mobile">
              <img src="/ctu_logo.jpg" alt="CTU" className="brand-logo-seal" />
              <img src="/ssg-logo.png" alt="SSG" className="brand-logo-seal ssg" />
            </div>
            <div className="mobile-brand-text">
              <span className="mobile-title">InnoVoice</span>
              <span className="mobile-pill">Admin</span>
            </div>
          </div>
          <button className="mobile-refresh" onClick={() => { fetchStats(); fetchSuggestions(); }}>
            <IconRefresh size={20} />
          </button>
        </div>

        {/* Sidebar Overlay for Mobile */}
        <div
          className={`sidebar-overlay ${mobileSidebarOpen ? 'active' : ''}`}
          onClick={() => setMobileSidebarOpen(false)}
        />

        {/* Sidebar */}
        <aside
          className={`admin-sidebar ${mobileSidebarOpen ? 'mobile-open' : ''} ${sidebarHovered ? 'sidebar-hovered' : 'sidebar-collapsed'}`}
          onMouseEnter={() => {
            if (window.innerWidth > 900) setSidebarHovered(true);
          }}
          onMouseLeave={() => {
            if (window.innerWidth > 900) setSidebarHovered(false);
          }}
        >
          <div className="sidebar-header">
            <div className="brand">
              <div className="brand-logos-pair">
                <img src="/ctu_logo.jpg" alt="CTU Logo" className="brand-logo-seal" />
                <img src="/ssg-logo.png" alt="SSG Logo" className="brand-logo-seal ssg" />
              </div>
              <div className="brand-text-block">
                <div className="brand-title-row">
                  <span className="brand-main-title">SSG InnoVoice</span>
                  <span className="brand-officer-pill">Admin</span>
                </div>
                <span className="brand-sub-tag">Student Suggestion Portal</span>
              </div>
            </div>
            <button
              className="close-sidebar mobile-only"
              onClick={() => setMobileSidebarOpen(false)}
            >
              <IconX size={20} />
            </button>
          </div>

          {/* Quick Switch to Student Portal View */}
          <div className="portal-switch-wrapper">
            <button
              type="button"
              className="portal-switch-btn"
              onClick={() => {
                setMobileSidebarOpen(false);
                navigate('/');
              }}
              title="Switch to Student Portal (keeps admin session active)"
            >
              <span className="nav-icon-slot">
                <IconArrowLeft size={18} />
              </span>
              <span className="portal-switch-label">Switch to Student View</span>
            </button>
          </div>

          <nav className="sidebar-nav">
            <button
              className={`nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('dashboard');
                setMobileSidebarOpen(false);
              }}
              title="Dashboard Overview"
            >
              <span className="nav-icon-slot">
                <IconLayoutDashboard size={20} />
              </span>
              <span className="nav-label">Overview</span>
            </button>

            <button
              className={`nav-item ${activeTab === 'suggestions' ? 'active' : ''} ${unreadCount > 0 ? 'has-unread' : ''}`}
              onClick={() => {
                setActiveTab('suggestions');
                setMobileSidebarOpen(false);
              }}
              title="Review Suggestions"
            >
              <span className="nav-icon-slot nav-icon-wrapper">
                <IconInbox size={20} />
                {unreadCount > 0 && <span className="unread-indicator">{unreadCount > 9 ? '9+' : unreadCount}</span>}
              </span>
              <span className="nav-label">Suggestions</span>
              <span className="nav-badge">{pagination.total}</span>
            </button>

            <button
              className={`nav-item ${activeTab === 'activity' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('activity');
                setMobileSidebarOpen(false);
              }}
              title="Activity Logs"
            >
              <span className="nav-icon-slot">
                <IconHistory size={20} />
              </span>
              <span className="nav-label">Activity Logs</span>
            </button>

            <button
              className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`}
              onClick={() => {
                setActiveTab('settings');
                setMobileSidebarOpen(false);
              }}
              title="Admin Settings"
            >
              <span className="nav-icon-slot">
                <IconSettings size={20} />
              </span>
              <span className="nav-label">Settings</span>
            </button>
          </nav>

          {/* Online Admins Section */}
          {onlineAdmins.length > 0 && (
            <div className="online-admins-section" title={`Online Officers (${onlineAdmins.length})`}>
              {/* Mini Collapsed Indicator */}
              <div className="online-collapsed-indicator">
                <div className="avatar-stack-mini">
                  {onlineAdmins.slice(0, 2).map((admin, idx) => (
                    <div
                      key={admin.label}
                      className="stack-avatar"
                      style={{
                        zIndex: 2 - idx,
                        marginLeft: idx > 0 ? '-8px' : '0',
                        background: admin.color || '#6366f1'
                      }}
                    >
                      {admin.picture ? (
                        <img src={admin.picture} alt={admin.label} referrerPolicy="no-referrer" />
                      ) : (
                        <span>{admin.label.charAt(0)}</span>
                      )}
                    </div>
                  ))}
                  <span className="online-pulse-dot" />
                </div>
              </div>

              {/* Expanded List Content */}
              <div className="online-expanded-content">
                <div className="online-header">
                  <span className="online-dot"></span>
                  <span className="online-title">Online Officers ({onlineAdmins.length})</span>
                </div>
                <div className="online-list">
                  {onlineAdmins.map(admin => (
                    <div key={admin.label} className="online-admin-item" title={`${admin.label}${admin.name ? ` (${admin.name})` : ''}`}>
                      {admin.picture ? (
                        <img src={admin.picture} alt={admin.label} className="online-avatar-img" referrerPolicy="no-referrer" />
                      ) : (
                        <div className="online-avatar" style={{ background: admin.color || '#6366f1' }}>
                          {admin.label.charAt(0)}
                        </div>
                      )}
                      <div className="online-info">
                        <span className="online-name">{admin.label}</span>
                        {admin.name && <span className="online-sub">{admin.name}</span>}
                      </div>
                      {admin.label === adminInfo?.label && <span className="you-badge">You</span>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          <div className="sidebar-footer">
            {/* Synchronized Google Officer Profile Card */}
            <div className="sidebar-user-card" title={student?.name || adminInfo?.label || 'SSG Officer'}>
              <div className="user-avatar-wrap">
                {student?.picture || adminInfo?.picture ? (
                  <img
                    src={student?.picture || adminInfo?.picture}
                    alt={student?.name || 'Admin'}
                    className="user-google-avatar"
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="user-fallback-avatar" style={{ background: adminInfo?.color || '#8b5cf6' }}>
                    {(student?.name || adminInfo?.label || 'A').charAt(0).toUpperCase()}
                  </div>
                )}
                <span className="online-pulse-dot" />
              </div>
              <div className="user-text-info">
                <span className="user-full-name">{student?.name || adminInfo?.label || 'SSG Officer'}</span>
                <span className="user-email-address">{student?.email || adminInfo?.email || 'Officer Session'}</span>
                <div
                  className="user-role-tag"
                  style={{
                    backgroundColor: 'rgba(159, 18, 57, 0.28)',
                    borderColor: 'rgba(253, 164, 175, 0.45)',
                    color: '#FCE7F3'
                  }}
                >
                  <IconShieldCheck size={12} />
                  <span>{adminInfo?.label || 'SSG Officer'}</span>
                </div>
              </div>
            </div>

            <div className="sidebar-footer-controls">
              {/* Dedicated Sign Out Button (Sound & Appearance now live in Settings) */}
              <button 
                type="button" 
                className="sidebar-signout-btn" 
                onClick={handleLogout} 
                title="Sign out and end admin session"
              >
                <span className="control-icon">
                  <IconLogout size={18} className="signout-icon" />
                </span>
                <span className="signout-label">Sign Out</span>
              </button>
            </div>
          </div>
        </aside>

        {/* Main Content */}
        <main className="admin-main">

          {/* Dashboard Tab (Actionable Command Overview) */}
          {activeTab === 'dashboard' && (
            <AdminDashboard
              stats={stats}
              statsLoading={statsLoading}
              suggestions={suggestions}
              unreadCount={unreadCount}
              student={student}
              adminInfo={adminInfo}
              lastSynced={lastSynced}
              dashboardRefreshing={dashboardRefreshing}
              formatSyncedTime={formatSyncedTime}
              formatRelativeTime={formatRelativeTime}
              onRefresh={async () => {
                setDashboardRefreshing(true);
                await Promise.all([fetchStats(), fetchSuggestions()]);
                setLastSynced(new Date());
                setDashboardRefreshing(false);
              }}
              onNavigateSuggestions={(overrides = {}) => {
                updateFilters({
                  category: 'all',
                  status: 'all',
                  priority: 'all',
                  unread: false,
                  search: '',
                  datePreset: 'all',
                  dateFrom: '',
                  dateTo: '',
                  sort: 'newest',
                  view: 'active',
                  identity: 'all',
                  ...overrides
                });
                setActiveTab('suggestions');
              }}
              onOpenSuggestion={(item) => {
                setSelectedSuggestion(item);
                if (item?._id) {
                  markAsRead(item._id);
                }
                setActiveTab('suggestions');
              }}
            />
          )}

          {/* Suggestions Tab (Modern Linear / Plain Triage Inbox) */}
          {activeTab === 'suggestions' && (
            <AdminSuggestions
              suggestions={suggestions}
              isLoading={isLoading}
              suggestionsError={suggestionsError}
              stats={stats}
              pagination={pagination}
              unreadCount={unreadCount}
              filters={filters}
              selectedSuggestion={selectedSuggestion}
              bulkSelectMode={bulkSelectMode}
              selectedIds={selectedIds}
              STATUS_OPTIONS={STATUS_OPTIONS}
              PRIORITY_OPTIONS={PRIORITY_OPTIONS}
              CATEGORY_OPTIONS={CATEGORY_OPTIONS}
              DATE_PRESETS={DATE_PRESETS}
              SORT_OPTIONS={SORT_OPTIONS}
              IDENTITY_OPTIONS={IDENTITY_OPTIONS}
              REJECTION_PRESETS={REJECTION_PRESETS}
              renderCategoryIcon={renderCategoryIcon}
              renderIdentityIcon={renderIdentityIcon}
              renderSortIcon={renderSortIcon}
              getCategoryInfo={getCategoryInfo}
              getStatusInfo={getStatusInfo}
              getPriorityInfo={getPriorityInfo}
              formatDate={formatDate}
              formatRelativeTime={formatRelativeTime}
              isUnread={isUnread}
              updateFilters={updateFilters}
              setPagination={setPagination}
              fetchSuggestions={fetchSuggestions}
              setSelectedSuggestion={setSelectedSuggestion}
              markAsRead={markAsRead}
              toggleBulkSelectMode={toggleBulkSelectMode}
              toggleSelectItem={toggleSelectItem}
              toggleSelectAll={toggleSelectAll}
              clearSelection={clearSelection}
              setBulkSelectMode={setBulkSelectMode}
              setBulkActionType={setBulkActionType}
              setBulkDeleteModalOpen={setBulkDeleteModalOpen}
              setEmptyTrashModalOpen={setEmptyTrashModalOpen}
              setTempDateFrom={setTempDateFrom}
              setTempDateTo={setTempDateTo}
              setDateRangeModalOpen={setDateRangeModalOpen}
              archiveSuggestion={archiveSuggestion}
              restoreSuggestion={restoreSuggestion}
              updateStatus={updateStatus}
              updatePriority={updatePriority}
              adminInfo={adminInfo}
              addInternalNote={addInternalNote}
              deleteInternalNote={deleteInternalNote}
              setPendingDelete={setPendingDelete}
              setDeleteModalAction={setDeleteModalAction}
              setDeleteModalOpen={setDeleteModalOpen}
              setPhotoModalOpen={setPhotoModalOpen}
              showNotification={showNotification}
            />
          )}

          {/* Activity Logs & Audit Trail Tab */}
          {activeTab === 'activity' && (
            <AdminActivityLogs
              activityLogs={activityLogs}
              activityStats={activityStats}
              activityLoading={activityLoading}
              activityRefreshing={activityRefreshing}
              activityFilters={activityFilters}
              updateActivityFilters={updateActivityFilters}
              activityPagination={activityPagination}
              setActivityPagination={setActivityPagination}
              activityViewMode={activityViewMode}
              setActivityViewMode={setActivityViewMode}
              datePresets={DATE_PRESETS}
              adminInfo={adminInfo}
              onRefresh={async () => {
                setActivityRefreshing(true);
                await Promise.all([fetchActivityLogs(), fetchActivityStats()]);
                setActivityRefreshing(false);
                showNotification('Activity feed refreshed');
              }}
              onExportCSV={exportActivityLogsCSV}
              onOpenCleanup={async () => {
                setCleanupModalOpen(true);
                setDeprecatedLogsCount(null);
                try {
                  const res = await adminFetch(`${API_URL}/api/admin/activity-logs/deprecated-count`);
                  const data = await res.json();
                  if (data.success) {
                    setDeprecatedLogsCount(data.count);
                  }
                } catch (error) {
                  console.error('Error fetching deprecated count:', error);
                }
              }}
              onInspectLog={setInspectingLog}
              onOpenReportFromLog={handleOpenReportFromLog}
              getAdminColor={getAdminColor}
              getLogAdminAvatar={getLogAdminAvatar}
              getLogAdminName={getLogAdminName}
              formatDate={formatDate}
              formatRelativeTime={formatRelativeTime}
              formatAction={formatAction}
            />
          )}

          {/* Settings & Two-Factor Security Tab */}
          {activeTab === 'settings' && (
            <AdminSettings
              adminInfo={adminInfo}
              soundEnabled={soundEnabled}
              onToggleSound={(val) => setSoundEnabled(Boolean(val))}
              onPlayTestChime={playNotificationChime}
              darkMode={darkMode}
              onToggleDarkMode={(val) => setDarkMode(Boolean(val))}
              adminFetch={adminFetch}
              showNotification={showNotification}
              onTwoFactorStatusChange={handleTwoFactorStatusChange}
            />
          )}
        </main>

        {/* Top-Level Event Inspector Drawer / Modal (outside transform-containing layout) */}
        {inspectingLog && (
          <div className="event-inspector-overlay" onClick={() => setInspectingLog(null)}>
            <div className="event-inspector-modal" onClick={(e) => e.stopPropagation()}>
              <div className="inspector-header">
                <div className="inspector-title-wrap">
                  <div className="inspector-icon-tile">
                    <IconShieldCheck size={22} className="shield-icon" />
                  </div>
                  <div className="inspector-header-info">
                    <h3>Activity Details</h3>
                    <span className="event-id">Event ID: <code>{inspectingLog._id || inspectingLog.id || 'N/A'}</code></span>
                  </div>
                </div>
                <button className="inspector-close-btn" onClick={() => setInspectingLog(null)} aria-label="Close Details">
                  <IconX size={18} />
                </button>
              </div>

              <div className="inspector-body">
                {/* Officer Identity Card */}
                <div className="inspector-section">
                  <h4 className="section-title">
                    <IconShield size={16} />
                    <span>Officer</span>
                  </h4>
                  <div className="inspector-officer-card">
                    {(() => {
                      const avatarUrl = getLogAdminAvatar(inspectingLog);
                      const adminName = getLogAdminName(inspectingLog);
                      const roleLabel = inspectingLog.adminLabel || inspectingLog.adminRole?.replace('_', ' ');

                      return (
                        <>
                          <div className="officer-avatar-box">
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={adminName}
                                className="officer-avatar-img"
                                referrerPolicy="no-referrer"
                                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                              />
                            ) : (
                              <span className="officer-avatar-fallback">{(adminName || 'A').charAt(0).toUpperCase()}</span>
                            )}
                          </div>
                          <div className="officer-details">
                            <div className="officer-name">{adminName}</div>
                            <div className="officer-role-pill">{roleLabel?.toUpperCase()}</div>
                          </div>
                        </>
                      );
                    })()}
                  </div>
                </div>

                {/* Event Action & Badges */}
                <div className="inspector-section">
                  <h4 className="section-title">
                    <IconActivity size={16} />
                    <span>Action Taken</span>
                  </h4>
                  <div className="inspector-action-box">
                    {(() => {
                      const b = getActionBadge(inspectingLog.action);
                      return (
                        <div className="action-name-display">
                          <span className="action-icon-wrap" style={{ color: b.color || '#9F1239' }}>
                            {b.icon}
                          </span>
                          <span className="action-label-text">{b.label}</span>
                        </div>
                      );
                    })()}
                    <div className="action-raw-badge">
                      <span className="raw-label">Action Key:</span>
                      <code>{inspectingLog.action}</code>
                    </div>
                  </div>
                </div>

                {/* Target Suggestion Report */}
                {inspectingLog.suggestionTrackingCode && (
                  <div className="inspector-section">
                    <h4 className="section-title">
                      <IconInbox size={16} />
                      <span>Related Suggestion</span>
                    </h4>
                    <div className="inspector-target-card">
                      <div className="target-tracking">
                        <span className="tracking-code-pill large">#{inspectingLog.suggestionTrackingCode}</span>
                      </div>
                      <div className="target-title">{inspectingLog.suggestionTitle || 'No title provided'}</div>
                      <button
                        type="button"
                        className="target-navigate-btn"
                        onClick={() => handleOpenReportFromLog(inspectingLog)}
                      >
                        <IconExternalLink size={16} />
                        <span>View Suggestion</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Before / After State Changes */}
                {inspectingLog.details && Object.keys(inspectingLog.details).length > 0 && (
                  <div className="inspector-section">
                    <h4 className="section-title">
                      <IconArrowsExchange size={16} />
                      <span>Changes Made (Before & After)</span>
                    </h4>
                    <div className="inspector-diff-grid">
                      {inspectingLog.details.oldStatus && inspectingLog.details.newStatus && (
                        <div className="diff-card">
                          <div className="diff-card-title">Status Change</div>
                          <div className="diff-values-row">
                            <div className="diff-box old">
                              <span className="box-label">OLD</span>
                              <span className="box-value">{inspectingLog.details.oldStatus}</span>
                            </div>
                            <IconChevronRight size={18} className="diff-arrow" />
                            <div className="diff-box new">
                              <span className="box-label">NEW</span>
                              <span className="box-value">{inspectingLog.details.newStatus}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {inspectingLog.details.oldPriority && inspectingLog.details.newPriority && (
                        <div className="diff-card">
                          <div className="diff-card-title">Priority Change</div>
                          <div className="diff-values-row">
                            <div className="diff-box old">
                              <span className="box-label">OLD</span>
                              <span className="box-value">{inspectingLog.details.oldPriority}</span>
                            </div>
                            <IconChevronRight size={18} className="diff-arrow" />
                            <div className="diff-box new">
                              <span className="box-label">NEW</span>
                              <span className="box-value">{inspectingLog.details.newPriority}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {inspectingLog.details.count && (
                        <div className="diff-card full">
                          <div className="diff-card-title">Submissions Affected</div>
                          <div className="diff-count-value">{inspectingLog.details.count} records affected</div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Timestamp & Security Context */}
                <div className="inspector-section">
                  <h4 className="section-title">
                    <IconClock size={16} />
                    <span>Date & Time Recorded</span>
                  </h4>
                  <div className="inspector-metadata-grid">
                    <div className="meta-item">
                      <span className="meta-label">Date & Time:</span>
                      <span className="meta-value date-val">{formatDate(inspectingLog.createdAt)}</span>
                    </div>
                    <div className="meta-item">
                      <span className="meta-label">Time Passed:</span>
                      <span className="meta-value age-val">{formatRelativeTime(inspectingLog.createdAt)}</span>
                    </div>
                    <div className="meta-item iso-item">
                      <span className="meta-label">System Timestamp:</span>
                      <span className="meta-value iso-val"><code>{new Date(inspectingLog.createdAt).toISOString()}</code></span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="inspector-footer">
                <button
                  type="button"
                  className="inspector-done-btn"
                  onClick={() => setInspectingLog(null)}
                >
                  Close Details
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 1. Single Suggestion Delete / Move to Trash Modal */}
        {deleteModalOpen && pendingDelete && (
          <div className="delete-modal-overlay" onClick={() => { setDeleteModalOpen(false); setPendingDelete(null); setTrashReason(''); }}>
            <div className="delete-confirm-modal" onClick={(e) => e.stopPropagation()}>
              <div className="delete-modal-icon">
                <div className="icon-circle">
                  {deleteModalAction === 'permanent' ? <IconTrashX size={36} /> : <IconTrash size={36} />}
                </div>
              </div>
              <div className="delete-modal-content">
                <h3>{deleteModalAction === 'permanent' ? 'Delete Permanently?' : 'Move to Trash?'}</h3>
                <p>
                  {deleteModalAction === 'permanent'
                    ? 'This action cannot be undone. All suggestion data and attachments will be permanently deleted from the system.'
                    : 'This suggestion will be moved to the Trash bin. An update notice will be shown to the student if they check their tracking code.'}
                </p>
                <div className="delete-preview-card">
                  <div className="preview-header">
                    <span className="tracking-code">#{pendingDelete.trackingCode}</span>
                    <span className="category">
                      <span className="category-icon">{getCategoryInfo(pendingDelete.category).icon}</span>
                      {getCategoryInfo(pendingDelete.category).label}
                    </span>
                  </div>
                  <h4>{pendingDelete.title}</h4>
                  <p className="preview-content">{pendingDelete.content?.substring(0, 90)}...</p>
                </div>

                {deleteModalAction !== 'permanent' && (
                  <div className="trash-dismissal-box">
                    <label htmlFor="trash-dismissal-reason">
                      <IconInfoCircle size={14} />
                      <span>Reason for moving to Trash (Optional):</span>
                    </label>
                    <div className="reason-chips">
                      {TRASH_PRESETS.map((preset, idx) => (
                        <button
                          key={idx}
                          type="button"
                          className={`reason-chip ${trashReason === preset.text ? 'active' : ''}`}
                          onClick={() => setTrashReason(preset.text)}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                    <input
                      id="trash-dismissal-reason"
                      type="text"
                      className="trash-reason-input"
                      placeholder="e.g. Duplicate suggestion or forwarded to university administration..."
                      value={trashReason}
                      onChange={(e) => setTrashReason(e.target.value)}
                    />
                    <span className="trash-hint">
                      Students tracking this code will be able to see this reason.
                    </span>
                  </div>
                )}
              </div>
              <div className="delete-modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => { setDeleteModalOpen(false); setPendingDelete(null); setTrashReason(''); }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="confirm-delete-btn"
                  onClick={() => {
                    if (deleteModalAction === 'permanent') {
                      permanentDeleteSuggestion(pendingDelete._id);
                    } else {
                      moveToTrash(pendingDelete._id, trashReason);
                    }
                  }}
                >
                  {deleteModalAction === 'permanent' ? 'Delete Permanently' : 'Move to Trash'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 2. Bulk Suggestion Actions Modal */}
        {bulkDeleteModalOpen && selectedIds.length > 0 && (
          <div className="delete-modal-overlay" onClick={() => setBulkDeleteModalOpen(false)}>
            <div className="delete-confirm-modal bulk-delete-modal" onClick={(e) => e.stopPropagation()}>
              <div className="delete-modal-icon">
                <div className="icon-circle bulk">
                  {bulkActionType === 'restore' ? (
                    <IconArrowBackUp size={36} />
                  ) : bulkActionType === 'permanent' ? (
                    <IconTrashX size={36} />
                  ) : (
                    <IconTrash size={36} />
                  )}
                </div>
              </div>
              <div className="delete-modal-content">
                <h3>
                  {bulkActionType === 'restore'
                    ? `Restore ${selectedIds.length} Suggestion(s)?`
                    : bulkActionType === 'permanent'
                    ? `Permanently Delete ${selectedIds.length} Suggestion(s)?`
                    : `Move ${selectedIds.length} Suggestion(s) to Trash?`}
                </h3>
                <p>
                  {bulkActionType === 'restore'
                    ? `These ${selectedIds.length} suggestion(s) will be restored back to your Inbox.`
                    : bulkActionType === 'permanent'
                    ? `Warning: This will permanently delete ${selectedIds.length} suggestion(s). This action cannot be undone.`
                    : `These ${selectedIds.length} suggestion(s) will be moved to the Trash bin.`}
                </p>
              </div>
              <div className="delete-modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setBulkDeleteModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="confirm-delete-btn"
                  style={bulkActionType === 'restore' ? { background: 'linear-gradient(135deg, #10b981 0%, #059669 100%)' } : {}}
                  onClick={handleBulkAction}
                >
                  {bulkActionType === 'restore'
                    ? 'Restore Suggestions'
                    : bulkActionType === 'permanent'
                    ? 'Delete Permanently'
                    : 'Move to Trash'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 3. Empty Trash Bin Modal */}
        {emptyTrashModalOpen && (
          <div className="delete-modal-overlay" onClick={() => setEmptyTrashModalOpen(false)}>
            <div className="delete-confirm-modal" onClick={(e) => e.stopPropagation()}>
              <div className="delete-modal-icon">
                <div className="icon-circle">
                  <IconTrashX size={36} />
                </div>
              </div>
              <div className="delete-modal-content">
                <h3>Empty Trash Bin?</h3>
                <p>
                  Are you sure you want to permanently delete all items in the Trash bin? This action cannot be undone.
                </p>
              </div>
              <div className="delete-modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setEmptyTrashModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="confirm-delete-btn"
                  onClick={handleEmptyTrash}
                >
                  Empty Trash Now
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 4. Update Status with Resolution Notes Modal */}
        {statusModalOpen && pendingStatus && selectedSuggestion && (
          <div className="status-modal-overlay" onClick={() => setStatusModalOpen(false)}>
            <div
              className="status-update-modal"
              onClick={(e) => e.stopPropagation()}
              style={{ '--status-color': pendingStatus.color }}
            >
              <div className="status-modal-header">
                <div className="status-modal-icon">
                  <IconArrowsExchange size={24} />
                </div>
                <div className="status-modal-title">
                  <h3>Update Suggestion Status</h3>
                  <p>
                    Report <strong>#{selectedSuggestion.trackingCode}</strong>
                  </p>
                </div>
                <button className="close-status-modal" onClick={() => setStatusModalOpen(false)}>
                  <IconX size={18} />
                </button>
              </div>
              <div className="status-modal-body">
                <div className="status-change-preview">
                  <div className="status-from">
                    <span className="status-label">Current</span>
                    <span
                      className="status-badge"
                      style={{
                        background: getStatusInfo(selectedSuggestion.status).bg || getStatusInfo(selectedSuggestion.status).color,
                        color: getStatusInfo(selectedSuggestion.status).text || '#ffffff',
                        border: getStatusInfo(selectedSuggestion.status).border || 'none'
                      }}
                    >
                      {getStatusInfo(selectedSuggestion.status).label}
                    </span>
                  </div>
                  <IconChevronRight size={24} className="status-arrow" />
                  <div className="status-to">
                    <span className="status-label">New Status</span>
                    <span
                      className="status-badge"
                      style={{
                        background: pendingStatus.bg || pendingStatus.color,
                        color: pendingStatus.text || '#ffffff',
                        border: pendingStatus.border || 'none'
                      }}
                    >
                      {pendingStatus.label}
                    </span>
                  </div>
                </div>

                <div className="note-input-section">
                  <label>
                    <IconFileText size={16} />
                    <span>{pendingStatus.value === 'rejected' ? 'Official Decline Reason (Visible to Student):' : 'Optional Resolution / Officer Note:'}</span>
                  </label>

                  {pendingStatus.value === 'rejected' && (
                    <div className="quick-reasons-group">
                      <span className="quick-reasons-label">
                        <IconInfoCircle size={14} />
                        <span>Select a quick decline reason:</span>
                      </span>
                      <div className="reason-chips">
                        {REJECTION_PRESETS.map((preset, idx) => (
                          <button
                            key={idx}
                            type="button"
                            className={`reason-chip ${statusNote === preset.text ? 'active' : ''}`}
                            onClick={() => setStatusNote(preset.text)}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <textarea
                    placeholder={pendingStatus.value === 'rejected' ? "Explain why this suggestion was declined so the student understands..." : "Add internal notes or details on actions taken..."}
                    value={statusNote}
                    onChange={(e) => setStatusNote(e.target.value)}
                    rows={3}
                  />
                </div>
              </div>
              <div className="status-modal-footer">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setStatusModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="confirm-btn"
                  style={{ '--btn-color': pendingStatus.color }}
                  onClick={() => {
                    updateStatus(selectedSuggestion._id, pendingStatus.value, statusNote);
                    setStatusModalOpen(false);
                  }}
                >
                  Confirm Status Update
                </button>
              </div>
            </div>
          </div>
        )}

        {/* 5. Full Photo Evidence Modal */}
        {photoModalOpen && selectedSuggestion?.imageUrl && (
          <div className="photo-modal-overlay" onClick={() => setPhotoModalOpen(false)}>
            <div className="photo-modal" onClick={(e) => e.stopPropagation()}>
              <div className="photo-modal-header">
                <h3>Photo Evidence #{selectedSuggestion.trackingCode}</h3>
                <button className="photo-modal-close" onClick={() => setPhotoModalOpen(false)}>
                  <IconX size={20} />
                </button>
              </div>
              <div className="photo-modal-body">
                <img
                  src={
                    /^(https?:|data:|blob:)/i.test(selectedSuggestion.imageUrl)
                      ? selectedSuggestion.imageUrl
                      : `${API_URL}${selectedSuggestion.imageUrl}`
                  }
                  alt="Submission evidence attachment"
                />
              </div>
              <div className="photo-modal-footer">
                <a
                  href={
                    /^(https?:|data:|blob:)/i.test(selectedSuggestion.imageUrl)
                      ? selectedSuggestion.imageUrl
                      : `${API_URL}${selectedSuggestion.imageUrl}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="open-new-tab-btn"
                >
                  <IconExternalLink size={16} />
                  Open Full Resolution
                </a>
              </div>
            </div>
          </div>
        )}

        {/* 7. Developer Cleanup Modal */}
        {cleanupModalOpen && (
          <div className="delete-modal-overlay" onClick={() => setCleanupModalOpen(false)}>
            <div className="delete-confirm-modal cleanup-modal" onClick={(e) => e.stopPropagation()}>
              <div className="delete-modal-icon">
                <div className="icon-circle cleanup">
                  <IconTrash size={36} />
                </div>
              </div>
              <div className="delete-modal-content">
                <h3>Clean Up Outdated Logs</h3>
                <p>
                  Remove old and outdated activity logs recorded during earlier system updates.
                </p>
                <div className="cleanup-info">
                  <div className="cleanup-info-header">
                    <IconShieldCheck size={16} />
                    <span>System Maintenance</span>
                  </div>
                  {deprecatedLogsCount !== null && (
                    <p className="cleanup-count-text">
                      Found <strong>{deprecatedLogsCount}</strong> outdated log(s) ready for cleanup.
                    </p>
                  )}
                </div>
              </div>
              <div className="delete-modal-actions">
                <button
                  type="button"
                  className="cancel-btn"
                  onClick={() => setCleanupModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="confirm-delete-btn cleanup-confirm"
                  disabled={cleanupLoading}
                  onClick={async () => {
                    setCleanupLoading(true);
                    try {
                      const res = await adminFetch(`${API_URL}/api/admin/activity-logs/cleanup`, {
                        method: 'DELETE'
                      });
                      const data = await res.json();
                      if (data.success) {
                        showNotification(`Cleaned up ${data.deletedCount} outdated log(s)`, 'success');
                        setCleanupModalOpen(false);
                        fetchActivityLogs();
                        fetchActivityStats();
                      } else {
                        showNotification(data.message || 'Cleanup failed', 'error');
                      }
                    } catch (err) {
                      console.error('Cleanup error:', err);
                      showNotification('Cleanup failed', 'error');
                    } finally {
                      setCleanupLoading(false);
                    }
                  }}
                >
                  {cleanupLoading ? 'Cleaning...' : 'Clean Up Old Logs'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default AdminPanel;
