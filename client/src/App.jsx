import { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { IconDeviceMobile, IconShare, IconX } from '@tabler/icons-react';
import LoadingScreen from './components/LoadingScreen/LoadingScreen';
import LandingPage from './components/LandingPage/LandingPage';
import { resetBodyScrollLock } from './utils/scrollLock';
import './styles/global.scss';

// Route-level code splitting so students don't download Admin Panel code on landing/submit
const SuggestionForm = lazy(() => import('./components/SuggestionForm/SuggestionForm'));
const TrackPage = lazy(() => import('./components/TrackSuggestion/TrackPage'));
const AdminPanel = lazy(() => import('./components/AdminPanel/AdminPanel'));
const NotFound = lazy(() => import('./components/NotFound/NotFound'));

const RouteFallback = () => (
  <div
    style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#0b1120',
      color: '#94a3b8',
      fontSize: '0.9rem',
      fontWeight: 500
    }}
  >
    Loading...
  </div>
);

const PAGE_EASE = [0.22, 1, 0.36, 1];

const AnimatedRoutes = () => {
  const location = useLocation();

  useEffect(() => {
    resetBodyScrollLock();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <motion.div
      key={location.pathname}
      className="route-transition-shell"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.28, ease: PAGE_EASE }}
    >
      <Suspense fallback={<RouteFallback />}>
        <Routes location={location}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/submit" element={<SuggestionForm />} />
          <Route path="/portal" element={<SuggestionForm />} />
          <Route path="/track" element={<TrackPage />} />
          <Route path="/track/:code" element={<TrackPage />} />
          <Route path="/admin" element={<AdminPanel />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </motion.div>
  );
};

// PWA Install Prompt Component
const InstallPrompt = ({ onClose }) => {
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showPrompt, setShowPrompt] = useState(false);

  useEffect(() => {
    // Check if already installed or dismissed
    const dismissed = localStorage.getItem('pwa-install-dismissed');
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;

    if (dismissed || isStandalone) {
      return;
    }

    const handler = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowPrompt(true);
    };

    window.addEventListener('beforeinstallprompt', handler);

    // For iOS - show custom prompt after delay
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    if (isIOS && !isStandalone) {
      setTimeout(() => setShowPrompt(true), 3000);
    }

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowPrompt(false);
      }
      setDeferredPrompt(null);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    localStorage.setItem('pwa-install-dismissed', 'true');
  };

  if (!showPrompt) return null;

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);

  return (
    <div className="pwa-install-prompt">
      <div className="pwa-install-content">
        <div className="pwa-install-icon">
          <IconDeviceMobile size={24} color="#fca5a5" />
        </div>
        <div className="pwa-install-text">
          <strong>Install SSG InnoVoice</strong>
          {isIOS ? (
            <p>Tap <IconShare size={14} style={{ display: 'inline', verticalAlign: 'text-bottom' }} /> then "Add to Home Screen"</p>
          ) : (
            <p>Add to your home screen for instant 24/7 access</p>
          )}
        </div>
        <div className="pwa-install-actions">
          {!isIOS && (
            <button className="pwa-install-btn" onClick={handleInstall}>
              Install App
            </button>
          )}
          <button className="pwa-dismiss-btn" onClick={handleDismiss} aria-label="Close">
            <IconX size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

const SPLASH_SESSION_KEY = 'innovoice_splash_seen';

function App() {
  const [isLoading, setIsLoading] = useState(() => {
    try {
      return sessionStorage.getItem(SPLASH_SESSION_KEY) !== '1';
    } catch {
      return true;
    }
  });

  const handleLoadComplete = () => {
    try {
      sessionStorage.setItem(SPLASH_SESSION_KEY, '1');
    } catch {
      // Ignore storage failures in restricted contexts
    }
    setIsLoading(false);
  };

  return (
    <Router>
      {isLoading ? (
        <LoadingScreen onLoadComplete={handleLoadComplete} />
      ) : (
        <>
          <InstallPrompt />
          <AnimatedRoutes />
        </>
      )}
    </Router>
  );
}

export default App;
