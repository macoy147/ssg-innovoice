import { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  IconSearch, 
  IconAlertCircle, 
  IconCheck, 
  IconFileText, 
  IconEye, 
  IconSend, 
  IconBolt, 
  IconCircleCheck,
  IconSchool,
  IconBuildingBank,
  IconUsersGroup,
  IconBulb,
  IconPhoto,
  IconX as IconClose,
  IconArchive,
  IconCircleX,
  IconLink,
  IconThumbUp,
  IconThumbDown
} from '@tabler/icons-react';
import axios from 'axios';
import API_URL from '../../config/api';
import { useBodyScrollLock } from '../../utils/scrollLock';
import './TrackSuggestion.scss';

const statusConfig = {
  submitted: { label: 'Submitted', color: '#9ca3af', Icon: IconFileText, step: 1 },
  under_review: { label: 'Under Review', color: '#f59e0b', Icon: IconEye, step: 2 },
  forwarded: { label: 'Forwarded', color: '#3b82f6', Icon: IconSend, step: 3 },
  action_taken: { label: 'Action Taken', color: '#8b5cf6', Icon: IconBolt, step: 4 },
  resolved: { label: 'Resolved', color: '#22c55e', Icon: IconCircleCheck, step: 5 },
  rejected: { label: 'Declined / Closed', color: '#ef4444', Icon: IconCircleX, step: -1 },
  dismissed: { label: 'Dismissed from Queue', color: '#64748b', Icon: IconArchive, step: -2 },
  purged: { label: 'Archived / Closed', color: '#64748b', Icon: IconArchive, step: -2 }
};

const categoryConfig = {
  academic: { label: 'Academic Services', Icon: IconSchool },
  administrative: { label: 'Administrative Matters', Icon: IconBuildingBank },
  extracurricular: { label: 'Extracurricular Activities', Icon: IconUsersGroup },
  general: { label: 'General Improvements', Icon: IconBulb }
};

