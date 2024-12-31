import { LoggingWinston } from '@google-cloud/logging-winston';
import { Storage } from '@google-cloud/storage';

import { Pool, types } from 'pg';
import { createLogger, format, type Logger } from 'winston';
import { etlHandler, type EtlConfig } from './core/etl';
import { createGoogleBucketConsumerEtlMetadataService } from './infrastructure/metadata/google_bucket';
import { createPostgresConsumerRepositoryService } from './infrastructure/repository/postgress/consumer';
import { createGoogleBucketCsvConsumerEtlStorageService } from './infrastructure/storage/csv/google_bucket/consumer';

const POSTGRES_BATCH_SIZE = 10;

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

export type Consumer = {
  lucid: string;
  market: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  created_at: string;
  updated_at: string;
};

type ConsumerRow = {
  partition: { created_at: string };
  rowId: { lucid: string };
  data: Consumer;
};

const createConfig = (): EtlConfig => ({
  partitionField: 'created_at',
  rowIdField: 'lucid',
  partitionIntervalMinutes: 60,
});

export const launchConsumerPostgresGoogleStorage = async (logger: Logger): Promise<void> => {
  try {
    const config = createConfig();
    const metadataService = createGoogleBucketConsumerEtlMetadataService(bucket, 'metadata-consumers-created_at.txt', logger);
    const repositoryService = createPostgresConsumerRepositoryService(pool, POSTGRES_BATCH_SIZE, logger);
    const storageService = createGoogleBucketCsvConsumerEtlStorageService(bucket, logger);

    // launch the etl
    const result = await etlHandler<ConsumerRow>({ inject: { config, metadataService, repositoryService, storageService, logger } });

    if (result.error) {
      throw new Error(result.error.message);
    }
  } catch (error) {
    logger.error('Error processing event:', {
      error: error instanceof Error ? error.message : String(error),
      stack: error instanceof Error ? error.stack : undefined,
    });
  }
};

/**
 * Cleanup resources on process termination.
 */
process.on('SIGTERM', async () => {
  await pool.end();
  const logger = createLogger({
    level: 'info',
    format: format.json(),
    transports: [new LoggingWinston()],
  });
  logger.info('Database connection pool closed');
  process.exit(0);
});
