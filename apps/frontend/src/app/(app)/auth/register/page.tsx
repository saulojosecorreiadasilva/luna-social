export const dynamic = 'force-dynamic';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import Link from 'next/link';
import { getT } from '@gitroom/react/translation/get.translation.service.backend';

// So aparece com o cadastro fechado; aberto ou com convite, o formulario e /auth.
export default async function RegisterClosed() {
  if (
    process.env.DISABLE_REGISTRATION !== 'true' ||
    (await cookies()).get('org')?.value
  ) {
    redirect('/auth');
  }
  const t = await getT();

  return (
    <div className="flex flex-col flex-1 gap-[16px] text-center">
      <p>
        {t('luna_registration_closed', 'Sign-up is closed at the moment.')}
      </p>
      <Link href="/auth/login" className="luna-button">
        {t('sign_in_1', 'Sign in')}
      </Link>
    </div>
  );
}
