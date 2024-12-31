import { addMinutes, differenceInMinutes, formatISO, startOfDay } from 'date-fns';

export const getPartitionRangeImpl = (date: string, partitionIntervalMinutes: number): { partitionStart: string; partitionEnd: string } => {
  // Parse the input string into a Date object
  const parsedDate = new Date(date);

  // Get the start of the day in UTC
  const startOfDayUTC = startOfDay(parsedDate);

  // Calculate the minutes elapsed since the start of the day
  const minutesElapsed = differenceInMinutes(parsedDate, startOfDayUTC);

  // Determine the start of the current partition
  const partitionStart = addMinutes(startOfDayUTC, Math.floor(minutesElapsed / partitionIntervalMinutes) * partitionIntervalMinutes);

  // Determine the end of the current partition
  const partitionEnd = addMinutes(partitionStart, partitionIntervalMinutes);

  // Format the results back to ISO strings
  return {
    partitionStart: formatISO(partitionStart),
    partitionEnd: formatISO(partitionEnd),
  };
};

export const getCreatedKey = (row: Record<string, unknown>): string => row.created_at as string;
export const getIdKey = (row: Record<string, unknown>): string => `${row.lucid as string}-${row.market as string}`;
export const getPartitionRange = (partitionKeyStart: string): { partitionStart: string; partitionEnd: string } => getPartitionRangeImpl(partitionKeyStart, 60);

export const isKeyGreaterThan = (key1: string, key2: string): boolean => {
  if (Number.isNaN(new Date(key1).getTime())) {
    return true;
  }
  if (Number.isNaN(new Date(key2).getTime())) {
    return true;
  }
  return new Date(key1) > new Date(key2);
};
