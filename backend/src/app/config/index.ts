import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(process.cwd(), '.env') });

const nodeEnv = process.env.NODE_ENV || 'development';

if (nodeEnv === 'production') {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL environment variable is required in production');
  }
  if (/localhost|127\.0\.0\.1/i.test(process.env.DATABASE_URL)) {
    console.warn(
      '[Config] DATABASE_URL points to localhost in production. Use a remote MongoDB Atlas URI (mongodb+srv://...).',
    );
  }
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET environment variable is required in production');
  }
}

export const config = {
  NODE_ENV: nodeEnv,
  PORT: Number(process.env.PORT)!,
  DATABASE_URL: process.env.DATABASE_URL!,
  JWT_SECRET: process.env.JWT_SECRET!,
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN!,
  CLIENT_URL: process.env.CLIENT_URL!,
  RENDER_EXTERNAL_URL: process.env.RENDER_EXTERNAL_URL || '',
  KEEP_ALIVE_URL: process.env.KEEP_ALIVE_URL || '',
  KEEP_ALIVE_CRON: process.env.KEEP_ALIVE_CRON || '*/10 * * * *',
  KEEP_ALIVE_ENABLED: process.env.KEEP_ALIVE_ENABLED,
} as const;

export default config;
