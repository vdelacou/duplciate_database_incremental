import { Pool } from 'pg';
import type { Logger } from 'winston';
import { type Result, createFail, createSuccess } from '../../../common/types/result';
import { getErrorMessage } from '../../../common/utils/error';
import type { EtlError } from '../../../core/types/etlError';
import type { EtlRepositoryService } from '../../../core/types/etlRepositoryService';

export type CreatePostgresRepositoryServiceInput = {
  pool: Pool;
  tableName: string;
  createdKey: string;
  updatedKey: string;
  logger: Logger;
  getCreatedKey: (row: Record<string, unknown>) => string;
  getIdKey: (row: Record<string, unknown>) => string;
  getPartitionRange: (partitionKeyStart: string) => { partitionStart: string; partitionEnd: string };
  isKeyGreaterThan: (key1: string, key2: string) => boolean;
};

export const createPostgresRepositoryService = (input: CreatePostgresRepositoryServiceInput): EtlRepositoryService => {
  const { pool, tableName, createdKey, updatedKey, logger, getCreatedKey, getIdKey, getPartitionRange, isKeyGreaterThan } = input;

  const fetchByKey = async (lastProcessedKey: string, keyColumn: string): Promise<Result<Record<string, unknown>[], EtlError>> => {
    try {
      logger.info(`Fetching ${tableName} with ${keyColumn} > ${lastProcessedKey}`);

      const query = `
        SELECT *
        FROM ${tableName}
        WHERE ${keyColumn} >= $1
        ORDER BY ${keyColumn} ASC
      `;

      const { rows } = await pool.query(query, [lastProcessedKey]);

      logger.info(`Get ${rows.length} ${tableName} rows from Postgres`);

      return createSuccess(rows);
    } catch (error) {
      const errorMessage = getErrorMessage(error);
      logger.error(`Error fetching ${tableName} rows by ${keyColumn}:`, errorMessage);
      return createFail({
        message: `An error occurred while fetching ${tableName} rows by ${keyColumn} on postgres.`,
        details: [errorMessage],
      });
    }
  };

  return {
    fetchByCreatedKey: (lastCreatedProcessedKey: string) => fetchByKey(lastCreatedProcessedKey, createdKey),
    fetchByUpdatedKey: (lastUpdatedProcessedKey: string) => fetchByKey(lastUpdatedProcessedKey, updatedKey),
    getCreatedKey,
    getIdKey,
    getPartitionRange,
    isKeyGreaterThan,
  };
};
