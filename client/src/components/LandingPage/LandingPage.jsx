import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useMotionValue
} from 'framer-motion';
import {
  IconArrowRight,
  IconArrowDown,
  IconArrowUpRight,
  IconShieldLock,
  IconShieldCheck,
  IconUserCheck,
  IconCheck,
  IconEyeOff,
  IconEye,
  IconMenu2,
  IconX,
  IconCpu,
  IconBuildingBank,
  IconUsersGroup,
  IconSchool,
  IconBulb,
  IconClock,
  IconLock,
  IconWorld,
  IconBrandFacebook,
  IconBrandInstagram,
  IconMail,
  IconPhone
} from '@tabler/icons-react';
import InteractiveBackdrop from '../InteractiveBackdrop/InteractiveBackdrop';
import SSGCreedSection from './SSGCreedSection';
import {
  LANDING_MEDIA,
  HERO_TRACKING_PREVIEW,
  SSG_PILLARS,
  LIFECYCLE_STEPS,
  SSG_GALLERY,
  SSG_CONTACTS,
  PRIVACY_MODES,
  SSG_CREED
} from '../../config/landingContent';
import './LandingPage.scss';

const EASE_EDITORIAL = [0.22, 1, 0.36, 1];

const PILLAR_ICONS = {
  academic: IconSchool,
  administrative: IconBuildingBank,
  extracurricular: IconUsersGroup,
  general: IconBulb
};

const LANGUAGE_SAMPLES = {
  en: {
    label: 'English',
    title: 'Add evening study hours at the main library',
    body: 'Extending library access until 7:30 PM during exam week would help working and boarding students prepare safely on campus.'
  },
  tl: {
    label: 'Tagalog',
    title: 'Sirang ilaw sa hallway ng Building B',
    body: 'Madilim po ang ikalawang palapag tuwing gabi. Sana po ay mapalitan ang mga pundidong ilaw para ligtas ang mga estudyante.'
  },
  ceb: {
    label: 'Bisaya',
    title: 'Kulang og electric fan sa Room 204',
    body: 'Init kaayo inig hapon sa klase. Maayo unta og madugangan o maayo ang mga electric fan para komportable ang pagtuon.'
  }
};

