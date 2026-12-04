import { useState, useEffect, useCallback } from 'react';
import {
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
  IconPlayerPlay,
  IconInfoCircle,
  IconChevronDown,
  IconX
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

  // Progressive disclosure states
  const [openHint, setOpenHint] = useState(null); // null | 'sound' | '2fa' | 'devices'
  const [twoFactorOpen, setTwoFactorOpen] = useState(false);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [smtpGuideOpen, setSmtpGuideOpen] = useState(false);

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

  // Backup codes panel (revealed once after enabling/regenerating)
  const [revealedBackupCodes, setRevealedBackupCodes] = useState(null);
  const [copiedBackup, setCopiedBackup] = useState(false);

  // Manage existing 2FA inline confirm ('disable' | 'regenerate' | null)
  const [managePanel, setManagePanel] = useState(null);
  const [confirmCode, setConfirmCode] = useState('');
  const [manageOtpSent, setManageOtpSent] = useState(false);

  const toggleHint = (id) => {
    setOpenHint((prev) => (prev === id ? null : id));
  };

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
      setLoadError('Unable to reach server settings.');
    } finally {
      setLoading(false);
    }
  }, [adminFetch, onTwoFactorStatusChange]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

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
    showNotification(next ? 'Sound alerts on' : 'Sound alerts muted');
  };

  const handleThemeChange = (nextDark) => {
    if (nextDark === darkMode) return;
    onToggleDarkMode(nextDark);
    savePreferenceToServer({ darkMode: nextDark });
    showNotification(nextDark ? 'Dark Mode enabled' : 'Light Mode enabled');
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
        setTwoFactorOpen(true);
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
      setActionError('Enter the 6-digit code from Google Authenticator.');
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
        setTwoFactorOpen(false);
        showNotification('Google Authenticator 2FA enabled');
        await fetchSettings();
      } else {
        setActionError(data.message || 'Invalid 6-digit code.');
      }
    } catch {
      setActionError('Could not verify code.');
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
        setTwoFactorOpen(true);
        setEmailCooldown(data.data?.cooldownSeconds || 45);
        showNotification(data.message || 'Code sent to your Gmail');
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
        setTwoFactorOpen(false);
        showNotification('Gmail OTP 2FA enabled');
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
        showNotification(data.message || 'Security code sent to Gmail');
      } else {
        if (data.waitSeconds) setEmailCooldown(data.waitSeconds);
        setActionError(data.message || 'Failed to send code.');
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
      setActionError('Enter a verification code to continue.');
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
        showNotification('Generated 8 new recovery codes');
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
      setActionError('Enter a 6-digit code or backup code to disable 2FA.');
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
        setTwoFactorOpen(false);
        setDevicesOpen(false);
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
      showNotification('Recovery codes copied');
      setTimeout(() => setCopiedBackup(false), 2000);
    } catch {
      showNotification('Failed to copy codes', 'error');
    }
  };

  const downloadBackupCodes = () => {
    if (!revealedBackupCodes?.length) return;
    const text = [
      'SSG InnoVoice — Admin 2FA Recovery Codes',
      `Account: ${adminInfo?.email || settings?.email || 'SSG Officer'}`,
      `Generated: ${new Date().toLocaleString()}`,
      '',
      ...revealedBackupCodes.map((c, idx) => `${idx + 1}. ${c}`)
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
  const trustedCount = settings?.trustedDevices?.length || 0;

  return (
    <div className="admin-settings-view">
      <div className="settings-minimal-header">
        <h2>Settings</h2>
        <span className="settings-account-meta">{adminInfo?.email || settings?.email || ''}</span>
      </div>

      {/* Group 1: Preferences */}
      <section className="settings-group">
        <div className="settings-group-label">Preferences</div>
        <div className="settings-list-card">
          {/* Row 1: Sound Alerts */}
          <div className="settings-row-wrap">
            <div className="settings-row">
              <div className="settings-row-left">
                <span className={`row-icon ${soundEnabled ? 'active' : ''}`}>
                  {soundEnabled ? <IconVolume size={18} /> : <IconVolumeOff size={18} />}
                </span>
                <span className="row-title">Sound Alerts</span>
                <button
                  type="button"
                  className={`row-info-btn ${openHint === 'sound' ? 'open' : ''}`}
                  onClick={() => toggleHint('sound')}
                  aria-label="About Sound Alerts"
                  aria-expanded={openHint === 'sound'}
                >
                  <IconInfoCircle size={15} />
                </button>
              </div>
              <div className="settings-row-right">
                <button
                  type="button"
                  className="row-ghost-btn"
                  onClick={onPlayTestChime}
                  title="Preview alert chime"
                >
                  <IconPlayerPlay size={13} />
                  <span>Test</span>
                </button>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundEnabled}
                  aria-label="Toggle sound alerts"
                  className={`settings-switch ${soundEnabled ? 'on' : ''}`}
                  onClick={handleSoundChange}
                >
                  <span className="switch-thumb" />
                </button>
              </div>
            </div>
            {openHint === 'sound' && (
              <div className="row-hint-drawer">
                Plays a soft chime when new student suggestions arrive in real time.
              </div>
            )}
          </div>

          {/* Row 2: Appearance */}
          <div className="settings-row-wrap">
            <div className="settings-row">
              <div className="settings-row-left">
                <span className={`row-icon ${darkMode ? 'active' : ''}`}>
                  {darkMode ? <IconMoon size={18} /> : <IconSun size={18} />}
                </span>
                <span className="row-title">Appearance</span>
              </div>
              <div className="settings-row-right">
                <div className="compact-segmented" role="radiogroup" aria-label="Appearance theme">
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!darkMode}
                    className={`seg-btn ${!darkMode ? 'active' : ''}`}
                    onClick={() => handleThemeChange(false)}
                  >
                    <IconSun size={14} />
                    <span>Light</span>
                  </button>
                  <button
                    type="button"
                    role="radio"
                    aria-checked={darkMode}
                    className={`seg-btn ${darkMode ? 'active' : ''}`}
                    onClick={() => handleThemeChange(true)}
                  >
                    <IconMoon size={14} />
                    <span>Dark</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Group 2: Security */}
      <section className="settings-group">
        <div className="settings-group-label">Security</div>

        {loadError && (
          <div className="settings-banner warning">
            <IconAlertTriangle size={16} />
            <span>{loadError}</span>
          </div>
        )}

        {actionError && (
          <div className="settings-banner error">
            <IconAlertTriangle size={16} />
            <span>{actionError}</span>
            <button
              type="button"
              className="banner-close"
              onClick={() => setActionError('')}
              aria-label="Dismiss error"
            >
              <IconX size={14} />
            </button>
          </div>
        )}

        {/* One-time Recovery Codes Reveal */}
        {revealedBackupCodes && revealedBackupCodes.length > 0 && (
          <div className="backup-codes-reveal-card">
            <div className="backup-reveal-head">
              <div className="backup-reveal-title">
                <IconKey size={18} />
                <div>
                  <h4>Save Your Recovery Codes</h4>
                  <p>Shown once. Store safely in case you lose access to your 2FA device.</p>
                </div>
              </div>
              <div className="backup-reveal-actions">
                <button type="button" className="btn-outline-sm" onClick={copyBackupCodes}>
                  {copiedBackup ? <IconCheck size={14} /> : <IconCopy size={14} />}
                  <span>{copiedBackup ? 'Copied' : 'Copy'}</span>
                </button>
                <button type="button" className="btn-primary-sm" onClick={downloadBackupCodes}>
                  <IconDownload size={14} />
                  <span>.txt</span>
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
                Done — Hide codes
              </button>
            </div>
          </div>
        )}

        <div className="settings-list-card">
          {/* Row 1: Two-Factor Authentication */}
          <div className="settings-row-wrap">
            <div className="settings-row">
              <div className="settings-row-left">
                <span className={`row-icon ${is2faEnabled ? 'success' : ''}`}>
                  {is2faEnabled ? <IconShieldCheck size={18} /> : <IconShieldLock size={18} />}
                </span>
                <span className="row-title">Two-Factor Authentication</span>
                <button
                  type="button"
                  className={`row-info-btn ${openHint === '2fa' ? 'open' : ''}`}
                  onClick={() => toggleHint('2fa')}
                  aria-label="About Two-Factor Authentication"
                  aria-expanded={openHint === '2fa'}
                >
                  <IconInfoCircle size={15} />
                </button>
              </div>

              <div className="settings-row-right">
                {loading ? (
                  <span className="row-muted-text">Checking...</span>
                ) : (
                  <>
                    <span className={`row-status-chip ${is2faEnabled ? 'on' : 'off'}`}>
                      {is2faEnabled
                        ? activeMethod === 'totp'
                          ? 'Google Authenticator'
                          : 'Gmail OTP'
                        : 'Off'}
                    </span>
                    <button
                      type="button"
                      className={`row-action-btn ${!is2faEnabled ? 'primary' : ''} ${twoFactorOpen ? 'open' : ''}`}
                      onClick={() => {
                        setTwoFactorOpen((prev) => !prev);
                        setActionError('');
                        if (twoFactorOpen) {
                          setSetupMode(null);
                          setManagePanel(null);
                        }
                      }}
                    >
                      <span>{is2faEnabled ? 'Manage' : 'Set Up'}</span>
                      <IconChevronDown size={14} className="chevron-icon" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {openHint === '2fa' && (
              <div className="row-hint-drawer">
                Requires a 6-digit code from Google Authenticator or Gmail OTP on new Admin Panel logins.
              </div>
            )}

            {/* Progressive Disclosure Drawer for 2FA Setup & Management */}
            {!loading && twoFactorOpen && (
              <div className="row-expand-drawer">
                {/* Method Picker (shown when setting up or switching) */}
                {!setupMode && (
                  <div className="drawer-method-list">
                    <div className={`drawer-method-row ${is2faEnabled && activeMethod === 'totp' ? 'active' : ''}`}>
                      <div className="drawer-method-left">
                        <span className="drawer-method-icon totp">
                          <IconQrcode size={18} />
                        </span>
                        <div className="drawer-method-text">
                          <span className="drawer-method-name">
                            Google Authenticator
                            {is2faEnabled && activeMethod === 'totp' && <span className="mini-tag active">Active</span>}
                          </span>
                          <span className="drawer-method-sub">6-digit app code · No SMTP needed</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        className={is2faEnabled && activeMethod === 'totp' ? 'btn-outline-sm' : 'btn-primary-sm'}
                        disabled={busyAction === 'totp_start'}
                        onClick={handleStartTotpSetup}
                      >
                        {busyAction === 'totp_start'
                          ? 'Loading...'
                          : is2faEnabled && activeMethod === 'totp'
                          ? 'Reconfigure'
                          : is2faEnabled
                          ? 'Switch'
                          : 'Configure'}
                      </button>
                    </div>

                    <div className={`drawer-method-row ${is2faEnabled && activeMethod === 'email_otp' ? 'active' : ''}`}>
                      <div className="drawer-method-left">
                        <span className="drawer-method-icon email">
                          <IconMail size={18} />
                        </span>
                        <div className="drawer-method-text">
                          <span className="drawer-method-name">
                            Gmail Email OTP
                            {is2faEnabled && activeMethod === 'email_otp' && <span className="mini-tag active">Active</span>}
                            {!smtpReady && <span className="mini-tag warn">SMTP needed</span>}
                          </span>
                          <span className="drawer-method-sub">
                            Code sent to {settings?.emailMasked || adminInfo?.email}
                          </span>
                        </div>
                      </div>
                      <div className="drawer-method-actions">
                        {!smtpReady && (
                          <button
                            type="button"
                            className="row-ghost-btn"
                            onClick={() => setSmtpGuideOpen((prev) => !prev)}
                          >
                            {smtpGuideOpen ? 'Hide guide' : 'Setup guide'}
                          </button>
                        )}
                        <button
                          type="button"
                          className={is2faEnabled && activeMethod === 'email_otp' ? 'btn-outline-sm' : 'btn-primary-sm'}
                          disabled={!smtpReady || busyAction === 'email_send' || emailCooldown > 0}
                          onClick={handleSendEmailSetupOtp}
                        >
                          {busyAction === 'email_send'
                            ? 'Sending...'
                            : emailCooldown > 0
                            ? `${emailCooldown}s`
                            : is2faEnabled && activeMethod === 'email_otp'
                            ? 'Re-verify'
                            : is2faEnabled
                            ? 'Switch'
                            : 'Send Code'}
                        </button>
                      </div>
                    </div>

                    {!smtpReady && smtpGuideOpen && (
                      <div className="compact-smtp-guide">
                        Add <code>SMTP_USER</code> and a 16-char Google App Password as <code>SMTP_PASS</code> in <code>server/.env</code> (and Render), then restart the backend.
                      </div>
                    )}

                    {/* Disable 2FA row inside Manage drawer */}
                    {is2faEnabled && (
                      <div className="drawer-footer-bar">
                        <span className="drawer-meta">
                          Enabled {formatShortDate(settings?.enabledAt)}
                        </span>
                        <button
                          type="button"
                          className="btn-danger-text"
                          onClick={() => {
                            setActionError('');
                            setConfirmCode('');
                            setManageOtpSent(false);
                            setManagePanel(managePanel === 'disable' ? null : 'disable');
                          }}
                        >
                          <IconShieldOff size={14} />
                          <span>Disable 2FA</span>
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Google Authenticator QR Wizard */}
                {setupMode === 'totp' && totpSetupData && (
                  <div className="inline-wizard">
                    <div className="inline-wizard-top">
                      <strong>Scan QR with Google Authenticator</strong>
                      <button
                        type="button"
                        className="row-ghost-btn"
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
                    <div className="totp-compact-grid">
                      <div className="qr-frame">
                        <img src={totpSetupData.qrDataUrl} alt="Google Authenticator QR Code" />
                      </div>
                      <form className="totp-compact-right" onSubmit={handleConfirmTotpSetup}>
                        <div className="manual-key-row">
                          <code>{totpSetupData.manualKey}</code>
                          <button type="button" className="btn-copy-key" onClick={copyManualKey}>
                            {copiedKey ? <IconCheck size={14} /> : <IconCopy size={14} />}
                            <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                          </button>
                        </div>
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
                            {busyAction === 'totp_verify' ? 'Verifying...' : 'Verify & Enable'}
                          </button>
                        </div>
                      </form>
                    </div>
                  </div>
                )}

                {/* Gmail OTP Setup Wizard */}
                {setupMode === 'email_otp' && emailOtpSent && (
                  <form className="inline-wizard" onSubmit={handleConfirmEmailSetup}>
                    <div className="inline-wizard-top">
                      <strong>Enter code sent to {settings?.emailMasked || adminInfo?.email}</strong>
                      <button
                        type="button"
                        className="row-ghost-btn"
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
                    <div className="verify-input-row">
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
                        {busyAction === 'email_verify' ? 'Verifying...' : 'Verify & Enable'}
                      </button>
                      <button
                        type="button"
                        className="btn-outline-sm"
                        disabled={emailCooldown > 0 || busyAction === 'email_send'}
                        onClick={handleSendEmailSetupOtp}
                      >
                        <IconRefresh size={14} />
                        <span>{emailCooldown > 0 ? `${emailCooldown}s` : 'Resend'}</span>
                      </button>
                    </div>
                  </form>
                )}

                {/* Inline Disable Confirm */}
                {is2faEnabled && managePanel === 'disable' && !setupMode && (
                  <form className="inline-confirm-box danger" onSubmit={handleDisable2fa}>
                    <div className="inline-confirm-top">
                      <strong>Confirm disabling 2FA</strong>
                      {activeMethod === 'email_otp' && (
                        <button
                          type="button"
                          className="btn-outline-sm"
                          disabled={busyAction === 'manage_otp' || emailCooldown > 0}
                          onClick={() => handleSendManageOtp('disable')}
                        >
                          <IconMail size={14} />
                          <span>
                            {emailCooldown > 0 ? `${emailCooldown}s` : manageOtpSent ? 'Resend' : 'Send Gmail Code'}
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="verify-input-row">
                      <input
                        type="text"
                        className="otp-code-input"
                        placeholder="6-digit or backup code"
                        value={confirmCode}
                        onChange={(e) => setConfirmCode(e.target.value)}
                        autoComplete="one-time-code"
                        autoFocus
                      />
                      <button type="submit" className="btn-danger-solid" disabled={Boolean(busyAction)}>
                        {busyAction === 'disable_2fa' ? 'Disabling...' : 'Disable'}
                      </button>
                      <button
                        type="button"
                        className="row-ghost-btn"
                        onClick={() => {
                          setManagePanel(null);
                          setConfirmCode('');
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>

          {/* Row 2 (only when 2FA enabled): Recovery Codes */}
          {!loading && is2faEnabled && (
            <div className="settings-row-wrap">
              <div className="settings-row">
                <div className="settings-row-left">
                  <span className="row-icon">
                    <IconKey size={18} />
                  </span>
                  <span className="row-title">Recovery Codes</span>
                </div>
                <div className="settings-row-right">
                  <span className="row-muted-text">{settings?.backupCodesRemaining ?? 0} / 8 left</span>
                  <button
                    type="button"
                    className={`row-action-btn ${managePanel === 'regenerate' ? 'open' : ''}`}
                    onClick={() => {
                      setActionError('');
                      setConfirmCode('');
                      setManageOtpSent(false);
                      setManagePanel(managePanel === 'regenerate' ? null : 'regenerate');
                    }}
                  >
                    <span>Regenerate</span>
                  </button>
                </div>
              </div>

              {managePanel === 'regenerate' && (
                <div className="row-expand-drawer">
                  <form className="inline-confirm-box" onSubmit={handleRegenerateBackupCodes}>
                    <div className="inline-confirm-top">
                      <strong>Verify to replace existing recovery codes</strong>
                      {activeMethod === 'email_otp' && (
                        <button
                          type="button"
                          className="btn-outline-sm"
                          disabled={busyAction === 'manage_otp' || emailCooldown > 0}
                          onClick={() => handleSendManageOtp('regenerate')}
                        >
                          <IconMail size={14} />
                          <span>
                            {emailCooldown > 0 ? `${emailCooldown}s` : manageOtpSent ? 'Resend' : 'Send Gmail Code'}
                          </span>
                        </button>
                      )}
                    </div>
                    <div className="verify-input-row">
                      <input
                        type="text"
                        className="otp-code-input"
                        placeholder="6-digit verification code"
                        value={confirmCode}
                        onChange={(e) => setConfirmCode(e.target.value)}
                        autoComplete="one-time-code"
                        autoFocus
                      />
                      <button type="submit" className="btn-primary-sm" disabled={Boolean(busyAction)}>
                        {busyAction === 'regen_backup' ? 'Generating...' : 'Generate 8 Codes'}
                      </button>
                      <button
                        type="button"
                        className="row-ghost-btn"
                        onClick={() => {
                          setManagePanel(null);
                          setConfirmCode('');
                        }}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          )}

          {/* Row 3 (only when 2FA enabled): Trusted Devices */}
          {!loading && is2faEnabled && (
            <div className="settings-row-wrap">
              <div className="settings-row">
                <div className="settings-row-left">
                  <span className="row-icon">
                    <IconDevices size={18} />
                  </span>
                  <span className="row-title">Trusted Devices</span>
                  <button
                    type="button"
                    className={`row-info-btn ${openHint === 'devices' ? 'open' : ''}`}
                    onClick={() => toggleHint('devices')}
                    aria-label="About Trusted Devices"
                    aria-expanded={openHint === 'devices'}
                  >
                    <IconInfoCircle size={15} />
                  </button>
                </div>
                <div className="settings-row-right">
                  <span className="row-muted-text">
                    {trustedCount === 0 ? 'None' : `${trustedCount} active`}
                  </span>
                  <button
                    type="button"
                    className={`row-action-btn ${devicesOpen ? 'open' : ''}`}
                    onClick={() => setDevicesOpen((prev) => !prev)}
                  >
                    <span>{devicesOpen ? 'Hide' : 'View'}</span>
                    <IconChevronDown size={14} className="chevron-icon" />
                  </button>
                </div>
              </div>

              {openHint === 'devices' && (
                <div className="row-hint-drawer">
                  Browsers marked "Trust this device for 7 days" skip 2FA until expiration or revocation.
                </div>
              )}

              {devicesOpen && (
                <div className="row-expand-drawer">
                  {trustedCount === 0 ? (
                    <div className="trusted-empty-compact">No trusted browsers currently saved.</div>
                  ) : (
                    <div className="trusted-list-compact">
                      {settings.trustedDevices.map((device) => (
                        <div key={device.id} className="trusted-row">
                          <div className="trusted-row-info">
                            <span className="trusted-device-name">
                              {device.label}
                              {device.isCurrent && <span className="current-device-pill">This device</span>}
                            </span>
                            <span className="trusted-device-meta">
                              Expires {formatShortDate(device.expiresAt)}
                            </span>
                          </div>
                          <button
                            type="button"
                            className="btn-revoke-item"
                            disabled={busyAction === `revoke_${device.id}`}
                            onClick={() => handleRevokeDevice(device.id)}
                          >
                            <IconTrash size={14} />
                            <span>Revoke</span>
                          </button>
                        </div>
                      ))}

                      {trustedCount > 1 && (
                        <div className="drawer-footer-bar">
                          <span />
                          <button
                            type="button"
                            className="btn-danger-text"
                            disabled={busyAction === 'revoke_all'}
                            onClick={() => handleRevokeDevice(null)}
                          >
                            <IconLock size={14} />
                            <span>{busyAction === 'revoke_all' ? 'Revoking...' : 'Revoke All'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export default AdminSettings;