const TrackSuggestion = ({
  isOpen = false,
  onClose = () => {},
  mode = 'modal',
  initialCode = '',
  onTrackCode
}) => {
  const isPageMode = mode === 'page';
  useBodyScrollLock(!isPageMode && isOpen);

  const [trackingCode, setTrackingCode] = useState(() =>
    initialCode ? String(initialCode).replace(/^#/, '').trim().toUpperCase() : ''
  );
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [suggestion, setSuggestion] = useState(null);
  const [linkCopied, setLinkCopied] = useState(false);
  const [ratingBusy, setRatingBusy] = useState(false);
  const [ratingSavedMsg, setRatingSavedMsg] = useState('');
  const [ratingError, setRatingError] = useState('');
  const [satisfactionNote, setSatisfactionNote] = useState('');
  const [showNoteInput, setShowNoteInput] = useState(false);

  const fetchSuggestion = useCallback(async (codeToTrack) => {
    const cleaned = String(codeToTrack || '').replace(/^#/, '').trim().toUpperCase();
    if (!cleaned) return;

    setIsLoading(true);
    setError('');
    setSuggestion(null);
    setLinkCopied(false);

    try {
      const response = await axios.get(
        `${API_URL}/api/suggestions/track/${encodeURIComponent(cleaned)}`
      );

      if (response.data.success) {
        setSuggestion(response.data.data);
        setSatisfactionNote(response.data.data?.satisfaction?.comment || '');
        setShowNoteInput(false);
        setRatingSavedMsg('');
        setRatingError('');
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setError('No suggestion found with this tracking code. Please check and try again.');
      } else {
        setError('Unable to track suggestion. Please try again later.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Auto-fetch when initialCode is provided (e.g. /track/:code)
  useEffect(() => {
    const cleaned = String(initialCode || '').replace(/^#/, '').trim().toUpperCase();
    if ((isPageMode || isOpen) && cleaned) {
      setTrackingCode(cleaned);
      fetchSuggestion(cleaned);
    } else if (isPageMode && !cleaned) {
      setTrackingCode('');
      setSuggestion(null);
      setError('');
    }
  }, [initialCode, isPageMode, isOpen, fetchSuggestion]);

  useEffect(() => {
    if (!isPageMode && !isOpen) {
      setTrackingCode('');
      setError('');
      setSuggestion(null);
      setLinkCopied(false);
    }
  }, [isOpen, isPageMode]);

  const handleTrack = async (e) => {
    e.preventDefault();
    const cleaned = trackingCode.replace(/^#/, '').trim().toUpperCase();
    if (!cleaned) {
      setError('Please enter a tracking code');
      return;
    }
    setTrackingCode(cleaned);
    if (onTrackCode) {
      onTrackCode(cleaned);
    }
    fetchSuggestion(cleaned);
  };

  const handleCopyDirectLink = async () => {
    const code = suggestion?.trackingCode || trackingCode;
    if (!code) return;
    const directUrl = `${window.location.origin}/track/${encodeURIComponent(code)}`;
    try {
      await navigator.clipboard.writeText(directUrl);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2500);
    } catch {
      // Fallback for non-secure contexts
      const temp = document.createElement('input');
      temp.value = directUrl;
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 2500);
    }
  };

  const handleSatisfactionRate = async (rating, explicitComment) => {
    if (!suggestion?.trackingCode || ratingBusy) return;
    setRatingBusy(true);
    setRatingError('');
    setRatingSavedMsg('');
    try {
      const payload = {
        rating,
        ...(typeof explicitComment === 'string' ? { comment: explicitComment } : {})
      };
      const res = await axios.post(
        `${API_URL}/api/suggestions/track/${encodeURIComponent(suggestion.trackingCode)}/satisfaction`,
        payload
      );
      if (res.data?.success && res.data.data) {
        setSuggestion(res.data.data);
        setSatisfactionNote(res.data.data?.satisfaction?.comment || '');
        setRatingSavedMsg(
          typeof explicitComment === 'string'
            ? 'Feedback note saved. Thank you!'
            : 'Thanks for rating this resolution!'
        );
        if (typeof explicitComment === 'string') {
          setShowNoteInput(false);
        }
      }
    } catch (err) {
      setRatingError(err.response?.data?.message || 'Unable to save feedback right now.');
    } finally {
      setRatingBusy(false);
    }
  };

  const handleClose = useCallback(() => {
    setTrackingCode('');
    setError('');
    setSuggestion(null);
    setLinkCopied(false);
    onClose();
  }, [onClose]);

  // Close modal on Escape key
  useEffect(() => {
    if (isPageMode || !isOpen) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPageMode, isOpen, handleClose]);

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusStep = (status) => {
    return statusConfig[status]?.step || 1;
  };

  const cardContent = (
    <motion.div
      className={`track-modal ${isPageMode ? 'is-page-mode' : ''}`}
      initial={isPageMode ? { opacity: 0, y: 12 } : { opacity: 0, scale: 0.95, y: 16 }}
      animate={isPageMode ? { opacity: 1, y: 0 } : { opacity: 1, scale: 1, y: 0 }}
      exit={isPageMode ? { opacity: 0 } : { opacity: 0, scale: 0.95, y: 16 }}
      transition={isPageMode ? { duration: 0.25 } : { type: "spring", stiffness: 350, damping: 28 }}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Modal / Card Header */}
      <div className="track-modal-header">
        <div className="header-icon">
          <IconSearch size={20} />
        </div>
        <div className="header-text">
          <h2>Track Suggestion</h2>
          <p>Enter your SSG tracking code to view live status and timeline updates</p>
        </div>
        {!isPageMode && (
          <button className="close-btn" onClick={handleClose} aria-label="Close">
            <IconClose size={18} />
          </button>
        )}
      </div>

      {/* Search Form */}
      <form onSubmit={handleTrack} className="track-form">
        <div className="input-group">
          <input
            type="text"
            value={trackingCode}
            onChange={(e) => {
              setTrackingCode(e.target.value.toUpperCase());
              setError('');
            }}
            placeholder="Enter tracking code (e.g. SSG-XXXXXXXX-XXXX)"
            className={error ? 'error' : ''}
            autoFocus={!initialCode}
          />
          <button type="submit" disabled={isLoading} className="track-btn">
            {isLoading ? (
              <span className="spinner"></span>
            ) : (
              'Track'
            )}
          </button>
        </div>
        {error && (
          <motion.div 
            className="error-notification"
            initial={{ opacity: 0, y: -20, scale: 0.9 }}
            animate={{ 
              opacity: 1, 
              y: 0, 
              scale: 1,
              transition: {
                type: "spring",
                stiffness: 500,
                damping: 25
              }
            }}
            exit={{ opacity: 0, y: -10, scale: 0.95 }}
          >
            <IconAlertCircle size={18} className="error-icon-svg" />
            <p>{error}</p>
          </motion.div>
        )}
      </form>

      {/* Results */}
      <AnimatePresence mode="wait">
        {suggestion && (
          <motion.div
            className="track-results"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            {/* Status Badge */}
            {(() => {
              const statusInfo = statusConfig[suggestion.status] || statusConfig.submitted;
              const StatusIcon = statusInfo.Icon;
              return (
                <div className={`status-banner status-${suggestion.status}`}>
                  <StatusIcon size={18} className="status-icon" />
                  <span className="status-label">{statusInfo.label}</span>
                </div>
              );
            })()}

            {/* Institutional Notice Banner for Closed / Dismissed / Rejected Reports */}
            {['rejected', 'dismissed', 'purged'].includes(suggestion.status) && (
              <div className={`institutional-notice-banner notice-${suggestion.status}`}>
                <div className="notice-header">
                  <div className="notice-badge">
                    {suggestion.status === 'rejected' ? (
                      <>
                        <IconCircleX size={18} />
                        <span>Official Resolution: Declined / Closed</span>
                      </>
                    ) : (
                      <>
                        <IconArchive size={18} />
                        <span>Administrative Notice: Dismissed from Queue</span>
                      </>
                    )}
                  </div>
                  <span className="notice-date">
                    {formatDate(suggestion.dismissedAt || suggestion.purgedAt || suggestion.updatedAt)}
                  </span>
                </div>
                <div className="notice-body">
                  <p className="notice-reason-title">Official Reason from SSG:</p>
                  <p className="notice-reason-text">
                    {suggestion.dismissalReason || suggestion.rejectionReason || "This suggestion was reviewed and closed by SSG administration."}
                  </p>
                </div>
              </div>
            )}

            {/* Progress Timeline */}
            {!['rejected', 'dismissed', 'purged'].includes(suggestion.status) && (
              <div className="progress-timeline">
                {['submitted', 'under_review', 'forwarded', 'action_taken', 'resolved'].map((status, index) => {
                  const currentStep = getStatusStep(suggestion.status);
                  const stepNum = index + 1;
                  const isCompleted = stepNum < currentStep;
                  const isCurrent = stepNum === currentStep;
                  
                  return (
                    <div key={status} className="timeline-step">
                      <div className={`step-dot ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}`}>
                        {isCompleted ? <IconCheck size={12} strokeWidth={3} /> : stepNum}
                      </div>
                      <span className={`step-label ${isCompleted || isCurrent ? 'active' : ''}`}>
                        {statusConfig[status]?.label}
                      </span>
                      {index < 4 && (
                        <div className={`step-line ${isCompleted ? 'completed' : ''}`} />
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {/* 1-Click Student Satisfaction Check (Resolved Suggestions Only) */}
            {suggestion.status === 'resolved' && (
              <div className={`satisfaction-card ${suggestion.satisfaction?.rating ? `rated-${suggestion.satisfaction.rating}` : ''}`}>
                <div className="satisfaction-top">
                  <div className="satisfaction-prompt">
                    <span className="satisfaction-title">
                      {suggestion.satisfaction?.rating
                        ? 'Your Resolution Feedback'
                        : 'Did this resolve your concern?'}
                    </span>
                    <span className="satisfaction-sub">
                      {ratingSavedMsg
                        ? ratingSavedMsg
                        : suggestion.satisfaction?.rating
                          ? 'You can update your rating or add a short note anytime.'
                          : 'Let SSG know with 1 click so we can improve campus response.'}
                    </span>
                  </div>

                  <div className="satisfaction-actions">
                    <button
                      type="button"
                      className={`sat-btn helpful ${suggestion.satisfaction?.rating === 'helpful' ? 'active' : ''}`}
                      disabled={ratingBusy}
                      onClick={() => handleSatisfactionRate('helpful')}
                    >
                      <IconThumbUp size={15} />
                      <span>Helpful</span>
                    </button>
                    <button
                      type="button"
                      className={`sat-btn not-helpful ${suggestion.satisfaction?.rating === 'not_helpful' ? 'active' : ''}`}
                      disabled={ratingBusy}
                      onClick={() => handleSatisfactionRate('not_helpful')}
                    >
                      <IconThumbDown size={15} />
                      <span>Needs more work</span>
                    </button>
                  </div>
                </div>

                {suggestion.satisfaction?.rating && (
                  <div className="satisfaction-note-area">
                    {!showNoteInput ? (
                      <div className="satisfaction-note-summary">
                        {suggestion.satisfaction.comment ? (
                          <p className="saved-note-text">“{suggestion.satisfaction.comment}”</p>
                        ) : null}
                        <button
                          type="button"
                          className="add-note-toggle"
                          onClick={() => setShowNoteInput(true)}
                        >
                          {suggestion.satisfaction.comment ? 'Edit note' : '+ Add optional short note'}
                        </button>
                      </div>
                    ) : (
                      <form
                        className="satisfaction-note-form"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSatisfactionRate(suggestion.satisfaction.rating, satisfactionNote);
                        }}
                      >
                        <input
                          type="text"
                          maxLength={300}
                          value={satisfactionNote}
                          onChange={(e) => setSatisfactionNote(e.target.value)}
                          placeholder="Optional quick note for SSG (max 300 chars)..."
                        />
                        <button type="submit" className="save-note-btn" disabled={ratingBusy}>
                          {ratingBusy ? 'Saving...' : 'Save'}
                        </button>
                        <button
                          type="button"
                          className="cancel-note-btn"
                          onClick={() => {
                            setSatisfactionNote(suggestion.satisfaction?.comment || '');
                            setShowNoteInput(false);
                          }}
                        >
                          Cancel
                        </button>
                      </form>
                    )}
                  </div>
                )}

                {ratingError && <p className="satisfaction-error">{ratingError}</p>}
              </div>
            )}

            {/* Suggestion Details */}
            <div className="suggestion-details">
              <div className="detail-card">
                <div className="detail-header">
                  {(() => {
                    const catInfo = categoryConfig[suggestion.category] || categoryConfig.general;
                    const CatIcon = catInfo.Icon;
                    return (
                      <span className="category-badge">
                        <CatIcon size={14} style={{ marginRight: '4px', verticalAlign: 'text-bottom' }} />
                        {catInfo.label}
                      </span>
                    );
                  })()}
                  <div className="detail-tracking-actions">
                    <span className="tracking-code">{suggestion.trackingCode}</span>
                    <button
                      type="button"
                      className={`copy-link-pill ${linkCopied ? 'copied' : ''}`}
                      onClick={handleCopyDirectLink}
                      title="Copy direct shareable tracking link"
                    >
                      {linkCopied ? <IconCheck size={13} /> : <IconLink size={13} />}
                      <span>{linkCopied ? 'Copied' : 'Copy Link'}</span>
                    </button>
                  </div>
                </div>
                
                <h3 className="suggestion-title">{suggestion.title}</h3>
                
                <div className="suggestion-content">
                  <p>{suggestion.content}</p>
                </div>

                {suggestion.imageUrl && (
                  <div className="suggestion-evidence-preview">
                    <span className="evidence-label">
                      <IconPhoto size={14} style={{ marginRight: '4px', verticalAlign: 'text-bottom' }} />
                      Attached Evidence:
                    </span>
                    <a href={suggestion.imageUrl} target="_blank" rel="noopener noreferrer" className="evidence-link">
                      <img src={suggestion.imageUrl} alt="Evidence" className="evidence-thumb" />
                    </a>
                  </div>
                )}

                <div className="detail-footer">
                  <div className="footer-item">
                    <span className="label">Submitted:</span>
                    <span className="value">{formatDate(suggestion.createdAt)}</span>
                  </div>
                  {suggestion.updatedAt !== suggestion.createdAt && (
                    <div className="footer-item">
                      <span className="label">Last Updated:</span>
                      <span className="value">{formatDate(suggestion.updatedAt)}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Status History */}
              {suggestion.statusHistory && suggestion.statusHistory.length > 0 && (
                <div className="status-history">
                  <h4>Status History</h4>
                  <div className="history-list">
                    {suggestion.statusHistory.map((history, index) => (
                      <div key={index} className="history-item">
                        <div className={`history-dot dot-${history.status}`}></div>
                        <div className="history-content">
                          <span className={`history-status status-${history.status}`}>
                            {statusConfig[history.status]?.label || history.status}
                          </span>
                          <span className="history-date">
                            {formatDate(history.changedAt)}
                          </span>
                          {history.notes && (
                            <p className="history-notes">{history.notes}</p>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );

  if (isPageMode) {
    return cardContent;
  }

  const modalMarkup = (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="track-modal-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={handleClose}
        >
          {cardContent}
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === 'undefined') {
    return modalMarkup;
  }

  return createPortal(modalMarkup, document.body);
};

export default TrackSuggestion;
