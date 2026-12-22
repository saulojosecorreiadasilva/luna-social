import React from 'react';

const SOURCE_URL = 'https://github.com/saulojosecorreiadasilva/luna-social';

// AGPL-3.0: link visível para o código-fonte + crédito do projeto de origem.
export const SourceCredit = ({ compact = false }: { compact?: boolean }) => (
  <div
    className={
      compact
        ? 'flex flex-col items-center gap-[4px] text-center text-[10px] leading-[1.3] text-textItemBlur'
        : 'flex flex-wrap items-center gap-x-[8px] gap-y-[2px] text-[12px] text-textItemBlur'
    }
  >
    <a
      href={SOURCE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="text-[#A78BFA] underline hover:text-white"
    >
      Código-fonte
    </a>
    <span>Baseado no Robô MultiPost e no Postiz</span>
  </div>
);
