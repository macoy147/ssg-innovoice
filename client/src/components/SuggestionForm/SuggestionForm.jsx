import { useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';
import {
  IconSchool,
  IconBuildingBank,
  IconUsersGroup,
  IconBulb,
  IconShieldLock,
  IconShieldCheck,
  IconUserCheck,
  IconPhotoPlus,
  IconX,
  IconCheck,
  IconAlertCircle,
  IconInfoCircle,
  IconSparkles,
  IconCpu,
  IconCopy,
  IconLink,
  IconFolder,
  IconSearch,
  IconQrcode,
  IconArrowRight,
  IconArrowLeft,
  IconActivity
} from '@tabler/icons-react';
import './SuggestionForm.scss';
import TrackSuggestion from '../TrackSuggestion/TrackSuggestion';
import QRCodeModal from '../QRCodeModal/QRCodeModal';
import StudentNavbar from '../StudentNavbar/StudentNavbar';
import MyReportsModal from '../MyReportsModal/MyReportsModal';
import OnboardingTour, { TOUR_STORAGE_KEY } from '../OnboardingTour/OnboardingTour';
import InteractiveBackdrop from '../InteractiveBackdrop/InteractiveBackdrop';
import { useStudentAuth } from '../../context/StudentAuthContext';
import { useBodyScrollLock } from '../../utils/scrollLock';
import API_URL from '../../config/api';

// Toast Notification Component - Chat Head Style
const Toast = ({ message, type, onClose, duration = 3500 }) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const [progress, setProgress] = useState(100);

  useEffect(() => {
    const startTime = Date.now();
    const interval = setInterval(() => {
      const elapsed = Date.now() - startTime;
      const remaining = Math.max(0, 100 - (elapsed / duration) * 100);
      setProgress(remaining);

      if (remaining <= 0) {
        clearInterval(interval);
        onClose();
      }
    }, 50);

    return () => clearInterval(interval);
  }, [onClose, duration]);

  const getIcon = () => {
    switch (type) {
      case 'error': return <IconAlertCircle size={16} />;
      case 'success': return <IconCheck size={16} />;
      case 'info': return <IconInfoCircle size={16} />;
      default: return <IconAlertCircle size={16} />;
    }
  };

  const handleBubbleClick = () => {
    if (!isExpanded) {
      setIsExpanded(true);
    }
  };

  return (
    <div className={`chat-head-toast chat-head-${type} ${isExpanded ? 'expanded' : 'collapsed'}`}>
      {/* Floating Bubble */}
      <motion.div
        className="chat-bubble"
        onClick={handleBubbleClick}
        whileHover={{ scale: 1.1 }}
        whileTap={{ scale: 0.95 }}
        animate={{
          rotate: isExpanded ? 0 : [0, -10, 10, -10, 0],
        }}
        transition={{
          rotate: { duration: 0.5, delay: 0.5, repeat: isExpanded ? 0 : Infinity, repeatDelay: 3 }
        }}
      >
        <span className="bubble-icon">{getIcon()}</span>
        {/* Progress ring */}
        <svg className="progress-ring" viewBox="0 0 44 44">
          <circle
            className="progress-ring-bg"
            cx="22" cy="22" r="20"
            fill="none"
            strokeWidth="3"
          />
          <circle
            className="progress-ring-fill"
            cx="22" cy="22" r="20"
            fill="none"
            strokeWidth="3"
            strokeDasharray={`${2 * Math.PI * 20}`}
            strokeDashoffset={`${2 * Math.PI * 20 * (1 - progress / 100)}`}
            transform="rotate(-90 22 22)"
          />
        </svg>
      </motion.div>

      {/* Message Bubble */}
      <AnimatePresence>
        {isExpanded && (
          <motion.div
            className="message-bubble"
            initial={{ opacity: 0, scale: 0.8, x: 20 }}
            animate={{ opacity: 1, scale: 1, x: 0 }}
            exit={{ opacity: 0, scale: 0.8, x: 20 }}
            transition={{ type: "spring", stiffness: 400, damping: 25 }}
          >
            <div className="message-content">
              <div className="message-text-group">
                <span className="message-title">
                  {type === 'error' ? 'Action Required' : type === 'success' ? 'Success' : 'Notice'}
                </span>
                <p className="message-text">{message}</p>
              </div>
              <button
                className="message-close"
                onClick={(e) => { e.stopPropagation(); onClose(); }}
                aria-label="Dismiss"
              >
                <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                  <path d="M1 1L11 11M1 11L11 1" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            <div className="message-tail" />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const SuggestionForm = () => {
  const location = useLocation();
  const { student, isMyReportsOpen, setIsMyReportsOpen, fetchMyReports } = useStudentAuth();
  const [step, setStep] = useState(1);
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [trackingCode, setTrackingCode] = useState('');
  const [aiPriority, setAiPriority] = useState(null);
  const [toast, setToast] = useState(null);
  const [errors, setErrors] = useState({});
  const [isShaking, setIsShaking] = useState(false);

  const triggerShake = () => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 320);
  };
  const [isTrackModalOpen, setIsTrackModalOpen] = useState(false);
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);

  // Lock background scrolling whenever any user-side modal is active (OnboardingTour manages its own lock)
  useBodyScrollLock(Boolean(isTrackModalOpen || isQRModalOpen || isMyReportsOpen));

  // Auto-launch first-time interactive onboarding overlay once per browser
  useEffect(() => {
    try {
      const hasSeenTour = localStorage.getItem(TOUR_STORAGE_KEY);
      if (!hasSeenTour) {
        const timer = setTimeout(() => {
          setIsGuideModalOpen(true);
        }, 450);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore storage access errors in restricted browsers
    }
  }, []);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [formData, setFormData] = useState(() => {
    const validCategories = ['academic', 'administrative', 'extracurricular', 'general'];
    const preselected = location.state?.preselectedCategory;
    return {
      category: validCategories.includes(preselected) ? preselected : '',
      title: '',
      content: '',
      submitter: {
        name: '',
        studentId: '',
        email: '',
        contactNumber: '',
        course: '',
        yearLevel: '',
        wantsFollowUp: false
      }
    };
  });

  const categories = [
    {
      value: 'academic',
      label: 'Academic Services',
      Icon: IconSchool,
      description: 'Curriculum, teaching methods, learning resources, classroom facilities',
      routing: 'Reviewed with Academic Affairs & Faculty Coordination for classroom and instructional improvements.'
    },
    {
      value: 'administrative',
      label: 'Administrative Matters',
      Icon: IconBuildingBank,
      description: 'Policies, procedures, enrollment, records, campus facilities',
      routing: 'Endorsed to Campus Maintenance, Registrar, or Administrative Offices for timely resolution.'
    },
    {
      value: 'extracurricular',
      label: 'Extracurricular Activities',
      Icon: IconUsersGroup,
      description: 'Events, student organizations, sports, clubs, activities',
      routing: 'Coordinated with SSG Student Activities, Clubs, and Campus Event Committees.'
    },
    {
      value: 'general',
      label: 'General Improvements',
      Icon: IconBulb,
      description: 'Overall campus life, welfare, safety, and other concerns',
      routing: 'Handled by the SSG Welfare & Safety Committee; urgent hazards are prioritized immediately.'
    }
  ];

  const yearLevels = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
  const ctuCourses = [
    'BIT ET',
    'BIT AT',
    'BIT CT',
    'BSIT',
    'BSIE',
    'BSFI',
    'BSHM',
    'BSED MATH',
    'BTLED',
    'BEED'
  ];

  // Auto-fill Google Account details into contact fields when Include My Details is chosen
  const handleSelectIncludeDetails = () => {
    setIsAnonymous(false);
    if (student) {
      setFormData(prev => ({
        ...prev,
        submitter: {
          ...prev.submitter,
          name: prev.submitter.name || student.name || '',
          email: prev.submitter.email || student.email || '',
          wantsFollowUp: true
        }
      }));
    }
  };

  const handleSelectAnonymous = () => {
    setIsAnonymous(true);
  };

  // Sync Google account details when student is authenticated and not anonymous
  useEffect(() => {
    if (!isAnonymous && student) {
      setFormData(prev => ({
        ...prev,
        submitter: {
          ...prev.submitter,
          name: prev.submitter.name || student.name || '',
          email: prev.submitter.email || student.email || ''
        }
      }));
    }
  }, [isAnonymous, student]);

  const showToast = (message, type = 'error') => {
    setToast({ message, type });
  };

  const closeToast = () => {
    setToast(null);
  };

  // Image handling
  const MAX_IMAGE_SIZE = 2 * 1024 * 1024; // 2MB max
  const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

  const processSelectedFile = (file) => {
    if (!file) return false;

    // Validate file type
    if (!ALLOWED_TYPES.includes(file.type)) {
      setErrors(prev => ({
        ...prev,
        photo: 'Unsupported file type. Please upload a valid image (JPEG, PNG, GIF, or WebP).'
      }));
      setImageFile(null);
      setImagePreview(null);
      const fileInput = document.getElementById('photo-input');
      if (fileInput) fileInput.value = '';
      return false;
    }

    // Validate file size
    if (file.size > MAX_IMAGE_SIZE) {
      setErrors(prev => ({
        ...prev,
        photo: 'File size exceeds the maximum limit of 2MB. Please upload a smaller image.'
      }));
      setImageFile(null);
      setImagePreview(null);
      const fileInput = document.getElementById('photo-input');
      if (fileInput) fileInput.value = '';
      return false;
    }

    // Valid file selected: clear any previous photo validation errors
    setErrors(prev => {
      const updated = { ...prev };
      delete updated.photo;
      return updated;
    });

    setImageFile(file);

    // Create preview
    const reader = new FileReader();
    reader.onerror = () => {
      setErrors(prev => ({
        ...prev,
        photo: 'Failed to read image file. Please try another image.'
      }));
      setImageFile(null);
      setImagePreview(null);
    };
    reader.onloadend = () => {
      setImagePreview(reader.result);
    };
    reader.readAsDataURL(file);
    return true;
  };

  const handleImageSelect = (e) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const removeImage = () => {
    setImageFile(null);
    setImagePreview(null);
    setErrors(prev => {
      const updated = { ...prev };
      delete updated.photo;
      return updated;
    });
    const fileInput = document.getElementById('photo-input');
    if (fileInput) fileInput.value = '';
  };

  const handleInputChange = (e) => {
    const { name, value, type: inputType, checked } = e.target;

    // Clear error when user starts typing
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }

    if (name.startsWith('submitter.')) {
      const field = name.split('.')[1];
      setFormData(prev => ({
        ...prev,
        submitter: {
          ...prev.submitter,
          [field]: inputType === 'checkbox' ? checked : value
        }
      }));
    } else {
      setFormData(prev => ({
        ...prev,
        [name]: value
      }));
    }
  };

  const validateStep = (currentStep) => {
    const newErrors = {};

    if (currentStep === 1) {
      if (!formData.category) {
        newErrors.category = 'Please select a category for your suggestion';
        setErrors(newErrors);
        triggerShake();
        return false;
      }
    }

    if (currentStep === 2) {
      if (!formData.title.trim()) {
        newErrors.title = 'Title is required';
      } else if (formData.title.length < 5) {
        newErrors.title = 'Title must be at least 5 characters';
      }

      if (!formData.content.trim()) {
        newErrors.content = 'Please describe your suggestion';
      } else if (formData.content.length < 20) {
        newErrors.content = 'Please provide more details (at least 20 characters)';
      }

      if (errors.photo) {
        newErrors.photo = errors.photo;
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        triggerShake();
        return false;
      }
    }

    if (currentStep === 3 && !isAnonymous) {
      if (formData.submitter.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.submitter.email)) {
        newErrors['submitter.email'] = 'Please enter a valid email address';
        setErrors(newErrors);
        triggerShake();
        return false;
      }
    }

    setErrors({});
    return true;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!validateStep(3)) return;

    setIsSubmitting(true);

    try {
      const submissionData = {
        category: formData.category,
        title: formData.title,
        content: formData.content,
        isAnonymous: isAnonymous
      };

      if (!isAnonymous) {
        submissionData.submitter = formData.submitter;
      }

      // Include image if attached
      if (imagePreview) {
        submissionData.image = imagePreview;
      }

      // Retrieve auth token if student is logged in
      const token = localStorage.getItem('innovoice_student_jwt_token');
      const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

      const response = await axios.post(`${API_URL}/api/suggestions`, submissionData, {
        headers: {
          ...authHeaders
        },
        withCredentials: true
      });

      if (response.data.success) {
        setTrackingCode(response.data.data.trackingCode);
        // Store AI priority info
        setAiPriority({
          priority: response.data.data.priority,
          reason: response.data.data.aiPriorityReason,
          analyzed: response.data.data.aiAnalyzed
        });

        // Refresh saved reports immediately so newly submitted report appears without refresh
        try {
          await fetchMyReports();
        } catch (fetchErr) {
          console.warn('Could not refresh saved reports:', fetchErr);
        }

        showToast('Suggestion submitted successfully!', 'success');
        setStep(4);
      }
    } catch (error) {
      console.error('Error submitting suggestion:', error);
      showToast(error.response?.data?.message || 'Failed to submit suggestion. Please try again.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const nextStep = () => {
    if (validateStep(step)) {
      setStep(step + 1);
    }
  };

  const prevStep = () => setStep(step - 1);

  const resetForm = () => {
    setStep(1);
    setIsAnonymous(true);
    setTrackingCode('');
    setAiPriority(null);
    setErrors({});
    setImageFile(null);
    setImagePreview(null);
    setFormData({
      category: '',
      title: '',
      content: '',
      submitter: {
        name: '',
        studentId: '',
        email: '',
        contactNumber: '',
        course: '',
        yearLevel: '',
        wantsFollowUp: false
      }
    });
  };

  const copyTrackingCode = () => {
    navigator.clipboard.writeText(trackingCode);
    showToast('Tracking code copied to clipboard!', 'success');
  };

  const copyTrackingLink = () => {
    const directUrl = `${window.location.origin}/track/${encodeURIComponent(trackingCode)}`;
    navigator.clipboard.writeText(directUrl);
    showToast('Direct tracking link copied to clipboard!', 'success');
  };

  return (
    <div className="suggestion-app-wrapper">
      <InteractiveBackdrop />

      {/* Top Navbar */}
      <StudentNavbar
        onOpenTrack={() => setIsTrackModalOpen(true)}
        onOpenQR={() => setIsQRModalOpen(true)}
        onOpenGuide={() => setIsGuideModalOpen(true)}
      />

      <div className="suggestion-form-container">
        <form onSubmit={handleSubmit} className="suggestion-form" data-tour="form-card">
          {/* Left Institutional Rail (Desktop Split-Panel Anchor) */}
          <aside className="form-sidebar" aria-label="Submission progress and context">
            <div className="sidebar-top">
              <span className="sidebar-eyebrow">Student Suggestion Portal</span>
              <h2 className="sidebar-heading">Share ideas that shape campus life.</h2>
            </div>

            {/* Vertical Stepper Timeline */}
            <nav className="sidebar-stepper" aria-label="Submission steps">
              {[
                {
                  num: 1,
                  label: 'Category',
                  sub: step > 1 && formData.category
                    ? categories.find(c => c.value === formData.category)?.label
                    : 'Choose a campus area'
                },
                {
                  num: 2,
                  label: 'Details',
                  sub: step > 2 ? 'Description & proof ready' : 'Describe & attach proof'
                },
                {
                  num: 3,
                  label: 'Privacy & Submit',
                  sub: step === 3
                    ? (isAnonymous ? 'Anonymous mode active' : 'With contact details')
                    : (step === 4 ? 'Submitted to SSG' : 'Anonymous or identified')
                }
              ].map((item, idx) => {
                const isActive = step === item.num;
                const isCompleted = step > item.num;
                const canJump = step < 4 && isCompleted;
                return (
                  <button
                    key={item.num}
                    type="button"
                    className={`v-step ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
                    onClick={() => {
                      if (canJump) setStep(item.num);
                    }}
                    disabled={!canJump}
                    aria-current={isActive ? 'step' : undefined}
                  >
                    <div className="v-step-indicator">
                      <span className="v-step-circle">
                        {isCompleted ? <IconCheck size={12} strokeWidth={3} /> : `0${item.num}`}
                      </span>
                      {idx < 2 && <span className={`v-step-line ${isCompleted ? 'filled' : ''}`} />}
                    </div>
                    <div className="v-step-meta">
                      <span className="v-step-title">{item.label}</span>
                      <span className="v-step-sub">{item.sub}</span>
                    </div>
                  </button>
                );
              })}
            </nav>

            {/* Dynamic Step-Aware Context Card */}
            <div className="sidebar-context-card">
              {step === 1 && (() => {
                const activeCat = categories.find(c => c.value === formData.category);
                if (activeCat) {
                  const ActiveIcon = activeCat.Icon;
                  return (
                    <>
                      <div className="context-card-header">
                        <ActiveIcon size={15} />
                        <span>{activeCat.label}</span>
                      </div>
                      <p className="context-card-body">{activeCat.routing}</p>
                    </>
                  );
                }
                return (
                  <>
                    <div className="context-card-header">
                      <IconSparkles size={15} />
                      <span>Multilingual Triage</span>
                    </div>
                    <p className="context-card-body">
                      Write in English, Tagalog, or Bisaya. Safety hazards and urgent facility repairs are automatically prioritized.
                    </p>
                  </>
                );
              })()}

              {step === 2 && (
                <>
                  <div className="context-card-header">
                    <IconCheck size={15} />
                    <span>Report Readiness</span>
                  </div>
                  <ul className="readiness-list">
                    <li className={formData.title.trim().length >= 5 ? 'ready' : ''}>
                      <span className="check-dot">{formData.title.trim().length >= 5 ? '✓' : '·'}</span>
                      <span>Clear title (5+ chars)</span>
                    </li>
                    <li className={formData.content.trim().length >= 20 ? 'ready' : ''}>
                      <span className="check-dot">{formData.content.trim().length >= 20 ? '✓' : '·'}</span>
                      <span>Detailed description (20+ chars)</span>
                    </li>
                    <li className={imagePreview ? 'ready' : ''}>
                      <span className="check-dot">{imagePreview ? '✓' : '·'}</span>
                      <span>Photo proof ({imagePreview ? 'Attached' : 'Optional'})</span>
                    </li>
                  </ul>
                </>
              )}

              {step === 3 && (
                <>
                  <div className="context-card-header">
                    {isAnonymous ? <IconShieldLock size={15} /> : <IconUserCheck size={15} />}
                    <span>{isAnonymous ? 'Zero-Knowledge Privacy' : 'Direct Officer Follow-Up'}</span>
                  </div>
                  <p className="context-card-body">
                    {isAnonymous
                      ? 'Your name, email, and student ID are never stored or visible to SSG officers. Track status anytime with your SSG code.'
                      : 'Your contact details allow the SSG Feedback & Suggestions Committee to coordinate updates directly alongside your SSG tracking code.'}
                  </p>
                </>
              )}

              {step === 4 && (
                <>
                  <div className="context-card-header">
                    <IconActivity size={15} />
                    <span>What Happens Next</span>
                  </div>
                  <p className="context-card-body">
                    Your report is queued for committee review. Use your <strong>SSG</strong> tracking code anytime to view official remarks and progress.
                  </p>
                </>
              )}
            </div>
          </aside>

          {/* Right Action Workspace */}
          <div className="form-main-pane">
            {/* Compact Horizontal Stepper (Mobile / Tablet only) */}
            {step < 4 && (
              <div className="form-stepper-bar" role="navigation" aria-label="Submission progress">
                <div className="stepper-track">
                  {[
                    { num: 1, label: 'Category' },
                    { num: 2, label: 'Details' },
                    { num: 3, label: 'Submit' }
                  ].map((item) => {
                    const isActive = step === item.num;
                    const isCompleted = step > item.num;
                    return (
                      <button
                        key={item.num}
                        type="button"
                        className={`stepper-item ${isActive ? 'active' : ''} ${isCompleted ? 'completed' : ''}`}
                        onClick={() => {
                          if (isCompleted) setStep(item.num);
                        }}
                        disabled={!isCompleted && !isActive}
                        aria-current={isActive ? 'step' : undefined}
                      >
                        <span className="stepper-index">
                          {isCompleted ? <IconCheck size={12} strokeWidth={3} /> : `0${item.num}`}
                        </span>
                        <span className="stepper-label">{item.label}</span>
                      </button>
                    );
                  })}
                </div>
                <span className="stepper-counter">Step {step} of 3</span>
              </div>
            )}

            <div className="form-step-body">
              {/* Step 1: Category Selection */}
              <AnimatePresence mode="wait">
                {step === 1 && (
                  <motion.div
                    key="step1"
                    initial={{ opacity: 0, x: 14 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -14 }}
                    transition={{ duration: 0.18 }}
                    className="form-step"
                  >
                    <div className="step-body-content step-body-category">
                      <div className="step-header">
                        <span className="step-kicker">Step 1 of 3</span>
                        <h2>What's your suggestion about?</h2>
                        <p>Select the category that best describes your feedback</p>
                      </div>

                {/* Step 1 Compact Inline Validation Message (Minimal Enterprise UI) */}
                <AnimatePresence>
                  {errors.category && (
                    <motion.div
                      className="category-inline-error"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      role="alert"
                    >
                      <div className="error-icon">
                        <IconAlertCircle size={16} />
                      </div>
                      <div className="error-text">
                        <span className="error-title">Category selection required</span>
                        <span className="error-separator">—</span>
                        <span className="error-desc">Please select a category before continuing.</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className={`category-grid ${errors.category ? 'has-error' : ''}`} data-tour="category-grid">
                  {categories.map((cat, index) => {
                    const CatIcon = cat.Icon;
                    return (
                      <div
                        key={cat.value}
                        className={`category-card ${formData.category === cat.value ? 'selected' : ''}`}
                        role="button"
                        tabIndex={0}
                        aria-pressed={formData.category === cat.value}
                        onClick={() => {
                          if (formData.category === cat.value) {
                            // Unselect if already selected
                            setFormData({ ...formData, category: '' });
                          } else {
                            // Select new category
                            setFormData({ ...formData, category: cat.value });
                            setErrors(prev => ({ ...prev, category: '' }));
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            if (formData.category === cat.value) {
                              setFormData({ ...formData, category: '' });
                            } else {
                              setFormData({ ...formData, category: cat.value });
                              setErrors(prev => ({ ...prev, category: '' }));
                            }
                          }
                        }}
                      >
                        <div className="category-icon">
                          <CatIcon size={26} />
                        </div>
                        <div className="category-info">
                          <h3>{cat.label}</h3>
                          <p>{cat.description}</p>
                        </div>
                        <div className="selection-indicator">
                          <IconCheck size={12} strokeWidth={3} className="checkmark" />
                        </div>
                      </div>
                    );
                  })}
                </div>

                  </div>

                  <div className="form-actions">
                    <span className="actions-privacy-note">
                      <IconShieldLock size={14} />
                      <span>Anonymous submission available on Step 3</span>
                    </span>
                    <button type="button" onClick={nextStep} className="btn btn-primary">
                      Continue
                      <IconArrowRight size={16} className="btn-icon" />
                    </button>
                  </div>
                </motion.div>
              )}

            {/* Step 2: Suggestion Details */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.18 }}
                className="form-step"
              >
                <div className="step-body-content">
                  <div className="step-header step-header-row">
                    <div>
                      <span className="step-kicker">Step 2 of 3</span>
                      <h2>Share your suggestion</h2>
                      <p>Provide clear details about your idea or campus concern</p>
                    </div>

                    <div className="selected-category-badge">
                      {(() => {
                        const selectedCat = categories.find(c => c.value === formData.category);
                        const SelectedIcon = selectedCat?.Icon || IconBulb;
                        return (
                          <>
                            <span className="badge-icon">
                              <SelectedIcon size={15} />
                            </span>
                            <span className="badge-text">
                              {selectedCat?.label}
                            </span>
                          </>
                        );
                      })()}
                      <button type="button" className="change-btn" onClick={() => setStep(1)}>
                        Change
                      </button>
                    </div>
                  </div>

                {/* Step 2 Compact Inline Validation Message (Minimal Enterprise UI) */}
                <AnimatePresence>
                  {(errors.title || errors.content || errors.photo) && (
                    <motion.div
                      className="compact-inline-error"
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.2 }}
                      role="alert"
                    >
                      <div className="error-icon">
                        <IconAlertCircle size={16} />
                      </div>
                      <div className="error-text">
                        <span className="error-title">Required details missing</span>
                        <span className="error-separator">—</span>
                        <span className="error-desc">Please complete the highlighted fields before continuing.</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className={`form-group ${errors.title ? 'has-error' : ''}`}>
                  <label htmlFor="title">
                    Suggestion Title <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    id="title"
                    name="title"
                    value={formData.title}
                    onChange={handleInputChange}
                    placeholder="Give your suggestion a clear, brief title"
                    maxLength="200"
                    className={errors.title ? 'error' : ''}
                  />
                  <div className="input-footer">
                    {errors.title && (
                      <span className="field-error">
                        <IconAlertCircle size={13} /> {errors.title}
                      </span>
                    )}
                    <span className="char-count">{formData.title.length}/200</span>
                  </div>
                </div>

                <div className={`form-group ${errors.content ? 'has-error' : ''}`}>
                  <label htmlFor="content">
                    Detailed Description <span className="required">*</span>
                  </label>
                  <textarea
                    id="content"
                    name="content"
                    value={formData.content}
                    onChange={handleInputChange}
                    placeholder="Describe your suggestion in detail. What is the issue or opportunity? How would your suggestion help? Who would benefit from this change?"
                    rows="3"
                    maxLength="2000"
                    className={errors.content ? 'error' : ''}
                  />
                  <div className="input-footer">
                    {errors.content && (
                      <span className="field-error">
                        <IconAlertCircle size={13} /> {errors.content}
                      </span>
                    )}
                    <span className="char-count">{formData.content.length}/2000</span>
                  </div>
                </div>

                {/* Photo Attachment Section */}
                <div className={`form-group photo-upload-section ${errors.photo ? 'has-error' : ''}`}>
                  <label htmlFor="photo-input">
                    Attach Photo <span className="optional">(optional, max 2MB)</span>
                  </label>

                  {!imagePreview ? (
                    <>
                      <div
                        className={`photo-upload-area ${errors.photo ? 'has-error' : ''} ${isDragging ? 'is-dragging' : ''}`}
                        onDragOver={handleDragOver}
                        onDragLeave={handleDragLeave}
                        onDrop={handleDrop}
                      >
                        <input
                          type="file"
                          id="photo-input"
                          accept="image/jpeg,image/png,image/gif,image/webp"
                          onChange={handleImageSelect}
                          style={{ display: 'none' }}
                        />
                        <label htmlFor="photo-input" className="photo-upload-label">
                          <div className="upload-icon">
                            <IconPhotoPlus size={20} />
                          </div>
                          <div className="upload-copy">
                            <span className="upload-text">Click or drag to upload photo evidence</span>
                            <span className="upload-formats">JPEG, PNG, GIF, or WebP · up to 2MB</span>
                          </div>
                        </label>
                      </div>
                      {errors.photo && (
                        <div className="photo-error-wrapper">
                          <span className="field-error">
                            <IconAlertCircle size={13} /> {errors.photo}
                          </span>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="photo-preview-container">
                      <div className="photo-preview">
                        <img src={imagePreview} alt="Preview" />
                        <button
                          type="button"
                          className="remove-photo-btn"
                          onClick={removeImage}
                          aria-label="Remove photo"
                        >
                          <IconX size={16} />
                        </button>
                      </div>
                      <div className="photo-info">
                        <span className="photo-name">{imageFile?.name}</span>
                        <span className="photo-size">{(imageFile?.size / 1024).toFixed(1)} KB</span>
                      </div>
                    </div>
                  )}
                  </div>
                </div>

                <div className="form-actions">
                  <button type="button" onClick={prevStep} className="btn btn-secondary">
                    <IconArrowLeft size={16} className="btn-icon" />
                    Back
                  </button>
                  <button type="button" onClick={nextStep} className="btn btn-primary">
                    Continue
                    <IconArrowRight size={16} className="btn-icon" />
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 3: Contact Information */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -14 }}
                transition={{ duration: 0.18 }}
                className="form-step step-submit"
              >
                <div className="step-body-content">
                  <div className="step-header">
                    <span className="step-kicker">Step 3 of 3</span>
                    <h2>How would you like to submit?</h2>
                    <p>Choose whether to remain anonymous or include your details</p>
                  </div>

                {student && (
                  <div className="logged-in-privacy-notice">
                    <span className="notice-icon">
                      <IconShieldCheck size={16} />
                    </span>
                    <div className="notice-content">
                      <strong>Signed in as {student.name || student.email}</strong>
                      <p>
                        {isAnonymous
                          ? 'Because Anonymous is selected, your identity remains 100% hidden from SSG officers, but this report will automatically appear in your personal "My Saved Reports" dashboard.'
                          : 'Your contact details can help SSG officers follow up with you directly regarding this suggestion.'}
                      </p>
                    </div>
                  </div>
                )}

                <AnimatePresence>
                  {errors['submitter.email'] && (
                    <motion.div
                      className="step-error-banner"
                      initial={{ opacity: 0, y: -10, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -10, scale: 0.98 }}
                      transition={{ duration: 0.2 }}
                    >
                      <div className="error-banner-icon">
                        <IconAlertCircle size={20} />
                      </div>
                      <div className="error-banner-content">
                        <span className="error-banner-title">Invalid Email Address</span>
                        <span className="error-banner-desc">{errors['submitter.email']}</span>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                <div className="submission-type-toggle" role="radiogroup" aria-label="Submission privacy option">
                  <div
                    className={`toggle-option ${isAnonymous ? 'active' : ''}`}
                    role="radio"
                    aria-checked={isAnonymous}
                    tabIndex={0}
                    onClick={handleSelectAnonymous}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectAnonymous();
                      }
                    }}
                  >
                    <div className="option-icon">
                      <IconShieldLock size={20} />
                    </div>
                    <div className="option-content">
                      <h3>Anonymous</h3>
                      <p>Your identity will remain completely private</p>
                    </div>
                    <div className="option-radio">
                      <div className="radio-dot"></div>
                    </div>
                  </div>

                  <div
                    className={`toggle-option ${!isAnonymous ? 'active' : ''}`}
                    role="radio"
                    aria-checked={!isAnonymous}
                    tabIndex={0}
                    onClick={handleSelectIncludeDetails}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelectIncludeDetails();
                      }
                    }}
                  >
                    <div className="option-icon">
                      <IconUserCheck size={20} />
                    </div>
                    <div className="option-content">
                      <h3>Include My Details</h3>
                      <p>Get updates and follow-ups on your suggestion</p>
                    </div>
                    <div className="option-radio">
                      <div className="radio-dot"></div>
                    </div>
                  </div>
                </div>

                <AnimatePresence>
                  {!isAnonymous && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="contact-fields"
                    >
                      <div className="fields-header">
                        <h4>Your Information</h4>
                        {student ? (
                          <button
                            type="button"
                            className="btn-autofill-info"
                            onClick={() => {
                              setFormData(prev => ({
                                ...prev,
                                submitter: {
                                  ...prev.submitter,
                                  name: student.name || '',
                                  email: student.email || ''
                                }
                              }));
                            }}
                            title="Click to reset info to Google account details"
                          >
                            <IconCheck size={14} /> Auto-filled from Google ({student.email})
                          </button>
                        ) : (
                          <span className="optional-note">All fields are optional</span>
                        )}
                      </div>

                      <div className="form-row">
                        <div className="form-group">
                          <label htmlFor="name">Full Name</label>
                          <input
                            type="text"
                            id="name"
                            name="submitter.name"
                            value={formData.submitter.name}
                            onChange={handleInputChange}
                            placeholder="Juan Dela Cruz"
                          />
                        </div>

                        <div className="form-group">
                          <label htmlFor="studentId">Student ID</label>
                          <input
                            type="text"
                            id="studentId"
                            name="submitter.studentId"
                            value={formData.submitter.studentId}
                            onChange={handleInputChange}
                            placeholder="82XXXXX"
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <div className={`form-group ${errors['submitter.email'] ? 'has-error' : ''}`}>
                          <label htmlFor="email">Email Address</label>
                          <input
                            type="email"
                            id="email"
                            name="submitter.email"
                            value={formData.submitter.email}
                            onChange={handleInputChange}
                            placeholder="student@ctu.edu.ph"
                            className={errors['submitter.email'] ? 'error' : ''}
                          />
                          {errors['submitter.email'] && (
                            <span className="field-error">
                              <IconAlertCircle size={13} /> {errors['submitter.email']}
                            </span>
                          )}
                        </div>

                        <div className="form-group">
                          <label htmlFor="contactNumber">Contact Number</label>
                          <input
                            type="tel"
                            id="contactNumber"
                            name="submitter.contactNumber"
                            value={formData.submitter.contactNumber}
                            onChange={handleInputChange}
                            placeholder="09XX-XXX-XXXX"
                          />
                        </div>
                      </div>

                      <div className="form-row">
                        <div className="form-group">
                          <label htmlFor="course">Course/Program</label>
                          <select
                            id="course"
                            name="submitter.course"
                            value={formData.submitter.course}
                            onChange={handleInputChange}
                          >
                            <option value="">Select Course/Program</option>
                            {ctuCourses.map(course => (
                              <option key={course} value={course}>{course}</option>
                            ))}
                          </select>
                        </div>

                        <div className="form-group">
                          <label htmlFor="yearLevel">Year Level</label>
                          <select
                            id="yearLevel"
                            name="submitter.yearLevel"
                            value={formData.submitter.yearLevel}
                            onChange={handleInputChange}
                          >
                            <option value="">Select Year Level</option>
                            {yearLevels.map(year => (
                              <option key={year} value={year}>{year}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="form-group checkbox-group">
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            name="submitter.wantsFollowUp"
                            checked={formData.submitter.wantsFollowUp}
                            onChange={handleInputChange}
                          />
                          <span className="checkbox-custom"></span>
                          <span className="checkbox-text">
                            I want to receive updates about my suggestion via email
                          </span>
                        </label>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Summary Preview */}
                <div className="submission-summary">
                  <h4>Submission Summary</h4>
                  <div className="summary-item">
                    <span className="summary-label">Category:</span>
                    <span className="summary-value">
                      {categories.find(c => c.value === formData.category)?.label}
                    </span>
                  </div>
                  <div className="summary-item">
                    <span className="summary-label">Title:</span>
                    <span className="summary-value">{formData.title}</span>
                  </div>
                  <div className="summary-item">
                    <span className="summary-label">Submission Type:</span>
                    <span className="summary-value summary-type-value">
                      {isAnonymous ? (
                        <>
                          <IconShieldLock size={15} className="summary-type-icon" />
                          <span>Anonymous</span>
                        </>
                      ) : (
                        <>
                          <IconUserCheck size={15} className="summary-type-icon" />
                          <span>With Contact Details</span>
                        </>
                      )}
                    </span>
                  </div>
                  </div>
                </div>

                <div className="form-actions">
                  <button type="button" onClick={prevStep} className="btn btn-secondary">
                    <IconArrowLeft size={16} className="btn-icon" />
                    Back
                  </button>
                  <button type="submit" className="btn btn-primary btn-submit" disabled={isSubmitting}>
                    {isSubmitting ? (
                      <>
                        <span className="spinner"></span>
                        Submitting...
                      </>
                    ) : (
                      <>
                        Submit Suggestion
                        <IconCheck size={16} className="btn-icon" />
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            )}

            {/* Step 4: Success */}
            {step === 4 && (
              <motion.div
                key="step4"
                initial={{ opacity: 0, x: 14 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.2 }}
                className="form-step success-step"
              >
                <div className="step-body-content step-body-success">
                  {/* Compact Confirmation Header */}
                  <div className="success-header-row">
                    <motion.div
                      className="success-icon"
                      initial={{ scale: 0 }}
                      animate={{ scale: 1 }}
                      transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                    >
                      <IconCheck size={22} strokeWidth={3} />
                    </motion.div>
                    <div className="success-header-copy">
                      <h2>Suggestion Submitted!</h2>
                      <p className="success-message">
                        Thank you for helping improve CTU Daanbantayan Campus
                      </p>
                    </div>
                  </div>

                  {/* Tracking Code Box */}
                  <motion.div
                    className="tracking-code-box"
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                  >
                    <div className="tracking-code-meta">
                      <label>Your Tracking Code</label>
                      <p className="tracking-note">
                        Save this code to check official updates anytime
                      </p>
                    </div>
                    <div className="tracking-code-display">
                      <span className="tracking-code">{trackingCode}</span>
                      <button type="button" className="copy-btn" onClick={copyTrackingCode}>
                        <IconCopy size={14} />
                        <span>Copy</span>
                      </button>
                      <button type="button" className="copy-btn" onClick={copyTrackingLink} title="Copy direct tracking URL">
                        <IconLink size={14} />
                        <span>Link</span>
                      </button>
                    </div>
                  </motion.div>

                  {/* AI Priority Analysis Card (Always Visible & Unclipped) */}
                  {aiPriority && (
                    <motion.div
                      className={`ai-priority-badge ${!aiPriority.analyzed ? 'ai-fallback' : ''}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.18 }}
                    >
                      <div className="ai-badge-header">
                        <div className="ai-header-left">
                          <IconCpu size={16} className="ai-icon" />
                          <span className="ai-label">AI Priority Analysis</span>
                          {aiPriority.analyzed ? (
                            <span className="ai-verified">
                              <IconCheck size={11} strokeWidth={2.5} className="verified-check-svg" />
                              <span>Analyzed</span>
                            </span>
                          ) : (
                            <span className="ai-pending">Pending Review</span>
                          )}
                        </div>
                        <span className={`ai-priority-level priority-${(aiPriority.priority || 'medium').toLowerCase()}`}>
                          {(aiPriority.priority || 'MEDIUM').toUpperCase()}
                        </span>
                      </div>
                      <p className="ai-reason">
                        {aiPriority.reason || 'Priority assigned based on suggestion content.'}
                      </p>
                    </motion.div>
                  )}

                  {/* Account Save Notice or Guest Tip */}
                  {student ? (
                    <motion.div
                      className="account-save-status"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.24 }}
                    >
                      <div className="account-save-left">
                        <span className="save-icon">
                          <IconFolder size={20} color="#16a34a" />
                        </span>
                        <div className="account-save-copy">
                          <strong>Saved to Your Account</strong>
                          <p>Linked to <em>My Saved Reports</em> for {student.email}</p>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-view-reports"
                        onClick={() => setIsMyReportsOpen(true)}
                      >
                        Open My Saved Reports
                      </button>
                    </motion.div>
                  ) : (
                    <motion.div
                      className="guest-tip-box"
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.24 }}
                    >
                      <span className="tip-icon">
                        <IconSparkles size={18} color="#2563eb" />
                      </span>
                      <div>
                        <strong>Tip for next time:</strong>
                        <p>Sign in with your Google account anytime to keep all your tracking codes saved automatically across devices.</p>
                      </div>
                    </motion.div>
                  )}
                </div>

                <div className="form-actions success-actions">
                  <span className="actions-privacy-note">
                    <IconShieldCheck size={14} />
                    <span>Queued for SSG Feedback &amp; Suggestions Committee review</span>
                  </span>
                  <button type="button" onClick={resetForm} className="btn btn-primary">
                    Submit Another Suggestion
                  </button>
                </div>
              </motion.div>
            )}
            </AnimatePresence>
            </div>
          </div>
        </form>

        {/* Footer */}
        <footer className="form-footer">
          <p className="footer-org">Supreme Student Government · Cebu Technological University – Daanbantayan Campus</p>
          <p className="footer-resolution">SSG Feedback &amp; Suggestions Committee</p>
        </footer>

        {/* My Reports Modal */}
        <MyReportsModal
          isOpen={isMyReportsOpen}
          onClose={() => setIsMyReportsOpen(false)}
        />

        {/* Track Code Modal */}
        <TrackSuggestion
          isOpen={isTrackModalOpen}
          onClose={() => setIsTrackModalOpen(false)}
        />

        {/* QR Code Share Modal */}
        <QRCodeModal
          isOpen={isQRModalOpen}
          onClose={() => setIsQRModalOpen(false)}
        />

        {/* First-Time & On-Demand Interactive Spotlight Guide */}
        <OnboardingTour
          isOpen={isGuideModalOpen}
          onClose={() => setIsGuideModalOpen(false)}
          isLoggedIn={Boolean(student)}
          currentFormStep={step}
        />
      </div>
    </div>
  );
};

export default SuggestionForm;
