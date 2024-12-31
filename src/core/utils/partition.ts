import { addMinutes, differenceInMinutes, formatISO, startOfDay } from 'date-fns';

export const getPartitionRange = (date: string, partitionIntervalMinutes: number): { partitionStart: string; partitionEnd: string } => {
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
