import type { PartitionMap } from '../etl';
import type { EtlRepositoryService } from '../types/etlRepositoryService';
import type { EtlStorageService } from '../types/etlStorageService';

/**
 * Stores partition data and collects any errors
 */
export const storePartitionData = async (partitions: PartitionMap, storageService: EtlStorageService, repositoryService: EtlRepositoryService): Promise<string[]> => {
  const storageResults = await Promise.all(
    Array.from(partitions.entries()).map(async ([partitionKey, partitionData]) => {
      const result = await storageService.addUpdateDataToPartition(partitionKey, repositoryService.getIdKey, partitionData);
      return result.error?.message;
    })
  );

  return storageResults.filter((error): error is string => error !== undefined);
};
