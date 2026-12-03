import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import {
  IconX,
  IconCheck,
  IconAlertCircle,
  IconFileText,
  IconEye,
  IconSend,
  IconBolt,
  IconCircleCheck,
  IconCircleX,
  IconArchive,
  IconSchool,
  IconBuildingBank,
  IconUsersGroup,
  IconBulb,
  IconPhoto,
  IconHistory,
  IconRefresh,
  IconArrowLeft
} from '@tabler/icons-react';
import API_URL from '../../config/api';

const timelineStatusConfig = {
  submitted: { label: 'Submitted', Icon: IconFileText, step: 1 },
  under_review: { label: 'Under Review', Icon: IconEye, step: 2 },
  forwarded: { label: 'Forwarded', Icon: IconSend, step: 3 },
  action_taken: { label: 'Action Taken', Icon: IconBolt, step: 4 },
  resolved: { label: 'Resolved', Icon: IconCircleCheck, step: 5 },
  rejected: { label: 'Declined / Closed', Icon: IconCircleX, step: -1 },
  dismissed: { label: 'Dismissed', Icon: IconArchive, step: -2 },
  purged: { label: 'Archived / Closed', Icon: IconArchive, step: -2 }
};

const timelineCategoryConfig = {
  academic: { label: 'Academic Services', Icon: IconSchool },
  administrative: { label: 'Administrative Matters', Icon: IconBuildingBank },
  extracurricular: { label: 'Extracurricular Activities', Icon: IconUsersGroup },
  general: { label: 'General Improvements', Icon: IconBulb }
};

const PROGRESS_STEPS = ['submitted', 'under_review', 'forwarded', 'action_taken', 'resolved'];

