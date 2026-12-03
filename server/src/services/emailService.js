import nodemailer from 'nodemailer';
import logger from '../utils/logger.js';

let cachedTransporter = null;

function getSmtpConfig() {
  const user = (process.env.SMTP_USER || process.env.GMAIL_USER || '').trim();
  const rawPass = (process.env.SMTP_PASS || process.env.GMAIL_APP_PASSWORD || '').trim();
  const host = (process.env.SMTP_HOST || '').trim();
  // Gmail App Passwords are 16 lowercase letters displayed in 4 space-separated groups
  const pass = host ? rawPass : rawPass.replace(/\s+/g, '');
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const from = (process.env.SMTP_FROM || (user ? `SSG InnoVoice Security <${user}>` : '')).trim();

  return { user, pass, host, port, from };
}

export function isEmailConfigured() {
  const { user, pass } = getSmtpConfig();
  return Boolean(user && pass);
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const { user, pass, host, port } = getSmtpConfig();
  if (!user || !pass) {
    return null;
  }

  if (host) {
    cachedTransporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass }
    });
  } else {
    // Default to Gmail SMTP (requires Gmail App Password when Google 2-Step Verification is active)
    cachedTransporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user, pass }
    });
  }

  return cachedTransporter;
}

const PURPOSE_COPY = {
  setup: {
    subject: 'Confirm Gmail 2FA Setup — SSG InnoVoice Admin',
    heading: 'Enable Gmail Two-Factor Authentication',
    intro: 'Enter the 6-digit verification code below to finish enabling Gmail OTP two-factor authentication on your SSG InnoVoice Officer account.'
  },
  login: {
    subject: 'Your SSG InnoVoice Admin Sign-In Code',
    heading: 'Admin Sign-In Verification Code',
    intro: 'Use this one-time security code to complete signing in to the CTU Daanbantayan SSG InnoVoice Admin Panel.'
  },
  disable: {
    subject: 'Confirm Disabling 2FA — SSG InnoVoice Admin',
    heading: 'Security Confirmation Required',
    intro: 'Enter this 6-digit verification code to confirm disabling two-factor authentication on your officer account.'
  },
  regenerate: {
    subject: 'Confirm Backup Code Reset — SSG InnoVoice Admin',
    heading: 'Backup Code Regeneration Verification',
    intro: 'Enter this 6-digit code to replace your existing recovery backup codes.'
  }
};

export async function sendAdminOtpEmail({ to, officerName, code, purpose = 'login', expiresMinutes = 10 }) {
  const transporter = getTransporter();
  if (!transporter) {
    const err = new Error('Gmail SMTP is not configured on the server. Add SMTP_USER and SMTP_PASS (Gmail App Password) to server/.env.');
    err.code = 'SMTP_NOT_CONFIGURED';
    throw err;
  }

  const { from } = getSmtpConfig();
  const copy = PURPOSE_COPY[purpose] || PURPOSE_COPY.login;
  const spacedCode = `${code.slice(0, 3)} ${code.slice(3)}`;

  const html = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 520px; margin: 0 auto; background: #f8fafc; padding: 28px 20px;">
      <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; box-shadow: 0 4px 16px rgba(15, 23, 42, 0.06);">
        <div style="background: linear-gradient(135deg, #1f2937 0%, #111827 100%); padding: 22px 26px; border-bottom: 3px solid #9f1239;">
          <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: #fda4af;">CTU Daanbantayan · SSG InnoVoice</div>
          <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 700; color: #ffffff;">${copy.heading}</h1>
        </div>
        <div style="padding: 26px;">
          <p style="margin: 0 0 14px; font-size: 14px; color: #334155; line-height: 1.6;">
            Hi <strong>${officerName || 'SSG Officer'}</strong>,
          </p>
          <p style="margin: 0 0 22px; font-size: 14px; color: #475569; line-height: 1.6;">
            ${copy.intro}
          </p>
          <div style="background: #fdf2f8; border: 1px solid rgba(159, 18, 57, 0.25); border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 22px;">
            <div style="font-size: 11px; font-weight: 700; letter-spacing: 0.1em; text-transform: uppercase; color: #9f1239; margin-bottom: 6px;">One-Time Verification Code</div>
            <div style="font-family: 'Courier New', Consolas, monospace; font-size: 32px; font-weight: 800; letter-spacing: 0.18em; color: #111827;">${spacedCode}</div>
          </div>
          <p style="margin: 0 0 8px; font-size: 13px; color: #64748b; line-height: 1.5;">
            This code expires in <strong>${expiresMinutes} minutes</strong> and can only be used once.
          </p>
          <p style="margin: 0; font-size: 12.5px; color: #94a3b8; line-height: 1.5;">
            If you did not request this code, ignore this email and review your Google account security settings.
          </p>
        </div>
      </div>
    </div>
  `;

  const text = `${copy.heading}\n\nHi ${officerName || 'SSG Officer'},\n\n${copy.intro}\n\nYour verification code: ${code}\n\nThis code expires in ${expiresMinutes} minutes. If you did not request this code, please ignore this email.`;

  await transporter.sendMail({
    from,
    to,
    subject: copy.subject,
    text,
    html
  });

  logger.info('Sent admin 2FA OTP email', { to, purpose });
}

export default {
  isEmailConfigured,
  sendAdminOtpEmail
};
