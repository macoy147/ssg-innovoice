import React, { useState, useEffect, useCallback, useLayoutEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  IconX,
  IconChevronRight,
  IconChevronLeft,
  IconShieldLock,
  IconSearch,
  IconSparkles,
  IconCategory,
  IconUserCheck,
  IconHelpCircle,
  IconCheck
} from '@tabler/icons-react';
import { useBodyScrollLock } from '../../utils/scrollLock';
import './OnboardingTour.scss';

export const TOUR_STORAGE_KEY = 'innovoice_onboarding_tour_v1';

const PADDING = 8;
const POPOVER_GAP = 14;
const POPOVER_WIDTH = 360;
const MOBILE_BREAKPOINT = 640;

const OnboardingTour = ({ isOpen, onClose, isLoggedIn = false, currentFormStep = 1 }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= MOBILE_BREAKPOINT : false
  );
  const [popoverCoords, setPopoverCoords] = useState({ top: 0, left: 0, placement: 'center' });
  const popoverRef = useRef(null);

  // Lock background scroll while tour overlay is active
  useBodyScrollLock(isOpen);

  const steps = [
    {
      id: 'welcome',
      target: null,
      icon: IconSparkles,
      eyebrow: 'Welcome to SSG InnoVoice',
      title: 'Speak ideas. Track campus action.',
      body: 'This is the official CTU Daanbantayan student suggestion portal. Report campus maintenance, academic concerns, or improvement ideas — in English, Tagalog, or Bisaya.',
      highlights: [
        '100% Anonymous option',
        'Unique SSG tracking code',
        'Auto safety prioritization'
      ],
      ctaLabel: 'Start Tour'
    },
    {
      id: 'form-steps',
      target: currentFormStep === 1 ? '[data-tour="category-grid"]' : '[data-tour="form-card"]',
      icon: IconCategory,
      eyebrow: '3 Quick Steps to Submit',
      title: 'Pick a category, describe, and submit',
      body: 'Choose the campus area that best fits your concern, add clear and constructive details (one concern per submission, optional photo up to 2MB), then decide whether to stay 100% anonymous or include your details.',
      ctaLabel: 'Next'
    },
    {
      id: 'track-code',
      target: '[data-tour="nav-track"]',
      icon: IconSearch,
      eyebrow: 'Real-Time Transparency',
      title: 'Track your SSG code anytime',
      body: 'After submitting, you receive a unique code (e.g. SSG-XXXX-XXXX). Tap Track Code here anytime to follow updates from Under Review and Forwarded all the way to Resolved.',
      ctaLabel: 'Next'
    },
    {
      id: 'account',
      target: '[data-tour="nav-account"]',
      icon: isLoggedIn ? IconUserCheck : IconShieldLock,
      eyebrow: isLoggedIn ? 'Your Account Menu' : 'Optional Google Sign-In',
      title: isLoggedIn ? 'All your saved reports in one place' : 'Auto-save reports across devices',
      body: isLoggedIn
        ? 'Tap your profile menu anytime to open My Saved Reports. Every report you submit while signed in is saved automatically — even when submitted anonymously.'
        : 'Signing in with Google is optional. It automatically saves your tracking codes in My Saved Reports while still letting you submit 100% anonymously to SSG officers.',
      ctaLabel: 'Next'
    },
    {
      id: 'guide-replay',
      target: '[data-tour="nav-guide"]',
      icon: IconHelpCircle,
      eyebrow: 'Always Within Reach',
      title: 'Replay this guide or share the QR',
      body: 'Tap Guide anytime to replay these instructions, or tap QR Code beside it to share the portal with classmates. Ready to send your first suggestion?',
      ctaLabel: "Got It, Let's Start"
    }
  ];

  const currentStep = steps[stepIndex] || steps[0];
  const StepIcon = currentStep.icon;

  // Reset to step 0 whenever reopened
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  // Measure target element & compute responsive popover placement
  const updatePosition = useCallback(() => {
    if (!isOpen || typeof window === 'undefined') return;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mobile = vw <= MOBILE_BREAKPOINT;
    setIsMobile(mobile);

    const selector = steps[stepIndex]?.target;
    if (!selector) {
      setTargetRect(null);
      setPopoverCoords({ top: 0, left: 0, placement: 'center' });
      return;
    }

    const el = document.querySelector(selector);
    if (!el) {
      setTargetRect(null);
      setPopoverCoords({ top: 0, left: 0, placement: 'center' });
      return;
    }

    const rect = el.getBoundingClientRect();
    const sheetSafeBottom = mobile ? vh - 245 : vh - 8;
    const rawTop = Math.max(4, rect.top - PADDING);
    let rawBottom = Math.min(vh - 4, rect.bottom + PADDING);

    // On phones, if a tall section (like the 4-card category grid) runs beneath the bottom sheet,
    // trim the spotlight's bottom edge cleanly above the sheet so it never vanishes behind it.
    if (mobile && rawBottom > sheetSafeBottom && rawTop < sheetSafeBottom - 90) {
      rawBottom = sheetSafeBottom;
    }

    const padded = {
      top: rawTop,
      left: Math.max(4, rect.left - PADDING),
      width: Math.min(vw - 8, rect.width + PADDING * 2),
      height: Math.max(32, rawBottom - rawTop),
      right: Math.min(vw - 4, rect.right + PADDING),
      bottom: rawBottom
    };
    setTargetRect(padded);

    if (mobile) {
      // On phones, dock cleanly as a thumb-friendly bottom sheet so it never clips
      setPopoverCoords({ top: 0, left: 0, placement: 'bottom-sheet' });
      return;
    }

    // Desktop intelligent placement (below → above → left → right → clamped)
    const popHeight = popoverRef.current?.offsetHeight || 220;
    const popWidth = Math.min(POPOVER_WIDTH, vw - 32);

    const spaceBelow = vh - padded.bottom;
    const spaceAbove = padded.top;
    const spaceLeft = padded.left;
    const spaceRight = vw - padded.right;

    let top = 0;
    let left = padded.left + padded.width / 2 - popWidth / 2;
    let placement = 'bottom';

    if (spaceBelow >= popHeight + POPOVER_GAP + 12) {
      top = padded.bottom + POPOVER_GAP;
      placement = 'bottom';
    } else if (spaceAbove >= popHeight + POPOVER_GAP + 12) {
      top = padded.top - popHeight - POPOVER_GAP;
      placement = 'top';
    } else if (spaceLeft >= popWidth + POPOVER_GAP + 12) {
      left = padded.left - popWidth - POPOVER_GAP;
      top = padded.top + padded.height / 2 - popHeight / 2;
      placement = 'left';
    } else if (spaceRight >= popWidth + POPOVER_GAP + 12) {
      left = padded.right + POPOVER_GAP;
      top = padded.top + padded.height / 2 - popHeight / 2;
      placement = 'right';
    } else {
      // Fallback: place below or inside lower viewport safely
      top = Math.max(16, Math.min(vh - popHeight - 16, padded.bottom + POPOVER_GAP));
      placement = 'bottom';
    }

    // Clamp horizontally & vertically within viewport
    left = Math.max(16, Math.min(vw - popWidth - 16, left));
    top = Math.max(16, Math.min(vh - popHeight - 16, top));

    setPopoverCoords({ top, left, placement });
  }, [isOpen, stepIndex, currentFormStep, isLoggedIn]);

  // Recalculate on step change, resize, and scroll
  useLayoutEffect(() => {
    if (!isOpen) return;

    // On mobile, scroll target gently into upper view if needed
    const selector = steps[stepIndex]?.target;
    if (selector && window.innerWidth <= MOBILE_BREAKPOINT) {
      const el = document.querySelector(selector);
      if (el) {
        const r = el.getBoundingClientRect();
        if (r.top < 64 || r.bottom > window.innerHeight - 250) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    }

    updatePosition();
    const timer = setTimeout(updatePosition, 180);

    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen, stepIndex, updatePosition]);

  const finishTour = useCallback(() => {
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, 'completed');
    } catch {
      // ignore storage errors
    }
    onClose();
  }, [onClose]);

  const handleNext = useCallback(() => {
    if (stepIndex < steps.length - 1) {
      setStepIndex((prev) => prev + 1);
    } else {
      finishTour();
    }
  }, [stepIndex, steps.length, finishTour]);

  const handlePrev = useCallback(() => {
    if (stepIndex > 0) {
      setStepIndex((prev) => prev - 1);
    }
  }, [stepIndex]);

  // Keyboard navigation: Escape skips, Left/Right arrows step
  useEffect(() => {
    if (!isOpen) return;

    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        finishTour();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, finishTour, handleNext, handlePrev]);

  const isCenteredCard = !targetRect || popoverCoords.placement === 'center';
  const isBottomSheet = isMobile && !isCenteredCard;

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="onboarding-tour-root"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          role="dialog"
          aria-modal="true"
          aria-label="SSG InnoVoice Interactive Guide"
        >
          {/* Click-blocker backdrop */}
          <div className="tour-click-shield" onClick={finishTour} />

          {/* Dimmed backdrop OR Spotlight Cutout Ring */}
          {targetRect ? (
            <motion.div
              className="tour-spotlight-box"
              initial={false}
              animate={{
                top: targetRect.top,
                left: targetRect.left,
                width: targetRect.width,
                height: targetRect.height
              }}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
            />
          ) : (
            <div className="tour-full-scrim" />
          )}

          {/* Instructional Popover / Welcome Card / Mobile Bottom Sheet */}
          <motion.div
            ref={popoverRef}
            key={currentStep.id}
            className={`tour-card ${isCenteredCard ? 'is-centered' : ''} ${isBottomSheet ? 'is-bottom-sheet' : ''}`}
            style={
              !isCenteredCard && !isBottomSheet
                ? { top: `${popoverCoords.top}px`, left: `${popoverCoords.left}px` }
                : undefined
            }
            initial={{ opacity: 0, y: isBottomSheet ? 24 : 10, scale: isBottomSheet ? 1 : 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: isBottomSheet ? 24 : 8, scale: isBottomSheet ? 1 : 0.97 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Card Header */}
            <div className="tour-card-top">
              <div className="tour-step-badge">
                <span className="tour-icon-chip">
                  <StepIcon size={15} />
                </span>
                <span className="tour-eyebrow">{currentStep.eyebrow}</span>
              </div>
              <button
                type="button"
                className="tour-close-btn"
                onClick={finishTour}
                aria-label="Skip guide"
              >
                <IconX size={16} />
              </button>
            </div>

            {/* Card Content */}
            <div className="tour-card-body">
              <h3 className="tour-title">{currentStep.title}</h3>
              <p className="tour-description">{currentStep.body}</p>

              {currentStep.highlights && (
                <ul className="tour-highlights">
                  {currentStep.highlights.map((item) => (
                    <li key={item}>
                      <IconCheck size={13} strokeWidth={3} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {/* Card Footer Controls */}
            <div className="tour-card-footer">
              {/* Step Progress Dots */}
              <div className="tour-progress" aria-label={`Step ${stepIndex + 1} of ${steps.length}`}>
                <div className="tour-dots">
                  {steps.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      className={`tour-dot ${idx === stepIndex ? 'active' : ''} ${idx < stepIndex ? 'done' : ''}`}
                      onClick={() => setStepIndex(idx)}
                      aria-label={`Go to tip ${idx + 1}`}
                    />
                  ))}
                </div>
                <span className="tour-counter">
                  {stepIndex + 1} / {steps.length}
                </span>
              </div>

              {/* Navigation Buttons */}
              <div className="tour-actions">
                {stepIndex === 0 ? (
                  <button type="button" className="tour-btn-ghost" onClick={finishTour}>
                    Skip
                  </button>
                ) : (
                  <button type="button" className="tour-btn-ghost" onClick={handlePrev}>
                    <IconChevronLeft size={15} />
                    <span>Back</span>
                  </button>
                )}

                <button type="button" className="tour-btn-primary" onClick={handleNext}>
                  <span>{currentStep.ctaLabel}</span>
                  {stepIndex < steps.length - 1 && <IconChevronRight size={15} />}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export default OnboardingTour;
