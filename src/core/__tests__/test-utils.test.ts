import type { Logger } from '../../common/types/observability';
import type { Result } from '../../common/types/result';
import { createFail, createSuccess, createSuccessVoid } from '../../common/types/result';
import type { EtlError } from '../types/etlError';
import type { EtlMetadataService } from '../types/etlMetadataService';
import type { EtlRepositoryService } from '../types/etlRepositoryService';
import type { EtlStorageService } from '../types/etlStorageService';

const isKeyGreaterThan = (key1: string, key2: string): boolean => {
  if (Number.isNaN(new Date(key1).getTime())) {
    return true;
  }
  if (Number.isNaN(new Date(key2).getTime())) {
    return true;
  }
  return new Date(key1) >= new Date(key2);
};

export type TestRow = {
  id: string;
  key: string;
  value: string;
};

export const createInMemoryMetadataService = (
  options: {
    initialCreatedKey?: string;
    initialUpdatedKey?: string;
    readLastCreatedError?: EtlError;
    readLastUpdatedError?: EtlError;
    writeLastCreatedError?: EtlError;
    writeLastUpdatedError?: EtlError;
  } = {}
): EtlMetadataService => {
  let lastCreatedProcessedKey = options.initialCreatedKey ?? '2024-01-01T00:00:00Z';
  let lastUpdatedProcessedKey = options.initialUpdatedKey ?? '2024-01-01T00:00:00Z';

  return {
    readLastCreatedProcessedKey: async (): Promise<Result<string, EtlError>> => {
      if (options.readLastCreatedError) {
        return createFail(options.readLastCreatedError);
      }
      return createSuccess(lastCreatedProcessedKey);
    },
    readLastUpdatedProcessedKey: async (): Promise<Result<string, EtlError>> => {
      if (options.readLastUpdatedError) {
        return createFail(options.readLastUpdatedError);
      }
      return createSuccess(lastUpdatedProcessedKey);
    },
    writeLastCreatedProcessedKey: async (key: string): Promise<Result<void, EtlError>> => {
      if (options.writeLastCreatedError) {
        return createFail(options.writeLastCreatedError);
      }
      lastCreatedProcessedKey = key;
      return createSuccessVoid();
    },
    writeLastUpdatedProcessedKey: async (key: string): Promise<Result<void, EtlError>> => {
      if (options.writeLastUpdatedError) {
        return createFail(options.writeLastUpdatedError);
      }
      lastUpdatedProcessedKey = key;
      return createSuccessVoid();
    },
  };
};

export const createInMemoryRepositoryService = (
  options: {
    createdRows?: TestRow[];
    updatedRows?: TestRow[];
    fetchByCreatedError?: EtlError;
    fetchByUpdatedError?: EtlError;
  } = {}
): EtlRepositoryService => {
  return {
    fetchByCreatedKey: async (lastProcessedKey: string): Promise<Result<TestRow[], EtlError>> => {
      if (options.fetchByCreatedError) {
        return createFail(options.fetchByCreatedError);
      }
      const newRows = (options.createdRows ?? []).filter((row) => isKeyGreaterThan(row.key, lastProcessedKey));
      return createSuccess(newRows);
    },
    fetchByUpdatedKey: async (lastProcessedKey: string): Promise<Result<TestRow[], EtlError>> => {
      if (options.fetchByUpdatedError) {
        return createFail(options.fetchByUpdatedError);
      }
      const newRows = (options.updatedRows ?? []).filter((row) => isKeyGreaterThan(row.key, lastProcessedKey));
      return createSuccess(newRows);
    },
    getCreatedKey: (row: Record<string, unknown>): string => {
      return (row as TestRow).key;
    },
    getIdKey: (row: Record<string, unknown>): string => {
      return (row as TestRow).id;
    },
    getPartitionRange: (key: string): { partitionStart: string; partitionEnd: string } => {
      const date = new Date(key);
      const partitionStart = new Date(date.setMinutes(0, 0, 0)).toISOString();
      const partitionEnd = new Date(date.setMinutes(59, 59, 999)).toISOString();
      return { partitionStart, partitionEnd };
    },
    isKeyGreaterThan: (key1: string, key2: string): boolean => {
      return new Date(key1) > new Date(key2);
    },
  };
};

export const createInMemoryStorageService = (
  options: { addError?: EtlError } = {}
): EtlStorageService & { getStoredPartitions: () => Map<string, Map<string, Record<string, unknown>>> } => {
  const partitions = new Map<string, Map<string, Record<string, unknown>>>();

  return {
    addUpdateDataToPartition: async (
      partitionKey: string,
      getIdKey: (row: Record<string, unknown>) => string,
      data: Map<string, Record<string, unknown>>
    ): Promise<Result<void, EtlError>> => {
      if (options.addError) {
        return createFail(options.addError);
      }

      // Get the first row to determine the partition key
      const firstRow = Array.from(data.values())[0] as TestRow;
      if (!firstRow) return createSuccessVoid();

      partitions.set(partitionKey, data);
      return createSuccessVoid();
    },
    getStoredPartitions: () => partitions,
  };
};

export const createConsoleLogger = (): Logger => ({
  info: (): void => {
    // console.info(message, context);
  },
  error: (): void => {
    // console.error(message, context);
  },
});
