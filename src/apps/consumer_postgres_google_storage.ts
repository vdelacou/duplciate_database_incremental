import type { Bucket } from '@google-cloud/storage';
import { Pool } from 'pg';
import { type Logger } from 'winston';
import { etlHandler } from '../core/etl';
import { createGoogleBucketEtlMetadataService } from '../infrastructure/metadata/google_bucket';
import { createPostgresRepositoryService } from '../infrastructure/repository/postgress';
import { createGoogleBucketCsvEtlStorageService } from '../infrastructure/storage/csv/google_bucket';
import { getCreatedKey, getIdKey, getPartitionRange, isKeyGreaterThan } from './consumer';

export const launchConsumerPostgresGoogleStorage = async (pool: Pool, bucket: Bucket, logger: Logger): Promise<void> => {
  try {
    const metadataService = createGoogleBucketEtlMetadataService(bucket, 'metadata-consumers', logger);
    const repositoryService = createPostgresRepositoryService({
      pool,
      tableName: 'consumers',
      createdKey: 'account_creation_date',
      updatedKey: 'last_updated_date',
      logger,
      getCreatedKey,
      getIdKey,
      getPartitionRange,
      isKeyGreaterThan,
    });
    const storageService = createGoogleBucketCsvEtlStorageService(bucket, 'consumers', 'consumers', logger);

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
