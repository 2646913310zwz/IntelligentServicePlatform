import app from './app.js';
import { config } from './config/index.js';
import { testConnection } from './database/connection.js';
import { logger } from './middlewares/logger.js';

async function start(): Promise<void> {
  try {
    const dbConnected = await testConnection();
    if (dbConnected) {
      logger.info('Database connected successfully');
    } else {
      logger.warn('Database connection failed - running without database');
    }

    const server = app.listen(config.port, () => {
      logger.info(`AI Knowledge Service Platform v2.1.0`);
      logger.info(`Server running on http://localhost:${config.port}`);
      logger.info(`Environment: ${config.env}`);
    });

    process.on('SIGTERM', () => {
      logger.info('SIGTERM received, shutting down gracefully...');
      server.close(() => {
        logger.info('Server closed');
        process.exit(0);
      });
    });

    process.on('SIGINT', () => {
      logger.info('SIGINT received, shutting down gracefully...');
      server.close(() => {
        logger.info('Server closed');
        process.exit(0);
      });
    });

    process.on('unhandledRejection', (reason) => {
      logger.error('Unhandled Rejection:', reason);
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      process.exit(1);
    });

  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
