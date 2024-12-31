import { LoggingWinston } from '@google-cloud/logging-winston';
import { serve } from 'bun';
import { createLogger, format } from 'winston';
import { launchConsumerPostgresGoogleStorage } from './apps/consumer_postgres_google_storage';

// Initialize logging
const logger = createLogger({
  level: 'info',
  format: format.json(),
  transports: [new LoggingWinston()],
});

/**
 * Starts the server to handle incoming Scheduler events.
 */
const startServer = (): void => {
  serve({
    port: 8080,
    idleTimeout: 255,
    async fetch(req) {
      if (req.method !== 'POST') {
        return new Response('Method not allowed', { status: 405 });
      }
      try {
        await launchConsumerPostgresGoogleStorage(logger);
        return new Response('Success', { status: 200 });
      } catch (error) {
        logger.error('Error processing event:', {
          error: error instanceof Error ? error.message : String(error),
          stack: error instanceof Error ? error.stack : undefined,
        });
        return new Response('Error processing event', { status: 500 });
      }
    },
  });

  logger.info('Server listening on port 8080');
};

startServer();
