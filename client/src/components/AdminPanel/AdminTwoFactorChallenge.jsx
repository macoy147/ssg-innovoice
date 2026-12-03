import { useState, useEffect, useRef } from 'react';
import {
  IconShieldLock,
  IconQrcode,
  IconMail,
  IconKey,
  IconRefresh,
  IconArrowLeft,
  IconLogout,
  IconCheck
} from '@tabler/icons-react';
import API_URL from '../../config/api';
import './AdminSettings.scss';

const ADMIN_2FA_SESSION_KEY = 'innovoice_admin_2fa_token';
const ADMIN_TRUST_DEVICE_KEY = 'innovoice_admin_trust_token';

function AdminTwoFactorChallenge({
  adminInfo,
  method = 'totp',
  emailMasked = '',
  adminFetch,
  onVerified,
  onSignOut,
  onBackHome
}) {
  const [code, setCode] = useState('');
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [trustDevice, setTrustDevice] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [sendingOtp, setSendingOtp] = useState(false);
  const [otpSent, setOtpSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState('');
  const [infoMessage, setInfoMessage] = useState('');
  const autoSentRef = useRef(false);

  const handleSendOtp = async () => {
    setSendingOtp(true);
    setError('');
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose: 'login' })
      });
      const data = await res.json();
      if (data.success) {
        setOtpSent(true);
        setCooldown(data.data?.cooldownSeconds || 45);
        setInfoMessage(data.message || `6-digit code sent to ${emailMasked || adminInfo?.email}`);
      } else {
        if (data.waitSeconds) setCooldown(data.waitSeconds);
        setError(data.message || 'Could not send Gmail verification code.');
      }
    } catch {
      setError('Network error sending verification code.');
    } finally {
      setSendingOtp(false);
    }
  };

  // Auto-send initial Gmail OTP when challenge opens for email_otp officers
  useEffect(() => {
    if (method === 'email_otp' && !autoSentRef.current) {
      autoSentRef.current = true;
      handleSendOtp();
    }
  }, [method]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError(useBackupCode ? 'Enter your 8-character backup code.' : 'Enter the 6-digit verification code.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: trimmed,
          trustDevice
        })
      });
      const data = await res.json();
      if (data.success && data.data?.twoFactorToken) {
        sessionStorage.setItem(ADMIN_2FA_SESSION_KEY, data.data.twoFactorToken);
        if (data.data.trustedDeviceToken) {
          localStorage.setItem(ADMIN_TRUST_DEVICE_KEY, data.data.trustedDeviceToken);
        }
        onVerified(data.message || 'Two-factor verification successful');
      } else {
        setError(data.message || 'Invalid verification code. Please try again.');
      }
    } catch {
      setError('Verification request failed. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="admin-page">
      <div className="admin-login-page">
        <div className="login-card twofa-challenge-card">
          <button type="button" className="back-home-btn" onClick={onBackHome}>
            <IconArrowLeft size={16} />
            <span>Back to Student View</span>
          </button>

          <div className="twofa-challenge-header">
            <div className="twofa-shield-badge">
              {useBackupCode ? (
                <IconKey size={30} />
              ) : method === 'email_otp' ? (
                <IconMail size={30} />
              ) : (
                <IconQrcode size={30} />
              )}
            </div>
            <h2>Two-Factor Verification</h2>
            <p className="twofa-subtitle">
              {useBackupCode
                ? 'Enter one of your single-use 8-character recovery backup codes.'
                : method === 'email_otp'
                ? `Enter the 6-digit code sent to ${emailMasked || adminInfo?.email || 'your officer Gmail'}.`
                : 'Open Google Authenticator and enter the 6-digit code for SSG InnoVoice.'}
            </p>
            {(adminInfo?.email || emailMasked) && (
              <div className="twofa-account-chip">
                <IconShieldLock size={14} />
                <span>{adminInfo?.label || 'SSG Officer'} · {emailMasked || adminInfo?.email}</span>
              </div>
            )}
          </div>

          {infoMessage && !error && !useBackupCode && (
            <div className="twofa-info-msg">
              <IconCheck size={15} />
              <span>{infoMessage}</span>
            </div>
          )}

          <form className="twofa-challenge-form" onSubmit={handleSubmit}>
            <label className="twofa-input-label" htmlFor="admin-2fa-code">
              {useBackupCode ? 'Recovery Backup Code' : '6-Digit Verification Code'}
            </label>
            <input
              id="admin-2fa-code"
              type="text"
              inputMode={useBackupCode ? 'text' : 'numeric'}
              maxLength={useBackupCode ? 10 : 7}
              className="twofa-challenge-input"
              placeholder={useBackupCode ? 'XXXX-XXXX' : '000 000'}
              value={code}
              onChange={(e) => {
                const raw = e.target.value;
                setCode(useBackupCode ? raw.toUpperCase() : raw.replace(/[^0-9\s-]/g, ''));
              }}
              autoComplete="one-time-code"
              autoFocus
            />

            <label className="twofa-trust-checkbox">
              <input
                type="checkbox"
                checked={trustDevice}
                onChange={(e) => setTrustDevice(e.target.checked)}
              />
              <span>
                <strong>Trust this device for 7 days</strong>
                <small>Skip 2FA on this browser for a week (revocable anytime in Admin Settings).</small>
              </span>
            </label>

            {error && <div className="error-msg">{error}</div>}

            <button
              type="submit"
              className="twofa-submit-btn"
              disabled={submitting}
            >
              {submitting ? 'Verifying...' : 'Verify & Access Admin Panel'}
            </button>
          </form>

          <div className="twofa-challenge-links">
            {method === 'email_otp' && !useBackupCode && (
              <button
                type="button"
                className="twofa-link-btn"
                disabled={sendingOtp || cooldown > 0}
                onClick={handleSendOtp}
              >
                <IconRefresh size={14} />
                <span>
                  {sendingOtp
                    ? 'Sending code...'
                    : cooldown > 0
                    ? `Resend Gmail code (${cooldown}s)`
                    : otpSent
                    ? 'Resend Gmail code'
                    : 'Send Gmail code'}
                </span>
              </button>
            )}

            <button
              type="button"
              className="twofa-link-btn"
              onClick={() => {
                setUseBackupCode(!useBackupCode);
                setCode('');
                setError('');
              }}
            >
              <IconKey size={14} />
              <span>{useBackupCode ? 'Use 6-digit verification code instead' : 'Use a recovery backup code'}</span>
            </button>

            <button
              type="button"
              className="twofa-link-btn signout"
              onClick={onSignOut}
            >
              <IconLogout size={14} />
              <span>Switch Account / Sign Out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AdminTwoFactorChallenge;
