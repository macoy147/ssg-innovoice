import React, { useMemo } from 'react';
import {
  IconArrowRight,
  IconBuildingSkyscraper,
  IconCheck,
  IconChevronRight,
  IconFlame,
  IconFolder,
  IconInbox,
  IconInfoCircle,
  IconRefresh,
  IconSchool,
  IconShieldLock,
  IconThumbUp,
  IconTrendingUp,
  IconUserCheck
} from '@tabler/icons-react';
import './AdminDashboard.scss';

const CORE_CATEGORIES = [
  { key: 'academic', label: 'Academic', icon: IconSchool },
  { key: 'administrative', label: 'Administrative', icon: IconBuildingSkyscraper },
  { key: 'extracurricular', label: 'Extracurricular', icon: IconFlame },
  { key: 'general', label: 'General', icon: IconInfoCircle }
];

const PIPELINE_STATUSES = [
  { key: 'submitted', label: 'Submitted', tone: 'slate', dot: '#94a3b8' },
  { key: 'under_review', label: 'Under Review', tone: 'amber', dot: '#f59e0b' },
  { key: 'forwarded', label: 'Forwarded', tone: 'indigo', dot: '#6366f1' },
  { key: 'action_taken', label: 'Action Taken', tone: 'crimson', dot: '#e11d48' },
  { key: 'resolved', label: 'Resolved', tone: 'emerald', dot: '#10b981' },
  { key: 'rejected', label: 'Rejected', tone: 'rose', dot: '#ef4444' }
];

const PRIORITY_ITEMS = [
  { key: 'urgent', label: 'Urgent', tone: 'rose' },
  { key: 'high', label: 'High', tone: 'amber' },
  { key: 'medium', label: 'Medium', tone: 'slate' },
  { key: 'low', label: 'Low', tone: 'muted' }
];

const getStatusToneMeta = (statusKey) =>
  PIPELINE_STATUSES.find((s) => s.key === statusKey) || PIPELINE_STATUSES[0];

