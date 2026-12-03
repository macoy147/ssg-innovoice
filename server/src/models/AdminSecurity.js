import mongoose from 'mongoose';

const backupCodeSchema = new mongoose.Schema({
  codeHash: {
    type: String,
    required: true
  },
  usedAt: {
    type: Date,
    default: null
  }
}, { _id: false });

const trustedDeviceSchema = new mongoose.Schema({
  tokenHash: {
    type: String,
    required: true
  },
  label: {
    type: String,
    default: 'Web Browser',
    trim: true
  },
  userAgent: {
    type: String,
    default: ''
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  expiresAt: {
    type: Date,
    required: true
  }
});

const adminSecuritySchema = new mongoose.Schema({
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  twoFactorEnabled: {
    type: Boolean,
    default: false
  },
  twoFactorMethod: {
    type: String,
    enum: ['totp', 'email_otp', null],
    default: null
  },
  totpSecretEncrypted: {
    type: String,
    default: null
  },
  pendingTotpSecretEncrypted: {
    type: String,
    default: null
  },
  backupCodes: {
    type: [backupCodeSchema],
    default: []
  },
  emailOtp: {
    codeHash: { type: String, default: null },
    expiresAt: { type: Date, default: null },
    attempts: { type: Number, default: 0 },
    lastSentAt: { type: Date, default: null },
    purpose: { type: String, enum: ['setup', 'login', 'disable', 'regenerate', null], default: null }
  },
  trustedDevices: {
    type: [trustedDeviceSchema],
    default: []
  },
  preferences: {
    soundEnabled: { type: Boolean, default: true },
    darkMode: { type: Boolean, default: false }
  },
  enabledAt: {
    type: Date,
    default: null
  },
  lastVerifiedAt: {
    type: Date,
    default: null
  }
}, {
  timestamps: true
});

const AdminSecurity = mongoose.model('AdminSecurity', adminSecuritySchema);

export default AdminSecurity;
