import { useState, useEffect, useCallback } from 'react';
import {
  IconSettings,
  IconVolume,
  IconVolumeOff,
  IconSun,
  IconMoon,
  IconShieldCheck,
  IconShieldLock,
  IconShieldOff,
  IconQrcode,
  IconMail,
  IconCopy,
  IconCheck,
  IconDownload,
  IconRefresh,
  IconDevices,
  IconTrash,
  IconKey,
  IconAlertTriangle,
  IconLock,
  IconPlayerPlay
} from '@tabler/icons-react';
import API_URL from '../../config/api';
import './AdminSettings.scss';

const ADMIN_2FA_SESSION_KEY = 'innovoice_admin_2fa_token';
const ADMIN_TRUST_DEVICE_KEY = 'innovoice_admin_trust_token';

function AdminSettings({
  adminInfo,
  soundEnabled,
  onToggleSound,
  onPlayTestChime,
  darkMode,
  onToggleDarkMode,
  adminFetch,
  showNotification,
  onTwoFactorStatusChange
}) {
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState(null);
  const [loadError, setLoadError] = useState('');

  // Setup wizard states
  const [setupMode, setSetupMode] = useState(null); // null | 'totp' | 'email_otp'
  const [totpSetupData, setTotpSetupData] = useState(null);
  const [totpCode, setTotpCode] = useState('');
  const [emailOtpSent, setEmailOtpSent] = useState(false);
  const [emailOtpCode, setEmailOtpCode] = useState('');
  const [emailCooldown, setEmailCooldown] = useState(0);
  const [busyAction, setBusyAction] = useState('');
  const [actionError, setActionError] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);

  // Backup codes modal/panel after enabling or regenerating
  const [revealedBackupCodes, setRevealedBackupCodes] = useState(null);
  const [copiedBackup, setCopiedBackup] = useState(false);

  // Manage existing 2FA actions (disable / regenerate backup codes)
  const [managePanel, setManagePanel] = useState(null); // null | 'disable' | 'regenerate'
  const [confirmCode, setConfirmCode] = useState('');
  const [manageOtpSent, setManageOtpSent] = useState(false);

  const fetchSettings = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await adminFetch(`${API_URL}/api/admin/settings`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      if (data.success && data.data) {
        setSettings(data.data);
        if (onTwoFactorStatusChange) {
          onTwoFactorStatusChange(Boolean(data.data.twoFactorEnabled), data.data.twoFactorMethod);
        }
      } else {
        setLoadError(data.message || 'Could not load security settings.');
      }
    } catch (err) {
      console.error('Error loading admin settings:', err);
      setLoadError('Unable to reach server settings. Preference toggles still work locally.');
    } finally {
      setLoading(false);
    }
  }, [adminFetch, onTwoFactorStatusChange]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  // Resend countdown timer
  useEffect(() => {
    if (emailCooldown <= 0) return;
    const timer = setInterval(() => {
      setEmailCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [emailCooldown]);

  const savePreferenceToServer = async (patch) => {
    try {
      await adminFetch(`${API_URL}/api/admin/settings/preferences`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
    } catch {
      // localStorage already updated immediately
    }
  };

  const handleSoundChange = () => {
    const next = !soundEnabled;
    onToggleSound(next);
    savePreferenceToServer({ soundEnabled: next });
    showNotification(next ? 'Live audio alerts enabled' : 'Live audio alerts muted');
  };

  const handleThemeChange = (nextDark) => {
    if (nextDark === darkMode) return;
    onToggleDarkMode(nextDark);
    savePreferenceToServer({ darkMode: nextDark });
    showNotification(nextDark ? 'Switched to Dark Mode' : 'Switched to Light Mode');
  };

  const handleStartTotpSetup = async () => {
    setBusyAction('totp_start');
    setActionError('');
    setTotpCode('');
    setManagePanel(null);
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/totp/setup`, { method: 'POST' });
      const data = await res.json();
      if (data.success && data.data) {
        setTotpSetupData(data.data);
        setSetupMode('totp');
      } else {
        setActionError(data.message || 'Failed to generate authenticator QR code.');
      }
    } catch {
      setActionError('Network error starting Google Authenticator setup.');
    } finally {
      setBusyAction('');
    }
  };

  const handleConfirmTotpSetup = async (e) => {
    e.preventDefault();
    const cleaned = totpCode.replace(/\s|-/g, '');
    if (cleaned.length !== 6) {
      setActionError('Enter the 6-digit code shown in Google Authenticator.');
      return;
    }
    setBusyAction('totp_verify');
    setActionError('');
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/totp/verify-setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned })
      });
      const data = await res.json();
      if (data.success) {
        if (data.data?.twoFactorToken) {
          sessionStorage.setItem(ADMIN_2FA_SESSION_KEY, data.data.twoFactorToken);
        }
        setRevealedBackupCodes(data.data?.backupCodes || []);
        setSetupMode(null);
        setTotpSetupData(null);
        setTotpCode('');
        showNotification('Google Authenticator 2FA is now active!');
        await fetchSettings();
      } else {
        setActionError(data.message || 'Verification failed. Double-check the 6-digit code.');
      }
    } catch {
      setActionError('Could not verify code. Please try again.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSendEmailSetupOtp = async () => {
    setBusyAction('email_send');
    setActionError('');
    setManagePanel(null);
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/email/send-setup-otp`, {
        method: 'POST'
      });
      const data = await res.json();
      if (data.success) {
        setSetupMode('email_otp');
        setEmailOtpSent(true);
        setEmailCooldown(data.data?.cooldownSeconds || 45);
        showNotification(data.message || 'Verification code sent to your Gmail');
      } else {
        if (data.waitSeconds) setEmailCooldown(data.waitSeconds);
        setActionError(data.message || 'Could not send Gmail verification code.');
      }
    } catch {
      setActionError('Network error sending Gmail verification code.');
    } finally {
      setBusyAction('');
    }
  };

  const handleConfirmEmailSetup = async (e) => {
    e.preventDefault();
    const cleaned = emailOtpCode.replace(/\s|-/g, '');
    if (cleaned.length !== 6) {
      setActionError('Enter the 6-digit code sent to your Gmail.');
      return;
    }
    setBusyAction('email_verify');
    setActionError('');
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/email/verify-setup`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: cleaned })
      });
      const data = await res.json();
      if (data.success) {
        if (data.data?.twoFactorToken) {
          sessionStorage.setItem(ADMIN_2FA_SESSION_KEY, data.data.twoFactorToken);
        }
        setRevealedBackupCodes(data.data?.backupCodes || []);
        setSetupMode(null);
        setEmailOtpSent(false);
        setEmailOtpCode('');
        showNotification('Gmail OTP 2FA is now active!');
        await fetchSettings();
      } else {
        setActionError(data.message || 'Invalid verification code.');
      }
    } catch {
      setActionError('Could not verify Gmail code.');
    } finally {
      setBusyAction('');
    }
  };

  const handleSendManageOtp = async (purpose) => {
    setBusyAction('manage_otp');
    setActionError('');
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/send-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purpose })
      });
      const data = await res.json();
      if (data.success) {
        setManageOtpSent(true);
        setEmailCooldown(data.data?.cooldownSeconds || 45);
        showNotification(data.message || 'Security code sent to your Gmail');
      } else {
        if (data.waitSeconds) setEmailCooldown(data.waitSeconds);
        setActionError(data.message || 'Failed to send code to Gmail.');
      }
    } catch {
      setActionError('Network error sending Gmail OTP.');
    } finally {
      setBusyAction('');
    }
  };

  const handleRegenerateBackupCodes = async (e) => {
    e.preventDefault();
    if (!confirmCode.trim()) {
      setActionError('Enter your current verification code to continue.');
      return;
    }
    setBusyAction('regen_backup');
    setActionError('');
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/backup-codes/regenerate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: confirmCode.trim() })
      });
      const data = await res.json();
      if (data.success) {
        setRevealedBackupCodes(data.data?.backupCodes || []);
        setManagePanel(null);
        setConfirmCode('');
        setManageOtpSent(false);
        showNotification('Generated 8 new recovery backup codes');
        await fetchSettings();
      } else {
        setActionError(data.message || 'Invalid verification code.');
      }
    } catch {
      setActionError('Failed to regenerate backup codes.');
    } finally {
      setBusyAction('');
    }
  };

  const handleDisable2fa = async (e) => {
    e.preventDefault();
    if (!confirmCode.trim()) {
      setActionError('Enter a valid 6-digit code or backup code to disable 2FA.');
      return;
    }
    setBusyAction('disable_2fa');
    setActionError('');
    try {
      const res = await adminFetch(`${API_URL}/api/admin/2fa/disable`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: confirmCode.trim() })
      });
      const data = await res.json();
      if (data.success) {
        sessionStorage.removeItem(ADMIN_2FA_SESSION_KEY);
        localStorage.removeItem(ADMIN_TRUST_DEVICE_KEY);
        setManagePanel(null);
        setConfirmCode('');
        setManageOtpSent(false);
        setRevealedBackupCodes(null);
        showNotification('Two-factor authentication disabled');
        await fetchSettings();
      } else {
        setActionError(data.message || 'Verification failed.');
      }
    } catch {
      setActionError('Could not disable 2FA.');
    } finally {
      setBusyAction('');
    }
  };

  const handleRevokeDevice = async (deviceId = null) => {
    setBusyAction(deviceId ? `revoke_${deviceId}` : 'revoke_all');
    try {
      const url = deviceId
        ? `${API_URL}/api/admin/2fa/trusted-devices/${deviceId}`
        : `${API_URL}/api/admin/2fa/trusted-devices`;
      const res = await adminFetch(url, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        if (!deviceId) {
          localStorage.removeItem(ADMIN_TRUST_DEVICE_KEY);
        } else {
          const target = settings?.trustedDevices?.find((d) => d.id === deviceId);
          if (target?.isCurrent) {
            localStorage.removeItem(ADMIN_TRUST_DEVICE_KEY);
          }
        }
        showNotification(data.message || 'Trusted device revoked');
        await fetchSettings();
      } else {
        showNotification(data.message || 'Failed to revoke device', 'error');
      }
    } catch {
      showNotification('Network error revoking trusted device', 'error');
    } finally {
      setBusyAction('');
    }
  };

  const copyManualKey = async () => {
    if (!totpSetupData?.rawKey) return;
    try {
      await navigator.clipboard.writeText(totpSetupData.rawKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      showNotification('Could not copy key', 'error');
    }
  };

  const copyBackupCodes = async () => {
    if (!revealedBackupCodes?.length) return;
    try {
      await navigator.clipboard.writeText(revealedBackupCodes.join('\n'));
      setCopiedBackup(true);
      showNotification('Recovery backup codes copied to clipboard');
      setTimeout(() => setCopiedBackup(false), 2000);
    } catch {
      showNotification('Failed to copy backup codes', 'error');
    }
  };

  const downloadBackupCodes = () => {
    if (!revealedBackupCodes?.length) return;
    const text = [
      'SSG InnoVoice — Admin 2FA Recovery Backup Codes',
      `Officer Account: ${adminInfo?.email || settings?.email || 'SSG Officer'}`,
      `Generated: ${new Date().toLocaleString()}`,
      '',
      'Each code below can be used ONCE if you lose access to your authenticator or Gmail:',
      '',
      ...revealedBackupCodes.map((c, idx) => `${idx + 1}. ${c}`),
      '',
      'Store this file in a safe place.'
    ].join('\n');

    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'innovoice-admin-2fa-backup-codes.txt';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const formatShortDate = (dateStr) => {
    if (!dateStr) return '—';
    return new Date(dateStr).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  };

  const is2faEnabled = Boolean(settings?.twoFactorEnabled);
  const activeMethod = settings?.twoFactorMethod;
  const smtpReady = Boolean(settings?.smtpReady);

  return (
    <div className="admin-settings-view">
      {/* Header */}
      <div className="settings-page-header">
        <div className="settings-header-text">
          <div className="settings-kicker">
            <IconSettings size={14} />
            <span>Officer Preferences & Security</span>
          </div>
          <h2>Admin Settings</h2>
          <p>Configure notification sounds, appearance theme, and two-factor authentication for your SSG officer account.</p>
        </div>
        <div className={`settings-security-pill ${is2faEnabled ? 'enabled' : 'off'}`}>
          {is2faEnabled ? <IconShieldCheck size={16} /> : <IconShieldLock size={16} />}
          <span>
            {is2faEnabled
              ? `2FA Active (${activeMethod === 'totp' ? 'Google Authenticator' : 'Gmail OTP'})`
              : '2FA Not Configured'}
          </span>
        </div>
      </div>

      {/* Section 1: Workspace Preferences */}
      <section className="settings-section">
        <div className="settings-section-head">
          <h3>Workspace Preferences</h3>
          <p>Stored automatically for this browser and synced with your officer profile.</p>
        </div>

        <div className="preferences-grid">
          {/* Sound Alerts Card */}
          <div className="pref-card">
            <div className="pref-card-top">
              <div className={`pref-icon ${soundEnabled ? 'active' : ''}`}>
                {soundEnabled ? <IconVolume size={20} /> : <IconVolumeOff size={20} />}
              </div>
              <div className="pref-copy">
                <h4>Live Audio Alerts</h4>
                <p>Play a subtle two-tone chime whenever a new student suggestion arrives in real time.</p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                aria-label="Toggle live audio alerts"
                className={`settings-switch ${soundEnabled ? 'on' : ''}`}
                onClick={handleSoundChange}
              >
                <span className="switch-thumb" />
              </button>
            </div>
            <div className="pref-card-footer">
              <span className="pref-status-text">
                Status: <strong>{soundEnabled ? 'Sound On' : 'Muted'}</strong>
              </span>
              <button
                type="button"
                className="pref-secondary-btn"
                onClick={onPlayTestChime}
              >
                <IconPlayerPlay size={14} />
                <span>Test Chime</span>
              </button>
            </div>
          </div>

          {/* Appearance / Dark Mode Card */}
          <div className="pref-card">
            <div className="pref-card-top">
              <div className={`pref-icon ${darkMode ? 'active' : ''}`}>
                {darkMode ? <IconMoon size={20} /> : <IconSun size={20} />}
              </div>
              <div className="pref-copy">
                <h4>Appearance Theme</h4>
                <p>Choose between crisp institutional Light Mode and low-glare Dark Mode across the admin workspace.</p>
              </div>
            </div>
            <div className="theme-segmented" role="radiogroup" aria-label="Admin panel theme">
              <button
                type="button"
                role="radio"
                aria-checked={!darkMode}
                className={`theme-option ${!darkMode ? 'active' : ''}`}
                onClick={() => handleThemeChange(false)}
              >
                <IconSun size={16} />
                <span>Light Mode</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={darkMode}
                className={`theme-option ${darkMode ? 'active' : ''}`}
                onClick={() => handleThemeChange(true)}
              >
                <IconMoon size={16} />
                <span>Dark Mode</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Two-Factor Authentication */}
      <section className="settings-section">
        <div className="settings-section-head">
          <h3>Two-Factor Authentication (2FA)</h3>
          <p>
            Add a second verification step when accessing the Admin Panel with{' '}
            <strong>{adminInfo?.email || settings?.email || 'your officer Gmail'}</strong>.
            You can optionally trust a device for 7 days during sign-in.
          </p>
        </div>

        {loadError && (
          <div className="settings-banner warning">
            <IconAlertTriangle size={18} />
            <span>{loadError}</span>
          </div>
        )}

        {actionError && (
          <div className="settings-banner error">
            <IconAlertTriangle size={18} />
            <span>{actionError}</span>
          </div>
        )}

        {/* Newly Generated Recovery Backup Codes Banner */}
        {revealedBackupCodes && revealedBackupCodes.length > 0 && (
          <div className="backup-codes-reveal-card">
            <div className="backup-reveal-head">
              <div className="backup-reveal-title">
                <IconKey size={20} />
                <div>
                  <h4>Save Your Recovery Backup Codes</h4>
                  <p>
                    Each code can be used <strong>once</strong> to sign in if you lose your phone or cannot receive Gmail OTPs. These codes will not be shown again.
                  </p>
                </div>
              </div>
              <div className="backup-reveal-actions">
                <button type="button" className="btn-outline-sm" onClick={copyBackupCodes}>
                  {copiedBackup ? <IconCheck size={15} /> : <IconCopy size={15} />}
                  <span>{copiedBackup ? 'Copied' : 'Copy All'}</span>
                </button>
                <button type="button" className="btn-primary-sm" onClick={downloadBackupCodes}>
                  <IconDownload size={15} />
                  <span>Download .txt</span>
                </button>
              </div>
            </div>
            <div className="backup-codes-grid">
              {revealedBackupCodes.map((code) => (
                <code key={code} className="backup-code-chip">{code}</code>
              ))}
            </div>
            <div className="backup-reveal-foot">
              <button
                type="button"
                className="btn-text-dismiss"
                onClick={() => setRevealedBackupCodes(null)}
              >
                I have saved these codes safely — Hide
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <div className="settings-loading-card">
            <div className="settings-spinner" />
            <span>Loading two-factor security configuration...</span>
          </div>
        ) : (
          <>
            {/* Active 2FA Overview Card */}
            {is2faEnabled && (
              <div className="active-2fa-card">
                <div className="active-2fa-info">
                  <div className="active-2fa-icon">
                    {activeMethod === 'totp' ? <IconQrcode size={24} /> : <IconMail size={24} />}
                  </div>
                  <div className="active-2fa-meta">
                    <div className="active-2fa-title-row">
                      <h4>
                        {activeMethod === 'totp'
                          ? 'Google Authenticator (TOTP App)'
                          : 'Gmail Email OTP'}
                      </h4>
                      <span className="status-badge-active">Enabled</span>
                    </div>
                    <p>
                      {activeMethod === 'totp'
                        ? '6-digit rotating codes from Google Authenticator, Authy, or any TOTP app.'
                        : `6-digit one-time codes delivered to ${settings?.emailMasked || adminInfo?.email}.`}
                    </p>
                    <div className="active-2fa-stats">
                      <span>Enabled: <strong>{formatShortDate(settings?.enabledAt)}</strong></span>
                      <span>·</span>
                      <span>Backup codes left: <strong>{settings?.backupCodesRemaining ?? 0} / 8</strong></span>
                      <span>·</span>
                      <span>Trusted devices: <strong>{settings?.trustedDevicesCount ?? 0}</strong></span>
                    </div>
                  </div>
                </div>

                <div className="active-2fa-controls">
                  <button
                    type="button"
                    className="btn-outline-sm"
                    onClick={() => {
                      setActionError('');
                      setConfirmCode('');
                      setManageOtpSent(false);
                      setSetupMode(null);
                      setManagePanel(managePanel === 'regenerate' ? null : 'regenerate');
                    }}
                  >
                    <IconKey size={15} />
                    <span>New Backup Codes</span>
                  </button>
                  <button
                    type="button"
                    className="btn-danger-outline-sm"
                    onClick={() => {
                      setActionError('');
                      setConfirmCode('');
                      setManageOtpSent(false);
                      setSetupMode(null);
                      setManagePanel(managePanel === 'disable' ? null : 'disable');
                    }}
                  >
                    <IconShieldOff size={15} />
                    <span>Disable 2FA</span>
                  </button>
                </div>
              </div>
            )}

            {/* Inline Verification Form for Regenerating Backup Codes or Disabling 2FA */}
            {is2faEnabled && managePanel && (
              <form
                className={`manage-2fa-form ${managePanel === 'disable' ? 'danger' : ''}`}
                onSubmit={managePanel === 'disable' ? handleDisable2fa : handleRegenerateBackupCodes}
              >
                <div className="manage-form-head">
                  <h4>
                    {managePanel === 'disable'
                      ? 'Confirm Disabling Two-Factor Authentication'
                      : 'Generate Fresh Recovery Backup Codes'}
                  </h4>
                  <p>
                    {managePanel === 'disable'
                      ? 'This will remove 2FA protection and revoke all trusted devices. Enter a verification code to confirm.'
                      : 'Your previous backup codes will immediately stop working. Verify your identity to continue.'}
                  </p>
                </div>

                {activeMethod === 'email_otp' && (
                  <div className="manage-otp-trigger">
                    <button
                      type="button"
                      className="btn-outline-sm"
                      disabled={busyAction === 'manage_otp' || emailCooldown > 0}
                      onClick={() => handleSendManageOtp(managePanel === 'disable' ? 'disable' : 'regenerate')}
                    >
                      <IconMail size={15} />
                      <span>
                        {busyAction === 'manage_otp'
                          ? 'Sending...'
                          : emailCooldown > 0
                          ? `Resend in ${emailCooldown}s`
                          : manageOtpSent
                          ? 'Resend Gmail Code'
                          : 'Send Confirmation Code to Gmail'}
                      </span>
                    </button>
                  </div>
                )}

                <div className="manage-form-row">
                  <input
                    type="text"
                    className="otp-code-input"
                    placeholder={activeMethod === 'totp' ? '6-digit code or XXXX-XXXX backup' : '6-digit Gmail OTP or backup code'}
                    value={confirmCode}
                    onChange={(e) => setConfirmCode(e.target.value)}
                    autoComplete="one-time-code"
                  />
                  <button
                    type="submit"
                    className={managePanel === 'disable' ? 'btn-danger-solid' : 'btn-primary-sm'}
                    disabled={Boolean(busyAction)}
                  >
                    {busyAction
                      ? 'Verifying...'
                      : managePanel === 'disable'
                      ? 'Confirm Disable'
                      : 'Generate 8 Codes'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => {
                      setManagePanel(null);
                      setConfirmCode('');
                      setActionError('');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {/* 2FA Method Selection Cards (Enable or Switch Method) */}
            <div className="twofa-methods-grid">
              {/* Method 1: Google Authenticator (TOTP) */}
              <div className={`method-card ${activeMethod === 'totp' && is2faEnabled ? 'is-active' : ''}`}>
                <div className="method-card-head">
                  <div className="method-icon totp">
                    <IconQrcode size={22} />
                  </div>
                  <div className="method-badges">
                    <span className="method-tag recommended">Recommended</span>
                    {activeMethod === 'totp' && is2faEnabled && (
                      <span className="method-tag active">Active</span>
                    )}
                  </div>
                </div>
                <h4>Google Authenticator</h4>
                <p>
                  Scan a QR code with Google Authenticator, Authy, or Microsoft Authenticator. Works offline immediately with zero email configuration.
                </p>
                <div className="method-card-footer">
                  <button
                    type="button"
                    className={activeMethod === 'totp' && is2faEnabled ? 'btn-outline-sm' : 'btn-primary-sm'}
                    disabled={busyAction === 'totp_start'}
                    onClick={handleStartTotpSetup}
                  >
                    <IconQrcode size={15} />
                    <span>
                      {busyAction === 'totp_start'
                        ? 'Generating QR...'
                        : activeMethod === 'totp' && is2faEnabled
                        ? 'Reconfigure Authenticator'
                        : is2faEnabled
                        ? 'Switch to Authenticator'
                        : 'Set Up Google Authenticator'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Method 2: Gmail Email OTP */}
              <div className={`method-card ${activeMethod === 'email_otp' && is2faEnabled ? 'is-active' : ''}`}>
                <div className="method-card-head">
                  <div className="method-icon email">
                    <IconMail size={22} />
                  </div>
                  <div className="method-badges">
                    <span className={`method-tag ${smtpReady ? 'ready' : 'pending'}`}>
                      {smtpReady ? 'SMTP Ready' : 'SMTP Setup Needed'}
                    </span>
                    {activeMethod === 'email_otp' && is2faEnabled && (
                      <span className="method-tag active">Active</span>
                    )}
                  </div>
                </div>
                <h4>Gmail Email OTP</h4>
                <p>
                  Receive a fresh 6-digit verification code directly at{' '}
                  <strong>{settings?.emailMasked || adminInfo?.email || 'your officer Gmail'}</strong> whenever you sign in from a new browser.
                </p>

                {!smtpReady && (
                  <div className="smtp-guide-box">
                    <strong>Enable Gmail OTP on your server:</strong>
                    <ol>
                      <li>Turn on Google 2-Step Verification and create an <strong>App Password</strong> in Google Account Security.</li>
                      <li>Add <code>SMTP_USER</code> and <code>SMTP_PASS</code> to <code>server/.env</code>.</li>
                      <li>Restart the backend server, then click below.</li>
                    </ol>
                  </div>
                )}

                <div className="method-card-footer">
                  <button
                    type="button"
                    className={activeMethod === 'email_otp' && is2faEnabled ? 'btn-outline-sm' : 'btn-primary-sm'}
                    disabled={!smtpReady || busyAction === 'email_send' || emailCooldown > 0}
                    onClick={handleSendEmailSetupOtp}
                  >
                    <IconMail size={15} />
                    <span>
                      {busyAction === 'email_send'
                        ? 'Sending Code...'
                        : emailCooldown > 0 && setupMode === 'email_otp'
                        ? `Wait ${emailCooldown}s`
                        : activeMethod === 'email_otp' && is2faEnabled
                        ? 'Re-verify Gmail OTP'
                        : is2faEnabled
                        ? 'Switch to Gmail OTP'
                        : 'Set Up Gmail OTP'}
                    </span>
                  </button>
                </div>
              </div>
            </div>

            {/* Inline Google Authenticator QR Setup Wizard */}
            {setupMode === 'totp' && totpSetupData && (
              <div className="setup-wizard-card">
                <div className="wizard-header">
                  <div>
                    <h4>Set Up Google Authenticator</h4>
                    <p>Scan the QR code below with Google Authenticator (or enter the key manually), then enter the 6-digit code to activate.</p>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => {
                      setSetupMode(null);
                      setTotpSetupData(null);
                      setTotpCode('');
                      setActionError('');
                    }}
                  >
                    Cancel
                  </button>
                </div>

                <div className="totp-wizard-body">
                  <div className="qr-frame">
                    <img src={totpSetupData.qrDataUrl} alt="Google Authenticator QR Code" />
                  </div>

                  <div className="totp-instructions">
                    <div className="wizard-step">
                      <span className="step-num">1</span>
                      <div>
                        <strong>Scan with Google Authenticator</strong>
                        <p>Open the app on your phone, tap <strong>+</strong> → <em>Scan a QR code</em>.</p>
                      </div>
                    </div>

                    <div className="wizard-step">
                      <span className="step-num">2</span>
                      <div className="manual-key-block">
                        <strong>Or enter this setup key manually</strong>
                        <div className="manual-key-row">
                          <code>{totpSetupData.manualKey}</code>
                          <button type="button" className="btn-copy-key" onClick={copyManualKey}>
                            {copiedKey ? <IconCheck size={14} /> : <IconCopy size={14} />}
                            <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <form className="wizard-step verify-step" onSubmit={handleConfirmTotpSetup}>
                      <span className="step-num">3</span>
                      <div className="verify-step-body">
                        <strong>Enter the 6-digit verification code</strong>
                        <div className="verify-input-row">
                          <input
                            type="text"
                            inputMode="numeric"
                            maxLength={7}
                            className="otp-code-input"
                            placeholder="000 000"
                            value={totpCode}
                            onChange={(e) => setTotpCode(e.target.value.replace(/[^0-9\s-]/g, ''))}
                            autoComplete="one-time-code"
                            autoFocus
                          />
                          <button
                            type="submit"
                            className="btn-primary-sm"
                            disabled={busyAction === 'totp_verify'}
                          >
                            <IconShieldCheck size={16} />
                            <span>{busyAction === 'totp_verify' ? 'Verifying...' : 'Verify & Enable 2FA'}</span>
                          </button>
                        </div>
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            )}

            {/* Inline Gmail OTP Setup Wizard */}
            {setupMode === 'email_otp' && emailOtpSent && (
              <form className="setup-wizard-card" onSubmit={handleConfirmEmailSetup}>
                <div className="wizard-header">
                  <div>
                    <h4>Verify Your Gmail Inbox</h4>
                    <p>
                      We sent a 6-digit verification code to{' '}
                      <strong>{settings?.emailMasked || adminInfo?.email}</strong>. Enter it below within 10 minutes.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost-sm"
                    onClick={() => {
                      setSetupMode(null);
                      setEmailOtpSent(false);
                      setEmailOtpCode('');
                      setActionError('');
                    }}
                  >
                    Cancel
                  </button>
                </div>

                <div className="email-wizard-row">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={7}
                    className="otp-code-input"
                    placeholder="000 000"
                    value={emailOtpCode}
                    onChange={(e) => setEmailOtpCode(e.target.value.replace(/[^0-9\s-]/g, ''))}
                    autoComplete="one-time-code"
                    autoFocus
                  />
                  <button
                    type="submit"
                    className="btn-primary-sm"
                    disabled={busyAction === 'email_verify'}
                  >
                    <IconShieldCheck size={16} />
                    <span>{busyAction === 'email_verify' ? 'Verifying...' : 'Verify & Enable Gmail 2FA'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn-outline-sm"
                    disabled={emailCooldown > 0 || busyAction === 'email_send'}
                    onClick={handleSendEmailSetupOtp}
                  >
                    <IconRefresh size={15} />
                    <span>{emailCooldown > 0 ? `Resend in ${emailCooldown}s` : 'Resend Code'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Trusted Devices Section (Shown when 2FA is active) */}
            {is2faEnabled && (
              <div className="trusted-devices-card">
                <div className="trusted-head">
                  <div className="trusted-title-group">
                    <IconDevices size={20} />
                    <div>
                      <h4>Trusted Devices (7-Day Sessions)</h4>
                      <p>Browsers where you chose "Trust this device for 7 days" skip 2FA until expiration or revocation.</p>
                    </div>
                  </div>
                  {(settings?.trustedDevices?.length || 0) > 0 && (
                    <button
                      type="button"
                      className="btn-danger-outline-sm"
                      disabled={busyAction === 'revoke_all'}
                      onClick={() => handleRevokeDevice(null)}
                    >
                      <IconLock size={14} />
                      <span>{busyAction === 'revoke_all' ? 'Revoking...' : 'Revoke All Devices'}</span>
                    </button>
                  )}
                </div>

                {(settings?.trustedDevices?.length || 0) === 0 ? (
                  <div className="trusted-empty">
                    No trusted devices yet. Every new browser session will ask for your 2FA code.
                  </div>
                ) : (
                  <div className="trusted-list">
                    {settings.trustedDevices.map((device) => (
                      <div key={device.id} className="trusted-row">
                        <div className="trusted-row-info">
                          <span className="trusted-device-name">
                            {device.label}
                            {device.isCurrent && <span className="current-device-pill">This device</span>}
                          </span>
                          <span className="trusted-device-meta">
                            Trusted on {formatShortDate(device.createdAt)} · Expires {formatShortDate(device.expiresAt)}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="btn-revoke-item"
                          disabled={busyAction === `revoke_${device.id}`}
                          onClick={() => handleRevokeDevice(device.id)}
                          title="Revoke trust for this browser"
                        >
                          <IconTrash size={15} />
                          <span>Revoke</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export default AdminSettings;
