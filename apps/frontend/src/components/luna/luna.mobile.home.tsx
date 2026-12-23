'use client';

import { FC, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import useSWR from 'swr';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import clsx from 'clsx';
import { useFetch } from '@gitroom/helpers/utils/custom.fetch';
import { expandPosts } from '@gitroom/helpers/utils/posts.list.minify';
import { groupAgenda } from '@gitroom/helpers/utils/luna.agenda';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import { useCalendar } from '@gitroom/frontend/components/launches/calendar.context';
import { usePostActions } from '@gitroom/frontend/components/launches/calendar';
import { NewPost } from '@gitroom/frontend/components/launches/new.post';
import { AddProviderButton } from '@gitroom/frontend/components/launches/add.provider.component';
import { useProfilePermissions } from '@gitroom/frontend/hooks/use-profile-permissions';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
dayjs.extend(utc);

const toLocal = (date: string) => dayjs.utc(date).local();
const plain = (html: string) =>
  new DOMParser().parseFromString(html || '', 'text/html').body.textContent ||
  '';

export const LunaMobileHome: FC<{
  update: (reload: boolean) => Promise<void>;
  channelsOpen: boolean;
  toggleChannels: () => void;
}> = ({ update, channelsOpen, toggleChannels }) => {
  const t = useT();
  const fetch = useFetch();
  const router = useRouter();
  const search = useSearchParams();
  const { canWrite } = useProfilePermissions();
  const { integrations } = useCalendar();
  const newPost = useRef<HTMLDivElement>(null);

  // ponytail: janela fixa de 30 dias para cada lado; paginar se alguem precisar.
  const load = useCallback(async () => {
    const params = new URLSearchParams({
      display: 'month',
      customer: '',
      startDate: newDayjs().subtract(30, 'day').startOf('day').utc().format(),
      endDate: newDayjs().add(30, 'day').endOf('day').utc().format(),
    });
    return expandPosts(await (await fetch(`/posts?${params}`)).json()).posts;
  }, []);
  const { data, isLoading, mutate } = useSWR('luna-agenda', load);
  const { editPost } = usePostActions(mutate);

  // O "+" da barra chega aqui com ?new=1 e usa o mesmo botao "Criar publicacao".
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    if (search.get('new')) {
      setAsked(true);
      router.replace('/launches');
    }
  }, [search]);
  useEffect(() => {
    const button = newPost.current?.querySelector('button');
    if (asked && button) {
      setAsked(false);
      button.click();
    }
  }, [asked, integrations]);

  const now = newDayjs();
  const agenda = groupAgenda((data || []) as any[], now as any, toLocal);
  const label: Record<string, [string, string]> = {
    DRAFT: ['◌', t('luna_draft', 'Draft')],
    ERROR: ['!', t('luna_not_sent', 'Not sent')],
    QUEUE: ['☾', t('luna_scheduled', 'Scheduled')],
    PUBLISHED: ['✓', t('luna_published', 'Published')],
  };

  const card = (post: any, withDay?: boolean) => {
    const [symbol, status] = label[post.state] || label.QUEUE;
    return (
      <button
        key={post.id + post.publishDate}
        className={clsx('luna-card', post.state === 'ERROR' && 'luna-card-error')}
        onClick={editPost(post, false)}
      >
        <span className="luna-card-text">
          {plain(post.content) || t('luna_no_text', 'No text')}
        </span>
        <span className="luna-card-meta">
          {symbol} {status} ·{' '}
          {toLocal(post.publishDate).format(withDay ? 'DD/MM HH:mm' : 'HH:mm')} ·{' '}
          {post.integration?.name}
        </span>
      </button>
    );
  };

  const section = (title: string, posts: any[], empty?: string) =>
    !posts.length && !empty ? null : (
      <section key={title}>
        <h2>{title}</h2>
        {posts.length ? posts.map((p) => card(p)) : <p>{empty}</p>}
      </section>
    );

  return (
    <div className="luna-home">
      <div className="luna-home-actions">
        {canWrite && <AddProviderButton update={() => update(true)} />}
        {!!integrations.length && (
          <button
            className="luna-secondary"
            aria-expanded={channelsOpen}
            onClick={toggleChannels}
          >
            {t('luna_my_channels', 'My channels')}
          </button>
        )}
      </div>
      <div ref={newPost} hidden>
        {canWrite && !!integrations.length && <NewPost />}
      </div>
      {isLoading ? (
        <p>{t('loading', 'Loading...')}</p>
      ) : (
        <>
          {section(
            `${t('today', 'Today')}, ${now.format('DD/MM')}`,
            agenda.today,
            t('luna_nothing_today', 'Nothing for today.')
          )}
          {section(t('luna_tomorrow', 'Tomorrow'), agenda.tomorrow)}
          {agenda.later.map((d) =>
            section(dayjs(d.day).format('dddd, DD/MM'), d.posts)
          )}
          {!!agenda.needsYou.length && (
            <section>
              <h2>{t('luna_needs_you', 'Needs you')}</h2>
              {agenda.needsYou.map((p) => card(p, true))}
            </section>
          )}
        </>
      )}
    </div>
  );
};
