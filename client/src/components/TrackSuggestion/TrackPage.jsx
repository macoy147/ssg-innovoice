import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { IconArrowLeft, IconPlus } from '@tabler/icons-react';
import TrackSuggestion from './TrackSuggestion';
import './TrackSuggestion.scss';

const TrackPage = () => {
  const { code } = useParams();
  const navigate = useNavigate();

  const handleTrackCode = (nextCode) => {
    const cleaned = String(nextCode || '').replace(/^#/, '').trim().toUpperCase();
    if (cleaned && cleaned !== String(code || '').toUpperCase()) {
      navigate(`/track/${encodeURIComponent(cleaned)}`, { replace: true });
    }
  };

  return (
    <div className="track-page-shell">
      <header className="track-page-topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="topbar-brand-btn"
            onClick={() => navigate('/')}
            title="Back to SSG InnoVoice Home"
          >
            <div className="topbar-logos">
              <img src="/ctu_logo.jpg" alt="CTU" />
              <img src="/ssg-logo.png" alt="SSG" className="ssg" />
            </div>
            <div className="topbar-brand-text">
              <span className="brand-name">SSG InnoVoice</span>
              <span className="brand-sub">Direct Tracker</span>
            </div>
          </button>

          <div className="topbar-actions">
            <button
              type="button"
              className="topbar-ghost-btn"
              onClick={() => navigate('/')}
            >
              <IconArrowLeft size={15} />
              <span>Home</span>
            </button>
            <button
              type="button"
              className="topbar-primary-btn"
              onClick={() => navigate('/submit')}
            >
              <IconPlus size={15} />
              <span>Submit Idea</span>
            </button>
          </div>
        </div>
      </header>

      <main className="track-page-main">
        <TrackSuggestion
          mode="page"
          isOpen
          initialCode={code || ''}
          onTrackCode={handleTrackCode}
        />
      </main>
    </div>
  );
};

export default TrackPage;
