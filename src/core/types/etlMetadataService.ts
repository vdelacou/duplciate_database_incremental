import type { Result } from '../../common/types/result';
import type { EtlError } from './etlError';

export type EtlMetadataService = {
  readLastCreatedProcessedKey: () => Promise<Result<string, EtlError>>;
  writeLastCreatedProcessedKey: (key: string) => Promise<Result<void, EtlError>>;
  readLastUpdatedProcessedKey: () => Promise<Result<string, EtlError>>;
  writeLastUpdatedProcessedKey: (key: string) => Promise<Result<void, EtlError>>;
};
