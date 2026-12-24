import { Dayjs } from 'dayjs';

export type AgendaPost = { id: string; publishDate: string; state: string };

/**
 * Lista do celular: Hoje, Amanha, proximos dias e "Precisa de voce"
 * (rascunhos e posts que nao sairam). `toLocal` define o fuso do usuario.
 */
export const groupAgenda = <T extends AgendaPost>(
  posts: T[],
  now: Dayjs,
  toLocal: (date: string) => Dayjs
) => {
  const today = now.format('YYYY-MM-DD');
  const tomorrow = now.add(1, 'day').format('YYYY-MM-DD');
  const sorted = [...posts].sort(
    (a, b) => toLocal(a.publishDate).valueOf() - toLocal(b.publishDate).valueOf()
  );
  // Falha primeiro, depois rascunhos.
  const needsYou = [
    ...sorted.filter((p) => p.state === 'ERROR'),
    ...sorted.filter((p) => p.state === 'DRAFT'),
  ];
  const days: { day: string; posts: T[] }[] = [];
  for (const post of sorted) {
    if (post.state === 'DRAFT' || post.state === 'ERROR') continue;
    const day = toLocal(post.publishDate).format('YYYY-MM-DD');
    if (day < today) continue;
    const last = days[days.length - 1];
    if (last?.day === day) last.posts.push(post);
    else days.push({ day, posts: [post] });
  }
  return {
    today: days.find((d) => d.day === today)?.posts || [],
    tomorrow: days.find((d) => d.day === tomorrow)?.posts || [],
    later: days.filter((d) => d.day > tomorrow),
    needsYou,
  };
};
