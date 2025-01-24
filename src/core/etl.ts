import type { Logger } from '../common/types/observability';
import { createFail, createSuccess, createSuccessVoid, type Result } from '../common/types/result';
import type { EtlError } from './types/etlError';
import type { EtlMetadataService } from './types/etlMetadataService';
import type { EtlRepositoryService } from './types/etlRepositoryService';
import type { EtlStorageService } from './types/etlStorageService';
import { fetchNewData } from './utils/fetch-new-data';
import { getLastProcessedKey } from './utils/get-last-processed-key';
import { organizeDataIntoPartitions } from './utils/organize-data-into-partitions';
import { storePartitionData } from './utils/store-partition-data';

type EtlDependencies = {
  inject: {
    metadataService: EtlMetadataService;
    repositoryService: EtlRepositoryService;
    storageService: EtlStorageService;
    logger: Logger;
  };
};

export type PartitionData = Map<string, Record<string, unknown>>;
export type PartitionMap = Map<string, PartitionData>;

type KeyType = 'created' | 'updated';

/**
 * Processes a batch of records (either created or updated)
 */
const processBatch = async (dependencies: EtlDependencies, keyType: KeyType, lastProcessedKey: string): Promise<Result<string | void, EtlError>> => {
  const { repositoryService, storageService, logger } = dependencies.inject;

  // 1. Fetch data
  const dataResult = await fetchNewData(repositoryService, lastProcessedKey, keyType, logger);
  if (dataResult.error) {
    return createFail(dataResult.error);
  }

  // 2. Early return if no new data
  if (dataResult.data.length === 0) {
    logger.info(`No new ${keyType} records to process`);
    return createSuccessVoid();
  }

  // 3. Organize data into partitions
  const { partitions, latestKey } = organizeDataIntoPartitions(dataResult.data, repositoryService, lastProcessedKey);

  // 4. Store partition data
  const errors = await storePartitionData(partitions, storageService, repositoryService);
  if (errors.length > 0) {
    return createFail({
      message: `Failed to store some ${keyType} partitions`,
      details: errors,
    });
  }

  return createSuccess(latestKey);
};

/**
 * Main ETL handler that orchestrates the extract, transform, and load process
 * First processes created records, then processes updated records
 */
export const etlHandler = async (dependencies: EtlDependencies): Promise<Result<void, EtlError>> => {
  const { metadataService, logger } = dependencies.inject;

  // Process created records
  logger.info('Starting to process created records');
  const createdKeyResult = await getLastProcessedKey(metadataService, 'created', logger);
  if (createdKeyResult.error) return createFail(createdKeyResult.error);

  const createResult = await processBatch(dependencies, 'created', createdKeyResult.data);
  if (createResult.error) return createFail(createResult.error);

  if (createResult.data) {
    const writeResult = await metadataService.writeLastCreatedProcessedKey(createResult.data);
    if (writeResult.error) return createFail(writeResult.error);
  }

  // Process updated records
  // logger.info('Starting to process updated records');
  // const updatedKeyResult = await getLastProcessedKey(metadataService, 'updated', logger);
  // if (updatedKeyResult.error) return createFail(updatedKeyResult.error);

  // const updateResult = await processBatch(dependencies, 'updated', updatedKeyResult.data);
  // if (updateResult.error) return createFail(updateResult.error);

  // if (updateResult.data) {
  //   const writeResult = await metadataService.writeLastUpdatedProcessedKey(updateResult.data);
  //   if (writeResult.error) return createFail(writeResult.error);
  // }

  logger.info('ETL process completed successfully');
  return createSuccessVoid();
};
