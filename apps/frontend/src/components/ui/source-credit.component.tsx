'use client';

import { useVariables } from '@gitroom/react/helpers/variable.context';

// AGPL-3.0: ligar (SHOW_SOURCE_CODE_LINK=true) antes de dar login a outra pessoa.
export const SourceCredit = () => {
  const { showSourceCodeLink } = useVariables();
  if (!showSourceCodeLink) return null;
  return (
    <a
      href="https://github.com/saulojosecorreiadasilva/luna-social"
      target="_blank"
      rel="noopener noreferrer"
      className="text-center text-[10px] text-[#A78BFA] underline hover:text-white"
    >
      Código-fonte
    </a>
  );
};
