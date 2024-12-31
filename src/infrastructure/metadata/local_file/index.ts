import { write } from 'bun';

import type { Logger } from '../../../common/types/observability';
import { createFail, createSuccess, createSuccessVoid, type Result } from '../../../common/types/result';
import { getErrorMessage } from '../../../common/utils/error';
import type { EtlError } from '../../../core/types/etlError';
import type { EtlMetadataService } from '../../../core/types/etlMetadataService';

export const createLocalFileMetadataService = (baseDir: string, filename: string, logger: Logger): EtlMetadataService => ({
  readLastProcessedTimestamp: async (): Promise<Result<string, EtlError>> => {
    try {
      logger.info('Reading last update timestamp...');
      const filePath = `${baseDir}/${filename}.txt`;
      const file = Bun.file(filePath);
      if (!(await file.exists())) {
        logger.info('File does not exist. No timestamp to read.');
        return createSuccess('1900-01-01T00:00:00Z');
      }
      const timestamp = await file.text();
      return createSuccess(timestamp);
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      logger.error('Error reading last update timestamp:', { error: errorMessage });
      return createFail({ message: 'Error reading last update timestamp', details: [errorMessage] });
    }
  },
  writeLastProcessedTimestamp: async (timestamp: string): Promise<Result<void, EtlError>> => {
    try {
      const filePath = `${baseDir}/${filename}.txt`;
      await write(filePath, `${timestamp}`);
      return createSuccessVoid();
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      logger.error('Error writing last update timestamp:', { error: errorMessage });
      return createFail({ message: 'Error writing last update timestamp', details: [errorMessage] });
    }
  },
});
