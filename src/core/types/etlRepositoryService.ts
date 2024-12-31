import type { Result } from '../../common/types/result';
import type { EtlError } from './etlError';

export type EtlRepositoryService = {
  fetchByCreatedKey: (lastCreatedProcessedKey: string) => Promise<Result<Record<string, unknown>[], EtlError>>;
  getCreatedKey: (row: Record<string, unknown>) => string;
  getIdKey: (row: Record<string, unknown>) => string;
  getPartitionRange: (partitionKeyStart: string) => { partitionStart: string; partitionEnd: string };
  isKeyGreaterThan: (key1: string, key2: string) => boolean;
  fetchByUpdatedKey: (lastUpdatedProcessedKey: string) => Promise<Result<Record<string, unknown>[], EtlError>>;
};
