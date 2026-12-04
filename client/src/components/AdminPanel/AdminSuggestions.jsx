import { useState, useEffect, useRef, useMemo } from 'react';
import {
  IconInbox,
  IconArchive,
  IconArchiveOff,
  IconTrash,
  IconTrashX,
  IconArrowBackUp,
  IconSearch,
  IconX,
  IconFilter,
  IconCheck,
  IconChecklist,
  IconShieldLock,
  IconUser,
  IconMail,
  IconPhoto,
  IconChevronUp,
  IconChevronDown,
  IconArrowLeft,
  IconAlertTriangle,
  IconRefresh,
  IconCalendar,
  IconCopy,
  IconMaximize,
  IconSend,
  IconClock,
  IconFlame,
  IconCircleDot,
  IconLock,
  IconThumbUp,
  IconThumbDown
} from '@tabler/icons-react';
import API_URL from '../../config/api';
import './AdminSuggestions.scss';

const STATUS_NOTE_PRESETS = {
  under_review: [
    { label: 'Acknowledged', text: 'Received by the SSG Feedback & Suggestions Committee and currently under review.' },
    { label: 'Verifying details', text: 'Committee officers are verifying the reported concern on campus.' }
  ],
  forwarded: [
    { label: 'To Campus Admin', text: 'Forwarded to the CTU Daanbantayan Campus Administration for official action.' },
    { label: 'To Facilities / SAO', text: 'Endorsed to the relevant campus office (Facilities / Student Affairs) for follow-up.' }
  ],
  action_taken: [
    { label: 'Action underway', text: 'Corrective action has been initiated in coordination with campus leadership.' },
    { label: 'Scheduled fix', text: 'Resolution has been scheduled and is being monitored by SSG.' }
  ],
  resolved: [
    { label: 'Issue resolved', text: 'This concern has been resolved. Thank you for helping improve CTU Daanbantayan!' },
    { label: 'Implemented', text: 'Your suggestion has been implemented by the SSG and campus administration.' }
  ]
};