const AdminDashboard = ({
  stats,
  statsLoading,
  suggestions,
  unreadCount,
  student,
  adminInfo,
  lastSynced,
  dashboardRefreshing,
  formatSyncedTime,
  formatRelativeTime,
  onRefresh,
  onNavigateSuggestions,
  onOpenSuggestion
}) => {
  const firstName = student?.name
    ? student.name.trim().split(/\s+/)[0]
    : (adminInfo?.label || 'Officer');

  const total = stats?.total ?? 0;
  const recentCount = stats?.recentCount ?? 0;
  const anonymousCount = stats?.anonymousCount ?? 0;
  const identifiedCount = stats?.identifiedCount ?? Math.max(0, total - anonymousCount);

  const statusMap = useMemo(() => {
    const map = {};
    (stats?.byStatus || []).forEach((item) => {
      if (item?._id) map[item._id] = item.count || 0;
    });
    return map;
  }, [stats?.byStatus]);

  const priorityMap = useMemo(() => {
    const map = {};
    (stats?.byPriority || []).forEach((item) => {
      if (item?._id) map[item._id] = item.count || 0;
    });
    return map;
  }, [stats?.byPriority]);

  const categoryRows = useMemo(() => {
    const counts = {};
    (stats?.byCategory || []).forEach((item) => {
      if (item?._id) counts[String(item._id).toLowerCase()] = item.count || 0;
    });

    const rows = CORE_CATEGORIES.map((cat) => ({
      ...cat,
      count: counts[cat.key] || 0
    }));

    // Include any non-standard category if present in data
    Object.entries(counts).forEach(([key, count]) => {
      if (!CORE_CATEGORIES.some((c) => c.key === key) && count > 0) {
        rows.push({
          key,
          label: key.charAt(0).toUpperCase() + key.slice(1),
          icon: IconFolder,
          count
        });
      }
    });

    return rows.sort((a, b) => b.count - a.count);
  }, [stats?.byCategory]);

  const resolvedCount = (statusMap.resolved || 0) + (statusMap.action_taken || 0);
  const resolutionRate = total > 0 ? Math.round((resolvedCount / total) * 100) : 0;
  const urgentHighCount = (priorityMap.urgent || 0) + (priorityMap.high || 0);

  const anonPct = total > 0 ? Math.round((anonymousCount / total) * 100) : 0;
  const verifiedPct = total > 0 ? 100 - anonPct : 0;

  const recentSubmissions = useMemo(() => {
    if (!Array.isArray(suggestions) || suggestions.length === 0) return [];
    return [...suggestions]
      .filter((s) => !s.isDeleted && !s.isArchived)
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .slice(0, 5);
  }, [suggestions]);

  if (statsLoading && !stats?.total) {
    return (
      <div className="ov-dashboard">
        <div className="ov-skeleton-head" />
        <div className="ov-skeleton-kpis">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="ov-skeleton-card" />
          ))}
        </div>
        <div className="ov-skeleton-grid">
          <div className="ov-skeleton-panel" />
          <div className="ov-skeleton-panel" />
        </div>
      </div>
    );
  }

  return (
    <div className="ov-dashboard">
      {/* 1. Compact Header Bar */}
      <header className="ov-header">
        <div className="ov-header-left">
          <h2>Overview</h2>
          <div className="ov-header-meta">
            <span>Welcome back, <strong>{firstName}</strong></span>
            <span className="meta-sep" aria-hidden="true">·</span>
            <span className="ov-live-pill" title="Real-time stream connected">
              <span className="live-dot" />
              <span>Live</span>
              <span className="live-time">{formatSyncedTime(lastSynced)}</span>
            </span>
          </div>
        </div>

        <div className="ov-header-actions">
          <button
            type="button"
            className={`ov-btn-ghost ${dashboardRefreshing ? 'refreshing' : ''}`}
            disabled={dashboardRefreshing}
            onClick={onRefresh}
            title="Sync latest metrics and suggestions"
          >
            <IconRefresh size={15} className="refresh-icon" />
            <span>{dashboardRefreshing ? 'Syncing' : 'Refresh'}</span>
          </button>

          <button
            type="button"
            className="ov-btn-primary"
            onClick={() => onNavigateSuggestions({})}
          >
            <IconInbox size={15} />
            <span>Review Suggestions</span>
            {unreadCount > 0 && <span className="btn-badge">{unreadCount}</span>}
          </button>
        </div>
      </header>

      {/* 2. Four High-Signal KPI Cards */}
      <section className="ov-kpi-grid" aria-label="Key metrics">
        {/* Active Suggestions */}
        <button
          type="button"
          className="ov-kpi-card clickable"
          onClick={() => onNavigateSuggestions({})}
        >
          <div className="kpi-top">
            <span className="kpi-label">Active Suggestions</span>
            <span className="kpi-icon tone-crimson">
              <IconInbox size={16} />
            </span>
          </div>
          <div className="kpi-value">{total.toLocaleString()}</div>
          <div className="kpi-foot">
            <span className="kpi-sub">
              <strong>+{recentCount}</strong> in the last 7 days
            </span>
            <IconArrowRight size={13} className="kpi-arrow" />
          </div>
        </button>

        {/* Needs Attention (Unread + High/Urgent) */}
        <button
          type="button"
          className={`ov-kpi-card clickable ${unreadCount > 0 ? 'has-attention' : ''}`}
          onClick={() =>
            onNavigateSuggestions(
              unreadCount > 0
                ? { unread: true }
                : urgentHighCount > 0
                  ? { priority: priorityMap.urgent ? 'urgent' : 'high' }
                  : {}
            )
          }
        >
          <div className="kpi-top">
            <span className="kpi-label">Needs Attention</span>
            <span className={`kpi-icon ${unreadCount > 0 ? 'tone-rose' : 'tone-slate'}`}>
              <IconFlame size={16} />
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{unreadCount.toLocaleString()}</span>
            <span className="kpi-unit">unread</span>
          </div>
          <div className="kpi-foot">
            <span className="kpi-sub">
              {urgentHighCount > 0
                ? <><strong>{urgentHighCount}</strong> high / urgent priority</>
                : 'No urgent escalations'}
            </span>
            <IconArrowRight size={13} className="kpi-arrow" />
          </div>
        </button>

        {/* Resolution Rate + Student Satisfaction */}
        <button
          type="button"
          className="ov-kpi-card clickable"
          onClick={() => onNavigateSuggestions({ status: 'resolved' })}
        >
          <div className="kpi-top">
            <span className="kpi-label">Resolution Rate</span>
            <span className="kpi-icon tone-emerald">
              <IconTrendingUp size={16} />
            </span>
          </div>
          <div className="kpi-value-row">
            <span className="kpi-value">{resolutionRate}%</span>
            {stats?.satisfaction?.totalRated > 0 && (
              <span
                className="kpi-sat-chip"
                title={`${stats.satisfaction.helpfulCount} helpful out of ${stats.satisfaction.totalRated} rated`}
              >
                <IconThumbUp size={11} />
                <span>{stats.satisfaction.rate}% helpful</span>
              </span>
            )}
          </div>
          <div className="kpi-progress-wrap">
            <div className="kpi-progress-track">
              <div className="kpi-progress-fill" style={{ width: `${resolutionRate}%` }} />
            </div>
            <span className="kpi-sub">
              {stats?.satisfaction?.totalRated > 0
                ? `${resolvedCount}/${total} resolved · ${stats.satisfaction.totalRated} rated`
                : `${resolvedCount} of ${total} actioned / resolved`}
            </span>
          </div>
        </button>

        {/* Privacy Split (Anonymous vs Verified) */}
        <div className="ov-kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">Privacy Split</span>
            <span className="kpi-icon tone-slate">
              <IconShieldLock size={16} />
            </span>
          </div>
          <div className="kpi-split-numbers">
            <button
              type="button"
              className="split-stat"
              onClick={() => onNavigateSuggestions({ identity: 'anonymous' })}
              title="Filter anonymous submissions"
            >
              <span className="split-num">{anonymousCount}</span>
              <span className="split-lbl">Anonymous</span>
            </button>
            <span className="split-divider" aria-hidden="true" />
            <button
              type="button"
              className="split-stat"
              onClick={() => onNavigateSuggestions({ identity: 'identified' })}
              title="Filter verified student submissions"
            >
              <span className="split-num">{identifiedCount}</span>
              <span className="split-lbl">Verified</span>
            </button>
          </div>
          <div className="kpi-split-bar" role="img" aria-label={`${anonPct}% anonymous, ${verifiedPct}% verified`}>
            <div className="bar-anon" style={{ width: `${total > 0 ? anonPct : 50}%` }} />
            <div className="bar-verified" style={{ width: `${total > 0 ? verifiedPct : 50}%` }} />
          </div>
        </div>
      </section>

      {/* 3. Interactive Analytics Row */}
      <section className="ov-analytics-grid">
        {/* Left: By Category */}
        <div className="ov-panel-card">
          <div className="panel-head">
            <div>
              <h3>By Category</h3>
              <span className="panel-sub">Click a category to filter inbox</span>
            </div>
            <span className="panel-total">{total} active</span>
          </div>

          <div className="ov-category-list">
            {categoryRows.map((cat) => {
              const IconComp = cat.icon;
              const pct = total > 0 ? Math.round((cat.count / total) * 100) : 0;
              return (
                <button
                  key={cat.key}
                  type="button"
                  className={`ov-cat-row ${cat.count === 0 ? 'is-zero' : ''}`}
                  onClick={() => onNavigateSuggestions({ category: cat.key })}
                >
                  <div className="cat-row-top">
                    <span className="cat-name-wrap">
                      <IconComp size={15} className="cat-icon" />
                      <span className="cat-name">{cat.label}</span>
                    </span>
                    <span className="cat-stats">
                      <strong className="cat-count">{cat.count}</strong>
                      <span className="cat-pct">{pct}%</span>
                      <IconChevronRight size={14} className="row-chevron" />
                    </span>
                  </div>
                  <div className="cat-bar-track">
                    <div
                      className="cat-bar-fill"
                      style={{ width: `${cat.count > 0 ? Math.max(4, pct) : 0}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Workflow Pipeline & Priority */}
        <div className="ov-panel-card">
          <div className="panel-head">
            <div>
              <h3>Workflow Pipeline</h3>
              <span className="panel-sub">Status distribution & priority queue</span>
            </div>
            {stats?.archivedCount > 0 && (
              <button
                type="button"
                className="panel-link-pill"
                onClick={() => onNavigateSuggestions({ view: 'archived' })}
              >
                {stats.archivedCount} archived
              </button>
            )}
          </div>

          {/* Segmented Pipeline Bar */}
          <div className="ov-pipeline-bar" role="img" aria-label="Status pipeline distribution">
            {total > 0 ? (
              PIPELINE_STATUSES.map((st) => {
                const count = statusMap[st.key] || 0;
                if (count <= 0) return null;
                const pct = (count / total) * 100;
                return (
                  <div
                    key={st.key}
                    className="pipeline-seg"
                    style={{ width: `${Math.max(4, pct)}%`, background: st.dot }}
                    title={`${st.label}: ${count}`}
                  />
                );
              })
            ) : (
              <div className="pipeline-seg empty" style={{ width: '100%' }} />
            )}
          </div>

          {/* Full 6-Status Clickable Grid */}
          <div className="ov-status-grid">
            {PIPELINE_STATUSES.map((st) => {
              const count = statusMap[st.key] || 0;
              return (
                <button
                  key={st.key}
                  type="button"
                  className={`ov-status-tile ${count === 0 ? 'is-zero' : ''}`}
                  onClick={() => onNavigateSuggestions({ status: st.key })}
                >
                  <span className="status-left">
                    <span className="status-dot" style={{ background: st.dot }} />
                    <span className="status-name">{st.label}</span>
                  </span>
                  <span className="status-count">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Priority Strip */}
          <div className="ov-priority-footer">
            <span className="priority-heading">Priority</span>
            <div className="priority-pills">
              {PRIORITY_ITEMS.map((pri) => {
                const count = priorityMap[pri.key] || 0;
                return (
                  <button
                    key={pri.key}
                    type="button"
                    className={`ov-pri-pill tone-${pri.tone} ${count === 0 ? 'is-zero' : ''}`}
                    onClick={() => onNavigateSuggestions({ priority: pri.key })}
                  >
                    <span>{pri.label}</span>
                    <strong>{count}</strong>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Actionable Recent Submissions Feed */}
      <section className="ov-recent-section">
        <div className="ov-section-head">
          <div className="section-head-left">
            <h3>Recent Submissions</h3>
            <span className="section-sub">Latest active student feedback</span>
          </div>
          <button
            type="button"
            className="ov-view-all-btn"
            onClick={() => onNavigateSuggestions({})}
          >
            <span>Open inbox</span>
            <IconArrowRight size={14} />
          </button>
        </div>

        <div className="ov-recent-card">
          {recentSubmissions.length === 0 ? (
            <div className="ov-recent-empty">
              <IconCheck size={24} />
              <span>No active suggestions right now.</span>
            </div>
          ) : (
            recentSubmissions.map((item) => {
              const statusMeta = getStatusToneMeta(item.status);
              const isUnread = item.isRead !== true && item.isRead !== 'true';
              const isHighPriority = item.priority === 'urgent' || item.priority === 'high';
              const categoryLabel = item.category
                ? item.category.charAt(0).toUpperCase() + item.category.slice(1)
                : 'General';

              return (
                <div
                  key={item._id || item.id}
                  className={`ov-recent-row ${isUnread ? 'is-unread' : ''}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenSuggestion(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenSuggestion(item);
                    }
                  }}
                >
                  <div className="recent-row-main">
                    <span
                      className={`unread-marker ${isUnread ? 'active' : ''}`}
                      title={isUnread ? 'Unread' : 'Read'}
                    />
                    {item.trackingCode && (
                      <span className="recent-tracking">#{item.trackingCode}</span>
                    )}
                    <span className="recent-title" title={item.title}>
                      {item.title || 'Untitled suggestion'}
                    </span>
                  </div>

                  <div className="recent-row-meta">
                    <span className="recent-cat-chip">{categoryLabel}</span>
                    <span className={`recent-status-pill tone-${statusMeta.tone}`}>
                      <span className="pill-dot" style={{ background: statusMeta.dot }} />
                      <span>{statusMeta.label}</span>
                    </span>
                    {isHighPriority && (
                      <span className={`recent-pri-badge pri-${item.priority}`}>
                        {item.priority}
                      </span>
                    )}
                    <span className="recent-identity" title={item.isAnonymous ? 'Anonymous' : 'Verified Student'}>
                      {item.isAnonymous ? <IconShieldLock size={13} /> : <IconUserCheck size={13} />}
                    </span>
                    <span className="recent-time">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                    <IconChevronRight size={15} className="row-chevron" aria-hidden="true" />
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
};

export default AdminDashboard;
