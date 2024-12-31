import type { Result } from '../../common/types/result';
import type { EtlError } from './etlError';

export type EtlRepositoryService<T> = {
  fetchByBatch: (lastProcessedTimestamp: string) => Promise<Result<T[], EtlError>>;
};
