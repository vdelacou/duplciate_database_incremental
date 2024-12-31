import { Bucket } from '@google-cloud/storage';
import Papa from 'papaparse';
import type { Logger } from '../../../../../common/types/observability';
import { type Result, createFail, createSuccessVoid } from '../../../../../common/types/result';
import { getErrorMessage } from '../../../../../common/utils/error';
import type { Consumer } from '../../../../../consumer_postgres_google_storage';
import { type EtlError } from '../../../../../core/types/etlError';
import { type EtlStorageService } from '../../../../../core/types/etlStorageService';

// Factory function
export const createGoogleBucketCsvConsumerEtlStorageService = (bucket: Bucket, logger: Logger): EtlStorageService<Consumer> => ({
  addUpdateDataToPartition: async (partitionKey: string, idFieldName: string, data: Map<string, Consumer>): Promise<Result<void, EtlError>> => {
    try {
      const filePathAndName = `${partitionKey}_consumers.csv`;
      const file = bucket.file(filePathAndName);

      const existingData: Map<string, Consumer> = new Map();

      // Check if file exists and load existing data
      const [exists] = await file.exists();
      if (exists) {
        const [contents] = await file.download();
        const parseResult = Papa.parse<Consumer>(contents.toString(), {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
        });

        if (parseResult.errors.length > 0) {
          throw new Error(`CSV parsing errors: ${JSON.stringify(parseResult.errors)}`);
        }
        parseResult.data.forEach((row: Consumer) => {
          const id = row[idFieldName as keyof Consumer] as string;
          existingData.set(id, row);
        });
      }

      logger.info(`Saving ${data.size - existingData.size} new consumers for partition ${partitionKey}`);

      // Merge new data with existing data
      data.forEach((value, key) => {
        existingData.set(key, value);
      });

      // Convert data to CSV using Papaparse
      const dataArray = Array.from(existingData.values());
      const csvString = Papa.unparse(dataArray, {
        header: true,
        newline: '\n',
      });

      // Upload the updated CSV to GCS
      await file.save(csvString);

      return createSuccessVoid();
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      logger.error('Error adding or updating data to partition:', { error: errorMessage });
      return createFail({
        message: 'Failed to update partition data',
        details: [errorMessage],
      });
    }
  },
});
