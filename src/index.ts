import { LoggingWinston } from '@google-cloud/logging-winston';
import { Storage } from '@google-cloud/storage';
import { serve } from 'bun';
import { Pool, types } from 'pg';
import { createLogger, format } from 'winston';
import { launchConsumerPostgresGoogleStorage } from './apps/consumer_postgres_google_storage';
import { launchPurchasePostgresGoogleStorage } from './apps/purchase_postgres_google_storage';

// Initialize logging
const logger = createLogger({
  level: 'info',
  format: format.json(),
  transports: [new LoggingWinston()],
});

// Initialize Cloud Storage
const storage = new Storage();
const bucket = storage.bucket('oa-apmena-spacexpoc-ap-np-csv-output-bucket'); // make this configurable via env variable

// Configure PostgreSQL to return TIMESTAMP and TIMESTAMPTZ as strings
const TIMESTAMPTZ_OID = 1184; // OID for TIMESTAMPTZ
const TIMESTAMP_OID = 1114; // OID for TIMESTAMP

types.setTypeParser(TIMESTAMPTZ_OID, (val) => val); // Return value as-is (string)
types.setTypeParser(TIMESTAMP_OID, (val) => val); // Return value as-is (string)

// PostgreSQL connection pool
const pool = new Pool({
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  user: 'myuser',
  port: 5432,
  ssl: false, // Change to true for production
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
      const url = new URL(req.url);

      try {
        if (url.pathname === '/consumers') {
          const startTime = Date.now();
          await launchConsumerPostgresGoogleStorage(pool, bucket, logger);
          const totalTimeMinutes = (Date.now() - startTime) / 60000;
          logger.info(`Consumer ETL took ${totalTimeMinutes.toFixed(2)} minutes`);
          return new Response('Success', { status: 200 });
        }
        if (url.pathname === '/purchases') {
          const startTime = Date.now();
          await launchPurchasePostgresGoogleStorage(pool, bucket, logger);
          const totalTimeMinutes = (Date.now() - startTime) / 60000;
          logger.info(`Purchase ETL took ${totalTimeMinutes.toFixed(2)} minutes`);
          return new Response('Success', { status: 200 });
        }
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

/**
 * Cleanup resources on process termination.
 */
process.on('SIGTERM', async () => {
  await pool.end();
  process.exit(0);
});
