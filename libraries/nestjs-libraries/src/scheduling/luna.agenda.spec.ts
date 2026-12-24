import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { groupAgenda } from '@gitroom/helpers/utils/luna.agenda';

dayjs.extend(utc);
dayjs.extend(timezone);

const local = (d: string) => dayjs.utc(d).tz('America/Sao_Paulo');
const post = (id: string, publishDate: string, state = 'QUEUE') => ({
  id,
  publishDate,
  state,
});
const ids = (list: { id: string }[]) => list.map((p) => p.id);

describe('groupAgenda', () => {
  // 23/12 12:00 em Sao Paulo
  const now = local('2026-12-23T15:00:00Z');

  it('separa o dia pelo fuso de Sao Paulo, nao pelo UTC', () => {
    const agenda = groupAgenda(
      [
        // 23/12 23:30 em Sao Paulo, ja e dia 24 em UTC
        post('noite', '2026-12-24T02:30:00Z'),
        post('amanha', '2026-12-24T12:00:00Z'),
        post('depois', '2026-12-28T12:00:00Z'),
      ],
      now,
      local
    );
    expect(ids(agenda.today)).toEqual(['noite']);
    expect(ids(agenda.tomorrow)).toEqual(['amanha']);
    expect(agenda.later.map((d) => d.day)).toEqual(['2026-12-28']);
  });

  it('rascunho e falha vao para "Precisa de voce"; publicado antigo some', () => {
    const agenda = groupAgenda(
      [
        post('falhou', '2026-12-20T12:00:00Z', 'ERROR'),
        post('rascunho', '2026-12-23T18:00:00Z', 'DRAFT'),
        post('antigo', '2026-12-20T12:00:00Z', 'PUBLISHED'),
        post('saiu-hoje', '2026-12-23T12:00:00Z', 'PUBLISHED'),
      ],
      now,
      local
    );
    expect(ids(agenda.needsYou)).toEqual(['falhou', 'rascunho']);
    expect(ids(agenda.today)).toEqual(['saiu-hoje']);
    expect(agenda.later).toEqual([]);
  });

  it('falha vem antes do rascunho, mesmo com data mais nova', () => {
    const agenda = groupAgenda(
      [
        post('rascunho', '2026-12-20T12:00:00Z', 'DRAFT'),
        post('falhou', '2026-12-22T12:00:00Z', 'ERROR'),
      ],
      now,
      local
    );
    expect(ids(agenda.needsYou)).toEqual(['falhou', 'rascunho']);
  });
});
