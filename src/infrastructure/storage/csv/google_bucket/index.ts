import { Bucket } from '@google-cloud/storage';
import Papa from 'papaparse';
import type { Logger } from '../../../../common/types/observability';
import { type Result, createFail, createSuccessVoid } from '../../../../common/types/result';
import { getErrorMessage } from '../../../../common/utils/error';
import { type EtlError } from '../../../../core/types/etlError';
import { type EtlStorageService } from '../../../../core/types/etlStorageService';

// Factory function
export const createGoogleBucketCsvEtlStorageService = (bucket: Bucket, folderName: string, fileName: string, logger: Logger): EtlStorageService => ({
  addUpdateDataToPartition: async (
    partitionKey: string,
    getIdKey: (row: Record<string, unknown>) => string,
    data: Map<string, Record<string, unknown>>
  ): Promise<Result<void, EtlError>> => {
    try {
      const filePathAndName = `${folderName}/${partitionKey}_${fileName}.csv`;
      const file = bucket.file(filePathAndName);

      const existingData: Map<string, Record<string, unknown>> = new Map();

      // Check if file exists and load existing data
      const [exists] = await file.exists();
      if (exists) {
        const [contents] = await file.download();
        const parseResult = Papa.parse<Record<string, unknown>>(contents.toString(), {
          header: true,
          skipEmptyLines: true,
          dynamicTyping: true,
        });

        if (parseResult.errors.length > 0) {
          return createFail({
            message: 'CSV parsing errors',
            details: parseResult.errors.map((error) => error.message),
          });
        }

        parseResult.data.forEach((row) => {
          const id = getIdKey(row);
          existingData.set(id, row);
        });
      }

      const existingCount = existingData.size;
      const newDataCount = data.size;

      // Merge new data with existing data
      data.forEach((value, key) => {
        existingData.set(key, value);
      });

      const finalCount = existingData.size;
      const addedCount = finalCount - existingCount;

      logger.info(`CSV data merge statistics (${addedCount} added records) for partition ${partitionKey} :`, {
        partition: partitionKey,
        fileName: filePathAndName,
        existingRecords: existingCount,
        newRecords: newDataCount,
        addedRecords: addedCount,
        finalRecordCount: finalCount,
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
