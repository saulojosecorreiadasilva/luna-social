import { Dayjs } from 'dayjs';

// Clique num dia do calendario: 09:00; se ja passou, a proxima hora cheia.
export const defaultPostHour = (day: Dayjs, now: Dayjs): Dayjs => {
  const nine = day.startOf('day').hour(9);
  return nine.isAfter(now) ? nine : now.startOf('hour').add(1, 'hour');
};
