import type { Result } from '../../common/types/result';
import type { EtlError } from './etlError';

export type EtlMetadataService = {
  readLastProcessedTimestamp: () => Promise<Result<string, EtlError>>;
  writeLastProcessedTimestamp: (timestamp: string) => Promise<Result<void, EtlError>>;
};
