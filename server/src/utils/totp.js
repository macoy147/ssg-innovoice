import crypto from 'crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString('hex');

function getCandidateEncryptionKeys() {
  const rawInputs = [
    process.env.TWO_FACTOR_ENCRYPTION_KEY,
    process.env.JWT_SECRET,
    process.env.SESSION_SECRET
  ].filter(Boolean);

  // Include both trimmed and raw forms so accidental leading/trailing spaces in host env UIs never break decryption
  const rawMaterials = [];
  for (const val of rawInputs) {
    const str = String(val);
    const trimmed = str.trim();
    if (trimmed) rawMaterials.push(trimmed);
    if (str !== trimmed) rawMaterials.push(str);
  }

  if (rawMaterials.length === 0) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('FATAL SECURITY ERROR: TWO_FACTOR_ENCRYPTION_KEY, JWT_SECRET, or SESSION_SECRET must be set in production.');
    }
    rawMaterials.push(EPHEMERAL_FALLBACK_KEY);
  }

  return Array.from(new Set(rawMaterials)).map((material) =>
    crypto.createHash('sha256').update(String(material)).digest()
  );
}

function getEncryptionKey() {
  return getCandidateEncryptionKeys()[0];
}

export function base32Encode(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i++) {
    value = (value << 8) | buffer[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }

  return output;
}

export function base32Decode(str) {
  const cleaned = String(str || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];

  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generate a standard 160-bit Base32 TOTP secret (compatible with Google Authenticator, Authy, 1Password)
 */
export function generateBase32Secret(numBytes = 20) {
  return base32Encode(crypto.randomBytes(numBytes));
}

/**
 * Generate a 6-digit RFC 6238 TOTP code for a given Base32 secret
 */
export function generateTotpCode(secretBase32, counterOffset = 0, stepSeconds = 30, digits = 6) {
  const key = base32Decode(secretBase32);
  const counter = Math.floor(Date.now() / 1000 / stepSeconds) + counterOffset;

  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  const otp = binary % Math.pow(10, digits);
  return String(otp).padStart(digits, '0');
}

/**
 * Verify a 6-digit TOTP code with +/- window step tolerance (timing-safe)
 */
export function verifyTotpCode(secretBase32, inputCode, window = 1) {
  const cleanCode = String(inputCode || '').replace(/\s|-/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return false;

  const inputBuf = Buffer.from(cleanCode, 'utf8');
  for (let offset = -window; offset <= window; offset++) {
    const expected = generateTotpCode(secretBase32, offset);
    const expectedBuf = Buffer.from(expected, 'utf8');
    if (expectedBuf.length === inputBuf.length && crypto.timingSafeEqual(expectedBuf, inputBuf)) {
      return true;
    }
  }
  return false;
}

/**
 * Build standard otpauth:// URI for QR code generation
 */
export function buildOtpAuthUri({ issuer = 'SSG InnoVoice', accountName, secret }) {
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(accountName)}`;
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: '6',
    period: '30'
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}

/**
 * AES-256-GCM symmetric encryption for TOTP secrets at rest
 */
export function encryptSecret(plaintext) {
  if (!plaintext) return null;
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(String(plaintext), 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptSecret(payload) {
  if (!payload) return null;
  const parts = String(payload).split(':');
  if (parts.length !== 3) return null;
  const [ivHex, authTagHex, encryptedHex] = parts;

  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const encrypted = Buffer.from(encryptedHex, 'hex');

  for (const key of getCandidateEncryptionKeys()) {
    try {
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
      decipher.setAuthTag(authTag);
      const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
      return decrypted.toString('utf8');
    } catch {
      // Try next candidate key if rotated/fallback
    }
  }

  return null;
}

/**
 * SHA-256 one-way hash for OTPs, backup codes, and trusted device tokens
 */
export function hashValue(value) {
  return crypto.createHash('sha256').update(String(value)).digest('hex');
}

export function safeHashEqual(hashA, hashB) {
  if (!hashA || !hashB) return false;
  const bufA = Buffer.from(String(hashA), 'utf8');
  const bufB = Buffer.from(String(hashB), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Generate single-use 8-character recovery backup codes (formatted XXXX-XXXX)
 */
export function generateBackupCodes(count = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const plainCodes = [];
  const hashedCodes = [];

  for (let i = 0; i < count; i++) {
    const bytes = crypto.randomBytes(8);
    let raw = '';
    for (let j = 0; j < 8; j++) {
      raw += chars[bytes[j] % chars.length];
    }
    const formatted = `${raw.slice(0, 4)}-${raw.slice(4)}`;
    plainCodes.push(formatted);
    hashedCodes.push({
      codeHash: hashValue(raw),
      usedAt: null
    });
  }

  return { plainCodes, hashedCodes };
}

/**
 * Mask an email address for UI display (e.g. m***o@gmail.com)
 */
export function maskEmail(email) {
  if (!email || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0]}***@${domain}`;
  }
  return `${local[0]}${'*'.repeat(Math.min(5, local.length - 2))}${local[local.length - 1]}@${domain}`;
}
