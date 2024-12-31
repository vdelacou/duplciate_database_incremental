import { addMinutes, differenceInMinutes, formatISO } from 'date-fns';

const getPartitionRangeImpl = (date: string, partitionIntervalMinutes: number): { partitionStart: string; partitionEnd: string } => {
  // Parse the input string into a Date object
  const parsedDate = new Date(date);

  // Use Unix epoch (or any fixed reference date) as the base for longer intervals
  const epochStart = new Date(0); // 1970-01-01T00:00:00Z

  // Calculate total minutes elapsed since epoch
  const minutesElapsed = differenceInMinutes(parsedDate, epochStart);

  // Determine the start of the current partition
  const partitionStart = addMinutes(epochStart, Math.floor(minutesElapsed / partitionIntervalMinutes) * partitionIntervalMinutes);

  // Determine the end of the current partition
  const partitionEnd = addMinutes(partitionStart, partitionIntervalMinutes);

  // Format the results back to ISO strings
  return {
    partitionStart: formatISO(partitionStart),
    partitionEnd: formatISO(partitionEnd),
  };
};

export const getCreatedKey = (row: Record<string, unknown>): string => row.account_creation_date as string;
export const getIdKey = (row: Record<string, unknown>): string => `${row.lucid as string}-${row.market as string}`;
export const getPartitionRange = (partitionKeyStart: string): { partitionStart: string; partitionEnd: string } => getPartitionRangeImpl(partitionKeyStart, 60 * 24 * 7);

export const isKeyGreaterThan = (key1: string, key2: string): boolean => {
  if (Number.isNaN(new Date(key1).getTime())) {
    return true;
  }
  if (Number.isNaN(new Date(key2).getTime())) {
    return true;
  }
  return new Date(key1) > new Date(key2);
};
