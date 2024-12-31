import { Database } from '@google-cloud/spanner';

import type { Logger } from 'winston';
import { createFail, createSuccess, type Result } from '../../../../common/types/result';
import { getErrorMessage } from '../../../../common/utils/error';
import type { Consumer } from '../../../../consumer_postgres_google_storage';
import type { EtlError } from '../../../../core/types/etlError';
import type { EtlRepositoryService } from '../../../../core/types/etlRepositoryService';

export const createSpannerConsumerRepositoryService = (database: Database, batchSize: number, logger: Logger): EtlRepositoryService<Consumer> => {
  return {
    fetchByBatch: async (lastProcessedTimestamp: string): Promise<Result<Consumer[], EtlError>> => {
      try {
        // Query to fetch consumers with created_at > lastProcessedTimestamp

        // SELECT lucid, market, first_name, last_name, email, mobile, created_at, updated_at
        // FROM consumers
        // WHERE created_at > @lastProcessedTimestamp
        // ORDER BY created_at ASC
        // LIMIT @batchSize

        const query = {
          sql: `
            SELECT Lucid, Signature, EncryptedFirstName, EncryptedLastName, EncryptedEmail, EncryptedMobile, Sys_Create_Timestamp, Sys_Update_Timestamp
            FROM consumers
            WHERE Sys_Create_Timestamp > @lastProcessedTimestamp
            ORDER BY Sys_Create_Timestamp ASC
            LIMIT @batchSize
          `,
          params: {
            lastProcessedTimestamp: lastProcessedTimestamp,
            batchSize,
          },
        };

        // Execute the query
        const [rows] = await database.run(query);

        // Map the rows to Consumer objects
        const consumers: Consumer[] = rows.map((row) => {
          const json = row.toJSON();
          return {
            lucid: json.Lucid,
            market: json.Signature,
            first_name: json.EncryptedFirstName,
            last_name: json.EncryptedLastName,
            email: json.EncryptedEmail,
            phone: json.EncryptedMobile,
            created_at: json.Sys_Create_Timestamp,
            updated_at: json.Sys_Update_Timestamp,
          };
        });

        return createSuccess(consumers);
      } catch (error) {
        const errorMessage = getErrorMessage(error);
        logger.error('Error fetching consumers from Spanner:', errorMessage);
        return createFail({
          message: 'An error occurred while fetching consumers on Spanner.',
          details: [errorMessage],
        });
      }
    },
  };
};