const LandingPage = () => {
  const navigate = useNavigate();
  const heroRef = useRef(null);

  // Reading progress bar
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001
  });

  // Subtle hero photography parallax
  const { scrollYProgress: heroScroll } = useScroll({
    target: heroRef,
    offset: ['start start', 'end start']
  });
  const heroImageY = useTransform(heroScroll, [0, 1], [0, -34]);

  // 3D perspective tilt springs for Hero SSG Cover banner (zero React re-renders)
  const rawTiltX = useMotionValue(0);
  const rawTiltY = useMotionValue(0);
  const heroTiltX = useSpring(rawTiltX, { stiffness: 220, damping: 24 });
  const heroTiltY = useSpring(rawTiltY, { stiffness: 220, damping: 24 });

  const handleHeroTiltMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    rawTiltY.set((px - 0.5) * 9);
    rawTiltX.set((0.5 - py) * 7);
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  const handleHeroTiltLeave = () => {
    rawTiltX.set(0);
    rawTiltY.set(0);
  };

  // Zero-re-render cursor spotlight tracker for interactive cards
  const handleSpotlightMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
    e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
  };

  // Subtle magnetic pull for primary CTA buttons
  const handleMagneticMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - rect.left) / rect.width - 0.5) * 10;
    const dy = ((e.clientY - rect.top) / rect.height - 0.5) * 6;
    e.currentTarget.style.setProperty('--mag-x', `${dx.toFixed(1)}px`);
    e.currentTarget.style.setProperty('--mag-y', `${dy.toFixed(1)}px`);
  };

  const handleMagneticLeave = (e) => {
    e.currentTarget.style.setProperty('--mag-x', '0px');
    e.currentTarget.style.setProperty('--mag-y', '0px');
  };

  // Interactive states
  const [activeHeroStage, setActiveHeroStage] = useState(1);
  const [heroUserInteracted, setHeroUserInteracted] = useState(false);
  const [activePillarIndex, setActivePillarIndex] = useState(0);
  const [activeWorkflowIndex, setActiveWorkflowIndex] = useState(0);
  const [sampleLang, setSampleLang] = useState('en');
  const [privacyMode, setPrivacyMode] = useState('anonymous');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);

  // Sticky navbar elevation on scroll
  useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 24);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Gentle auto-cycle for hero live tracking card until user clicks a stage
  useEffect(() => {
    if (heroUserInteracted) return;
    const interval = setInterval(() => {
      setActiveHeroStage((prev) => (prev + 1) % HERO_TRACKING_PREVIEW.stages.length);
    }, 4200);
    return () => clearInterval(interval);
  }, [heroUserInteracted]);

  const goToSubmit = (categoryId) => {
    setIsMobileMenuOpen(false);
    navigate('/submit', {
      state: categoryId ? { preselectedCategory: categoryId } : undefined
    });
  };

  const scrollToSection = (sectionId) => {
    setIsMobileMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const currentHeroStage = HERO_TRACKING_PREVIEW.stages[activeHeroStage];
  const activePillar = SSG_PILLARS[activePillarIndex];
  const activeWorkflow = LIFECYCLE_STEPS[activeWorkflowIndex];
  const activePrivacy = PRIVACY_MODES[privacyMode];

  return (
    <div className="landing-page">
      {/* Interactive architectural cursor backdrop */}
      <InteractiveBackdrop />

      {/* Top Reading Progress Bar */}
      <motion.div className="landing-scroll-progress" style={{ scaleX }} aria-hidden="true" />

      {/* Glass 2.0 Sticky Navigation */}
      <header className={`landing-navbar ${isScrolled ? 'scrolled' : ''}`}>
        <div className="landing-nav-inner">
          <button
            type="button"
            className="landing-brand"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            aria-label="SSG InnoVoice Home"
          >
            <span className="brand-emblems">
              <img src="/ctu_logo.jpg" alt="CTU Logo" className="emblem ctu" />
              <img src="/ssg-logo.png" alt="SSG Logo" className="emblem ssg" />
            </span>
            <span className="brand-copy">
              <span className="brand-name">SSG InnoVoice</span>
              <span className="brand-sub">CTU Daanbantayan</span>
            </span>
          </button>

          <nav className="landing-nav-links" aria-label="Landing sections">
            <button type="button" onClick={() => scrollToSection('committees')}>
              Committees
            </button>
            <button type="button" onClick={() => scrollToSection('how-it-works')}>
              How It Works
            </button>
            <button type="button" onClick={() => scrollToSection('campus-life')}>
              SSG Life
            </button>
            <button type="button" onClick={() => scrollToSection('privacy')}>
              Privacy
            </button>
          </nav>

          <div className="landing-nav-actions">
            <button
              type="button"
              className="nav-primary-cta magnetic-cta"
              onClick={() => goToSubmit()}
              onMouseMove={handleMagneticMove}
              onMouseLeave={handleMagneticLeave}
            >
              <span>Submit Suggestion</span>
              <IconArrowRight size={15} className="cta-arrow" />
            </button>

            <button
              type="button"
              className="mobile-menu-toggle"
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={isMobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? <IconX size={20} /> : <IconMenu2 size={20} />}
            </button>
          </div>
        </div>

        {/* Mobile Slide-Down Drawer */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              className="landing-mobile-drawer"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: EASE_EDITORIAL }}
            >
              <div className="mobile-drawer-inner">
                <div className="mobile-drawer-links">
                  <button type="button" onClick={() => scrollToSection('committees')}>
                    <span>01</span> Committees
                  </button>
                  <button type="button" onClick={() => scrollToSection('how-it-works')}>
                    <span>02</span> How It Works
                  </button>
                  <button type="button" onClick={() => scrollToSection('campus-life')}>
                    <span>03</span> SSG Life
                  </button>
                  <button type="button" onClick={() => scrollToSection('privacy')}>
                    <span>04</span> Privacy Guarantee
                  </button>
                </div>
                <button
                  type="button"
                  className="drawer-primary"
                  onClick={() => goToSubmit()}
                >
                  <span>Submit Suggestion</span>
                  <IconArrowRight size={16} />
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className="landing-main">
        {/* =======================================================
            HERO: Asymmetric Editorial + Live Interactive Telemetry
        ======================================================= */}
        <section className="landing-hero" ref={heroRef}>
          <div className="landing-container hero-grid">
            {/* Left Copy Column */}
            <div className="hero-copy">
              <motion.div
                className="hero-meta-bar"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: EASE_EDITORIAL }}
              >
                <span className="meta-org">Supreme Student Government</span>
                <span className="meta-divider" aria-hidden="true" />
                <span className="meta-code">S.Y. 2025–2026</span>
              </motion.div>

              <h1 className="hero-headline">
                <span className="headline-mask">
                  <motion.span
                    className="headline-line"
                    initial={{ y: '105%' }}
                    animate={{ y: '0%' }}
                    transition={{ duration: 0.72, delay: 0.08, ease: EASE_EDITORIAL }}
                  >
                    Where student voices
                  </motion.span>
                </span>
                <span className="headline-mask">
                  <motion.span
                    className="headline-line"
                    initial={{ y: '105%' }}
                    animate={{ y: '0%' }}
                    transition={{ duration: 0.72, delay: 0.18, ease: EASE_EDITORIAL }}
                  >
                    <em className="serif-accent">shape</em> campus action.
                  </motion.span>
                </span>
              </h1>

              <motion.p
                className="hero-lead"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.3, ease: EASE_EDITORIAL }}
              >
                The official student suggestion portal of CTU Daanbantayan Campus.
                Submit campus concerns or bold proposals anonymously in English, Tagalog,
                or Bisaya — and follow every official step in real time.
              </motion.p>

              <motion.div
                className="hero-cta-row"
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.38, ease: EASE_EDITORIAL }}
              >
                <button
                  type="button"
                  className="btn-hero-primary magnetic-cta"
                  onClick={() => goToSubmit()}
                  onMouseMove={handleMagneticMove}
                  onMouseLeave={handleMagneticLeave}
                >
                  <span>Submit Suggestion</span>
                  <IconArrowRight size={17} className="btn-arrow" />
                </button>
                <button
                  type="button"
                  className="btn-hero-secondary"
                  onClick={() => scrollToSection('how-it-works')}
                >
                  <span>See How It Works</span>
                  <IconArrowDown size={15} />
                </button>
              </motion.div>

              <motion.div
                className="hero-facts"
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.48, ease: EASE_EDITORIAL }}
              >
                <div className="fact-item">
                  <span className="fact-value">100% Private</span>
                  <span className="fact-label">Zero-knowledge anonymous option</span>
                </div>
                <div className="fact-item">
                  <span className="fact-value">EN · TL · CEB</span>
                  <span className="fact-label">Multilingual safety triage</span>
                </div>
                <div className="fact-item">
                  <span className="fact-value">24/7 Access</span>
                  <span className="fact-label">Built for phones &amp; campus web</span>
                </div>
              </motion.div>
            </div>

            {/* Right Visual Showcase Column */}
            <motion.div
              className="hero-visual"
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.2, ease: EASE_EDITORIAL }}
            >
              <div className="hero-photo-perspective">
                <motion.div
                  className="hero-photo-frame spotlight-surface"
                  style={{
                    y: heroImageY,
                    rotateX: heroTiltX,
                    rotateY: heroTiltY
                  }}
                  onMouseMove={handleHeroTiltMove}
                  onMouseLeave={handleHeroTiltLeave}
                >
                  <img
                    src={LANDING_MEDIA.heroCampus}
                    alt="Supreme Student Government — Cebu Technological University Daanbantayan Campus official cover"
                    className="hero-photo"
                  />
                  <div className="hero-specular-sheen" aria-hidden="true" />
                </motion.div>
              </div>

              {/* Live Interactive Tracking Preview Widget */}
              <div
                className="hero-telemetry-card spotlight-surface"
                aria-label="Interactive report tracking preview"
                onMouseMove={handleSpotlightMove}
              >
                <div className="telemetry-top">
                  <span className="telemetry-code">{HERO_TRACKING_PREVIEW.code}</span>
                  <span className="telemetry-category">{HERO_TRACKING_PREVIEW.category}</span>
                </div>
                <p className="telemetry-title">{HERO_TRACKING_PREVIEW.title}</p>

                <div className="telemetry-stages" role="tablist" aria-label="Sample report lifecycle">
                  {HERO_TRACKING_PREVIEW.stages.map((stage, idx) => {
                    const isActive = idx === activeHeroStage;
                    const isPassed = idx < activeHeroStage;
                    return (
                      <button
                        key={stage.key}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className={`stage-pill ${isActive ? 'active' : ''} ${isPassed ? 'passed' : ''}`}
                        onClick={() => {
                          setHeroUserInteracted(true);
                          setActiveHeroStage(idx);
                        }}
                      >
                        {isActive && (
                          <motion.span
                            layoutId="hero-stage-pill"
                            className="stage-active-bg"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          />
                        )}
                        <span className="stage-pill-label">{stage.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="telemetry-note-wrap">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={currentHeroStage.key}
                      className="telemetry-note"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.22, ease: EASE_EDITORIAL }}
                    >
                      <span className="note-time">
                        <IconClock size={12} />
                        {currentHeroStage.time}
                      </span>
                      <span className="note-copy">{currentHeroStage.note}</span>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        {/* =======================================================
            EDITORIAL INTERLUDE: SSG Motto & Tagline Scroll Reveal
        ======================================================= */}
        <SSGCreedSection />

        {/* =======================================================
            SECTION 2: Interactive SSG Committees Showcase
        ======================================================= */}
        <section id="committees" className="landing-section section-committees">
          <div className="landing-container">
            <motion.div
              className="lp-section-header"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
            >
              <span className="lp-section-kicker">01 / Governance Areas</span>
              <h2 className="lp-section-title">
                Four committees. <em className="serif-accent">One</em> accountable portal.
              </h2>
              <p className="lp-section-subtitle">
                Every InnoVoice report routes directly to the SSG committee responsible for
                endorsing solutions to the right CTU Daanbantayan office.
              </p>
            </motion.div>

            {/* Mobile horizontal pill tabs */}
            <div className="pillar-mobile-tabs" role="tablist" aria-label="SSG committees">
              {SSG_PILLARS.map((pillar, idx) => (
                <button
                  key={pillar.id}
                  type="button"
                  role="tab"
                  aria-selected={idx === activePillarIndex}
                  className={`mobile-pillar-tab ${idx === activePillarIndex ? 'active' : ''}`}
                  onClick={() => setActivePillarIndex(idx)}
                >
                  <span>{pillar.number}</span> {pillar.shortLabel}
                </button>
              ))}
            </div>

            <div className="committees-grid">
              {/* Left Interactive Committee List */}
              <div className="pillars-list">
                {SSG_PILLARS.map((pillar, idx) => {
                  const isActive = idx === activePillarIndex;
                  const PillarIcon = PILLAR_ICONS[pillar.id] || IconBulb;
                  return (
                    <button
                      key={pillar.id}
                      type="button"
                      className={`pillar-row spotlight-surface ${isActive ? 'active' : ''}`}
                      onClick={() => setActivePillarIndex(idx)}
                      onMouseMove={handleSpotlightMove}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="active-pillar-rail"
                          className="pillar-active-rail"
                          transition={{ type: 'spring', stiffness: 400, damping: 34 }}
                        />
                      )}
                      <div className="pillar-row-top">
                        <span className="pillar-num">{pillar.number}</span>
                        <div className="pillar-title-group">
                          <h3>{pillar.name}</h3>
                          <span className="pillar-committee">{pillar.committee}</span>
                        </div>
                        <span className="pillar-icon-wrap">
                          <PillarIcon size={18} />
                        </span>
                      </div>

                      <AnimatePresence initial={false}>
                        {isActive && (
                          <motion.div
                            className="pillar-row-detail"
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: 'auto' }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={{ duration: 0.26, ease: EASE_EDITORIAL }}
                          >
                            <p>{pillar.description}</p>
                            <div className="pillar-example">
                              <span className="example-label">Focus:</span>
                              <span>{pillar.exampleAction}</span>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </button>
                  );
                })}
              </div>

              {/* Right Cross-Fading Editorial Photo Stage */}
              <div className="pillar-visual-stage">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={activePillar.id}
                    className="pillar-stage-card"
                    initial={{ opacity: 0, y: 12, scale: 0.985 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -12, scale: 0.985 }}
                    transition={{ duration: 0.36, ease: EASE_EDITORIAL }}
                  >
                    <div className="stage-image-wrap">
                      <img
                        src={activePillar.image}
                        alt={activePillar.imageAlt}
                        referrerPolicy="no-referrer"
                      />
                      <div className="stage-image-gradient" aria-hidden="true" />
                    </div>
                    <div className="stage-overlay-content">
                      <span className="stage-kicker">
                        {activePillar.number} · {activePillar.committee}
                      </span>
                      <h3 className="stage-headline">{activePillar.headline}</h3>
                      <p className="stage-mobile-desc">{activePillar.description}</p>
                      <button
                        type="button"
                        className="stage-action-btn"
                        onClick={() => goToSubmit(activePillar.id)}
                      >
                        <span>Submit under {activePillar.shortLabel}</span>
                        <IconArrowUpRight size={16} />
                      </button>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        {/* =======================================================
            SECTION 3: Interactive Workflow ("How Every Voice Moves")
        ======================================================= */}
        <section id="how-it-works" className="landing-section section-workflow">
          <div className="landing-container">
            <motion.div
              className="lp-section-header"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
            >
              <span className="lp-section-kicker">02 / The Workflow</span>
              <h2 className="lp-section-title">
                From campus concern to <em className="serif-accent">documented</em> resolution.
              </h2>
            </motion.div>

            {/* 4-Step Selector Strip */}
            <div className="workflow-tabs" role="tablist" aria-label="How InnoVoice works">
              {LIFECYCLE_STEPS.map((item, idx) => {
                const isActive = idx === activeWorkflowIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`workflow-tab spotlight-surface ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveWorkflowIndex(idx)}
                    onMouseMove={handleSpotlightMove}
                  >
                    {isActive && (
                      <motion.span
                        layoutId="workflow-active-bar"
                        className="workflow-tab-bar"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                      />
                    )}
                    <span className="tab-step-num">{item.step}</span>
                    <span className="tab-step-title">{item.title}</span>
                    <span className="tab-step-summary">{item.summary}</span>
                  </button>
                );
              })}
            </div>

            {/* Interactive Detail & Live Vignette Stage */}
            <div className="workflow-showcase spotlight-surface" onMouseMove={handleSpotlightMove}>
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeWorkflow.id}
                  className="workflow-panel"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.28, ease: EASE_EDITORIAL }}
                >
                  <div className="workflow-panel-copy">
                    <span className="panel-badge">
                      Step {activeWorkflow.step} · {activeWorkflow.previewTag}
                    </span>
                    <h3>{activeWorkflow.title}</h3>
                    <p>{activeWorkflow.detail}</p>
                    <div className="panel-footer-meta">
                      <span className="panel-metric">{activeWorkflow.previewMetric}</span>
                      <span className="panel-caption">{activeWorkflow.previewCaption}</span>
                    </div>
                  </div>

                  {/* Step-specific interactive vignette */}
                  <div className="workflow-vignette">
                    {activeWorkflow.id === 'compose' && (
                      <div className="vignette-card vignette-compose">
                        <div className="vignette-bar">
                          <span className="vignette-label">
                            <IconWorld size={14} /> Multilingual Intake
                          </span>
                          <div className="lang-pills">
                            {Object.entries(LANGUAGE_SAMPLES).map(([key, sample]) => (
                              <button
                                key={key}
                                type="button"
                                className={sampleLang === key ? 'active' : ''}
                                onClick={() => setSampleLang(key)}
                              >
                                {sample.label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <AnimatePresence mode="wait">
                          <motion.div
                            key={sampleLang}
                            className="compose-preview-body"
                            initial={{ opacity: 0, y: 5 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -5 }}
                            transition={{ duration: 0.18 }}
                          >
                            <strong>{LANGUAGE_SAMPLES[sampleLang].title}</strong>
                            <p>{LANGUAGE_SAMPLES[sampleLang].body}</p>
                          </motion.div>
                        </AnimatePresence>
                      </div>
                    )}

                    {activeWorkflow.id === 'triage' && (
                      <div className="vignette-card vignette-triage">
                        <div className="triage-top">
                          <span className="triage-title">
                            <IconCpu size={15} /> AI Priority Analysis
                            <span className="triage-ok">
                              <IconCheck size={11} strokeWidth={3} /> Analyzed
                            </span>
                          </span>
                          <span className="triage-pill">HIGH</span>
                        </div>
                        <p className="triage-text">
                          Broken hallway lighting creates a student safety hazard during evening
                          classes and has been flagged for priority SSG &amp; Maintenance review.
                        </p>
                      </div>
                    )}

                    {activeWorkflow.id === 'committee' && (
                      <div className="vignette-card vignette-committee">
                        <div className="route-node done">
                          <span className="node-dot" />
                          <div>
                            <strong>Student Submission</strong>
                            <span>Logged with unique SSG tracking code</span>
                          </div>
                        </div>
                        <div className="route-connector" />
                        <div className="route-node active">
                          <span className="node-dot" />
                          <div>
                            <strong>SSG Feedback &amp; Suggestions Committee</strong>
                            <span>Chaired by Hon. Marco C. Montellano</span>
                          </div>
                        </div>
                        <div className="route-connector" />
                        <div className="route-node">
                          <span className="node-dot" />
                          <div>
                            <strong>CTU Campus Department</strong>
                            <span>Endorsed with documented action timeline</span>
                          </div>
                        </div>
                      </div>
                    )}

                    {activeWorkflow.id === 'track' && (
                      <div className="vignette-card vignette-track">
                        <div className="track-preview-head">
                          <span className="mono-code">SSG-MX6YK95V-4JXO</span>
                          <span className="resolved-chip">
                            <IconCheck size={12} strokeWidth={3} /> Action Taken
                          </span>
                        </div>
                        <div className="track-preview-log">
                          <div className="log-row">
                            <span className="log-dot green" />
                            <div>
                              <strong>Forwarded to Campus Maintenance</strong>
                              <p>Committee endorsed lighting replacement for 2nd floor Bldg. B.</p>
                            </div>
                          </div>
                          <div className="log-row">
                            <span className="log-dot amber" />
                            <div>
                              <strong>Under Committee Review</strong>
                              <p>Verified attached photo evidence and inspected hallway fixtures.</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* =======================================================
            SECTION 4: Editorial Photo Gallery (SSG in Action)
        ======================================================= */}
        <section id="campus-life" className="landing-section section-gallery">
          <div className="landing-container">
            <motion.div
              className="lp-section-header lp-section-header-split"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
            >
              <div>
                <span className="lp-section-kicker">03 / Campus Leadership</span>
                <h2 className="lp-section-title">
                  Student governance, <em className="serif-accent">visible</em> every day.
                </h2>
              </div>
              <p className="lp-section-subtitle">
                From general assemblies to facilities inspections, SSG InnoVoice bridges
                everyday campus life with accountable student leadership.
              </p>
            </motion.div>

            <div className="editorial-bento-grid">
              {SSG_GALLERY.map((item, idx) => (
                <motion.figure
                  key={item.id}
                  className={`bento-photo-card spotlight-surface tile-${item.size}`}
                  initial={{ opacity: 0, y: 24 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.18 }}
                  transition={{ duration: 0.6, delay: idx * 0.08, ease: EASE_EDITORIAL }}
                  onMouseMove={handleSpotlightMove}
                >
                  <img
                    src={item.image}
                    alt={item.alt}
                    loading="lazy"
                  />
                  {item.size !== 'banner' && (
                    <>
                      <div className="bento-scrim" aria-hidden="true" />
                      <figcaption className="bento-caption">
                        <span className="bento-tag">{item.tag}</span>
                        <h3>{item.title}</h3>
                        <p>{item.caption}</p>
                      </figcaption>
                    </>
                  )}
                </motion.figure>
              ))}
            </div>
          </div>
        </section>

        {/* =======================================================
            SECTION 5: High-Contrast Light Editorial Band (Privacy)
        ======================================================= */}
        <section id="privacy" className="landing-section section-privacy-light">
          <div className="landing-container privacy-split">
            <motion.div
              className="privacy-copy"
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.3 }}
              transition={{ duration: 0.6, ease: EASE_EDITORIAL }}
            >
              <span className="lp-section-kicker kicker-light">04 / Privacy Architecture</span>
              <h2 className="lp-section-title title-light">
                Public campus impact. <em className="serif-accent-dark">Private</em> by choice.
              </h2>
              <p className="privacy-lead">
                Students hesitate when feedback forms feel risky. Toggle between submission
                modes below to inspect exactly what SSG officers can — and cannot — see.
              </p>

              {/* Interactive Privacy Mode Switcher */}
              <div className="privacy-switcher" role="tablist" aria-label="Privacy mode comparison">
                {[
                  { id: 'anonymous', label: '100% Anonymous', Icon: IconShieldLock },
                  { id: 'identified', label: 'Include My Details', Icon: IconUserCheck }
                ].map(({ id, label, Icon }) => {
                  const isActive = privacyMode === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      className={`privacy-switch-btn ${isActive ? 'active' : ''}`}
                      onClick={() => setPrivacyMode(id)}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="privacy-tab-bg"
                          className="privacy-switch-bg"
                          transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        />
                      )}
                      <Icon size={16} className="switch-icon" />
                      <span>{label}</span>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.p
                  key={privacyMode}
                  className="privacy-mode-summary"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.2 }}
                >
                  {activePrivacy.summary}
                </motion.p>
              </AnimatePresence>
            </motion.div>

            {/* Live Privacy Visibility Ledger */}
            <motion.div
              className="privacy-ledger-card spotlight-surface spotlight-light"
              initial={{ opacity: 0, y: 22 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
              onMouseMove={handleSpotlightMove}
            >
              <div className="ledger-header">
                <div className="ledger-title-wrap">
                  <IconShieldCheck size={18} className="ledger-icon" />
                  <span>SSG Admin Dashboard Visibility</span>
                </div>
                <span className={`ledger-mode-pill mode-${privacyMode}`}>
                  {activePrivacy.badge}
                </span>
              </div>

              <div className="ledger-rows">
                {activePrivacy.fields.map((field) => (
                  <motion.div
                    key={field.label}
                    layout
                    className={`ledger-row ${field.visible ? 'is-visible' : 'is-hidden'}`}
                  >
                    <div className="ledger-row-left">
                      <span className="ledger-field-name">{field.label}</span>
                      <span className="ledger-field-status">{field.status}</span>
                    </div>
                    <span className={`visibility-pill ${field.visible ? 'visible' : 'hidden'}`}>
                      {field.visible ? (
                        <>
                          <IconEye size={13} />
                          <span>Visible</span>
                        </>
                      ) : (
                        <>
                          <IconEyeOff size={13} />
                          <span>Hidden</span>
                        </>
                      )}
                    </span>
                  </motion.div>
                ))}
              </div>

              <div className="ledger-footer">
                <IconLock size={14} />
                <span>
                  Google Sign-In only bookmarks your tracking codes in <strong>My Saved Reports</strong> — it never exposes anonymous authors.
                </span>
              </div>
            </motion.div>
          </div>
        </section>

        {/* =======================================================
            SECTION 6: Closing Editorial CTA Band
        ======================================================= */}
        <section className="landing-section section-final-cta">
          <div className="landing-container">
            <motion.div
              className="final-cta-card spotlight-surface"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.65, ease: EASE_EDITORIAL }}
              onMouseMove={handleSpotlightMove}
            >
              <span className="cta-eyebrow">CTU Daanbantayan · Speak Ideas. Spark Change.</span>
              <h2>
                Ready to make campus <em className="serif-accent">better?</em>
              </h2>
              <p>
                Send a suggestion or report a campus concern in under a minute —
                anonymous or identified, directly to the SSG Feedback &amp; Suggestions Committee.
              </p>
              <div className="final-cta-buttons">
                <button
                  type="button"
                  className="btn-cta-light magnetic-cta"
                  onClick={() => goToSubmit()}
                  onMouseMove={handleMagneticMove}
                  onMouseLeave={handleMagneticLeave}
                >
                  <span>Submit Suggestion</span>
                  <IconArrowRight size={17} />
                </button>
              </div>
            </motion.div>
          </div>
        </section>
      </main>

      {/* Institutional Footer */}
      <footer className="landing-footer">
        <div className="landing-container footer-grid">
          <div className="footer-brand-col">
            <div className="footer-brand-row">
              <img src="/ctu_logo.jpg" alt="CTU Logo" className="footer-emblem" />
              <img src="/ssg-logo.png" alt="SSG Logo" className="footer-emblem ssg" />
              <div>
                <strong>SSG InnoVoice</strong>
                <span>Speak Ideas. Spark Change.</span>
              </div>
            </div>
            <p className="footer-desc">
              Official student suggestion, campus issue reporting, and transparency platform
              of CTU Daanbantayan Campus. Authored by Hon. Marco C. Montellano and co-authored
              by Hon. Leslie Jane Dela Peña.
            </p>
            <blockquote className="footer-creed-quote">
              <p className="footer-motto">
                <em>{SSG_CREED.motto.latinFull}</em> — {SSG_CREED.motto.translation}
              </p>
              <p className="footer-tagline">{SSG_CREED.tagline.full}</p>
            </blockquote>
          </div>

          <div className="footer-links-col">
            <h4>Explore</h4>
            <button type="button" onClick={() => scrollToSection('committees')}>
              Committees
            </button>
            <button type="button" onClick={() => scrollToSection('how-it-works')}>
              How It Works
            </button>
            <button type="button" onClick={() => scrollToSection('campus-life')}>
              SSG Life
            </button>
            <button type="button" onClick={() => scrollToSection('privacy')}>
              Privacy Guarantee
            </button>
            <button type="button" onClick={() => goToSubmit()}>
              Submit Suggestion
            </button>
          </div>

          <div className="footer-links-col footer-contact-col">
            <h4>Contact SSG</h4>
            <a
              href={SSG_CONTACTS.facebookUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-contact-link"
            >
              <IconBrandFacebook size={15} className="contact-icon" />
              <span>{SSG_CONTACTS.facebookHandle}</span>
            </a>
            <a
              href={SSG_CONTACTS.instagramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="footer-contact-link"
            >
              <IconBrandInstagram size={15} className="contact-icon" />
              <span>@{SSG_CONTACTS.instagramHandle}</span>
            </a>
            <a
              href={`mailto:${SSG_CONTACTS.email}`}
              className="footer-contact-link"
            >
              <IconMail size={15} className="contact-icon" />
              <span>{SSG_CONTACTS.email}</span>
            </a>
            <a
              href={`tel:${SSG_CONTACTS.phone}`}
              className="footer-contact-link"
            >
              <IconPhone size={15} className="contact-icon" />
              <span>{SSG_CONTACTS.phone}</span>
            </a>
          </div>
        </div>

        <div className="landing-container footer-bottom">
          <span>
            Supreme Student Government · Cebu Technological University – Daanbantayan Campus
          </span>
          <span className="footer-mono">SSG Resolution No. 031 · S. 2025–2026</span>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
