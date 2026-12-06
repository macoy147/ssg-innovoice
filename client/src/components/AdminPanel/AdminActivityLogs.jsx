import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  IconActivity,
  IconArchive,
  IconArchiveOff,
  IconArrowBackUp,
  IconArrowsExchange,
  IconCalendar,
  IconChartBar,
  IconCheck,
  IconChecklist,
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconDevices,
  IconDownload,
  IconExternalLink,
  IconEye,
  IconFlame,
  IconHistory,
  IconListDetails,
  IconLogin,
  IconLogout,
  IconRefresh,
  IconSearch,
  IconShieldCheck,
  IconShieldLock,
  IconTable,
  IconTrash,
  IconTrashX,
  IconX
} from '@tabler/icons-react';
import './AdminActivityLogs.scss';

const ACTION_GROUPS = [
  {
    value: 'update_status,update_priority',
    label: 'All Status & Priority'
  },
  {
    value: 'archive_suggestion,unarchive_suggestion,delete_suggestion,restore_suggestion,permanent_delete,empty_trash',
    label: 'All Archive & Trash'
  },
  {
    value: 'login,logout,session_ended,2fa_enabled,2fa_disabled,2fa_verified,2fa_devices_revoked',
    label: 'All Auth & Security'
  },
  {
    value: 'bulk_delete',
    label: 'All Bulk Actions'
  }
];

const INDIVIDUAL_ACTIONS = [
  { value: 'update_status', label: 'Status Updates' },
  { value: 'update_priority', label: 'Priority Updates' },
  { value: 'mark_read', label: 'Marked as Read' },
  { value: 'add_internal_note', label: 'Internal Note Added' },
  { value: 'delete_internal_note', label: 'Internal Note Deleted' },
  { value: 'view_suggestion', label: 'Viewed Suggestions' },
  { value: 'archive_suggestion', label: 'Archived' },
  { value: 'unarchive_suggestion', label: 'Unarchived' },
  { value: 'delete_suggestion', label: 'Moved to Trash' },
  { value: 'restore_suggestion', label: 'Restored from Trash' },
  { value: 'permanent_delete', label: 'Permanently Deleted' },
  { value: 'empty_trash', label: 'Emptied Trash' },
  { value: 'bulk_delete', label: 'Bulk Deletions' },
  { value: 'login', label: 'Officer Sign-ins' },
  { value: 'logout', label: 'Officer Sign-outs' },
  { value: '2fa_enabled', label: '2FA Enabled' },
  { value: '2fa_disabled', label: '2FA Disabled' },
  { value: '2fa_verified', label: '2FA Verified' },
  { value: '2fa_devices_revoked', label: 'Trusted Devices Revoked' }
];

