import dayjs from 'dayjs';
import { defaultPostHour } from '@gitroom/helpers/utils/default.post.hour';

describe('defaultPostHour', () => {
  const fmt = (day: string, now: string) =>
    defaultPostHour(dayjs(day).endOf('day'), dayjs(now)).format(
      'YYYY-MM-DD HH:mm'
    );

  it('usa 09:00 num dia futuro', () => {
    expect(fmt('2026-12-25', '2026-12-23T15:20')).toBe('2026-12-25 09:00');
  });

  it('usa 09:00 hoje quando ainda nao passou', () => {
    expect(fmt('2026-12-23', '2026-12-23T07:40')).toBe('2026-12-23 09:00');
  });

  it('usa a proxima hora cheia hoje quando 09:00 ja passou', () => {
    expect(fmt('2026-12-23', '2026-12-23T15:20')).toBe('2026-12-23 16:00');
  });

  it('depois das 23h vai para 00:00 do dia seguinte', () => {
    expect(fmt('2026-12-23', '2026-12-23T23:10')).toBe('2026-12-24 00:00');
  });
});
