import { write } from 'bun';
import Papa from 'papaparse';
import type { Logger } from 'winston';
import { type Result, createFail, createSuccessVoid } from '../../../../../common/types/result';
import { getErrorMessage } from '../../../../../common/utils/error';
import type { EtlError } from '../../../../../core/types/etlError';
import type { EtlStorageService } from '../../../../../core/types/etlStorageService';

// Factory function
export const createLocalFileCsvEtlStorageService = (baseDir: string, fileName: string, logger: Logger): EtlStorageService => ({
  addUpdateDataToPartition: async (
    partitionKey: string,
    getIdKey: (row: Record<string, unknown>) => string,
    data: Map<string, Record<string, unknown>>
  ): Promise<Result<void, EtlError>> => {
    try {
      const filePath = `${baseDir}/${partitionKey}_${fileName}.csv`;
      const file = Bun.file(filePath);
      const existingData: Map<string, Record<string, unknown>> = new Map();

      // Check if file exists and load existing data
      if (await file.exists()) {
        const contents = await file.text();
        const parseResult = Papa.parse<Record<string, unknown>>(contents, {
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
        fileName: filePath,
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

      // Write the updated CSV to the local file system
      await write(filePath, csvString);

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
