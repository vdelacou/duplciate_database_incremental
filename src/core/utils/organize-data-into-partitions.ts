import type { PartitionMap } from '../etl';
import type { EtlRepositoryService } from '../types/etlRepositoryService';

/**
 * Organizes data into partitions based on key ranges
 *
 * @param rows - Array of data records to organize
 * @param repositoryService - Service to interact with the data repository
 * @param lastProcessedKey - Last processed key for reference
 * @returns Object containing partitions map and latest key
 */
export const organizeDataIntoPartitions = (
  rows: Record<string, unknown>[],
  repositoryService: EtlRepositoryService,
  lastProcessedKey: string
): {
  partitions: PartitionMap;
  latestKey: string;
} => {
  const partitions: PartitionMap = new Map();
  let latestKey = lastProcessedKey;

  for (const row of rows) {
    // Get key using the selected function
    const currentKey = repositoryService.getCreatedKey(row);

    // Get partition range for the key
    const { partitionStart, partitionEnd } = repositoryService.getPartitionRange(currentKey);
    const partitionKey = `${partitionStart}_${partitionEnd}`;

    // Initialize new partition if needed
    if (!partitions.has(partitionKey)) {
      partitions.set(partitionKey, new Map());
    }

    // Store row in appropriate partition
    const partition = partitions.get(partitionKey);
    if (partition) {
      const rowId = repositoryService.getIdKey(row);
      partition.set(rowId, row);
    }

    // Update latest key if current row has a greater key
    if (!latestKey || repositoryService.isKeyGreaterThan(currentKey, latestKey)) {
      latestKey = currentKey;
    }
  }

  return {
    partitions,
    latestKey,
  };
};
