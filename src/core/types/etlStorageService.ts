import type { Result } from '../../common/types/result';
import type { EtlError } from './etlError';

export type EtlStorageService = {
  addUpdateDataToPartition: (
    partitionKey: string,
    getIdKey: (row: Record<string, unknown>) => string,
    mapPartitionData: Map<string, Record<string, unknown>>
  ) => Promise<Result<void, EtlError>>;
};
