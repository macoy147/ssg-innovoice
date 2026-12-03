import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import QRCode from 'qrcode';
import AdminSecurity from '../models/AdminSecurity.js';
import emailService from './emailService.js';
import {
  generateBase32Secret,
  verifyTotpCode,
  buildOtpAuthUri,
  encryptSecret,
  decryptSecret,
  hashValue,
  safeHashEqual,
  generateBackupCodes,
  maskEmail
} from '../utils/totp.js';
import logger from '../utils/logger.js';

const DEFAULT_EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const OTP_EXPIRY_MS = 10 * 60 * 1000; // 10 minutes
const OTP_COOLDOWN_MS = 45 * 1000; // 45 seconds between resends
const MAX_OTP_ATTEMPTS = 5;
const TRUST_DEVICE_DAYS = 7;
const MAX_TRUSTED_DEVICES = 10;

function get2faJwtSecret() {
  return process.env.JWT_SECRET || process.env.SESSION_SECRET || (
    process.env.NODE_ENV === 'production'
      ? (() => { throw new Error('FATAL SECURITY ERROR: JWT_SECRET or SESSION_SECRET must be set in production.'); })()
      : DEFAULT_EPHEMERAL_SECRET
  );
}

function normalizeEmail(email) {
  return String(email || '').toLowerCase().trim();
}

function formatDeviceLabel(userAgent = '') {
  const ua = String(userAgent);
  let browser = 'Browser';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = 'Chrome';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = 'Safari';

  let os = 'Desktop';
  if (/iPhone|iPad/i.test(ua)) os = 'iOS';
  else if (/Android/i.test(ua)) os = 'Android';
  else if (/Windows/i.test(ua)) os = 'Windows';
  else if (/Mac OS X|Macintosh/i.test(ua)) os = 'macOS';
  else if (/Linux/i.test(ua)) os = 'Linux';

  return `${browser} on ${os}`;
}

class TwoFactorService {
  async getOrCreateSecurity(email) {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) return null;

