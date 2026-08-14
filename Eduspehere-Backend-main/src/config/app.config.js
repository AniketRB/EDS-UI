import 'dotenv/config';
import { APPLICATION_ENV_TYPES, USER_TYPES } from '@/utils/constants/app.constant.js';
import { PrismaClient } from '@prisma/client';

const isProduction = process.env.NODE_ENV === APPLICATION_ENV_TYPES.PROD;

export const config = {
  PORT: process.env.PORT,
  rateLimit: {
    windowMs: 5 * 60 * 1000,
    max: process.env.NODE_ENV === APPLICATION_ENV_TYPES.PROD ? 150 : 1000,
  },
  cors: {
    origin:
      process.env.NODE_ENV === APPLICATION_ENV_TYPES.PROD
        ? process.env.CORS_PROD_ORIGIN?.split(',')
        : process.env.CORS_DEV_USER?.split(','),
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'Idempotency-Key',
      'X-Refresh-Token',
      'X-Drop-Device-Token',
      'X-Viewing-As-Session',
      'Last-Event-ID',
    ],
    exposedHeaders: ['Content-Disposition', 'X-Viewing-As-Mode', 'X-Viewing-As-Expires-At'],
    credentials: true,
  },
  ENV: process.env.NODE_ENV,
  API_VERSION: 1,
  SUPABASE: {
    URL: process.env.SUPABASE_URL,
    PUBLIC_KEY: process.env.SUPABASE_PUBLIC_KEY,
    BUCKET_NAME: process.env.SUPABASE_BUCKET_NAME,
  },
  REDIS: {
    URL: process.env.REDIS_URL,
    USERNAME: process.env.REDIS_USERNAME,
    HOST: process.env.REDIS_HOST,
    PORT: process.env.REDIS_PORT,
    PASSWORD: process.env.REDIS_PASSWORD,
    TLS: process.env.REDIS_TLS === 'true',
    TTL: {
      MIN_1: 60,
      MIN_5: 60 * 5,
      MIN_10: 60 * 10,
      MIN_15: 60 * 15,
      MIN_30: 60 * 30,
      MIN_60: 60 * 60,
      HOUR_1: 60 * 60,
      DAY_1: 60 * 60 * 24,
      WEEK_1: 60 * 60 * 24 * 7,
      MONTH_1: 60 * 60 * 24 * 30,
    },
  },
  DROP_RATE_LIMIT_SECRET: process.env.DROP_RATE_LIMIT_SECRET,
  JWT: {
    ACCESS_TOKEN: {
      SECRET: process.env.JWT_ACCESS_TOKEN_SECRET,
      EXPIRES_IN: isProduction ? '15m' : '1h',
      APP_EXPIRES_IN: '30d',
    },
    REFRESH_TOKEN: {
      SECRET: process.env.JWT_REFRESH_TOKEN_SECRET,
      EXPIRES_IN: '7d',
    },
  },
  COOKIE: {
    REFRESH_MAX_AGE: 1000 * 60 * 60 * 24 * 7,
    ACCESS_MAX_AGE: isProduction ? 1000 * 60 * 15 : 1000 * 60 * 60,
    SAME_SITE: isProduction ? 'none' : 'lax',
    SECURE: isProduction,
    DOMAIN:
      process.env.NODE_ENV === APPLICATION_ENV_TYPES.PROD ? process.env.CORS_PROD_DOMAIN : null,
  },
  WEB_URL: (userType = USER_TYPES.USER) => {
    switch (userType) {
      case USER_TYPES.USER:
        return process.env.NODE_ENV === APPLICATION_ENV_TYPES.PROD
          ? process.env.CORS_PROD_ORIGIN_USER
          : process.env.CORS_DEV_ORIGIN_USER;
      case USER_TYPES.STUDENT:
        return process.env.NODE_ENV === APPLICATION_ENV_TYPES.PROD
          ? process.env.CORS_PROD_ORIGIN_STUDENT
          : process.env.CORS_DEV_ORIGIN_STUDENT;
    }
  },
  EMAIL: {
    SMTP_HOST: process.env.SMTP_HOST,
    SMTP_PORT: process.env.SMTP_PORT,
    SMTP_USER: process.env.SMTP_USER,
    SMTP_PASSWORD: process.env.SMTP_PASSWORD,
    SMTP_FROM_EMAIL: process.env.SMTP_FROM_EMAIL,
  },
  SECURE_COOKIE: isProduction,
  AWS: {
    S3: {
      BUCKET_NAME: process.env.AWS_S3_BUCKET_NAME,
      REGION: process.env.AWS_S3_REGION,
      ACCESS_KEY: process.env.AWS_S3_ACCESS_KEY_ID,
      SECRET_KEY: process.env.AWS_S3_SECRET_ACCESS_KEY,
      USER_PROFILE_IMAGE_FOLDER: 'user-profile-image',
      STUDENT_PROFILE_IMAGE_FOLDER: 'student-profile-image',
    },
  },
  AZURE: {
    STORAGE: {
      CONNECTION_STRING: process.env.AZURE_STORAGE_CONNECTION_STRING,
      CONTAINER_NAME: process.env.AZURE_STORAGE_CONTAINER_NAME,
    },
  },
  TELEGRAM: {
    BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    CHAT_ID: process.env.TELEGRAM_CHAT_ID,
  },
};

// Initialize Prisma client
export const prisma = new PrismaClient({
  // log: config.ENV === APPLICATION_ENV_TYPES.DEV ? ['error', 'warn', 'info', 'query'] : ['error'],
});

export default config;
