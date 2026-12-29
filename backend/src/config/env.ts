import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || 'file:./dev.db',
  jwtSecret: process.env.JWT_SECRET || 'sesa-dev-jwt-secret-change-in-production-2026',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: process.env.COOKIE_NAME || 'sesa_token',
  cookieSecure: process.env.COOKIE_SECURE === 'true',
  frontendOrigin: process.env.FRONTEND_ORIGIN || 'http://localhost:5173',
  aiProvider: process.env.AI_PROVIDER || 'stored',
  aiApiKey: process.env.AI_API_KEY || '',
};