    let doc = await AdminSecurity.findOne({ email: cleanEmail });
    if (!doc) {
      doc = await AdminSecurity.create({ email: cleanEmail });
    }
    return doc;
  }

  async findSecurity(email) {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail) return null;
    return AdminSecurity.findOne({ email: cleanEmail });
  }

  issue2faSessionToken(email) {
    return jwt.sign(
      {
        type: 'admin_2fa_session',
        email: normalizeEmail(email)
      },
      get2faJwtSecret(),
      { expiresIn: '8h' }
    );
  }

  verify2faSessionToken(token, email) {
    if (!token || !email) return false;
    try {
      const decoded = jwt.verify(token, get2faJwtSecret());
      return (
        decoded?.type === 'admin_2fa_session' &&
        normalizeEmail(decoded.email) === normalizeEmail(email)
      );
    } catch {
      return false;
    }
  }

  /**
   * Check whether an incoming request has satisfied 2FA for this officer
   */
  isRequest2faVerified(req, security) {
    if (!security || !security.twoFactorEnabled) return true;
    const email = normalizeEmail(security.email);

    // 1. Server-side session flag
    if (normalizeEmail(req.session?.admin2faVerifiedEmail) === email) {
      return true;
    }

    // 2. Signed 2FA session header / query param (for cross-origin / SSE support)
    const sessionToken =
      req.headers['x-admin-2fa-token'] ||
      req.query?.twoFactorToken ||
      null;
    if (sessionToken && this.verify2faSessionToken(sessionToken, email)) {
      if (req.session) {
        req.session.admin2faVerifiedEmail = email;
      }
      return true;
    }

    // 3. Trusted 7-day device token
    const trustToken =
      req.headers['x-admin-trust-token'] ||
      req.query?.trustToken ||
      null;
    if (trustToken && Array.isArray(security.trustedDevices) && security.trustedDevices.length > 0) {
      const incomingHash = hashValue(trustToken);
      const now = Date.now();
      const matched = security.trustedDevices.find(
        (d) => d.expiresAt && new Date(d.expiresAt).getTime() > now && safeHashEqual(d.tokenHash, incomingHash)
      );
      if (matched) {
        if (req.session) {
          req.session.admin2faVerifiedEmail = email;
        }
        return true;
      }
    }

    return false;
  }

  /**
   * Build safe status payload for Admin Settings UI
   */
  async getStatus(email, req = null) {
    const security = await this.getOrCreateSecurity(email);
    const now = Date.now();
    const currentTrustToken = req?.headers?.['x-admin-trust-token'] || null;
    const currentTrustHash = currentTrustToken ? hashValue(currentTrustToken) : null;

    // Filter out expired trusted devices for display
    const activeDevices = (security.trustedDevices || []).filter(
      (d) => d.expiresAt && new Date(d.expiresAt).getTime() > now
    );

    const backupCodesRemaining = (security.backupCodes || []).filter((c) => !c.usedAt).length;

    return {
      email: security.email,
      emailMasked: maskEmail(security.email),
      twoFactorEnabled: Boolean(security.twoFactorEnabled),
      twoFactorMethod: security.twoFactorMethod || null,
      totpConfigured: Boolean(security.totpSecretEncrypted),
      smtpReady: emailService.isEmailConfigured(),
      backupCodesRemaining,
      trustedDevicesCount: activeDevices.length,
      trustedDevices: activeDevices.map((d) => ({
        id: d._id.toString(),
        label: d.label || 'Web Browser',
        createdAt: d.createdAt,
        expiresAt: d.expiresAt,
        isCurrent: Boolean(currentTrustHash && safeHashEqual(d.tokenHash, currentTrustHash))
      })),
      preferences: {
        soundEnabled: security.preferences?.soundEnabled ?? true,
        darkMode: security.preferences?.darkMode ?? false
      },
      enabledAt: security.enabledAt,
      lastVerifiedAt: security.lastVerifiedAt
    };
  }

  async updatePreferences(email, { soundEnabled, darkMode }) {
    const security = await this.getOrCreateSecurity(email);
    if (typeof soundEnabled === 'boolean') {
      security.preferences.soundEnabled = soundEnabled;
    }
    if (typeof darkMode === 'boolean') {
      security.preferences.darkMode = darkMode;
    }
    await security.save();
    return security.preferences;
  }

  /**
   * Step 1 of Google Authenticator setup: generate secret + QR data URL
   */
  async startTotpSetup(email) {
    const security = await this.getOrCreateSecurity(email);
    const secret = generateBase32Secret(20);
    const issuer = 'SSG InnoVoice';
    const otpauthUri = buildOtpAuthUri({
      issuer,
      accountName: security.email,
      secret
    });
    const qrDataUrl = await QRCode.toDataURL(otpauthUri, {
      width: 240,
      margin: 2,
      color: {
        dark: '#111827',
        light: '#FFFFFF'
      }
    });

    security.pendingTotpSecretEncrypted = encryptSecret(secret);
    await security.save();

    return {
      qrDataUrl,
      manualKey: secret.match(/.{1,4}/g)?.join(' ') || secret,
      rawKey: secret,
      issuer,
      accountName: security.email
    };
  }

  /**
   * Step 2 of Google Authenticator setup: verify first live 6-digit code & activate
   */
  async confirmTotpSetup(email, code, req) {
    const security = await this.getOrCreateSecurity(email);
    if (!security.pendingTotpSecretEncrypted) {
      return { success: false, message: 'No active authenticator setup found. Please generate a new QR code.' };
    }

    const secret = decryptSecret(security.pendingTotpSecretEncrypted);
    if (!secret || !verifyTotpCode(secret, code, 1)) {
      return { success: false, message: 'Invalid 6-digit code. Make sure your phone clock is synced and try again.' };
    }

    const { plainCodes, hashedCodes } = generateBackupCodes(8);

    security.totpSecretEncrypted = security.pendingTotpSecretEncrypted;
    security.pendingTotpSecretEncrypted = null;
    security.twoFactorEnabled = true;
    security.twoFactorMethod = 'totp';
    security.backupCodes = hashedCodes;
    security.emailOtp = { codeHash: null, expiresAt: null, attempts: 0, lastSentAt: null, purpose: null };
    security.enabledAt = new Date();
    security.lastVerifiedAt = new Date();
    await security.save();

    if (req?.session) {
      req.session.admin2faVerifiedEmail = security.email;
    }
    const twoFactorToken = this.issue2faSessionToken(security.email);

    logger.info('Admin enabled Google Authenticator 2FA', { email: security.email });

    return {
      success: true,
      method: 'totp',
      backupCodes: plainCodes,
      twoFactorToken
    };
  }

  /**
   * Send a 6-digit Gmail OTP for setup, login, disable, or backup regeneration
   */
  async sendEmailOtp(email, officerName, purpose = 'login') {
    if (!emailService.isEmailConfigured()) {
      return {
        success: false,
        code: 'SMTP_NOT_CONFIGURED',
        message: 'Gmail SMTP is not configured yet. Add SMTP_USER and SMTP_PASS (Gmail App Password) to server/.env.'
      };
    }

    const security = await this.getOrCreateSecurity(email);

    // Rate-limit resend cooldown
    if (security.emailOtp?.lastSentAt) {
      const elapsed = Date.now() - new Date(security.emailOtp.lastSentAt).getTime();
      if (elapsed < OTP_COOLDOWN_MS) {
        const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - elapsed) / 1000);
        return {
          success: false,
          code: 'COOLDOWN',
          waitSeconds,
          message: `Please wait ${waitSeconds}s before requesting another code.`
        };
      }
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const saltedHash = hashValue(`${security.email}:${purpose}:${code}`);

    security.emailOtp = {
      codeHash: saltedHash,
      expiresAt: new Date(Date.now() + OTP_EXPIRY_MS),
      attempts: 0,
      lastSentAt: new Date(),
      purpose
    };
    await security.save();

    try {
      await emailService.sendAdminOtpEmail({
        to: security.email,
        officerName,
        code,
        purpose,
        expiresMinutes: Math.round(OTP_EXPIRY_MS / 60000)
      });
    } catch (err) {
      logger.error('Failed to send Gmail OTP email', { email: security.email, error: err.message });
      security.emailOtp = { codeHash: null, expiresAt: null, attempts: 0, lastSentAt: null, purpose: null };
      await security.save();
      return {
        success: false,
        code: err.code || 'EMAIL_SEND_FAILED',
        message: 'Could not deliver the Gmail OTP email. Verify your SMTP_USER and Gmail App Password in server/.env.'
      };
    }

    return {
      success: true,
      emailMasked: maskEmail(security.email),
      expiresInSeconds: Math.round(OTP_EXPIRY_MS / 1000),
      cooldownSeconds: Math.round(OTP_COOLDOWN_MS / 1000)
    };
  }

  /**
   * Validate a stored Gmail OTP for a specific purpose
   */
  async verifyStoredEmailOtp(security, code, expectedPurpose) {
    const cleanCode = String(code || '').replace(/\s|-/g, '');
    if (!/^\d{6}$/.test(cleanCode)) {
      return { valid: false, message: 'Enter a valid 6-digit verification code.' };
    }

    const otp = security.emailOtp;
    if (!otp?.codeHash || !otp?.expiresAt || otp.purpose !== expectedPurpose) {
      return { valid: false, message: 'No active verification code found. Please request a new code.' };
    }

    if (Date.now() > new Date(otp.expiresAt).getTime()) {
      security.emailOtp = { codeHash: null, expiresAt: null, attempts: 0, lastSentAt: otp.lastSentAt, purpose: null };
      await security.save();
      return { valid: false, message: 'Verification code has expired. Please request a new code.' };
    }

    if ((otp.attempts || 0) >= MAX_OTP_ATTEMPTS) {
      security.emailOtp = { codeHash: null, expiresAt: null, attempts: 0, lastSentAt: otp.lastSentAt, purpose: null };
      await security.save();
      return { valid: false, message: 'Too many invalid attempts. Please request a new code.' };
    }

    const expectedHash = hashValue(`${security.email}:${expectedPurpose}:${cleanCode}`);
    if (!safeHashEqual(otp.codeHash, expectedHash)) {
      security.emailOtp.attempts = (otp.attempts || 0) + 1;
      await security.save();
      const remaining = Math.max(0, MAX_OTP_ATTEMPTS - security.emailOtp.attempts);
      return {
        valid: false,
        message: remaining > 0
          ? `Incorrect verification code (${remaining} attempt${remaining === 1 ? '' : 's'} left).`
          : 'Too many invalid attempts. Please request a new code.'
      };
    }

    // Consume OTP on success
    security.emailOtp = { codeHash: null, expiresAt: null, attempts: 0, lastSentAt: null, purpose: null };
    return { valid: true };
  }

  /**
   * Step 2 of Gmail OTP setup: confirm code & activate email_otp 2FA
   */
  async confirmEmailOtpSetup(email, code, req) {
    const security = await this.getOrCreateSecurity(email);
    const check = await this.verifyStoredEmailOtp(security, code, 'setup');
    if (!check.valid) {
      return { success: false, message: check.message };
    }

    const { plainCodes, hashedCodes } = generateBackupCodes(8);

    security.twoFactorEnabled = true;
    security.twoFactorMethod = 'email_otp';
    security.backupCodes = hashedCodes;
    security.enabledAt = new Date();
    security.lastVerifiedAt = new Date();
    await security.save();

    if (req?.session) {
      req.session.admin2faVerifiedEmail = security.email;
    }
    const twoFactorToken = this.issue2faSessionToken(security.email);

    logger.info('Admin enabled Gmail OTP 2FA', { email: security.email });

    return {
      success: true,
      method: 'email_otp',
      backupCodes: plainCodes,
      twoFactorToken
    };
  }

  /**
   * Try matching and consuming an 8-character single-use backup code
   */
  consumeBackupCode(security, code) {
    const cleaned = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (cleaned.length !== 8) return false;
    const candidateHash = hashValue(cleaned);

    const match = (security.backupCodes || []).find(
      (entry) => !entry.usedAt && safeHashEqual(entry.codeHash, candidateHash)
    );
    if (!match) return false;

    match.usedAt = new Date();
    return true;
  }

  /**
   * Verify an active officer's 2FA credential (TOTP, Gmail OTP, or Backup Code)
   */
  async verifyActiveSecondFactor(security, code, emailPurpose = 'login') {
    const trimmed = String(code || '').trim();
    if (!trimmed) {
      return { valid: false, usedBackupCode: false, message: 'Verification code is required.' };
    }

    // 1. Check 8-char recovery backup code first if alphanumeric or hyphenated XXXX-XXXX
    const stripped = trimmed.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (stripped.length === 8 && /[A-Z]/.test(stripped)) {
      if (this.consumeBackupCode(security, stripped)) {
        return { valid: true, usedBackupCode: true };
      }
      return { valid: false, usedBackupCode: false, message: 'Invalid or already-used recovery backup code.' };
    }

    // 2. Method-specific verification
    if (security.twoFactorMethod === 'totp') {
      const secret = decryptSecret(security.totpSecretEncrypted);
      if (!secret) {
        // Still allow an all-numeric 8-char backup code if TOTP encryption key changed across environments
        if (stripped.length === 8 && this.consumeBackupCode(security, stripped)) {
          return { valid: true, usedBackupCode: true };
        }
        return {
          valid: false,
          usedBackupCode: false,
          message: 'Your Google Authenticator key was created under a different server secret (e.g. localhost vs Render). Sign in with a recovery backup code and reconfigure Authenticator in Settings, or match JWT_SECRET / TWO_FACTOR_ENCRYPTION_KEY on both servers.'
        };
      }
      if (verifyTotpCode(secret, trimmed, 1)) {
        return { valid: true, usedBackupCode: false };
      }
      // Fallback: check if they entered an all-numeric backup code
      if (stripped.length === 8 && this.consumeBackupCode(security, stripped)) {
        return { valid: true, usedBackupCode: true };
      }
      return { valid: false, usedBackupCode: false, message: 'Invalid 6-digit authenticator code. Please try again.' };
    }

    if (security.twoFactorMethod === 'email_otp') {
      const otpCheck = await this.verifyStoredEmailOtp(security, trimmed, emailPurpose);
      if (otpCheck.valid) {
        return { valid: true, usedBackupCode: false };
      }
      if (stripped.length === 8 && this.consumeBackupCode(security, stripped)) {
        return { valid: true, usedBackupCode: true };
      }
      return { valid: false, usedBackupCode: false, message: otpCheck.message };
    }

    return { valid: false, usedBackupCode: false, message: 'Two-factor authentication is not properly configured.' };
  }

  /**
   * Complete admin sign-in 2FA challenge (+ optional 7-day trusted device registration)
   */
  async verifyChallenge(email, { code, trustDevice = false, userAgent = '' }, req) {
    const security = await this.getOrCreateSecurity(email);
    if (!security.twoFactorEnabled) {
      return {
        success: true,
        twoFactorToken: this.issue2faSessionToken(security.email),
        trustedDeviceToken: null,
        usedBackupCode: false
      };
    }

    const result = await this.verifyActiveSecondFactor(security, code, 'login');
    if (!result.valid) {
      return { success: false, message: result.message };
    }

    let trustedDeviceToken = null;
    const now = Date.now();

    // Prune expired trusted devices
    security.trustedDevices = (security.trustedDevices || []).filter(
      (d) => d.expiresAt && new Date(d.expiresAt).getTime() > now
    );

    if (trustDevice) {
      trustedDeviceToken = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(now + TRUST_DEVICE_DAYS * 24 * 60 * 60 * 1000);
      security.trustedDevices.push({
        tokenHash: hashValue(trustedDeviceToken),
        label: formatDeviceLabel(userAgent),
        userAgent: String(userAgent || '').slice(0, 200),
        createdAt: new Date(),
        expiresAt
      });
      if (security.trustedDevices.length > MAX_TRUSTED_DEVICES) {
        security.trustedDevices = security.trustedDevices.slice(-MAX_TRUSTED_DEVICES);
      }
    }

    security.lastVerifiedAt = new Date();
    await security.save();

    if (req?.session) {
      req.session.admin2faVerifiedEmail = security.email;
    }

    const twoFactorToken = this.issue2faSessionToken(security.email);
    const remainingBackupCodes = (security.backupCodes || []).filter((c) => !c.usedAt).length;

    return {
      success: true,
      twoFactorToken,
      trustedDeviceToken,
      usedBackupCode: result.usedBackupCode,
      backupCodesRemaining: remainingBackupCodes
    };
  }

  async regenerateBackupCodes(email, code) {
    const security = await this.getOrCreateSecurity(email);
    if (!security.twoFactorEnabled) {
      return { success: false, message: 'Two-factor authentication is not currently enabled.' };
    }

    const check = await this.verifyActiveSecondFactor(security, code, 'regenerate');
    if (!check.valid) {
      return { success: false, message: check.message };
    }

    const { plainCodes, hashedCodes } = generateBackupCodes(8);
    security.backupCodes = hashedCodes;
    await security.save();

    return { success: true, backupCodes: plainCodes };
  }

  async disableTwoFactor(email, code, req) {
    const security = await this.getOrCreateSecurity(email);
    if (!security.twoFactorEnabled) {
      return { success: true, message: 'Two-factor authentication is already disabled.' };
    }

    const check = await this.verifyActiveSecondFactor(security, code, 'disable');
    if (!check.valid) {
      return { success: false, message: check.message };
    }

    security.twoFactorEnabled = false;
    security.twoFactorMethod = null;
    security.totpSecretEncrypted = null;
    security.pendingTotpSecretEncrypted = null;
    security.backupCodes = [];
    security.trustedDevices = [];
    security.emailOtp = { codeHash: null, expiresAt: null, attempts: 0, lastSentAt: null, purpose: null };
    security.enabledAt = null;
    await security.save();

    if (req?.session?.admin2faVerifiedEmail) {
      delete req.session.admin2faVerifiedEmail;
    }

    logger.info('Admin disabled 2FA', { email: security.email });
    return { success: true };
  }

  async revokeTrustedDevices(email, deviceId = null) {
    const security = await this.getOrCreateSecurity(email);
    if (deviceId) {
      const before = security.trustedDevices.length;
      security.trustedDevices = security.trustedDevices.filter((d) => d._id.toString() !== String(deviceId));
      await security.save();
      return { revokedCount: before - security.trustedDevices.length };
    }

    const revokedCount = security.trustedDevices.length;
    security.trustedDevices = [];
    await security.save();
    return { revokedCount };
  }
}

export default new TwoFactorService();
