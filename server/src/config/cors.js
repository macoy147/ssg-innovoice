import logger from '../utils/logger.js';

const IS_PROD = process.env.NODE_ENV === 'production';

const devOrigins = IS_PROD
  ? []
  : [
      'http://localhost:5173',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      'http://127.0.0.1:5173'
    ];

export const defaultOrigins = [
  ...devOrigins,
  'https://ssginnovoice.cebutech.digital',
  'https://www.ssginnovoice.cebutech.digital'
];

const parseOrigins = (raw) =>
  raw
    ? String(raw)
        .split(',')
        .map((s) => s.trim().replace(/\/+$/, ''))
        .filter(Boolean)
    : [];

const envOrigins = [
  ...parseOrigins(process.env.ALLOWED_ORIGINS),
  ...parseOrigins(process.env.CLIENT_URL),
  ...parseOrigins(process.env.FRONTEND_URL)
];

export const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

export const isOriginAllowed = (origin) => {
  if (!origin) return true; // Non-browser / server-to-server requests
  const normalized = origin.replace(/\/+$/, '');

  if (allowedOrigins.includes(normalized)) {
    return true;
  }

  try {
    const parsed = new URL(normalized);
    // Only trust HTTPS subdomains of your institutional domain (never blanket *.vercel.app / *.onrender.com)
    if (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'cebutech.digital' || parsed.hostname.endsWith('.cebutech.digital'))
    ) {
      return true;
    }
  } catch {
    // Malformed URL, reject
  }

  return false;
};

export const corsOptions = {
  origin: function (origin, callback) {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      logger.warn(`Blocked by CORS: origin ${origin} is not in allowed origins`);
      callback(null, false);
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin', 'X-Admin-2FA-Token', 'X-Admin-Trust-Token']
};
