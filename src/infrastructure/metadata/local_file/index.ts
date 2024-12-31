import { write } from 'bun';
import type { Logger } from '../../../common/types/observability';
import { createFail, createSuccess, createSuccessVoid, type Result } from '../../../common/types/result';
import { getErrorMessage } from '../../../common/utils/error';
import type { EtlError } from '../../../core/types/etlError';
import type { EtlMetadataService } from '../../../core/types/etlMetadataService';

export const createLocalFileMetadataService = (baseDir: string, filename: string, logger: Logger): EtlMetadataService => {
  const defaultKey = '1900-01-01T00:00:00Z';
  const getFilePath = (type: 'created' | 'updated'): string => `${baseDir}/${filename}_${type}.txt`;

  const readKeyFromFile = async (type: 'created' | 'updated'): Promise<Result<string, EtlError>> => {
    try {
      logger.info(`Reading last ${type} processed key...`);
      const filePath = getFilePath(type);
      const file = Bun.file(filePath);

      if (!(await file.exists())) {
        logger.info(`File does not exist. No ${type} key to read.`);
        return createSuccess(defaultKey);
      }

      const key = await file.text();
      return createSuccess(key);
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      logger.error(`Error reading last ${type} processed key:`, { error: errorMessage });
      return createFail({
        message: `Error reading last ${type} processed key`,
        details: [errorMessage],
      });
    }
  };

  const writeKeyToFile = async (key: string, type: 'created' | 'updated'): Promise<Result<void, EtlError>> => {
    try {
      const filePath = getFilePath(type);
      logger.info(`Writing last ${type} processed key: ${key}`);
      await write(filePath, key);
      logger.info(`Successfully wrote the ${type} key: ${key}`);
      return createSuccessVoid();
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      logger.error(`Error writing last ${type} processed key:`, { error: errorMessage });
      return createFail({
        message: `Error writing last ${type} processed key`,
        details: [errorMessage],
      });
    }
  };

  return {
    readLastCreatedProcessedKey: async (): Promise<Result<string, EtlError>> => {
      return readKeyFromFile('created');
    },

    writeLastCreatedProcessedKey: async (key: string): Promise<Result<void, EtlError>> => {
      return writeKeyToFile(key, 'created');
    },

    readLastUpdatedProcessedKey: async (): Promise<Result<string, EtlError>> => {
      return readKeyFromFile('updated');
    },

    writeLastUpdatedProcessedKey: async (key: string): Promise<Result<void, EtlError>> => {
      return writeKeyToFile(key, 'updated');
    },
  };
};
