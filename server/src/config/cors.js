import logger from '../utils/logger.js';

export const defaultOrigins = [
  'http://localhost:5173',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://127.0.0.1:5173',
  'https://ssginnovoice.cebutech.digital',
  'http://ssginnovoice.cebutech.digital',
  'https://www.ssginnovoice.cebutech.digital'
];

const envOrigins = process.env.ALLOWED_ORIGINS
  ? process.env.ALLOWED_ORIGINS.split(',').map(s => s.trim().replace(/\/$/, '')).filter(Boolean)
  : [];

export const allowedOrigins = Array.from(new Set([...defaultOrigins, ...envOrigins]));

export const isOriginAllowed = (origin) => {
  if (!origin) return true; // Server-to-server or tools with no origin
  const normalized = origin.replace(/\/$/, '');

  if (allowedOrigins.includes(normalized)) {
    return true;
  }

  try {
    const parsed = new URL(normalized);
    const hostname = parsed.hostname;
    if (
      hostname === 'cebutech.digital' ||
      hostname.endsWith('.cebutech.digital') ||
      hostname.endsWith('.vercel.app') ||
      hostname.endsWith('.onrender.com')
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
