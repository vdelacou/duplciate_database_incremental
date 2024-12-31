import { describe, expect, it } from 'bun:test';
import { etlHandler } from '../etl';
import type { EtlError } from '../types/etlError';
import { getLastProcessedKey } from '../utils/get-last-processed-key';
import { type TestRow, createConsoleLogger, createInMemoryMetadataService, createInMemoryRepositoryService, createInMemoryStorageService } from './test-utils.test';

describe('etlHandler', () => {
  describe('key comparison', () => {
    it('should handle equal keys', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const sameKey = '2024-01-01T01:30:00Z';
      const rows: TestRow[] = [
        { id: '1', key: sameKey, value: 'test1' },
        { id: '2', key: sameKey, value: 'test2' },
      ];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      const { data: updatedKey } = await metadataService.readLastCreatedProcessedKey();
      expect(updatedKey).toEqual(sameKey);
      expect(storageService.getStoredPartitions().size).toBe(1);
    });

    it('should handle keys with millisecond precision', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00.000Z';
      const rows: TestRow[] = [
        { id: '1', key: '2024-01-01T00:00:00.001Z', value: 'test1' },
        { id: '2', key: '2024-01-01T00:00:00.002Z', value: 'test2' },
      ];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      const { data: updatedKey } = await metadataService.readLastCreatedProcessedKey();
      expect(updatedKey).toEqual('2024-01-01T00:00:00.002Z');
    });

    it('should handle keys crossing day boundaries', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T23:59:59Z';
      const rows: TestRow[] = [{ id: '1', key: '2024-01-02T00:00:00Z', value: 'test1' }];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      const { data: updatedKey } = await metadataService.readLastCreatedProcessedKey();
      expect(updatedKey).toEqual('2024-01-02T00:00:00Z');
    });
  });

  describe('partition handling', () => {
    it('should create separate partitions for different hours', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [
        { id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' },
        { id: '2', key: '2024-01-01T02:30:00Z', value: 'test2' },
      ];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(storageService.getStoredPartitions().size).toBe(2);
    });

    it('should handle multiple records in the same partition', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [
        { id: '1', key: '2024-01-01T01:15:00Z', value: 'test1' },
        { id: '2', key: '2024-01-01T01:45:00Z', value: 'test2' },
      ];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(storageService.getStoredPartitions().size).toBe(1);
      const firstPartition = Array.from(storageService.getStoredPartitions().values())[0];
      expect(firstPartition.size).toBe(2);
    });
  });

  describe('edge cases', () => {
    it('should handle empty string keys', async () => {
      // Arrange
      const lastProcessedKey = '';
      const rows: TestRow[] = [{ id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' }];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeUndefined();
      const { data: updatedKey } = await metadataService.readLastCreatedProcessedKey();
      expect(updatedKey).toEqual('2024-01-01T01:30:00Z');
    });

    it('should handle duplicate row IDs with different keys', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [
        { id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' },
        { id: '1', key: '2024-01-01T02:30:00Z', value: 'test2' },
      ];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(storageService.getStoredPartitions().size).toBe(2);
    });
  });

  describe('etlHandler error handling', () => {
    it('should handle error when writing last created key', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [{ id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' }];
      const writeError: EtlError = {
        message: 'Failed to write created key',
        details: ['Write operation failed'],
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
        writeLastCreatedError: writeError,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to write created key');
      expect(result.error?.details).toEqual(['Write operation failed']);
    });

    it('should handle error when writing last updated key', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [{ id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' }];
      const writeError: EtlError = {
        message: 'Failed to write updated key',
        details: ['Update operation failed'],
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
        writeLastUpdatedError: writeError,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: [], // No created records to process
        updatedRows: rows, // Only process updated records
      });
      const storageService = createInMemoryStorageService();

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to write updated key');
      expect(result.error?.details).toEqual(['Update operation failed']);
    });

    it('should process successfully when only created batch has data', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const createdRows: TestRow[] = [{ id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' }];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: createdRows,
        updatedRows: [], // Empty updated rows
      });
      const storageService = createInMemoryStorageService();

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeUndefined();
      const { data: updatedCreatedKey } = await metadataService.readLastCreatedProcessedKey();
      expect(updatedCreatedKey).toBe('2024-01-01T01:30:00Z');
    });

    it('should process successfully when only updated batch has data', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const updatedRows: TestRow[] = [{ id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' }];

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: [], // Empty created rows
        updatedRows: updatedRows,
      });
      const storageService = createInMemoryStorageService();

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeUndefined();
      const { data: updatedKey } = await metadataService.readLastUpdatedProcessedKey();
      expect(updatedKey).toBe('2024-01-01T01:30:00Z');
    });
  });

  describe('etlHandler fetch failures', () => {
    it('should handle error when fetching created data fails', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const fetchError: EtlError = {
        message: 'Failed to fetch created data',
        details: ['Database connection error'],
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        fetchByCreatedError: fetchError,
      });
      const storageService = createInMemoryStorageService();

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to fetch created data');
      expect(result.error?.details).toEqual(['Database connection error']);
    });

    it('should handle error when fetching updated data fails', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const fetchError: EtlError = {
        message: 'Failed to fetch updated data',
        details: ['Network timeout'],
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: [], // No created records to ensure we reach updated fetch
        fetchByUpdatedError: fetchError,
      });
      const storageService = createInMemoryStorageService();

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to fetch updated data');
      expect(result.error?.details).toEqual(['Network timeout']);
    });

    it('should handle error with complex error object when fetching data', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const fetchError: EtlError = {
        message: 'Complex fetch error',
        details: ['Primary error: Connection refused', 'Secondary error: Timeout'],
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        fetchByCreatedError: fetchError,
      });
      const storageService = createInMemoryStorageService();

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Complex fetch error');
      expect(result.error?.details).toEqual(['Primary error: Connection refused', 'Secondary error: Timeout']);
    });
  });

  describe('etlHandler store failures', () => {
    it('should handle error when storing created data partition fails', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [{ id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' }];
      const storeError: EtlError = {
        message: 'Failed to store partition',
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService({
        addError: storeError,
      });

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to store some created partitions');
      expect(result.error?.details).toContain('Failed to store partition');
    });

    it('should handle error when storing updated data partition fails', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [{ id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' }];
      const storeError: EtlError = {
        message: 'Failed to store partition',
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: [], // Skip created records
        updatedRows: rows,
      });
      const storageService = createInMemoryStorageService({
        addError: storeError,
      });

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to store some updated partitions');
      expect(result.error?.details).toContain('Failed to store partition');
    });

    it('should handle multiple partition storage failures', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [
        { id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' },
        { id: '2', key: '2024-01-01T02:30:00Z', value: 'test2' },
      ];
      const storeError: EtlError = {
        message: 'Failed to store partition',
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService({
        addError: storeError,
      });

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to store some created partitions');
      expect(result.error?.details).toContain('Failed to store partition');
    });

    it('should handle error with extended error information', async () => {
      // Arrange
      const lastProcessedKey = '2024-01-01T00:00:00Z';
      const rows: TestRow[] = [{ id: '1', key: '2024-01-01T01:30:00Z', value: 'test1' }];
      const storeError: EtlError = {
        message: 'Failed to store partition',
      };

      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: lastProcessedKey,
        initialUpdatedKey: lastProcessedKey,
      });
      const repositoryService = createInMemoryRepositoryService({
        createdRows: rows,
      });
      const storageService = createInMemoryStorageService({
        addError: storeError,
      });

      // Act
      const result = await etlHandler({
        inject: {
          metadataService,
          repositoryService,
          storageService,
          logger: createConsoleLogger(),
        },
      });

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to store some created partitions');
      expect(result.error?.details).toContain('Failed to store partition');
    });
  });

  describe('getLastProcessedKey', () => {
    it('should return error when reading last created key fails', async () => {
      // Arrange
      const readError: EtlError = {
        message: 'Failed to read created key',
        details: ['Database error'],
      };
      const metadataService = createInMemoryMetadataService({
        readLastCreatedError: readError,
      });

      // Act
      const result = await getLastProcessedKey(metadataService, 'created', createConsoleLogger());

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to read created key');
      expect(result.error?.details).toEqual(['Database error']);
    });

    it('should return error when reading last updated key fails', async () => {
      // Arrange
      const readError: EtlError = {
        message: 'Failed to read updated key',
        details: ['Connection timeout'],
      };
      const metadataService = createInMemoryMetadataService({
        readLastUpdatedError: readError,
      });

      // Act
      const result = await getLastProcessedKey(metadataService, 'updated', createConsoleLogger());

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Failed to read updated key');
      expect(result.error?.details).toEqual(['Connection timeout']);
    });

    it('should return complex error object when read fails', async () => {
      // Arrange
      const readError: EtlError = {
        message: 'Complex read error',
        details: ['Primary failure', 'Secondary failure'],
      };
      const metadataService = createInMemoryMetadataService({
        readLastCreatedError: readError,
      });

      // Act
      const result = await getLastProcessedKey(metadataService, 'created', createConsoleLogger());

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Complex read error');
      expect(result.error?.details).toEqual(['Primary failure', 'Secondary failure']);
    });

    it('should handle error with only message', async () => {
      // Arrange
      const readError: EtlError = {
        message: 'Simple read error',
      };
      const metadataService = createInMemoryMetadataService({
        readLastUpdatedError: readError,
      });

      // Act
      const result = await getLastProcessedKey(metadataService, 'updated', createConsoleLogger());

      // Assert
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Simple read error');
      expect(result.error?.details).toBeUndefined();
    });

    it('should return successful result when read succeeds', async () => {
      // Arrange
      const expectedKey = '2024-01-01T00:00:00Z';
      const metadataService = createInMemoryMetadataService({
        initialCreatedKey: expectedKey,
      });

      // Act
      const result = await getLastProcessedKey(metadataService, 'created', createConsoleLogger());

      // Assert
      expect(result.error).toBeUndefined();
      expect(result.data).toBe(expectedKey);
    });
  });
});
