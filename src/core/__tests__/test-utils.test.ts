import type { Logger } from '../../common/types/observability';
import type { Result } from '../../common/types/result';
import { createFail, createSuccess, createSuccessVoid } from '../../common/types/result';
import type { EtlConfig } from '../etl';
import type { EtlError } from '../types/etlError';
import type { EtlMetadataService } from '../types/etlMetadataService';
import type { EtlRepositoryService } from '../types/etlRepositoryService';
import type { EtlStorageService } from '../types/etlStorageService';

export type TestRow = { id: string; timestamp: string; value: string };

export type TestRowConfig = {
  partition: { timestamp: string };
  rowId: { id: string };
  data: TestRow;
};

export const createTestConfig = (): EtlConfig => ({
  partitionField: 'timestamp',
  rowIdField: 'id',
  partitionIntervalMinutes: 60,
});

export const createInMemoryMetadataService = (options: { initialTimestamp?: string; readError?: EtlError; writeError?: EtlError } = {}): EtlMetadataService => {
  let lastProcessedTimestamp = options.initialTimestamp ?? '2024-01-01T00:00:00Z';

  return {
    readLastProcessedTimestamp: async (): Promise<Result<string, EtlError>> => {
      if (options.readError) {
        return createFail(options.readError);
      }
      return createSuccess(lastProcessedTimestamp);
    },
    writeLastProcessedTimestamp: async (timestamp: string): Promise<Result<void, EtlError>> => {
      if (options.writeError) {
        return createFail(options.writeError);
      }
      lastProcessedTimestamp = timestamp;
      return createSuccessVoid();
    },
  };
};

export const createInMemoryRepositoryService = (options: { rows?: TestRow[]; fetchError?: EtlError } = {}): EtlRepositoryService<TestRow> => {
  const rows = [...(options.rows ?? [])];

  return {
    fetchByBatch: async (lastProcessedTimestamp: string): Promise<Result<TestRow[], EtlError>> => {
      if (options.fetchError) {
        return createFail(options.fetchError);
      }
      const newRows = rows.filter((row) => row.timestamp > lastProcessedTimestamp);
      return createSuccess(newRows);
    },
  };
};

export const createInMemoryStorageService = (
  options: { addError?: EtlError } = {}
): EtlStorageService<TestRow> & { getStoredPartitions: () => Map<string, Map<string, TestRow>> } => {
  const partitions = new Map<string, Map<string, TestRow>>();

  return {
    addUpdateDataToPartition: async (partitionKey: string, _idFieldName: string, data: Map<string, TestRow>): Promise<Result<void, EtlError>> => {
      if (options.addError) {
        return createFail(options.addError);
      }
      partitions.set(partitionKey, new Map(data));
      return createSuccessVoid();
    },
    getStoredPartitions: () => partitions,
  };
};

export const createConsoleLogger = (): Logger => ({
  // eslint-disable-next-line no-console
  info: console.info,
  // eslint-disable-next-line no-console
  error: console.error,
});