const formatDate = (dateString) => {
  if (!dateString) return '';
  return new Date(dateString).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

const ReportTimelineModal = ({ report, onClose }) => {
  const [suggestion, setSuggestion] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  const trackingCode = report?.trackingCode || '';

  const fetchTimeline = useCallback(async (code) => {
    if (!code) return;
    setIsLoading(true);
    setError('');

    try {
      const response = await axios.get(
        `${API_URL}/api/suggestions/track/${code.trim().toUpperCase()}`
      );
      if (response.data?.success) {
        setSuggestion(response.data.data);
      } else {
        setError('Unable to load the latest timeline for this report.');
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setError('This report is no longer available in the active SSG queue.');
      } else {
        setError('Unable to load timeline updates right now. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (trackingCode) {
      setSuggestion(null);
      fetchTimeline(trackingCode);
    }
  }, [trackingCode, fetchTimeline]);

  // Close only this nested timeline modal on Escape
  useEffect(() => {
    if (!report) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [report, onClose]);

  const activeStatus = suggestion?.status || report?.status || 'submitted';
  const statusInfo = timelineStatusConfig[activeStatus] || timelineStatusConfig.submitted;
  const StatusIcon = statusInfo.Icon;
  const isClosed = ['rejected', 'dismissed', 'purged'].includes(activeStatus);
  const currentStep = statusInfo.step || 1;

  const activeCategory = suggestion?.category || report?.category || 'general';
  const catInfo = timelineCategoryConfig[activeCategory] || timelineCategoryConfig.general;
  const CatIcon = catInfo.Icon;

  return (
    <AnimatePresence>
      {report && (
        <motion.div
          className="report-timeline-overlay"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Report Status Timeline"
        >
          <motion.div
            className="report-timeline-modal"
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 16 }}
            transition={{ type: 'spring', stiffness: 380, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="timeline-modal-header">
              <div className="timeline-header-left">
                <div className="timeline-header-icon">
                  <IconHistory size={20} />
                </div>
                <div className="timeline-header-text">
                  <h3>Status Timeline</h3>
                  <span className="timeline-code-chip">{trackingCode}</span>
                </div>
              </div>
              <button
                type="button"
                className="timeline-close-btn"
                onClick={onClose}
                aria-label="Close status timeline"
              >
                <IconX size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="timeline-modal-body">
              {isLoading && !suggestion ? (
                <div className="timeline-loading-state">
                  <div className="timeline-spinner" />
                  <p>Fetching live updates...</p>
                </div>
              ) : error && !suggestion ? (
                <div className="timeline-error-state">
                  <IconAlertCircle size={28} className="error-icon" />
                  <p>{error}</p>
                  <button
                    type="button"
                    className="retry-btn"
                    onClick={() => fetchTimeline(trackingCode)}
                  >
                    <IconRefresh size={14} />
                    <span>Try Again</span>
                  </button>
                </div>
              ) : suggestion ? (
                <>
                  {/* Progress Tracker OR Official Closure Notice */}
                  {isClosed ? (
                    <div className={`timeline-notice notice-${activeStatus}`}>
                      <div className="notice-top">
                        <span className="notice-title">
                          <StatusIcon size={16} />
                          <span>
                            {activeStatus === 'rejected'
                              ? 'Official Resolution: Declined / Closed'
                              : 'Administrative Notice: Dismissed from Queue'}
                          </span>
                        </span>
                        <span className="notice-date">
                          {formatDate(suggestion.dismissedAt || suggestion.purgedAt || suggestion.updatedAt)}
                        </span>
                      </div>
                      <p className="notice-reason">
                        {suggestion.dismissalReason ||
                          suggestion.rejectionReason ||
                          'This suggestion was reviewed and closed by SSG administration.'}
                      </p>
                    </div>
                  ) : (
                    <div className="timeline-progress" aria-label="Report progress">
                      {PROGRESS_STEPS.map((statusKey, index) => {
                        const stepNum = index + 1;
                        const isCompleted = stepNum < currentStep;
                        const isCurrent = stepNum === currentStep;
                        return (
                          <div key={statusKey} className="timeline-step">
                            <div
                              className={`step-dot ${isCompleted ? 'completed' : ''} ${isCurrent ? 'current' : ''}`}
                            >
                              {isCompleted ? <IconCheck size={12} strokeWidth={3} /> : stepNum}
                            </div>
                            <span className={`step-label ${isCompleted || isCurrent ? 'active' : ''}`}>
                              {timelineStatusConfig[statusKey]?.label}
                            </span>
                            {index < PROGRESS_STEPS.length - 1 && (
                              <div className={`step-line ${isCompleted ? 'completed' : ''}`} />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Report Details Card */}
                  <div className="timeline-detail-card">
                    <div className="detail-meta-row">
                      <span className="detail-category-pill">
                        <CatIcon size={14} />
                        <span>{catInfo.label}</span>
                      </span>
                      <span className={`detail-status-pill status-${activeStatus}`}>
                        <StatusIcon size={13} />
                        <span>{statusInfo.label}</span>
                      </span>
                    </div>

                    <h4 className="detail-title">{suggestion.title}</h4>

                    <div className="detail-description">
                      <p>{suggestion.content}</p>
                    </div>

                    {suggestion.imageUrl && (
                      <div className="detail-evidence">
                        <span className="evidence-label">
                          <IconPhoto size={14} />
                          <span>Attached Evidence</span>
                        </span>
                        <a
                          href={suggestion.imageUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="evidence-link"
                        >
                          <img src={suggestion.imageUrl} alt="Evidence" className="evidence-thumb" />
                        </a>
                      </div>
                    )}

                    <div className="detail-timestamps">
                      <div className="timestamp-item">
                        <span className="ts-label">Submitted</span>
                        <span className="ts-value">{formatDate(suggestion.createdAt)}</span>
                      </div>
                      {suggestion.updatedAt && suggestion.updatedAt !== suggestion.createdAt && (
                        <div className="timestamp-item">
                          <span className="ts-label">Last Updated</span>
                          <span className="ts-value">{formatDate(suggestion.updatedAt)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Chronological Status History */}
                  {suggestion.statusHistory && suggestion.statusHistory.length > 0 && (
                    <div className="timeline-history-card">
                      <h5>Activity History</h5>
                      <div className="history-list">
                        {suggestion.statusHistory.map((entry, idx) => (
                          <div key={idx} className="history-item">
                            <div className={`history-dot dot-${entry.status}`} />
                            <div className="history-content">
                              <div className="history-row">
                                <span className={`history-status status-${entry.status}`}>
                                  {timelineStatusConfig[entry.status]?.label || entry.status}
                                </span>
                                <span className="history-date">{formatDate(entry.changedAt)}</span>
                              </div>
                              {entry.notes && <p className="history-notes">{entry.notes}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>

            {/* Footer */}
            <div className="timeline-modal-footer">
              <button
                type="button"
                className="timeline-refresh-btn"
                onClick={() => fetchTimeline(trackingCode)}
                disabled={isLoading}
              >
                <IconRefresh size={14} className={isLoading ? 'spinning' : ''} />
                <span>{isLoading ? 'Refreshing...' : 'Refresh'}</span>
              </button>
              <button type="button" className="timeline-back-btn" onClick={onClose}>
                <IconArrowLeft size={15} />
                <span>Back to My Saved Reports</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default ReportTimelineModal;
