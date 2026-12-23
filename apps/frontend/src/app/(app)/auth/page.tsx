import { internalFetch } from '@gitroom/helpers/utils/internal.fetch';
export const dynamic = 'force-dynamic';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { Register } from '@gitroom/frontend/components/auth/register';
import { Metadata } from 'next';
import { isGeneralServerSide } from '@gitroom/helpers/utils/is.general.server.side';
export const metadata: Metadata = {
  title: `${isGeneralServerSide() ? 'Luna Social' : 'Gitroom'} Register`,
  description: '',
};
export default async function Auth(params: {searchParams: Promise<{provider: string}>}) {
  // Convite presente (cookie `org`, setado pelo proxy a partir do `?org=`):
  // esconde o campo Empresa (convidado nao cria workspace proprio).
  const hasInvite = !!(await cookies()).get('org')?.value;
  if (process.env.DISABLE_REGISTRATION === 'true') {
    // Um convite valido tambem libera o formulario de registro mesmo com o
    // registro publico desativado. A validade do convite (assinatura +
    // expiracao do JWT) e reforcada pelo backend em /auth/register; aqui e UX.
    const canRegister =
      hasInvite ||
      (await (await internalFetch('/auth/can-register')).json()).register;
    if (!canRegister && !(await params?.searchParams)?.provider) {
      const query = new URLSearchParams(await params.searchParams).toString();
      redirect(`/auth/login${query ? `?${query}` : ''}`);
    }
  }
  return <Register invited={hasInvite} />;
}
