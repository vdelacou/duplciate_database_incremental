import type { Logger } from '../common/types/observability';
import { createFail, createSuccessVoid, type Result } from '../common/types/result';
import type { EtlError } from './types/etlError';
import type { EtlMetadataService } from './types/etlMetadataService';
import type { EtlRepositoryService } from './types/etlRepositoryService';
import type { EtlStorageService } from './types/etlStorageService';
import type { SupportedDataTypes } from './types/supportedDataTypes';
import { getPartitionRange } from './utils/partition';

type Row<T extends string, U extends string> = {
  partition: { [K in T]: string };
  rowId: { [K in U]: string };
  data: Record<string, SupportedDataTypes>; // Additional dynamic fields
};

export type EtlConfig = {
  partitionField: string;
  rowIdField: string;
  partitionIntervalMinutes: number;
};

type EtlInput<T extends Row<EtlConfig['partitionField'], EtlConfig['rowIdField']>> = {
  inject: {
    config: EtlConfig;
    metadataService: EtlMetadataService;
    repositoryService: EtlRepositoryService<T['data']>;
    storageService: EtlStorageService<T['data']>;
    logger: Logger;
  };
};

export const etlHandler = async <T extends Row<EtlConfig['partitionField'], EtlConfig['rowIdField']>>(input: EtlInput<T>): Promise<Result<void, EtlError>> => {
  const { config, metadataService, repositoryService, storageService, logger } = input.inject;

  // Read the last processed timestamp from the metadata service
  const { data: lastProcessedTimestamp, error: readLastProcessedTimestampError } = await metadataService.readLastProcessedTimestamp();
  if (readLastProcessedTimestampError) return createFail(readLastProcessedTimestampError);
  logger.info(`Last processed timestamp: ${lastProcessedTimestamp}`);

  // Fetch rows from the repository service
  const { data: rows, error: fetchByBatchError } = await repositoryService.fetchByBatch(lastProcessedTimestamp);
  if (fetchByBatchError) return createFail(fetchByBatchError);
  logger.info(`Fetched ${rows.length} rows`);

  // If no rows are fetched, return success
  if (rows.length === 0) {
    logger.info('No rows fetched, skipping ETL');
    return createSuccessVoid();
  }

  // Process each row and partition the data
  const partitions = new Map<string, Map<string, T['data']>>();
  let latestTimestamp = lastProcessedTimestamp;
  for (const row of rows) {
    const partitionTimestamp = row[config.partitionField] as unknown as string;

    const { partitionStart, partitionEnd } = getPartitionRange(partitionTimestamp, config.partitionIntervalMinutes);
    const partitionKey = `${partitionStart}_${partitionEnd}`;

    if (!partitions.has(partitionKey)) {
      partitions.set(partitionKey, new Map());
    }

    const partitionFound = partitions.get(partitionKey);
    if (partitionFound) {
      const id = row[config.rowIdField] as unknown as string;
      partitionFound.set(id, row);
    }

    if (!latestTimestamp || new Date(partitionTimestamp) > new Date(latestTimestamp)) {
      latestTimestamp = partitionTimestamp;
    }
  }

  // Add or replace to the storage service the data in the partition using the id field as the key
  const addDataToPartitionResults = await Promise.all(
    Array.from(partitions.entries()).map(async ([partitionKey, partitionData]) => {
      const result = await storageService.addUpdateDataToPartition(partitionKey, config.partitionField, partitionData);
      return { partitionKey, result };
    })
  );

  // If there are errors, return an error
  const errorMessages = addDataToPartitionResults.map(({ result }) => ({ error: result.error?.message })).flatMap(({ error }) => (error ? [error] : []));
  if (errorMessages.length > 0) {
    return createFail({ message: 'Failed to store some partitions', details: errorMessages });
  }

  // Write the latest timestamp to the metadata service
  await metadataService.writeLastProcessedTimestamp(latestTimestamp);

  return createSuccessVoid();
};
