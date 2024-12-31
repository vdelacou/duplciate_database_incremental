import { Pool } from 'pg';
import type { Logger } from 'winston';
import { createFail, createSuccess, type Result } from '../../../../common/types/result';
import { getErrorMessage } from '../../../../common/utils/error';
import type { Consumer } from '../../../../consumer_postgres_google_storage';
import type { EtlError } from '../../../../core/types/etlError';
import type { EtlRepositoryService } from '../../../../core/types/etlRepositoryService';

export const createPostgresConsumerRepositoryService = (pool: Pool, batchSize: number, logger: Logger): EtlRepositoryService<Consumer> => {
  return {
    fetchByBatch: async (lastProcessedTimestamp: string): Promise<Result<Consumer[], EtlError>> => {
      try {
        logger.info(`Fetching consumers with created_at > ${lastProcessedTimestamp}`);

        // First, count how many records exist with exactly the same timestamp
        const countQuery = `
          SELECT COUNT(*)
          FROM consumers
          WHERE created_at = $1
        `;

        const countResult = await pool.query(countQuery, [lastProcessedTimestamp]);
        const exactTimestampCount = parseInt(countResult.rows[0].count);
        logger.info(`Exact timestamp count: ${exactTimestampCount}`);

        // If we have more records with the same timestamp than our batch size,
        // we need to increase the batch size to include all of them
        const adjustedBatchSize = exactTimestampCount > batchSize ? exactTimestampCount : batchSize;
        logger.info(`Adjusted batch size to ${adjustedBatchSize} due to multiple records with same timestamp`);

        const query = `
          SELECT lucid, market, first_name, last_name, email, mobile, created_at, updated_at
          FROM consumers
          WHERE created_at >= $1
          ORDER BY created_at ASC
          LIMIT $2
        `;

        // Execute the query with potentially adjusted batch size
        const { rows } = await pool.query(query, [lastProcessedTimestamp, adjustedBatchSize]);

        // Log if batch size was adjusted
        if (adjustedBatchSize > batchSize) {
          logger.info(`Batch size adjusted from ${batchSize} to ${adjustedBatchSize} due to multiple records with same timestamp`);
        }

        // Map the rows to Consumer objects
        const consumers: Consumer[] = rows.map((row) => {
          return {
            lucid: row.lucid,
            market: row.market,
            first_name: row.first_name,
            last_name: row.last_name,
            email: row.email,
            phone: row.mobile,
            created_at: row.created_at,
            updated_at: row.updated_at,
          };
        });

        logger.info(`Fetched ${consumers.length} consumers`);

        return createSuccess(consumers);
      } catch (error) {
        const errorMessage = getErrorMessage(error);
        logger.error('Error fetching consumers:', errorMessage);
        return createFail({
          message: 'An error occurred while fetching consumers on postgres.',
          details: [errorMessage],
        });
      }
    },
  };
};
