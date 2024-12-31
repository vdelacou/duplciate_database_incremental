import { describe, expect, it } from 'bun:test';

import { etlHandler } from '../etl';
import type { EtlError } from '../types/etlError';
import {
  createConsoleLogger,
  createInMemoryMetadataService,
  createInMemoryRepositoryService,
  createInMemoryStorageService,
  createTestConfig,
  type TestRowConfig,
} from './test-utils.test';

describe('etlHandler', () => {
  it('should return error when reading last processed timestamp fails', async () => {
    // Arrange
    const error: EtlError = { message: 'Failed to read timestamp' };
    const metadataService = createInMemoryMetadataService({ readError: error });
    const repositoryService = createInMemoryRepositoryService();
    const storageService = createInMemoryStorageService();
    const config = createTestConfig();

    // Act
    const result = await etlHandler<TestRowConfig>({
      inject: {
        config,
        metadataService,
        repositoryService,
        storageService,
        logger: createConsoleLogger(),
      },
    });

    // Assert
    expect(result.error).toEqual(error);
    expect(storageService.getStoredPartitions().size).toBe(0);
  });

  it('should return error when fetching batch fails', async () => {
    // Arrange
    const error: EtlError = { message: 'Failed to fetch batch' };
    const metadataService = createInMemoryMetadataService();
    const repositoryService = createInMemoryRepositoryService({ fetchError: error });
    const storageService = createInMemoryStorageService();
    const config = createTestConfig();

    // Act
    const result = await etlHandler<TestRowConfig>({
      inject: {
        config,
        metadataService,
        repositoryService,
        storageService,
        logger: createConsoleLogger(),
      },
    });

    // Assert
    expect(result.error).toEqual(error);
    expect(storageService.getStoredPartitions().size).toBe(0);
  });

  it('should return success when no rows are found', async () => {
    // Arrange
    const metadataService = createInMemoryMetadataService();
    const repositoryService = createInMemoryRepositoryService();
    const storageService = createInMemoryStorageService();
    const config = createTestConfig();

    // Act
    const result = await etlHandler<TestRowConfig>({
      inject: {
        config,
        metadataService,
        repositoryService,
        storageService,
        logger: createConsoleLogger(),
      },
    });

    // Assert
    expect(result.error).toBeUndefined();
    expect(storageService.getStoredPartitions().size).toBe(0);
  });

  it('should process single partition successfully', async () => {
    // Arrange
    const lastProcessedTime = '2024-01-01T00:00:00Z';
    const row: TestRowConfig = {
      partition: { timestamp: '2024-01-01T00:30:00Z' },
      rowId: { id: '1' },
      data: { id: '1', timestamp: '2024-01-01T00:30:00Z', value: 'test' },
    };
    const metadataService = createInMemoryMetadataService({ initialTimestamp: lastProcessedTime });
    const repositoryService = createInMemoryRepositoryService({ rows: [row.data] });
    const storageService = createInMemoryStorageService();
    const config = createTestConfig();

    // Act
    const result = await etlHandler<TestRowConfig>({
      inject: {
        config,
        metadataService,
        repositoryService,
        storageService,
        logger: createConsoleLogger(),
      },
    });

    // Assert
    expect(result.error).toBeUndefined();
    expect(storageService.getStoredPartitions().size).toBe(1);
    const firstPartition = Array.from(storageService.getStoredPartitions().values())[0];
    expect(firstPartition.get('1')).toEqual(row.data);
  });

  it('should process multiple partitions successfully', async () => {
    // Arrange
    const lastProcessedTime = '2024-01-01T00:00:00Z';
    const rows: TestRowConfig[] = [
      {
        partition: { timestamp: '2024-01-01T00:30:00Z' },
        rowId: { id: '1' },
        data: { id: '1', timestamp: '2024-01-01T00:30:00Z', value: 'test1' },
      },
      {
        partition: { timestamp: '2024-01-01T01:30:00Z' },
        rowId: { id: '2' },
        data: { id: '2', timestamp: '2024-01-01T01:30:00Z', value: 'test2' },
      },
    ];
    const metadataService = createInMemoryMetadataService({ initialTimestamp: lastProcessedTime });
    const repositoryService = createInMemoryRepositoryService({ rows: rows.map((row) => row.data) });
    const storageService = createInMemoryStorageService();
    const config = createTestConfig();

    // Act
    const result = await etlHandler<TestRowConfig>({
      inject: {
        config,
        metadataService,
        repositoryService,
        storageService,
        logger: createConsoleLogger(),
      },
    });

    // Assert
    expect(result.error).toBeUndefined();
    expect(storageService.getStoredPartitions().size).toBe(2);
  });

  it('should return error when storing partitions fails', async () => {
    // Arrange
    const lastProcessedTime = '2024-01-01T00:00:00Z';
    const row: TestRowConfig = {
      partition: { timestamp: '2024-01-01T00:30:00Z' },
      rowId: { id: '1' },
      data: { id: '1', timestamp: '2024-01-01T00:30:00Z', value: 'test' },
    };
    const storageError: EtlError = { message: 'Failed to store partition' };
    const metadataService = createInMemoryMetadataService({ initialTimestamp: lastProcessedTime });
    const repositoryService = createInMemoryRepositoryService({ rows: [row.data] });
    const storageService = createInMemoryStorageService({ addError: storageError });
    const config = createTestConfig();

    // Act
    const result = await etlHandler<TestRowConfig>({
      inject: {
        config,
        metadataService,
        repositoryService,
        storageService,
        logger: createConsoleLogger(),
      },
    });

    // Assert
    expect(result.error).toBeDefined();
    expect(result.error?.message).toBe('Failed to store some partitions');
    expect(result.error?.details).toContain(storageError.message);
  });

  it('should update last processed timestamp with latest row timestamp', async () => {
    // Arrange
    const lastProcessedTime = '2024-01-01T00:00:00Z';
    const latestTimestamp = '2024-01-01T02:30:00Z';
    const rows: TestRowConfig[] = [
      {
        partition: { timestamp: '2024-01-01T00:30:00Z' },
        rowId: { id: '1' },
        data: { id: '1', timestamp: '2024-01-01T00:30:00Z', value: 'test1' },
      },
      {
        partition: { timestamp: latestTimestamp },
        rowId: { id: '2' },
        data: { id: '2', timestamp: latestTimestamp, value: 'test2' },
      },
    ];
    const metadataService = createInMemoryMetadataService({ initialTimestamp: lastProcessedTime });
    const repositoryService = createInMemoryRepositoryService({ rows: rows.map((row) => row.data) });
    const storageService = createInMemoryStorageService();
    const config = createTestConfig();

    // Act
    await etlHandler<TestRowConfig>({
      inject: {
        config,
        metadataService,
        repositoryService,
        storageService,
        logger: createConsoleLogger(),
      },
    });

    // Assert
    const { data: updatedTimestamp } = await metadataService.readLastProcessedTimestamp();
    expect(updatedTimestamp).toEqual(latestTimestamp);
  });
});