const getAuditActionMeta = (action, formatAction) => {
  switch (action) {
    case 'update_status':
      return { label: 'Status Changed', tone: 'emerald', icon: <IconArrowsExchange size={13} /> };
    case 'update_priority':
      return { label: 'Priority Changed', tone: 'amber', icon: <IconFlame size={13} /> };
    case 'archive_suggestion':
      return { label: 'Archived', tone: 'slate', icon: <IconArchive size={13} /> };
    case 'unarchive_suggestion':
      return { label: 'Unarchived', tone: 'slate', icon: <IconArchiveOff size={13} /> };
    case 'delete_suggestion':
      return { label: 'Moved to Trash', tone: 'rose', icon: <IconTrash size={13} /> };
    case 'restore_suggestion':
      return { label: 'Restored', tone: 'emerald', icon: <IconArrowBackUp size={13} /> };
    case 'permanent_delete':
    case 'empty_trash':
      return { label: 'Permanently Deleted', tone: 'rose', icon: <IconTrashX size={13} /> };
    case 'bulk_delete':
      return { label: 'Bulk Deleted', tone: 'rose', icon: <IconChecklist size={13} /> };
    case 'login':
      return { label: 'Signed In', tone: 'crimson', icon: <IconLogin size={13} /> };
    case 'logout':
      return { label: 'Signed Out', tone: 'slate', icon: <IconLogout size={13} /> };
    case 'session_ended':
      return { label: 'Session Ended', tone: 'slate', icon: <IconClock size={13} /> };
    case 'view_suggestion':
      return { label: 'Viewed', tone: 'slate', icon: <IconEye size={13} /> };
    case 'mark_read':
      return { label: 'Marked Read', tone: 'slate', icon: <IconCheck size={13} /> };
    case 'add_internal_note':
      return { label: 'Internal Note', tone: 'amber', icon: <IconShieldLock size={13} /> };
    case 'delete_internal_note':
      return { label: 'Note Removed', tone: 'slate', icon: <IconTrash size={13} /> };
    case '2fa_enabled':
      return { label: '2FA Enabled', tone: 'emerald', icon: <IconShieldCheck size={13} /> };
    case '2fa_disabled':
      return { label: '2FA Disabled', tone: 'rose', icon: <IconShieldLock size={13} /> };
    case '2fa_verified':
      return { label: '2FA Verified', tone: 'crimson', icon: <IconShieldCheck size={13} /> };
    case '2fa_devices_revoked':
      return { label: 'Devices Revoked', tone: 'amber', icon: <IconDevices size={13} /> };
    default:
      return {
        label: formatAction ? formatAction(action) : action,
        tone: 'slate',
        icon: <IconActivity size={13} />
      };
  }
};

const getDayGroupLabel = (dateStr) => {
  if (!dateStr) return 'Earlier';
  const d = new Date(dateStr);
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const yesterdayStart = new Date(todayStart);
  yesterdayStart.setDate(todayStart.getDate() - 1);
  const targetStart = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  if (targetStart.getTime() === todayStart.getTime()) return 'Today';
  if (targetStart.getTime() === yesterdayStart.getTime()) return 'Yesterday';

  const sameYear = d.getFullYear() === now.getFullYear();
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' })
  });
};

