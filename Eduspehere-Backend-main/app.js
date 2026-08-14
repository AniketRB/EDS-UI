import cluster from 'node:cluster';
import os from 'node:os';
import http from 'http';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import {
  apiBodyLogger,
  createLogger,
  createRequestLogger,
  errorLoggingMiddleware,
  securityLoggingMiddleware,
} from '@/middlewares/logging.middleware.js';

import v1Routes from '@/routes/v1/index.js';
import { APPLICATION_ENV_TYPES } from '@/utils/constants/app.constant.js';
import config from '@/config/app.config.js';
import path from 'node:path';
import { sendErrorTelegramMessage } from '@/services/core/notifier.service.js';
BigInt.prototype.toJSON = function () {
  const int = Number.parseInt(this.toString());
  return int ?? this.toString();
};

const __dirname = path.resolve();
// Create environment-specific logger
const logger = createLogger(config.ENV);

// If env is prod, use cluster
if (config.ENV === APPLICATION_ENV_TYPES.PROD && cluster.isPrimary) {
  // Master process
  const numCPUs = Math.max(1, Number.parseInt(process.env.WEB_CONCURRENCY || '2', 10));
  console.log(`Master ${process.pid} is running`);
  console.log(`Spawning ${numCPUs} workers...`);

  for (let i = 0; i < numCPUs; i++) {
    cluster.fork();
  }

  // Restart workers if they die
  cluster.on('exit', (worker, code, signal) => {
    console.log(`Worker ${worker.process.pid} died. Respawning...`);
    cluster.fork();
  });
} else {
  // Worker processes
  const app = express();
  const server = http.createServer(app);
  app.set('view engine', 'ejs');
  app.set('views', path.join(__dirname, 'views'));

  const limiter = rateLimit(config.rateLimit);

  // Trust proxy
  if (config.ENV === APPLICATION_ENV_TYPES.PROD) {
    app.set('trust proxy', 1);
  } else {
    app.set('trust proxy', false);
  }
  app.use(
    express.json({
      limit: '1mb',
      strict: true,
    }),
  );
  app.use(
    express.urlencoded({
      extended: true,
      limit: '1mb',
    }),
  );

  app.use(apiBodyLogger(logger));

  // Environment-specific request logging
  app.use(createRequestLogger(config.ENV, logger));

  // Security and Performance Logging
  app.use(securityLoggingMiddleware(logger));

  // Custom logging middleware
  app.use((req, res, next) => {
    req.logger = logger;
    next();
  });

  // Middleware
  app.use(
    helmet({
      contentSecurityPolicy:
        config.ENV === APPLICATION_ENV_TYPES.PROD
          ? {
              /* strict CSP configuration */
            }
          : false,
    }),
  );
  app.use(
    compression({
      filter: (req, res) =>
        !req.headers.accept?.includes('text/event-stream') && compression.filter(req, res),
    }),
  );
  app.use(cors(config.cors));

  app.use((req, res, next) => {
    if (req.originalUrl.startsWith('/api/v1/public/drop')) return next();
    return limiter(req, res, next);
  });
  app.use(cookieParser());

  // Startup Logging
  logger.info('Worker Application Starting', {
    pid: process.pid,
    environment: config.ENV,
    version: config.API_VERSION,
    timestamp: new Date().toISOString(),
  });

  // Routes
  app.get('/', (req, res) => {
    res.json({
      success: true,
      message: `Welcome to the API! 🚀`,
      environment: config.ENV,
      version: config.API_VERSION,
      worker: process.pid,
    });
  });

  app.use('/api/v1', v1Routes);

  // Handle unhandled routes
  app.use((req, res) => {
    logger.warn('Route Not Found', {
      method: req.method,
      path: req.path,
    });
    res.status(404).json({
      success: false,
      message: `Cannot ${req.method} ${req.url}`,
      error: 'Not Found',
    });
  });

  app.use(errorLoggingMiddleware(logger));

  // Start server
  // app.listen(config.PORT, () => {
  //   logger.info(`Worker ${process.pid} started at http://localhost:${config.PORT}`, {
  //     port: config.PORT,
  //     environment: config.ENV,
  //   });
  // });

  const startServer = async () => {
    try {
      server.listen(config.PORT, () => {
        logger.info(`Worker ${process.pid} started at http://localhost:${config.PORT}`, {
          port: config.PORT,
          environment: config.ENV,
        });
      });
    } catch (error) {
      console.log('Server Startup Failed', error);
      logger.error('Server Startup Failed', {
        message: error.message,
        stack: error.stack,
      });
      await sendErrorTelegramMessage(error);
      process.exit(1);
    }
  };

  startServer();
}
