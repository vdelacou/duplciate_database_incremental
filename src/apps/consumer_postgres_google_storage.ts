import { Storage } from '@google-cloud/storage';

import { Pool, types } from 'pg';
import { type Logger } from 'winston';
import { etlHandler } from '../core/etl';
import { createGoogleBucketEtlMetadataService } from '../infrastructure/metadata/google_bucket';
import { createPostgresRepositoryService } from '../infrastructure/repository/postgress';
import { createGoogleBucketCsvEtlStorageService } from '../infrastructure/storage/csv/google_bucket/consumer';
import { getCreatedKey, getIdKey, getPartitionRange, isKeyGreaterThan } from './consumer';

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

export const launchConsumerPostgresGoogleStorage = async (logger: Logger): Promise<void> => {
  try {
    const metadataService = createGoogleBucketEtlMetadataService(bucket, 'metadata-consumers', logger);
    const repositoryService = createPostgresRepositoryService({
      pool,
      tableName: 'consumers',
      createdKey: 'account_creation_date',
      updatedKey: 'updated_at',
      logger,
      getCreatedKey,
      getIdKey,
      getPartitionRange,
      isKeyGreaterThan,
    });
    const storageService = createGoogleBucketCsvEtlStorageService(bucket, 'consumers', logger);

    // launch the etl
    const result = await etlHandler({ inject: { metadataService, repositoryService, storageService, logger } });

    if (result.error) {
      logger.error(`Error during etl: ${result.error.message}`);
    }
  } catch (error) {
    logger.error('Unexpected Error:', {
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
  process.exit(0);
});
