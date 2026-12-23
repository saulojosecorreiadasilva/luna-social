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
    <div className="luna-closed flex flex-col flex-1 items-start text-left">
      <h1 className="luna-headline">
        {t('luna_invite_title', 'Sign-up by invitation')}
      </h1>
      <p className="mb-[24px] text-[#ABA7C2]">
        {t(
          'luna_invite_text',
          'For now, Luna Social is open to guests only.'
        )}
      </p>
      <Link href="/auth/login" className="luna-button w-full">
        {t('luna_have_account', 'I already have an account')}
      </Link>
    </div>
  );
}
