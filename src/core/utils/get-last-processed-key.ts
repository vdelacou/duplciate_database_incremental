import type { Logger } from '../../common/types/observability';
import type { Result } from '../../common/types/result';
import type { EtlError } from '../types/etlError';
import type { EtlMetadataService } from '../types/etlMetadataService';

/**
 * Fetches the last processed key for either created or updated records
 * from the metadata service
 *
 * @param metadataService - Service to interact with ETL metadata
 * @param keyType - Type of key to retrieve ('created' or 'updated')
 * @param logger - Logger instance for tracking operations
 * @returns Result containing either the key or an error
 */
export const getLastProcessedKey = async (metadataService: EtlMetadataService, keyType: 'created' | 'updated', logger: Logger): Promise<Result<string, EtlError>> => {
  const result = keyType === 'created' ? await metadataService.readLastCreatedProcessedKey() : await metadataService.readLastUpdatedProcessedKey();

  if (result.error) {
    logger.error(`Failed to read last ${keyType} processed key`, {
      error: result.error,
    });
    return result;
  }

  logger.info(`Last ${keyType} processed key: ${result.data}`);
  return result;
};
