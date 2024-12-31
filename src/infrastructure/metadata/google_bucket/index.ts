import { Bucket } from '@google-cloud/storage';
import type { Logger } from '../../../common/types/observability';
import { createFail, createSuccess, createSuccessVoid, type Result } from '../../../common/types/result';
import { getErrorMessage } from '../../../common/utils/error';
import type { EtlError } from '../../../core/types/etlError';
import type { EtlMetadataService } from '../../../core/types/etlMetadataService';

export const createGoogleBucketEtlMetadataService = (bucket: Bucket, fileName: string, logger: Logger): EtlMetadataService => {
  const createdKeyPath = `${fileName}_created.txt`;
  const updatedKeyPath = `${fileName}_updated.txt`;
  const defaultKey = '1900-01-01T00:00:00Z';

  const readKeyFromFile = async (filePath: string, keyType: 'created' | 'updated'): Promise<Result<string, EtlError>> => {
    try {
      logger.info(`Reading last ${keyType} processed key from GCS...`);
      const file = bucket.file(filePath);

      const [exists] = await file.exists();
      if (!exists) {
        logger.info(`File does not exist. No ${keyType} key to read.`);
        return createSuccess(defaultKey);
      }

      const [contents] = await file.download();
      const key = contents.toString();
      return createSuccess(key);
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      logger.error(`Error reading last ${keyType} processed key from GCS:`, { error: errorMessage });
      return createFail({
        message: `Error reading last ${keyType} processed key`,
        details: [errorMessage],
      });
    }
  };

  const writeKeyToFile = async (filePath: string, key: string, keyType: 'created' | 'updated'): Promise<Result<void, EtlError>> => {
    try {
      logger.info(`Writing last ${keyType} processed key to GCS: ${key}`);
      const file = bucket.file(filePath);

      await file.save(key);
      logger.info(`Successfully wrote the ${keyType} key to GCS: ${key}`);
      return createSuccessVoid();
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      logger.error(`Error writing last ${keyType} processed key to GCS:`, { error: errorMessage });
      return createFail({
        message: `Error writing last ${keyType} processed key`,
        details: [errorMessage],
      });
    }
  };

  return {
    readLastCreatedProcessedKey: async (): Promise<Result<string, EtlError>> => {
      return readKeyFromFile(createdKeyPath, 'created');
    },

    writeLastCreatedProcessedKey: async (key: string): Promise<Result<void, EtlError>> => {
      return writeKeyToFile(createdKeyPath, key, 'created');
    },

    readLastUpdatedProcessedKey: async (): Promise<Result<string, EtlError>> => {
      return readKeyFromFile(updatedKeyPath, 'updated');
    },

    writeLastUpdatedProcessedKey: async (key: string): Promise<Result<void, EtlError>> => {
      return writeKeyToFile(updatedKeyPath, key, 'updated');
    },
  };
};
