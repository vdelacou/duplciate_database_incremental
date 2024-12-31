import { Bucket } from '@google-cloud/storage';

import type { Logger } from '../../../common/types/observability';
import { createFail, createSuccess, createSuccessVoid, type Result } from '../../../common/types/result';
import { getErrorMessage } from '../../../common/utils/error';
import type { EtlError } from '../../../core/types/etlError';
import type { EtlMetadataService } from '../../../core/types/etlMetadataService';

export const createGoogleBucketConsumerEtlMetadataService = (bucket: Bucket, fileName: string, logger: Logger): EtlMetadataService => {
  const filePath = `${fileName}.txt`;

  return {
    readLastProcessedTimestamp: async (): Promise<Result<string, EtlError>> => {
      try {
        logger.info('Reading last update timestamp from GCS...');
        const file = bucket.file(filePath);

        // Check if the file exists
        const [exists] = await file.exists();
        if (!exists) {
          logger.info('File does not exist. No timestamp to read.');
          return createSuccess('1900-01-01T00:00:00Z');
        }

        // Read the file content
        const [contents] = await file.download();
        const timestamp = contents.toString();
        return createSuccess(timestamp);
      } catch (error) {
        const errorMessage = getErrorMessage(error);
        logger.error('Error reading last update timestamp from GCS:', { error: errorMessage });
        return createFail({
          message: 'Error reading last update timestamp',
          details: [errorMessage],
        });
      }
    },

    writeLastProcessedTimestamp: async (timestamp: string): Promise<Result<void, EtlError>> => {
      try {
        logger.info(`Writing last update timestamp to GCS : ${timestamp}`);
        const file = bucket.file(filePath);

        // Write the timestamp to the file
        await file.save(timestamp);
        logger.info(`Successfully wrote the timestamp to GCS : ${timestamp}`);
        return createSuccessVoid();
      } catch (error) {
        const errorMessage = getErrorMessage(error);
        logger.error('Error writing last update timestamp to GCS:', { error: errorMessage });
        return createFail({
          message: 'Error writing last update timestamp',
          details: [errorMessage],
        });
      }
    },
  };
};
