import { getT } from '@gitroom/react/translation/get.translation.service.backend';

export const dynamic = 'force-dynamic';
import { ReactNode } from 'react';
import loadDynamic from 'next/dynamic';
import { SourceCredit } from '@gitroom/frontend/components/ui/source-credit.component';
import { LogoTextComponent } from '@gitroom/frontend/components/ui/logo-text.component';
import { LunaClock } from '@gitroom/frontend/components/auth/luna.clock';
const ReturnUrlComponent = loadDynamic(() => import('./return.url.component'));
export default async function AuthLayout({
  children,
}: {
  children: ReactNode;
}) {
  const t = await getT();

  return (
    <div className="luna-auth">
      <ReturnUrlComponent />
      <div className="luna-auth-side">
        <div className="luna-auth-logo">
          <LogoTextComponent />
        </div>
        <LunaClock compact />
        <div className="luna-auth-form">
          <h1 className="luna-headline">
            {t('luna_headline', 'Your post goes out on time.')}
          </h1>
          <div className="flex">{children}</div>
        </div>
        <div className="luna-auth-foot">
          {t('luna_footer', 'Schedule once, publish everywhere.')}
          <SourceCredit />
        </div>
      </div>
      <div className="luna-auth-art">
        <LunaClock />
      </div>
    </div>
  );
}