const AdminActivityLogs = ({
  activityLogs,
  activityStats,
  activityLoading,
  activityRefreshing,
  activityFilters,
  updateActivityFilters,
  activityPagination,
  setActivityPagination,
  activityViewMode,
  setActivityViewMode,
  datePresets,
  adminInfo,
  onRefresh,
  onExportCSV,
  onOpenCleanup,
  onInspectLog,
  onOpenReportFromLog,
  getAdminColor,
  getLogAdminAvatar,
  getLogAdminName,
  formatDate,
  formatRelativeTime,
  formatAction
}) => {
  const [dateDropdownOpen, setDateDropdownOpen] = useState(false);
  const [dateModalOpen, setDateModalOpen] = useState(false);
  const [tempDateFrom, setTempDateFrom] = useState('');
  const [tempDateTo, setTempDateTo] = useState('');
  const [showShareBar, setShowShareBar] = useState(false);
  const dateMenuRef = useRef(null);

  useEffect(() => {
    if (!dateDropdownOpen) return undefined;
    const handleOutside = (e) => {
      if (dateMenuRef.current && !dateMenuRef.current.contains(e.target)) {
        setDateDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [dateDropdownOpen]);

  const totalLogs = activityStats?.totalLogs ?? activityStats?.total ?? activityPagination?.total ?? 0;
  const todayCount = activityStats?.todayCount ?? 0;
  const weekCount = activityStats?.weekCount ?? 0;
  const officerShares = useMemo(() => {
    if (!activityStats?.byAdmin?.length) return [];
    return [...activityStats.byAdmin].sort((a, b) => (b.count || 0) - (a.count || 0));
  }, [activityStats]);

  const groupedLogs = useMemo(() => {
    const groups = [];
    const map = new Map();
    activityLogs.forEach((log) => {
      const label = getDayGroupLabel(log.createdAt);
      if (!map.has(label)) {
        const entry = { label, items: [] };
        map.set(label, entry);
        groups.push(entry);
      }
      map.get(label).items.push(log);
    });
    return groups;
  }, [activityLogs]);

  const hasActiveFilters =
    Boolean(activityFilters.search?.trim()) ||
    activityFilters.adminRole !== 'all' ||
    activityFilters.action !== 'all' ||
    activityFilters.datePreset !== 'all';

  const handleResetFilters = () => {
    updateActivityFilters({
      adminRole: 'all',
      action: 'all',
      search: '',
      datePreset: 'all',
      dateFrom: '',
      dateTo: ''
    });
  };

  const renderInlineDiff = (details) => {
    if (!details) return null;
    if (details.oldStatus && details.newStatus) {
      return (
        <span className="audit-diff-chip status">
          <span className="diff-old">{details.oldStatus}</span>
          <IconChevronRight size={11} />
          <span className="diff-new">{details.newStatus}</span>
        </span>
      );
    }
    if (details.oldPriority && details.newPriority) {
      return (
        <span className="audit-diff-chip priority">
          <IconFlame size={11} />
          <span className="diff-old">{details.oldPriority}</span>
          <IconChevronRight size={11} />
          <span className="diff-new">{details.newPriority}</span>
        </span>
      );
    }
    if (details.count) {
      return (
        <span className="audit-diff-chip bulk">
          <IconChecklist size={11} />
          <span>{details.count} items</span>
        </span>
      );
    }
    return null;
  };

  const activeDateLabel =
    activityFilters.datePreset === 'custom' && activityFilters.dateFrom && activityFilters.dateTo
      ? `${new Date(activityFilters.dateFrom).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date(activityFilters.dateTo).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
      : datePresets.find((d) => d.value === activityFilters.datePreset)?.label || 'All Time';

  return (
    <div className="audit-logs-view">
      {/* 1. Compact Header + Inline KPI Strip */}
      <header className="audit-header">
        <div className="audit-header-left">
          <h2>Activity Logs</h2>
          <div className="audit-inline-kpis" aria-label="Activity summary">
            <span className="kpi-item">
              <strong>{totalLogs.toLocaleString()}</strong> total
            </span>
            <span className="kpi-sep" aria-hidden="true">·</span>
            <span className="kpi-item">
              <strong>{todayCount.toLocaleString()}</strong> today
            </span>
            <span className="kpi-sep" aria-hidden="true">·</span>
            <span className="kpi-item">
              <strong>{weekCount.toLocaleString()}</strong> this week
            </span>
          </div>
        </div>

        <div className="audit-header-actions">
          <div className="audit-view-toggle" role="group" aria-label="View mode">
            <button
              type="button"
              className={`toggle-seg ${activityViewMode === 'timeline' ? 'active' : ''}`}
              onClick={() => setActivityViewMode('timeline')}
              title="Compact Stream View"
            >
              <IconListDetails size={15} />
              <span>Stream</span>
            </button>
            <button
              type="button"
              className={`toggle-seg ${activityViewMode === 'table' ? 'active' : ''}`}
              onClick={() => setActivityViewMode('table')}
              title="Audit Table View"
            >
              <IconTable size={15} />
              <span>Table</span>
            </button>
          </div>

          <button
            type="button"
            className="audit-btn-ghost"
            onClick={onExportCSV}
            title="Export filtered activity logs to CSV"
          >
            <IconDownload size={15} />
            <span>Export</span>
          </button>

          {adminInfo?.role === 'developer' && (
            <button
              type="button"
              className="audit-btn-danger-ghost"
              onClick={onOpenCleanup}
              title="Clean up deprecated logs"
            >
              <IconTrash size={15} />
              <span>Cleanup</span>
            </button>
          )}

          <button
            type="button"
            className={`audit-btn-primary ${activityRefreshing ? 'refreshing' : ''}`}
            disabled={activityRefreshing}
            onClick={onRefresh}
            title="Refresh activity feed"
          >
            <IconRefresh size={15} className="refresh-icon" />
            <span>{activityRefreshing ? 'Syncing' : 'Refresh'}</span>
          </button>
        </div>
      </header>

      {/* 2. Unified Single Filter Toolbar */}
      <div className="audit-toolbar">
        <div className="audit-search-field">
          <IconSearch size={15} className="search-icon" />
          <input
            type="text"
            placeholder="Search tracking code (#SSG-...), title, or officer..."
            value={activityFilters.search}
            onChange={(e) => updateActivityFilters((prev) => ({ ...prev, search: e.target.value }))}
          />
          {activityFilters.search && (
            <button
              type="button"
              className="clear-input-btn"
              onClick={() => updateActivityFilters((prev) => ({ ...prev, search: '' }))}
              aria-label="Clear search"
            >
              <IconX size={13} />
            </button>
          )}
        </div>

        <div className="audit-toolbar-controls">
          <select
            className="audit-select"
            value={activityFilters.action}
            onChange={(e) => updateActivityFilters((prev) => ({ ...prev, action: e.target.value }))}
            aria-label="Filter by action"
          >
            <option value="all">All Actions</option>
            <optgroup label="Categories">
              {ACTION_GROUPS.map((g) => (
                <option key={g.value} value={g.value}>{g.label}</option>
              ))}
            </optgroup>
            <optgroup label="Specific Actions">
              {INDIVIDUAL_ACTIONS.map((a) => (
                <option key={a.value} value={a.value}>{a.label}</option>
              ))}
            </optgroup>
          </select>

          <div className="audit-date-wrap" ref={dateMenuRef}>
            <button
              type="button"
              className={`audit-date-trigger ${activityFilters.datePreset !== 'all' ? 'active' : ''}`}
              onClick={() => setDateDropdownOpen((v) => !v)}
              aria-expanded={dateDropdownOpen}
            >
              <IconCalendar size={14} />
              <span>{activeDateLabel}</span>
              <IconChevronDown size={14} className={dateDropdownOpen ? 'rotated' : ''} />
            </button>

            {dateDropdownOpen && (
              <div className="audit-date-menu">
                {datePresets.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    className={`audit-date-item ${activityFilters.datePreset === preset.value ? 'selected' : ''}`}
                    onClick={() => {
                      if (preset.value === 'custom') {
                        setTempDateFrom(activityFilters.dateFrom || '');
                        setTempDateTo(activityFilters.dateTo || '');
                        setDateModalOpen(true);
                      } else {
                        updateActivityFilters((prev) => ({
                          ...prev,
                          datePreset: preset.value,
                          dateFrom: '',
                          dateTo: ''
                        }));
                      }
                      setDateDropdownOpen(false);
                    }}
                  >
                    <div className="date-item-text">
                      <span className="date-item-label">{preset.label}</span>
                      {preset.desc && <span className="date-item-desc">{preset.desc}</span>}
                    </div>
                    {activityFilters.datePreset === preset.value && <IconCheck size={14} />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              className="audit-reset-btn"
              onClick={handleResetFilters}
              title="Reset all filters"
            >
              <IconX size={13} />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* 3. Compact Officer Filter Pill Strip + Collapsible Share Bar */}
      {officerShares.length > 0 && (
        <div className="audit-officers-section">
          <div className="audit-officers-strip">
            <div className="officer-pills-scroll" role="group" aria-label="Filter by officer">
              <button
                type="button"
                className={`officer-pill ${activityFilters.adminRole === 'all' ? 'active' : ''}`}
                onClick={() => updateActivityFilters((prev) => ({ ...prev, adminRole: 'all' }))}
              >
                <span>All Officers</span>
                <span className="pill-count">{totalLogs.toLocaleString()}</span>
              </button>
              {officerShares.map((admin) => {
                const isSelected = activityFilters.adminRole === admin._id;
                const dotColor = getAdminColor(admin._id, admin.color);
                return (
                  <button
                    key={admin._id}
                    type="button"
                    className={`officer-pill ${isSelected ? 'active' : ''}`}
                    onClick={() =>
                      updateActivityFilters((prev) => ({
                        ...prev,
                        adminRole: prev.adminRole === admin._id ? 'all' : admin._id
                      }))
                    }
                  >
                    <span className="pill-dot" style={{ background: dotColor }} />
                    <span>{admin.label || admin._id}</span>
                    <span className="pill-count">{admin.count}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              className={`share-toggle-btn ${showShareBar ? 'active' : ''}`}
              onClick={() => setShowShareBar((v) => !v)}
              title="Toggle officer activity share breakdown"
              aria-expanded={showShareBar}
            >
              <IconChartBar size={14} />
              <span>Share</span>
            </button>
          </div>

          {showShareBar && (
            <div className="audit-share-drawer">
              <div className="share-stacked-bar" role="img" aria-label="Activity share by officer">
                {officerShares.map((admin) => {
                  const pct = totalLogs > 0 ? Math.max(2, (admin.count / totalLogs) * 100) : 0;
                  return (
                    <div
                      key={admin._id}
                      className="share-segment"
                      style={{ width: `${pct}%`, background: getAdminColor(admin._id, admin.color) }}
                      title={`${admin.label || admin._id}: ${admin.count} (${Math.round(pct)}%)`}
                    />
                  );
                })}
              </div>
              <div className="share-legend">
                {officerShares.map((admin) => {
                  const pct = totalLogs > 0 ? Math.round((admin.count / totalLogs) * 100) : 0;
                  return (
                    <span key={admin._id} className="share-legend-item">
                      <span className="legend-dot" style={{ background: getAdminColor(admin._id, admin.color) }} />
                      <span className="legend-name">{admin.label || admin._id}</span>
                      <span className="legend-pct">{pct}%</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 4. Main Audit Feed (Date-Grouped Stream vs Compact Table) */}
      <div className="audit-feed-region">
        {activityLoading && activityLogs.length === 0 ? (
          <div className="audit-skeleton-list">
            {[1, 2, 3, 4, 5, 6, 7].map((i) => (
              <div key={i} className="audit-skeleton-row" />
            ))}
          </div>
        ) : activityLogs.length === 0 ? (
          <div className="audit-empty-state">
            <IconHistory size={34} />
            <h3>No activity logs found</h3>
            <p>Try adjusting your search query, officer filter, action type, or date range.</p>
            {hasActiveFilters && (
              <button type="button" className="audit-btn-ghost" onClick={handleResetFilters}>
                Clear all filters
              </button>
            )}
          </div>
        ) : activityViewMode === 'timeline' ? (
          /* ================= COMPACT DATE-GROUPED STREAM ================= */
          <div className="audit-stream">
            {groupedLogs.map((group) => (
              <section key={group.label} className="audit-day-group">
                <div className="audit-day-heading">
                  <span className="day-title">{group.label}</span>
                  <span className="day-count">{group.items.length} {group.items.length === 1 ? 'event' : 'events'}</span>
                </div>

                <div className="audit-day-card">
                  {group.items.map((log, idx) => {
                    const adminColor = getAdminColor(log.adminRole, log.adminColor);
                    const actionMeta = getAuditActionMeta(log.action, formatAction);
                    const relativeTime = formatRelativeTime(log.createdAt);
                    const exactDate = formatDate(log.createdAt);
                    const avatarUrl = getLogAdminAvatar(log);
                    const adminName = getLogAdminName(log);
                    const roleLabel = log.adminLabel || log.adminRole?.replace(/_/g, ' ');

                    return (
                      <div
                        key={log._id || log.id || `${group.label}-${idx}`}
                        className="audit-row"
                        role="button"
                        tabIndex={0}
                        onClick={() => onInspectLog(log)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onInspectLog(log);
                          }
                        }}
                      >
                        <div className="audit-row-main">
                          {/* Avatar */}
                          <div className="audit-avatar" style={{ background: adminColor }}>
                            {avatarUrl ? (
                              <img
                                src={avatarUrl}
                                alt={adminName}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            ) : (
                              <span>{(adminName || 'A').charAt(0).toUpperCase()}</span>
                            )}
                          </div>

                          {/* Actor + Action + Inline Target / Diff */}
                          <div className="audit-row-content">
                            <div className="audit-primary-line">
                              <span className="audit-actor-name">{adminName}</span>
                              {roleLabel && <span className="audit-role-chip">{roleLabel}</span>}
                              <span className={`audit-action-badge tone-${actionMeta.tone}`}>
                                {actionMeta.icon}
                                <span>{actionMeta.label}</span>
                              </span>

                              {log.suggestionTrackingCode && (
                                <span className="audit-target-inline">
                                  <span className="audit-tracking-code">#{log.suggestionTrackingCode}</span>
                                  {log.suggestionTitle && (
                                    <span className="audit-target-title" title={log.suggestionTitle}>
                                      {log.suggestionTitle}
                                    </span>
                                  )}
                                </span>
                              )}

                              {renderInlineDiff(log.details)}
                            </div>
                          </div>
                        </div>

                        {/* Right Meta: Quick Open + Timestamp + Chevron */}
                        <div className="audit-row-meta">
                          {log.suggestionTrackingCode && (
                            <button
                              type="button"
                              className="audit-quick-open"
                              title="Open suggestion"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenReportFromLog(log);
                              }}
                            >
                              <IconExternalLink size={14} />
                              <span className="quick-open-label">Open</span>
                            </button>
                          )}
                          <span className="audit-time" title={exactDate}>
                            {relativeTime}
                          </span>
                          <IconChevronRight size={15} className="audit-row-chevron" aria-hidden="true" />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        ) : (
          /* ================= COMPACT AUDIT TABLE ================= */
          <div className="audit-table-card">
            <div className="audit-table-scroll">
              <table className="audit-table">
                <thead>
                  <tr>
                    <th>Time</th>
                    <th>Officer</th>
                    <th>Action</th>
                    <th>Suggestion</th>
                    <th>Changes</th>
                    <th className="col-right">Open</th>
                  </tr>
                </thead>
                <tbody>
                  {activityLogs.map((log, idx) => {
                    const adminColor = getAdminColor(log.adminRole, log.adminColor);
                    const actionMeta = getAuditActionMeta(log.action, formatAction);
                    const relativeTime = formatRelativeTime(log.createdAt);
                    const exactDate = formatDate(log.createdAt);
                    const avatarUrl = getLogAdminAvatar(log);
                    const adminName = getLogAdminName(log);
                    const roleLabel = log.adminLabel || log.adminRole?.replace(/_/g, ' ');

                    return (
                      <tr
                        key={log._id || log.id || `tbl-${idx}`}
                        className="audit-table-row"
                        onClick={() => onInspectLog(log)}
                      >
                        <td className="col-time" title={exactDate}>
                          <span className="time-rel">{relativeTime}</span>
                          <span className="time-abs">{exactDate}</span>
                        </td>
                        <td className="col-actor">
                          <div className="tbl-actor">
                            <div className="audit-avatar sm" style={{ background: adminColor }}>
                              {avatarUrl ? (
                                <img
                                  src={avatarUrl}
                                  alt={adminName}
                                  referrerPolicy="no-referrer"
                                  onError={(e) => {
                                    e.currentTarget.style.display = 'none';
                                  }}
                                />
                              ) : (
                                <span>{(adminName || 'A').charAt(0).toUpperCase()}</span>
                              )}
                            </div>
                            <div className="tbl-actor-meta">
                              <span className="tbl-actor-name">{adminName}</span>
                              {roleLabel && <span className="tbl-actor-role">{roleLabel}</span>}
                            </div>
                          </div>
                        </td>
                        <td className="col-action">
                          <span className={`audit-action-badge tone-${actionMeta.tone}`}>
                            {actionMeta.icon}
                            <span>{actionMeta.label}</span>
                          </span>
                        </td>
                        <td className="col-target">
                          {log.suggestionTrackingCode ? (
                            <div className="tbl-target">
                              <span className="audit-tracking-code">#{log.suggestionTrackingCode}</span>
                              <span className="tbl-target-title" title={log.suggestionTitle}>
                                {log.suggestionTitle || 'Suggestion'}
                              </span>
                            </div>
                          ) : (
                            <span className="tbl-empty">—</span>
                          )}
                        </td>
                        <td className="col-diff">
                          {renderInlineDiff(log.details) || <span className="tbl-empty">—</span>}
                        </td>
                        <td className="col-right">
                          {log.suggestionTrackingCode ? (
                            <button
                              type="button"
                              className="audit-quick-open"
                              title="Open suggestion"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenReportFromLog(log);
                              }}
                            >
                              <IconExternalLink size={14} />
                            </button>
                          ) : (
                            <IconChevronRight size={15} className="audit-row-chevron" />
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. Clean Pagination Footer */}
        {activityPagination.pages > 1 && (
          <div className="audit-pagination">
            <span className="pagination-meta">
              Page <strong>{activityPagination.page}</strong> of <strong>{activityPagination.pages}</strong>
              {' · '}
              {(activityPagination.total || 0).toLocaleString()} logs
            </span>
            <div className="pagination-buttons">
              <button
                type="button"
                className="audit-btn-ghost"
                disabled={activityPagination.page <= 1}
                onClick={() => setActivityPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
              >
                <IconChevronLeft size={15} />
                <span>Previous</span>
              </button>
              <button
                type="button"
                className="audit-btn-ghost"
                disabled={activityPagination.page >= activityPagination.pages}
                onClick={() => setActivityPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
              >
                <span>Next</span>
                <IconChevronRight size={15} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Custom Date Range Modal */}
      {dateModalOpen && (
        <div className="audit-date-modal-overlay" onClick={() => setDateModalOpen(false)}>
          <div className="audit-date-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="modal-title-group">
                <IconCalendar size={18} />
                <h3>Custom Date Range</h3>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setDateModalOpen(false)}
                aria-label="Close"
              >
                <IconX size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div className="date-inputs-grid">
                <label className="date-field">
                  <span>From</span>
                  <input
                    type="date"
                    value={tempDateFrom}
                    max={tempDateTo || undefined}
                    onChange={(e) => setTempDateFrom(e.target.value)}
                  />
                </label>
                <label className="date-field">
                  <span>To</span>
                  <input
                    type="date"
                    value={tempDateTo}
                    min={tempDateFrom || undefined}
                    onChange={(e) => setTempDateTo(e.target.value)}
                  />
                </label>
              </div>

              <div className="quick-range-row">
                {[
                  { label: '7 days', days: 7 },
                  { label: '30 days', days: 30 },
                  { label: '90 days', days: 90 },
                  { label: 'This year', days: 'year' }
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    className="quick-range-btn"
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

            <div className="modal-foot">
              <button
                type="button"
                className="audit-btn-ghost"
                onClick={() => {
                  setTempDateFrom('');
                  setTempDateTo('');
                }}
              >
                Clear
              </button>
              <button
                type="button"
                className="audit-btn-primary"
                disabled={!tempDateFrom && !tempDateTo}
                onClick={() => {
                  updateActivityFilters((prev) => ({
                    ...prev,
                    datePreset: 'custom',
                    dateFrom: tempDateFrom,
                    dateTo: tempDateTo
                  }));
                  setDateModalOpen(false);
                }}
              >
                Apply Range
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminActivityLogs;
