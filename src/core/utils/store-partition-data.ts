import type { PartitionMap } from '../etl';
import type { EtlRepositoryService } from '../types/etlRepositoryService';
import type { EtlStorageService } from '../types/etlStorageService';

/**
 * Stores partition data one by one and collects any errors.
 */
export const storePartitionData = async (partitions: PartitionMap, storageService: EtlStorageService, repositoryService: EtlRepositoryService): Promise<string[]> => {
  const errors: string[] = [];

  for (const [partitionKey, partitionData] of partitions.entries()) {
    try {
      const result = await storageService.addUpdateDataToPartition(partitionKey, repositoryService.getIdKey, partitionData);
      if (result.error?.message) {
        errors.push(result.error.message);
      }
    } catch (err) {
      // Optionally handle unexpected errors
      errors.push(`Error processing partition ${partitionKey}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  return errors;
};
