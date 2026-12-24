'use client';

import { usePathname } from 'next/navigation';
import { useMemo } from 'react';
import { useMenuItem } from '@gitroom/frontend/components/layout/top.menu';
import { useIsMobile } from '@gitroom/frontend/components/luna/use.is.mobile';
import { useT } from '@gitroom/react/translation/get.transation.service.client';
export const Title = () => {
  const path = usePathname();
  const { all: menuItems } = useMenuItem();
  const currentTitle = useMemo(() => {
    return menuItems.find((item) => path.indexOf(item.path) > -1)?.name;
  }, [path]);

  // No celular a tela tem o mesmo nome do botao da barra.
  const mobile = useIsMobile();
  const t = useT();

  return (
    <h1>
      {mobile && path.startsWith('/analytics')
        ? t('luna_results', 'Results')
        : currentTitle}
    </h1>
  );
};