function AdminSuggestions({
  suggestions,
  isLoading,
  suggestionsError,
  stats,
  pagination,
  unreadCount,
  filters,
  selectedSuggestion,
  bulkSelectMode,
  selectedIds,
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  CATEGORY_OPTIONS,
  DATE_PRESETS,
  SORT_OPTIONS,
  IDENTITY_OPTIONS,
  REJECTION_PRESETS,
  renderCategoryIcon,
  renderIdentityIcon,
  renderSortIcon,
  getCategoryInfo,
  getStatusInfo,
  getPriorityInfo,
  formatDate,
  formatRelativeTime,
  isUnread,
  updateFilters,
  setPagination,
  fetchSuggestions,
  setSelectedSuggestion,
  markAsRead,
  toggleBulkSelectMode,
  toggleSelectItem,
  toggleSelectAll,
  clearSelection,
  setBulkSelectMode,
  setBulkActionType,
  setBulkDeleteModalOpen,
  setEmptyTrashModalOpen,
  setTempDateFrom,
  setTempDateTo,
  setDateRangeModalOpen,
  archiveSuggestion,
  restoreSuggestion,
  updateStatus,
  updatePriority,
  adminInfo,
  addInternalNote,
  deleteInternalNote,
  setPendingDelete,
  setDeleteModalAction,
  setDeleteModalOpen,
  setPhotoModalOpen,
  showNotification
}) {
  const [filterPopoverOpen, setFilterPopoverOpen] = useState(false);
  const [priorityMenuOpen, setPriorityMenuOpen] = useState(false);
  const [draftStatus, setDraftStatus] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [composerTab, setComposerTab] = useState('public');
  const [internalNoteText, setInternalNoteText] = useState('');
  const [savingInternalNote, setSavingInternalNote] = useState(false);
  const [deletingNoteId, setDeletingNoteId] = useState(null);

  const searchInputRef = useRef(null);
  const popoverRef = useRef(null);
  const priorityRef = useRef(null);
  const rowRefs = useRef({});

  // Sync inline status composer whenever the selected suggestion changes
  useEffect(() => {
    if (selectedSuggestion) {
      setDraftStatus(selectedSuggestion.status || 'submitted');
      setDraftNote('');
      setInternalNoteText('');
      setPriorityMenuOpen(false);
    }
  }, [selectedSuggestion?._id, selectedSuggestion?.status]);

  // Reset composer tab to public when switching to a different suggestion
  useEffect(() => {
    setComposerTab('public');
  }, [selectedSuggestion?._id]);

  // Close popovers on outside click
  useEffect(() => {
    const handleOutside = (e) => {
      if (filterPopoverOpen && popoverRef.current && !popoverRef.current.contains(e.target)) {
        setFilterPopoverOpen(false);
      }
      if (priorityMenuOpen && priorityRef.current && !priorityRef.current.contains(e.target)) {
        setPriorityMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [filterPopoverOpen, priorityMenuOpen]);

  // Count advanced filters active inside the Filters popover
  const advancedFilterCount = useMemo(() => {
    let count = 0;
    if (filters.category && filters.category !== 'all') count++;
    if (filters.status && filters.status !== 'all') count++;
    if (filters.datePreset && filters.datePreset !== 'all') count++;
    if (filters.identity && filters.identity !== 'all') count++;
    if (filters.sort && filters.sort !== 'newest') count++;
    return count;
  }, [filters]);

  const hasAnyFilter = useMemo(() => (
    advancedFilterCount > 0 ||
    Boolean(filters.search) ||
    Boolean(filters.unread) ||
    (filters.priority && filters.priority !== 'all')
  ), [advancedFilterCount, filters]);

  const selectedIndex = useMemo(() => {
    if (!selectedSuggestion) return -1;
    return suggestions.findIndex((s) => s._id === selectedSuggestion._id);
  }, [suggestions, selectedSuggestion]);

  const selectSuggestionByIndex = (idx) => {
    if (idx < 0 || idx >= suggestions.length) return;
    const target = suggestions[idx];
    setSelectedSuggestion(target);
    markAsRead(target._id);
    const el = rowRefs.current[target._id];
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  };

  // Linear / Superhuman keyboard triage shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      const tag = (e.target?.tagName || '').toLowerCase();
      const isTyping =
        tag === 'input' ||
        tag === 'textarea' ||
        tag === 'select' ||
        e.target?.isContentEditable;

      if (e.key === 'Escape') {
        if (filterPopoverOpen) {
          setFilterPopoverOpen(false);
          return;
        }
        if (priorityMenuOpen) {
          setPriorityMenuOpen(false);
          return;
        }
        if (isTyping) {
          e.target.blur();
          return;
        }
        if (selectedSuggestion) {
          setSelectedSuggestion(null);
        }
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        searchInputRef.current?.focus();
        return;
      }

      if ((e.key === 'j' || e.key === 'ArrowDown') && suggestions.length > 0) {
        e.preventDefault();
        const nextIdx = selectedIndex < 0 ? 0 : Math.min(suggestions.length - 1, selectedIndex + 1);
        selectSuggestionByIndex(nextIdx);
        return;
      }

      if ((e.key === 'k' || e.key === 'ArrowUp') && suggestions.length > 0) {
        e.preventDefault();
        const prevIdx = selectedIndex <= 0 ? 0 : selectedIndex - 1;
        selectSuggestionByIndex(prevIdx);
        return;
      }

      if (e.key === 'e' && selectedSuggestion && filters.view !== 'trash') {
        e.preventDefault();
        archiveSuggestion(selectedSuggestion._id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [suggestions, selectedIndex, selectedSuggestion, filterPopoverOpen, priorityMenuOpen, filters.view]);

  const resetAllFilters = () => {
    updateFilters((prev) => ({
      ...prev,
      category: 'all',
      status: 'all',
      priority: 'all',
      unread: false,
      search: '',
      datePreset: 'all',
      dateFrom: '',
      dateTo: '',
      sort: 'newest',
      identity: 'all'
    }));
  };

  const handleQuickChip = (chip) => {
    if (chip === 'all') {
      updateFilters((prev) => ({ ...prev, unread: false, priority: 'all', status: 'all' }));
    } else if (chip === 'unread') {
      updateFilters((prev) => ({ ...prev, unread: !prev.unread, priority: 'all', status: 'all' }));
    } else if (chip === 'urgent') {
      updateFilters((prev) => ({
        ...prev,
        priority: prev.priority === 'urgent,high' ? 'all' : 'urgent,high',
        unread: false
      }));
    } else if (chip === 'submitted') {
      updateFilters((prev) => ({
        ...prev,
        status: prev.status === 'submitted' ? 'all' : 'submitted',
        unread: false
      }));
    }
  };

  const handleInlineStatusSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSuggestion || !draftStatus) return;
    setSavingStatus(true);
    try {
      await updateStatus(selectedSuggestion._id, draftStatus, draftNote.trim());
      setDraftNote('');
    } finally {
      setSavingStatus(false);
    }
  };

  const handleCopyCode = async (code) => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      showNotification(`Copied ${code}`);
      setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      // ignore
    }
  };

  const getEvidenceUrl = (imageUrl) => {
    if (!imageUrl) return '';
    return /^(https?:|data:|blob:)/i.test(imageUrl) ? imageUrl : `${API_URL}${imageUrl}`;
  };

  const activeNotePresets = useMemo(() => {
    if (draftStatus === 'rejected') return REJECTION_PRESETS;
    return STATUS_NOTE_PRESETS[draftStatus] || [];
  }, [draftStatus, REJECTION_PRESETS]);

  const statusDirty = Boolean(
    selectedSuggestion && (draftStatus !== selectedSuggestion.status || draftNote.trim().length > 0)
  );

  const isAllQuickActive = !filters.unread && (!filters.priority || filters.priority === 'all') && filters.status === 'all';

  return (
    <div className="triage-workspace">
      {/* Unified Compact Header */}
      <div className="triage-header">
        <div className="triage-header-left">
          <h2 className="triage-heading">Suggestions</h2>
          <div className="triage-view-tabs" role="tablist" aria-label="Suggestion queues">
            <button
              type="button"
              role="tab"
              aria-selected={filters.view === 'active' || !filters.view}
              className={`triage-tab ${filters.view === 'active' || !filters.view ? 'active' : ''}`}
              onClick={() => {
                updateFilters((prev) => ({ ...prev, view: 'active' }));
                setSelectedIds([]);
                setSelectedSuggestion(null);
              }}
            >
              <IconInbox size={15} />
              <span>Inbox</span>
              <span className="tab-count">{stats?.activeCount ?? pagination.total}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filters.view === 'archived'}
              className={`triage-tab ${filters.view === 'archived' ? 'active' : ''}`}
              onClick={() => {
                updateFilters((prev) => ({ ...prev, view: 'archived' }));
                setSelectedIds([]);
                setSelectedSuggestion(null);
              }}
            >
              <IconArchive size={15} />
              <span>Archived</span>
              <span className="tab-count">{stats?.archivedCount ?? 0}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={filters.view === 'trash'}
              className={`triage-tab trash ${filters.view === 'trash' ? 'active' : ''}`}
              onClick={() => {
                updateFilters((prev) => ({ ...prev, view: 'trash' }));
                setSelectedIds([]);
                setSelectedSuggestion(null);
              }}
            >
              <IconTrash size={15} />
              <span>Trash</span>
              <span className="tab-count">{stats?.trashCount ?? stats?.deletedCount ?? 0}</span>
            </button>
          </div>
        </div>

        <div className="triage-header-controls">
          {/* Always-Ready Compact Search Input */}
          <div className="triage-search-box">
            <IconSearch size={15} className="search-ico" />
            <input
              ref={searchInputRef}
              type="text"
              placeholder="Search title, code, or student..."
              value={filters.search}
              onChange={(e) => updateFilters((prev) => ({ ...prev, search: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && fetchSuggestions()}
            />
            {filters.search ? (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => updateFilters((prev) => ({ ...prev, search: '' }))}
                aria-label="Clear search"
              >
                <IconX size={13} />
              </button>
            ) : (
              <kbd className="search-kbd" aria-hidden="true">/</kbd>
            )}
          </div>

          {/* Unified Filter & Sort Popover */}
          <div className="triage-filter-anchor" ref={popoverRef}>
            <button
              type="button"
              className={`triage-tool-btn ${filterPopoverOpen || advancedFilterCount > 0 ? 'active' : ''}`}
              onClick={() => setFilterPopoverOpen((prev) => !prev)}
            >
              <IconFilter size={15} />
              <span>Filter</span>
              {advancedFilterCount > 0 && <span className="tool-count">{advancedFilterCount}</span>}
            </button>

            {filterPopoverOpen && (
              <div className="triage-filter-popover">
                <div className="popover-head">
                  <span>Filter & Sort</span>
                  {hasAnyFilter && (
                    <button
                      type="button"
                      className="popover-reset"
                      onClick={() => {
                        resetAllFilters();
                        setFilterPopoverOpen(false);
                      }}
                    >
                      Reset all
                    </button>
                  )}
                </div>

                {/* Category */}
                <div className="popover-section">
                  <label>Category</label>
                  <div className="popover-pills">
                    {CATEGORY_OPTIONS.map((cat) => (
                      <button
                        key={cat.value}
                        type="button"
                        className={`pop-pill ${filters.category === cat.value ? 'selected' : ''}`}
                        onClick={() => updateFilters((prev) => ({ ...prev, category: cat.value }))}
                      >
                        {renderCategoryIcon(cat.value, 13)}
                        <span>{cat.value === 'all' ? 'All' : cat.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Status */}
                <div className="popover-section">
                  <label>Status</label>
                  <div className="popover-pills">
                    <button
                      type="button"
                      className={`pop-pill ${filters.status === 'all' ? 'selected' : ''}`}
                      onClick={() => updateFilters((prev) => ({ ...prev, status: 'all' }))}
                    >
                      <span>All</span>
                    </button>
                    {STATUS_OPTIONS.map((st) => (
                      <button
                        key={st.value}
                        type="button"
                        className={`pop-pill ${filters.status === st.value ? 'selected' : ''}`}
                        onClick={() => updateFilters((prev) => ({ ...prev, status: st.value }))}
                      >
                        <span className="dot" style={{ background: st.color }} />
                        <span>{st.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Identity */}
                <div className="popover-section">
                  <label>Submitter Identity</label>
                  <div className="popover-pills">
                    {IDENTITY_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        className={`pop-pill ${filters.identity === opt.value ? 'selected' : ''}`}
                        onClick={() => updateFilters((prev) => ({ ...prev, identity: opt.value }))}
                      >
                        {renderIdentityIcon(opt.value, 13)}
                        <span>{opt.label.replace(' Only', '').replace(' Submissions', '')}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Date Range & Sort Row */}
                <div className="popover-two-col">
                  <div className="popover-section">
                    <label>Date Range</label>
                    <select
                      className="popover-select"
                      value={filters.datePreset}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === 'custom') {
                          setTempDateFrom(filters.dateFrom ? filters.dateFrom.split('T')[0] : '');
                          setTempDateTo(filters.dateTo ? filters.dateTo.split('T')[0] : '');
                          setDateRangeModalOpen(true);
                          setFilterPopoverOpen(false);
                        } else {
                          updateFilters((prev) => ({ ...prev, datePreset: val, dateFrom: '', dateTo: '' }));
                        }
                      }}
                    >
                      {DATE_PRESETS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>

                  <div className="popover-section">
                    <label>Sort By</label>
                    <select
                      className="popover-select"
                      value={filters.sort}
                      onChange={(e) => updateFilters((prev) => ({ ...prev, sort: e.target.value }))}
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>{opt.label}</option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Bulk Select Toggle */}
          {suggestions.length > 0 && (
            <button
              type="button"
              className={`triage-tool-btn ${bulkSelectMode ? 'active' : ''}`}
              onClick={toggleBulkSelectMode}
              title={bulkSelectMode ? 'Exit bulk selection' : 'Select multiple suggestions'}
            >
              {bulkSelectMode ? <IconX size={15} /> : <IconChecklist size={15} />}
              <span>{bulkSelectMode ? 'Cancel' : 'Select'}</span>
            </button>
          )}

          {/* Empty Trash Button (Trash view only) */}
          {filters.view === 'trash' && (stats?.trashCount > 0 || suggestions.length > 0) && (
            <button
              type="button"
              className="triage-tool-btn danger"
              onClick={() => setEmptyTrashModalOpen(true)}
            >
              <IconTrashX size={15} />
              <span>Empty Trash</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact 1-Click Triage Filter Strip */}
      <div className="triage-quick-bar">
        <div className="quick-chips-left">
          <button
            type="button"
            className={`triage-chip ${isAllQuickActive ? 'active' : ''}`}
            onClick={() => handleQuickChip('all')}
          >
            All
          </button>
          <button
            type="button"
            className={`triage-chip ${filters.unread ? 'active' : ''}`}
            onClick={() => handleQuickChip('unread')}
          >
            <IconCircleDot size={13} />
            <span>Unread</span>
            {unreadCount > 0 && <span className="chip-badge">{unreadCount}</span>}
          </button>
          <button
            type="button"
            className={`triage-chip urgent ${filters.priority === 'urgent,high' ? 'active' : ''}`}
            onClick={() => handleQuickChip('urgent')}
          >
            <IconFlame size={13} />
            <span>Urgent & High</span>
          </button>
          <button
            type="button"
            className={`triage-chip ${filters.status === 'submitted' ? 'active' : ''}`}
            onClick={() => handleQuickChip('submitted')}
          >
            <span>Submitted</span>
          </button>

          {bulkSelectMode && suggestions.length > 0 && (
            <button type="button" className="triage-chip select-all" onClick={toggleSelectAll}>
              <IconCheck size={13} />
              <span>{selectedIds.length === suggestions.length ? 'Deselect All' : 'Select All'}</span>
            </button>
          )}

          {hasAnyFilter && (
            <button type="button" className="triage-clear-link" onClick={resetAllFilters}>
              <IconX size={13} />
              <span>Clear</span>
            </button>
          )}
        </div>

        <div className="quick-meta-right">
          <span className="queue-total-label">
            <strong>{pagination.total}</strong>{' '}
            {filters.view === 'trash' ? 'trashed' : filters.view === 'archived' ? 'archived' : 'active'}
          </span>
          <span className="kbd-legend" aria-hidden="true">
            <kbd>J</kbd><kbd>K</kbd> move · <kbd>E</kbd> archive
          </span>
        </div>
      </div>

      {/* Floating Bulk Action Bar */}
      {selectedIds.length > 0 && bulkSelectMode && (
        <div className="bulk-action-bar">
          <div className="bulk-info">
            <span className="bulk-count">{selectedIds.length}</span>
            <span className="bulk-text">selected</span>
          </div>
          <div className="bulk-actions">
            <button
              type="button"
              className="bulk-btn clear-btn"
              onClick={() => {
                clearSelection();
                setBulkSelectMode(false);
              }}
            >
              <IconX size={15} />
              Cancel
            </button>

            {filters.view === 'trash' ? (
              <>
                <button
                  type="button"
                  className="bulk-btn restore-btn"
                  onClick={() => {
                    setBulkActionType('restore');
                    setBulkDeleteModalOpen(true);
                  }}
                >
                  <IconArrowBackUp size={15} />
                  Restore {selectedIds.length}
                </button>
                <button
                  type="button"
                  className="bulk-btn delete-btn danger"
                  onClick={() => {
                    setBulkActionType('permanent');
                    setBulkDeleteModalOpen(true);
                  }}
                >
                  <IconTrashX size={15} />
                  Delete Permanently
                </button>
              </>
            ) : (
              <button
                type="button"
                className="bulk-btn delete-btn"
                onClick={() => {
                  setBulkActionType('trash');
                  setBulkDeleteModalOpen(true);
                }}
              >
                <IconTrash size={15} />
                Move {selectedIds.length} to Trash
              </button>
            )}
          </div>
        </div>
      )}

      {/* Split-Pane Master-Detail Workspace */}
      <div className="triage-split">
        {/* Left Pane: High-Density Linear Queue */}
        <div className="triage-queue">
          {isLoading && suggestions.length === 0 ? (
            <div className="triage-skeleton-list">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="triage-skeleton-row">
                  <div className="sk-line short" />
                  <div className="sk-line title" />
                  <div className="sk-line body" />
                </div>
              ))}
            </div>
          ) : suggestionsError && suggestions.length === 0 ? (
            <div className="triage-empty-queue error">
              <IconAlertTriangle size={24} />
              <p>{suggestionsError}</p>
              <button type="button" className="triage-retry-btn" onClick={() => fetchSuggestions()}>
                <IconRefresh size={14} />
                <span>Retry</span>
              </button>
            </div>
          ) : suggestions.length === 0 ? (
            <div className="triage-empty-queue">
              <IconInbox size={26} />
              <p>
                {hasAnyFilter
                  ? 'No suggestions match your active filters.'
                  : filters.view === 'trash'
                  ? 'Trash is empty.'
                  : filters.view === 'archived'
                  ? 'No archived suggestions yet.'
                  : 'All caught up — no active suggestions.'}
              </p>
              {hasAnyFilter && (
                <button type="button" className="triage-retry-btn subtle" onClick={resetAllFilters}>
                  Clear filters
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="triage-queue-rows" role="listbox" aria-label="Suggestions list">
                {suggestions.map((suggestion) => {
                  const statusInfo = getStatusInfo(suggestion.status);
                  const priorityInfo = getPriorityInfo(suggestion.priority);
                  const unread = isUnread(suggestion._id);
                  const isSelected = selectedSuggestion?._id === suggestion._id;
                  const isChecked = selectedIds.includes(suggestion._id);

                  return (
                    <div
                      key={suggestion._id}
                      ref={(el) => { rowRefs.current[suggestion._id] = el; }}
                      role="option"
                      aria-selected={isSelected}
                      tabIndex={0}
                      className={`triage-row ${isSelected ? 'selected' : ''} ${unread ? 'unread' : ''} ${isChecked ? 'checked' : ''}`}
                      onClick={() => {
                        if (bulkSelectMode) {
                          toggleSelectItem(suggestion._id);
                        } else {
                          setSelectedSuggestion(suggestion);
                          markAsRead(suggestion._id);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          if (bulkSelectMode) {
                            toggleSelectItem(suggestion._id);
                          } else {
                            setSelectedSuggestion(suggestion);
                            markAsRead(suggestion._id);
                          }
                        }
                      }}
                    >
                      {bulkSelectMode && (
                        <label className="row-checkbox" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectItem(suggestion._id)}
                          />
                          <span className="row-checkbox-box">
                            <IconCheck size={12} />
                          </span>
                        </label>
                      )}

                      <div className="triage-row-main">
                        <div className="row-top-line">
                          <span className="row-code-group">
                            {unread && <span className="row-unread-dot" aria-label="Unread" />}
                            <span className="row-code">{suggestion.trackingCode}</span>
                            {(suggestion.priority === 'urgent' || suggestion.priority === 'high') && (
                              <span
                                className={`row-priority-tag pri-${suggestion.priority}`}
                                style={{ background: priorityInfo.bg, color: priorityInfo.text }}
                              >
                                {priorityInfo.label}
                              </span>
                            )}
                          </span>
                          <span className="row-time" title={formatDate(suggestion.createdAt)}>
                            {formatRelativeTime(suggestion.createdAt)}
                          </span>
                        </div>

                        <div className="row-title">{suggestion.title}</div>

                        {suggestion.content && (
                          <div className="row-snippet">{suggestion.content}</div>
                        )}

                        <div className="row-meta-line">
                          <span className="row-cat">
                            {renderCategoryIcon(suggestion.category, 13)}
                            <span>{getCategoryInfo(suggestion.category).label}</span>
                          </span>

                          <span
                            className="row-status-pill"
                            style={{
                              background: statusInfo.bg,
                              color: statusInfo.text,
                              borderColor: statusInfo.border
                            }}
                          >
                            {statusInfo.label}
                          </span>

                          <span className="row-meta-spacer" />

                          {suggestion.satisfaction?.rating && (
                            <span
                              className={`row-sat-badge ${suggestion.satisfaction.rating === 'helpful' ? 'helpful' : 'not-helpful'}`}
                              title={
                                suggestion.satisfaction.rating === 'helpful'
                                  ? 'Student rated resolution: Helpful'
                                  : 'Student rated resolution: Needs more work'
                              }
                            >
                              {suggestion.satisfaction.rating === 'helpful' ? (
                                <IconThumbUp size={11} />
                              ) : (
                                <IconThumbDown size={11} />
                              )}
                            </span>
                          )}

                          {suggestion.internalNotes?.length > 0 && (
                            <span
                              className="row-notes-badge"
                              title={`${suggestion.internalNotes.length} private officer ${suggestion.internalNotes.length === 1 ? 'note' : 'notes'}`}
                            >
                              <IconLock size={11} />
                              <span>{suggestion.internalNotes.length}</span>
                            </span>
                          )}

                          {suggestion.imageUrl && (
                            <span className="row-attach-ico" title="Photo evidence attached">
                              <IconPhoto size={13} />
                            </span>
                          )}

                          <span
                            className={`row-identity-tag ${suggestion.isAnonymous ? 'anon' : 'verified'}`}
                            title={suggestion.isAnonymous ? 'Anonymous' : suggestion.submitter?.email || 'Identified student'}
                          >
                            {suggestion.isAnonymous ? (
                              <>
                                <IconShieldLock size={11} />
                                <span>Anon</span>
                              </>
                            ) : (
                              <>
                                <IconUser size={11} />
                                <span>{suggestion.submitter?.name ? suggestion.submitter.name.split(' ')[0] : 'Student'}</span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Pagination */}
              {pagination.pages > 1 && (
                <div className="triage-pagination">
                  <button
                    type="button"
                    disabled={pagination.page === 1}
                    onClick={() => setPagination((prev) => ({ ...prev, page: prev.page - 1 }))}
                  >
                    ← Prev
                  </button>
                  <span className="page-indicator">
                    Page <strong>{pagination.page}</strong> of {pagination.pages}
                  </span>
                  <button
                    type="button"
                    disabled={pagination.page === pagination.pages}
                    onClick={() => setPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
                  >
                    Next →
                  </button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right Pane: Document-Style Detail Inspector (Full-Screen Sheet on Mobile) */}
        {!selectedSuggestion ? (
          <div className="triage-detail-empty">
            <div className="empty-icon-tile">
              <IconInbox size={28} />
            </div>
            <h3>Select a suggestion</h3>
            <p>Click any row on the left—or press <kbd>J</kbd> / <kbd>K</kbd>—to inspect details, preview photo evidence, and update status inline.</p>
          </div>
        ) : (
          <>
            <div className="triage-mobile-backdrop" onClick={() => setSelectedSuggestion(null)} />
            <div className="triage-detail">
              {/* Sticky Top Action Bar */}
              <div className="triage-detail-topbar">
                <div className="topbar-left">
                  <button
                    type="button"
                    className="mobile-back-btn"
                    onClick={() => setSelectedSuggestion(null)}
                    aria-label="Back to list"
                  >
                    <IconArrowLeft size={16} />
                    <span>Queue</span>
                  </button>

                  <button
                    type="button"
                    className="code-copy-pill"
                    onClick={() => handleCopyCode(selectedSuggestion.trackingCode)}
                    title="Copy tracking code"
                  >
                    <span>{selectedSuggestion.trackingCode}</span>
                    {copiedCode ? <IconCheck size={13} /> : <IconCopy size={13} />}
                  </button>

                  {suggestions.length > 1 && (
                    <div className="prev-next-group">
                      <button
                        type="button"
                        className="nav-step-btn"
                        disabled={selectedIndex <= 0}
                        onClick={() => selectSuggestionByIndex(selectedIndex - 1)}
                        title="Previous (K)"
                        aria-label="Previous suggestion"
                      >
                        <IconChevronUp size={15} />
                      </button>
                      <button
                        type="button"
                        className="nav-step-btn"
                        disabled={selectedIndex < 0 || selectedIndex >= suggestions.length - 1}
                        onClick={() => selectSuggestionByIndex(selectedIndex + 1)}
                        title="Next (J)"
                        aria-label="Next suggestion"
                      >
                        <IconChevronDown size={15} />
                      </button>
                    </div>
                  )}
                </div>

                <div className="topbar-right">
                  {/* Inline 1-Click Priority Switcher */}
                  <div className="priority-menu-anchor" ref={priorityRef}>
                    <button
                      type="button"
                      className="topbar-priority-btn"
                      onClick={() => setPriorityMenuOpen((prev) => !prev)}
                      title="Change priority"
                    >
                      <span
                        className="pri-dot"
                        style={{ background: getPriorityInfo(selectedSuggestion.priority).color }}
                      />
                      <span>{getPriorityInfo(selectedSuggestion.priority).label}</span>
                      <IconChevronDown size={13} />
                    </button>

                    {priorityMenuOpen && (
                      <div className="priority-dropdown">
                        {PRIORITY_OPTIONS.map((opt) => (
                          <button
                            key={opt.value}
                            type="button"
                            className={`priority-opt ${selectedSuggestion.priority === opt.value ? 'active' : ''}`}
                            onClick={() => {
                              updatePriority(selectedSuggestion._id, opt.value);
                              setPriorityMenuOpen(false);
                            }}
                          >
                            <span className="pri-dot" style={{ background: opt.color }} />
                            <span>{opt.label}</span>
                            {selectedSuggestion.priority === opt.value && <IconCheck size={14} className="opt-check" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {filters.view === 'trash' ? (
                    <>
                      <button
                        type="button"
                        className="topbar-btn restore"
                        onClick={() => restoreSuggestion(selectedSuggestion._id)}
                      >
                        <IconArrowBackUp size={15} />
                        <span>Restore</span>
                      </button>
                      <button
                        type="button"
                        className="topbar-btn danger"
                        onClick={() => {
                          setPendingDelete(selectedSuggestion);
                          setDeleteModalAction('permanent');
                          setDeleteModalOpen(true);
                        }}
                        title="Delete permanently"
                      >
                        <IconTrashX size={15} />
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        className={`topbar-btn ${selectedSuggestion.isArchived ? 'active' : ''}`}
                        onClick={() => archiveSuggestion(selectedSuggestion._id)}
                        title={selectedSuggestion.isArchived ? 'Unarchive (E)' : 'Archive (E)'}
                      >
                        {selectedSuggestion.isArchived ? <IconArchiveOff size={15} /> : <IconArchive size={15} />}
                        <span>{selectedSuggestion.isArchived ? 'Unarchive' : 'Archive'}</span>
                      </button>
                      <button
                        type="button"
                        className="topbar-btn danger"
                        onClick={() => {
                          setPendingDelete(selectedSuggestion);
                          setDeleteModalAction('trash');
                          setDeleteModalOpen(true);
                        }}
                        title="Move to Trash"
                        aria-label="Move to Trash"
                      >
                        <IconTrash size={15} />
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Clean Document Body */}
              <div className="triage-detail-body">
                <article className="detail-document">
                  <div className="doc-badges-row">
                    <span className="doc-cat-chip">
                      {renderCategoryIcon(selectedSuggestion.category, 14)}
                      <span>{getCategoryInfo(selectedSuggestion.category).label}</span>
                    </span>
                    <span
                      className="doc-status-chip"
                      style={{
                        background: getStatusInfo(selectedSuggestion.status).bg,
                        color: getStatusInfo(selectedSuggestion.status).text,
                        borderColor: getStatusInfo(selectedSuggestion.status).border
                      }}
                    >
                      <span
                        className="status-dot"
                        style={{ background: getStatusInfo(selectedSuggestion.status).color }}
                      />
                      <span>{getStatusInfo(selectedSuggestion.status).label}</span>
                    </span>
                    <span className="doc-date">
                      <IconClock size={13} />
                      <span>{formatDate(selectedSuggestion.createdAt)}</span>
                    </span>
                  </div>

                  <h1 className="doc-title">{selectedSuggestion.title}</h1>

                  <div className="doc-content-body">
                    {selectedSuggestion.content}
                  </div>

                  {/* Inline Photo Evidence Preview */}
                  {selectedSuggestion.imageUrl && (
                    <div className="doc-evidence-block">
                      <div className="doc-evidence-thumb" onClick={() => setPhotoModalOpen(true)}>
                        <img
                          src={getEvidenceUrl(selectedSuggestion.imageUrl)}
                          alt="Attached photo evidence"
                        />
                        <button
                          type="button"
                          className="evidence-expand-pill"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPhotoModalOpen(true);
                          }}
                        >
                          <IconMaximize size={13} />
                          <span>Full resolution</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Compact Submitter Strip */}
                  <div className={`doc-submitter-strip ${selectedSuggestion.isAnonymous ? 'anon' : 'verified'}`}>
                    {selectedSuggestion.isAnonymous ? (
                      <div className="submitter-anon-row">
                        <IconShieldLock size={16} />
                        <span><strong>Anonymous submission</strong> — student identity withheld for privacy.</span>
                      </div>
                    ) : (
                      <div className="submitter-verified-grid">
                        <div className="submitter-avatar">
                          {(selectedSuggestion.submitter?.name || 'S').charAt(0).toUpperCase()}
                        </div>
                        <div className="submitter-fields">
                          <div className="sub-primary">
                            <strong>{selectedSuggestion.submitter?.name || 'Verified Student'}</strong>
                            {selectedSuggestion.submitter?.email && (
                              <a href={`mailto:${selectedSuggestion.submitter.email}`} className="sub-email">
                                <IconMail size={12} />
                                <span>{selectedSuggestion.submitter.email}</span>
                              </a>
                            )}
                          </div>
                          <div className="sub-secondary">
                            {selectedSuggestion.submitter?.studentId && (
                              <span>ID: <code>{selectedSuggestion.submitter.studentId}</code></span>
                            )}
                            {selectedSuggestion.submitter?.course && (
                              <span>{selectedSuggestion.submitter.course}</span>
                            )}
                            {selectedSuggestion.submitter?.yearLevel && (
                              <span>{selectedSuggestion.submitter.yearLevel}</span>
                            )}
                            {selectedSuggestion.submitter?.contactNumber && (
                              <span>{selectedSuggestion.submitter.contactNumber}</span>
                            )}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                  {/* Student Satisfaction Feedback Banner (if rated) */}
                  {selectedSuggestion.satisfaction?.rating && (
                    <div className={`doc-satisfaction-banner ${selectedSuggestion.satisfaction.rating === 'helpful' ? 'helpful' : 'not-helpful'}`}>
                      <div className="sat-banner-head">
                        {selectedSuggestion.satisfaction.rating === 'helpful' ? (
                          <IconThumbUp size={15} />
                        ) : (
                          <IconThumbDown size={15} />
                        )}
                        <span>
                          Student rated this resolution:{' '}
                          <strong>
                            {selectedSuggestion.satisfaction.rating === 'helpful'
                              ? 'Helpful'
                              : 'Needs more work'}
                          </strong>
                        </span>
                        {selectedSuggestion.satisfaction.ratedAt && (
                          <span className="sat-banner-time" title={formatDate(selectedSuggestion.satisfaction.ratedAt)}>
                            {formatRelativeTime(selectedSuggestion.satisfaction.ratedAt)}
                          </span>
                        )}
                      </div>
                      {selectedSuggestion.satisfaction.comment && (
                        <p className="sat-banner-comment">“{selectedSuggestion.satisfaction.comment}”</p>
                      )}
                    </div>
                  )}
                </article>

                {/* Inline Status & SSG Response / Internal Officer Notes Composer */}
                {filters.view !== 'trash' && (
                  <div className={`inline-triage-composer ${composerTab === 'internal' ? 'mode-internal' : 'mode-public'}`}>
                    {/* Public vs. Internal Officer Mode Switcher */}
                    <div className="composer-mode-tabs" role="tablist" aria-label="Response visibility">
                      <button
                        type="button"
                        role="tab"
                        aria-selected={composerTab === 'public'}
                        className={`composer-mode-tab ${composerTab === 'public' ? 'active' : ''}`}
                        onClick={() => setComposerTab('public')}
                      >
                        <IconSend size={13} />
                        <span>Public Status & Response</span>
                      </button>
                      <button
                        type="button"
                        role="tab"
                        aria-selected={composerTab === 'internal'}
                        className={`composer-mode-tab internal ${composerTab === 'internal' ? 'active' : ''}`}
                        onClick={() => setComposerTab('internal')}
                      >
                        <IconLock size={13} />
                        <span>Internal Notes</span>
                        {selectedSuggestion.internalNotes?.length > 0 && (
                          <span className="tab-count">{selectedSuggestion.internalNotes.length}</span>
                        )}
                      </button>
                    </div>

                    {composerTab === 'public' ? (
                      <form className="composer-tab-panel" onSubmit={handleInlineStatusSubmit}>
                        <div className="composer-label-row">
                          <span className="composer-title">Update Status</span>
                          {draftStatus !== selectedSuggestion.status && (
                            <span className="composer-change-hint">
                              {getStatusInfo(selectedSuggestion.status).label} → <strong>{getStatusInfo(draftStatus).label}</strong>
                            </span>
                          )}
                        </div>

                        <div className="composer-status-pills">
                          {STATUS_OPTIONS.map((opt) => (
                            <button
                              key={opt.value}
                              type="button"
                              className={`composer-pill ${draftStatus === opt.value ? 'active' : ''}`}
                              style={{ '--pill-color': opt.color }}
                              onClick={() => setDraftStatus(opt.value)}
                            >
                              <span className="pill-dot" style={{ background: opt.color }} />
                              <span>{opt.label}</span>
                            </button>
                          ))}
                        </div>

                        {activeNotePresets.length > 0 && (
                          <div className="composer-presets">
                            {activeNotePresets.map((preset) => (
                              <button
                                key={preset.label}
                                type="button"
                                className={`preset-chip ${draftNote === preset.text ? 'active' : ''}`}
                                onClick={() => setDraftNote(preset.text)}
                              >
                                + {preset.label}
                              </button>
                            ))}
                          </div>
                        )}

                        <textarea
                          className="composer-textarea"
                          rows={2}
                          placeholder={
                            draftStatus === 'rejected'
                              ? 'Reason for rejection (visible on student tracking timeline)...'
                              : 'Add an optional official SSG response (visible to student)...'
                          }
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                        />

                        <div className="composer-footer">
                          <span className={`composer-helper ${!selectedSuggestion.isAnonymous && selectedSuggestion.submitter?.email ? 'will-email' : ''}`}>
                            {!selectedSuggestion.isAnonymous && selectedSuggestion.submitter?.email ? (
                              <>
                                <IconMail size={13} />
                                <span>Auto-emails <strong>{selectedSuggestion.submitter.email}</strong> on update</span>
                              </>
                            ) : (
                              <>
                                <IconShieldLock size={13} />
                                <span>Anonymous — visible via Track Code only</span>
                              </>
                            )}
                          </span>
                          <button
                            type="submit"
                            className="composer-submit-btn"
                            disabled={!statusDirty || savingStatus}
                          >
                            <IconSend size={14} />
                            <span>{savingStatus ? 'Saving...' : 'Update Status'}</span>
                          </button>
                        </div>
                      </form>
                    ) : (
                      <div className="composer-tab-panel internal-notes-panel">
                        <div className="internal-privacy-notice">
                          <IconLock size={14} />
                          <span>Private to SSG officers — never shown to students or sent by email.</span>
                        </div>

                        {selectedSuggestion.internalNotes?.length > 0 ? (
                          <div className="internal-notes-list">
                            {selectedSuggestion.internalNotes.map((note) => {
                              const requesterEmail = (adminInfo?.email || '').toLowerCase().trim();
                              const noteEmail = (note.authorEmail || '').toLowerCase().trim();
                              const canDelete =
                                adminInfo?.role === 'developer' ||
                                (requesterEmail && noteEmail && requesterEmail === noteEmail) ||
                                (adminInfo?.role && note.authorRole && adminInfo.role === note.authorRole);

                              return (
                                <div key={note._id} className="internal-note-item">
                                  <div className="note-item-head">
                                    <div className="note-author-group">
                                      <span className="note-avatar">
                                        {note.authorPicture ? (
                                          <img src={note.authorPicture} alt={note.authorName} referrerPolicy="no-referrer" />
                                        ) : (
                                          (note.authorName || 'O').charAt(0).toUpperCase()
                                        )}
                                      </span>
                                      <span className="note-author-name">{note.authorName || 'SSG Officer'}</span>
                                      {note.authorLabel && (
                                        <span className="note-role-pill">{note.authorLabel}</span>
                                      )}
                                    </div>
                                    <div className="note-head-right">
                                      <span className="note-time" title={formatDate(note.createdAt)}>
                                        {formatRelativeTime(note.createdAt)}
                                      </span>
                                      {canDelete && deleteInternalNote && (
                                        <button
                                          type="button"
                                          className="note-delete-btn"
                                          disabled={deletingNoteId === note._id}
                                          onClick={async () => {
                                            setDeletingNoteId(note._id);
                                            await deleteInternalNote(selectedSuggestion._id, note._id);
                                            setDeletingNoteId(null);
                                          }}
                                          title="Delete internal note"
                                          aria-label="Delete internal note"
                                        >
                                          <IconTrash size={13} />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                  <p className="note-item-body">{note.content}</p>
                                </div>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="internal-notes-empty">
                            No internal officer notes yet. Coordinate privately with fellow SSG officers before posting an official response.
                          </div>
                        )}

                        <form
                          className="internal-note-form"
                          onSubmit={async (e) => {
                            e.preventDefault();
                            if (!internalNoteText.trim() || savingInternalNote || !addInternalNote) return;
                            setSavingInternalNote(true);
                            const res = await addInternalNote(selectedSuggestion._id, internalNoteText.trim());
                            if (res?.success) {
                              setInternalNoteText('');
                            }
                            setSavingInternalNote(false);
                          }}
                        >
                          <textarea
                            className="composer-textarea internal"
                            rows={2}
                            placeholder="Write a private note for fellow SSG officers... (Ctrl+Enter to post)"
                            value={internalNoteText}
                            onChange={(e) => setInternalNoteText(e.target.value)}
                            onKeyDown={async (e) => {
                              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && internalNoteText.trim() && !savingInternalNote && addInternalNote) {
                                e.preventDefault();
                                setSavingInternalNote(true);
                                const res = await addInternalNote(selectedSuggestion._id, internalNoteText.trim());
                                if (res?.success) {
                                  setInternalNoteText('');
                                }
                                setSavingInternalNote(false);
                              }
                            }}
                          />
                          <div className="composer-footer">
                            <span className="composer-helper internal-hint">
                              Visible to SSG Admin Panel officers only
                            </span>
                            <button
                              type="submit"
                              className="composer-submit-btn internal"
                              disabled={!internalNoteText.trim() || savingInternalNote}
                            >
                              <IconLock size={14} />
                              <span>{savingInternalNote ? 'Posting...' : 'Add Private Note'}</span>
                            </button>
                          </div>
                        </form>
                      </div>
                    )}
                  </div>
                )}

                {/* Compact Activity Timeline */}
                {selectedSuggestion.statusHistory?.length > 0 && (
                  <section className="doc-timeline-section">
                    <div className="doc-section-heading">Timeline</div>
                    <div className="doc-timeline-list">
                      {selectedSuggestion.statusHistory.map((entry, idx) => {
                        const st = getStatusInfo(entry.status);
                        return (
                          <div key={idx} className="doc-timeline-item">
                            <span className="tl-dot" style={{ background: st.color }} />
                            <div className="tl-body">
                              <div className="tl-top">
                                <span className="tl-status" style={{ color: st.color }}>{st.label}</span>
                                <span className="tl-date" title={formatDate(entry.changedAt)}>
                                  {formatRelativeTime(entry.changedAt) || formatDate(entry.changedAt)}
                                </span>
                              </div>
                              {entry.notes && <p className="tl-note">{entry.notes}</p>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default AdminSuggestions;
