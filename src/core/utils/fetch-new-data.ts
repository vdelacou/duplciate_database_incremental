import type { Logger } from '../../common/types/observability';
import { type Result, createFail } from '../../common/types/result';
import type { EtlError } from '../types/etlError';
import type { EtlRepositoryService } from '../types/etlRepositoryService';

/**
 * Fetches new or updated data rows from repository since last processed key
 *
 * @param repositoryService - Service to interact with the data repository
 * @param lastProcessedKey - Last processed key for the specified fetch type
 * @param fetchType - Type of records to fetch ('created' or 'updated')
 * @param logger - Logger instance for tracking operations
 * @returns Result containing either the fetched records or an error
 */
export const fetchNewData = async (
  repositoryService: EtlRepositoryService,
  lastProcessedKey: string,
  fetchType: 'created' | 'updated',
  logger: Logger
): Promise<Result<Record<string, unknown>[], EtlError>> => {
  const result = fetchType === 'created' ? await repositoryService.fetchByCreatedKey(lastProcessedKey) : await repositoryService.fetchByUpdatedKey(lastProcessedKey);

  if (result.error) {
    logger.error(`Failed to fetch ${fetchType} records`, {
      error: result.error,
      lastProcessedKey,
    });
    return createFail(result.error);
  }

  logger.info(`Fetched ${result.data.length} ${fetchType} records`, {
    count: result.data.length,
    lastProcessedKey,
  });

  return result;
};
