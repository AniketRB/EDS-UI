import winston from 'winston';
import morgan from 'morgan';
import config, { prisma } from '@/config/app.config.js';
import { APIResponse } from '@/services/core/CustomResponse.js';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';
import { USER_TYPES } from '@/utils/constants/app.constant.js';
const APPLICATION_ENV_TYPES = Object.freeze({
  DEV: 'development',
  TEST: 'testing',
  PROD: 'production',
});

export const isSensitivePublicPath = (req) =>
  ['/api/v1/public/drop', '/api/v1/student/drop'].some((path) => req.originalUrl.startsWith(path));

// Custom log format
const logFormat = winston.format.combine(
  winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
  winston.format.errors({ stack: true }),
  winston.format.splat(),
  winston.format.json(),
);

// Create logger with dynamic configuration
export const createLogger = (env) => {
  const transports = [
    // Always have console transport
    new winston.transports.Console({
      format: winston.format.combine(winston.format.colorize(), winston.format.simple()),
    }),
  ];

  // Add file transports for production and testing
  // if (env === APPLICATION_ENV_TYPES.PROD || env === APPLICATION_ENV_TYPES.TEST) {
  transports.push(
    // Error logs
    new winston.transports.File({
      filename: 'logs/error.log',
      level: 'error',
      format: logFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
    // Combined logs
    new winston.transports.File({
      filename: 'logs/combined.log',
      format: logFormat,
      maxsize: 5242880, // 5MB
      maxFiles: 5,
    }),
  );
  // }

  return winston.createLogger({
    // level:
    //   env === APPLICATION_ENV_TYPES.PROD
    //     ? 'info' // Only critical errors in production
    //     : 'debug', // More verbose in dev/test
    level: 'info', // Keep it consistent, control verbosity via transports
    format: logFormat,
    transports: transports,
    exceptionHandlers: [
      new winston.transports.File({
        filename: 'logs/exceptions.log',
        format: logFormat,
      }),
    ],
    rejectionHandlers: [
      new winston.transports.File({
        filename: 'logs/rejections.log',
        format: logFormat,
      }),
    ],
  });
};

// Production-specific request logging middleware
export const createRequestLogger = (env, logger) => {
  // Different logging formats based on environment
  if (env === APPLICATION_ENV_TYPES.PROD) {
    return morgan('combined', {
      stream: {
        write: (message) => logger.info(message.trim()),
      },
      skip: (req, res) => isSensitivePublicPath(req) || res.statusCode < 400,
    });
  }

  // More detailed logging for dev/test
  return morgan('dev', { skip: isSensitivePublicPath });
};

// Enhanced error logging middleware
export const errorLoggingMiddleware = (logger) => (error, req, res, next) => {
  // Log the full error details
  logger.error('Unhandled Error', {
    message: error.message,
    stack: error.stack,
    method: req.method,
    path: req.path,
    bodyKeys: req.body && typeof req.body === 'object' ? Object.keys(req.body) : [],
    queryKeys: req.query && typeof req.query === 'object' ? Object.keys(req.query) : [],
    user: req.user?.id, // If authentication middleware is used
  });

  const isProd = config.ENV === APPLICATION_ENV_TYPES.PROD;
  const rawMessage = error?.message ?? 'Unknown error';

  const message =
    isProd && rawMessage.toLowerCase().includes('prisma')
      ? 'An unexpected error occurred'
      : rawMessage;

  if (error.statusCode >= 500) {
    sendErrorTelegramMessage(error);
  }

  // Respond with minimal information in production
  APIResponse.error(res, message, error.statusCode || 500);
};

// Security and Performance Logging
export const securityLoggingMiddleware = (logger) => (req, res, next) => {
  if (isSensitivePublicPath(req) || req.originalUrl.startsWith('/api/v1/drop')) {
    return next();
  }

  // Log potential security events
  const ipAddress = req.ip;
  const userAgent = req.get('User-Agent');

  // Log suspicious activities
  if (req.headers['x-forwarded-for'] && req.headers['x-forwarded-for'].split(',').length > 1) {
    logger.warn('Potential IP Spoofing Attempt', {
      ip: ipAddress,
      forwardedIps: req.headers['x-forwarded-for'],
    });
  }

  // Log unusual user agents or request patterns
  if (userAgent && userAgent.includes('python') && config.ENV === APPLICATION_ENV_TYPES.PROD) {
    logger.warn('Unusual User Agent', {
      ip: ipAddress,
      userAgent: userAgent,
    });
  }

  next();
};

// Custom logger for testing
const createCustomLogger = () => {
  const transport = new winston.transports.Console({
    format: winston.format.combine(winston.format.colorize(), winston.format.simple()),
  });

  const fileTransport = new winston.transports.File({
    filename: 'logs/customError.log',
    level: 'error',
    format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
  });

  return winston.createLogger({
    level: 'info',
    format: winston.format.combine(winston.format.timestamp(), logFormat),
    transports: [transport, fileTransport],
  });
};

/**
 * Action Logger for custom logging
 * @param {String} action
 * @returns
 */
export const actionLogger = (action) => {
  return async (req, res, next) => {
    try {
      const userInfo = req.user || req.student;

      await prisma.systemlogs.create({
        data: {
          action,
          details: `${req.method} ${req.path}`,
          ipAddress: req.ip,
          ...(userInfo?.userType === USER_TYPES.STUDENT && { student_id: userInfo?.id }),
          ...(userInfo?.userType === USER_TYPES.USER && { user_id: userInfo?.id }),
          userType: userInfo?.userType || USER_TYPES.STUDENT, // fallback
          body: req.body,
        },
      });
    } catch (err) {
      await sendErrorTelegramMessage(err);
    }
    next();
  };
};

/**
 * Log action for custom logging
 * @param {Object} req | default: null
 * @param {String} action | default: null
 * @param {Object} user | default: null
 * @param {Boolean} captureBody | default: false
 * @returns
 */
export const logAction = async (req, action, user = null, captureBody = false) => {
  try {
    const userInfo = user || req.user || req.student;
    await prisma.systemlogs.create({
      data: {
        action,
        details: `${req.method} ${req.path}`,
        ipAddress: req.ip,
        ...(userInfo?.userType === USER_TYPES.STUDENT && { student_id: userInfo?.id }),
        ...(userInfo?.userType === USER_TYPES.USER && { user_id: userInfo?.id }),
        userType: userInfo?.userType || USER_TYPES.STUDENT, // fallback
        ...(captureBody && { body: req.body }),
      },
    });
  } catch (error) {
    await sendErrorTelegramMessage(error);
  }
};
export const customLogger = createCustomLogger();

export const apiBodyLogger = (logger) => (req, res, next) => {
  // Skip GET requests
  if (req.method === 'GET') return next();

  // Credential and anonymous-safety workflows must not enter request logs.
  const skipRoutes = [
    '/api/v1/auth',
    '/api/v1/public/drop',
    '/api/v1/student/drop',
    '/api/v1/drop',
  ];

  const shouldSkip = skipRoutes.some((route) => req.originalUrl.startsWith(route));

  if (shouldSkip) return next();

  const start = Date.now();

  logger.info('API Request', {
    method: req.method,
    url: req.originalUrl,
    bodyKeys: req.body && typeof req.body === 'object' ? Object.keys(req.body) : [],
    queryKeys: req.query && typeof req.query === 'object' ? Object.keys(req.query) : [],
    params: req.params,
    user: req.user?.id,
  });

  res.on('finish', () => {
    logger.info('API Response', {
      method: req.method,
      url: req.originalUrl,
      status: res.statusCode,
      duration: `${Date.now() - start}ms`,
    });
  });

  next();
};
