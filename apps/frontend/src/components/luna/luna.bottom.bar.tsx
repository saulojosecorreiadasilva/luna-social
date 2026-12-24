'use client';

import { FC, MouseEvent, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import clsx from 'clsx';
import dynamic from 'next/dynamic';
import { useVisibleMenu } from '@gitroom/frontend/components/layout/top.menu';
import { useProfilePermissions } from '@gitroom/frontend/hooks/use-profile-permissions';
import { LanguageComponent } from '@gitroom/frontend/components/layout/language.component';
import { SourceCredit } from '@gitroom/frontend/components/ui/source-credit.component';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
const ModeComponent = dynamic(
  () => import('@gitroom/frontend/components/layout/mode.component'),
  { ssr: false }
);

const BAR = ['/launches', '/media', '/analytics'];

export const LunaBottomBar: FC = () => {
  const t = useT();
  const path = usePathname();
  const router = useRouter();
  const menu = useVisibleMenu();
  const { canWrite } = useProfilePermissions();
  const [more, setMore] = useState(false);
  useEffect(() => setMore(false), [path]);

  // Altura realmente visivel: encolhe quando o teclado abre.
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const update = () =>
      document.documentElement.style.setProperty('--luna-vh', `${view.height}px`);
    update();
    view.addEventListener('resize', update);
    return () => view.removeEventListener('resize', update);
  }, []);

  // A linha inteira aciona o botao de tema ou de idioma.
  const press = (e: MouseEvent<HTMLDivElement>) => {
    const control = e.currentTarget.querySelector<HTMLElement>('.cursor-pointer');
    if (control && !control.contains(e.target as Node)) control.click();
  };

  const items = [...menu.first, ...menu.second];
  const rest = items.filter((i) => !BAR.includes(i.path));

  const tab = (itemPath: string, label: string) => {
    const item = items.find((i) => i.path === itemPath);
    if (!item) return <span />;
    return (
      <Link
        href={itemPath}
        className={clsx('luna-tab', path.startsWith(itemPath) && 'luna-tab-on')}
      >
        {item.icon}
        <span>{label}</span>
      </Link>
    );
  };

  return (
    <>
      {more && (
        <div className="luna-more" onClick={() => setMore(false)}>
          <div className="luna-more-sheet" onClick={(e) => e.stopPropagation()}>
            {rest.map((item) =>
              item.onClick ? (
                <button key={item.path + item.name} onClick={item.onClick}>
                  <span className="luna-more-icon">{item.icon}</span>
                  <span>{item.name}</span>
                </button>
              ) : (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={() => setMore(false)}
                >
                  <span className="luna-more-icon">{item.icon}</span>
                  <span>{item.name}</span>
                </Link>
              )
            )}
            <div className="luna-more-row" onClick={press}>
              <span className="luna-more-icon">
                <ModeComponent />
              </span>
              <span>{t('luna_theme', 'Light or dark theme')}</span>
            </div>
            <div className="luna-more-row" onClick={press}>
              <span className="luna-more-icon">
                <LanguageComponent />
              </span>
              <span>{t('luna_language', 'Language')}</span>
            </div>
            <SourceCredit />
          </div>
        </div>
      )}
      <nav className="luna-bar">
        {tab('/launches', t('calendar', 'Calendar'))}
        {tab('/media', t('media', 'Media'))}
        {canWrite ? (
          <button
            className="luna-plus"
            aria-label={t('create_post', 'Create Post')}
            onClick={() => {
              setMore(false);
              router.push('/launches?new=1');
            }}
          >
            +
          </button>
        ) : (
          <span />
        )}
        {tab('/analytics', t('luna_results', 'Results'))}
        {rest.length ? (
          <button
            className={clsx('luna-tab', more && 'luna-tab-on')}
            aria-expanded={more}
            onClick={() => setMore(!more)}
          >
            <span aria-hidden className="luna-dots">
              •••
            </span>
            <span>{t('luna_more', 'More')}</span>
          </button>
        ) : (
          <span />
        )}
      </nav>
    </>
  );
};
