import type { Result } from '../../common/types/result';
import type { EtlError } from './etlError';

export type EtlStorageService<T> = {
  addUpdateDataToPartition: (partitionKey: string, idFieldName: string, data: Map<string, T>) => Promise<Result<void, EtlError>>;
};
