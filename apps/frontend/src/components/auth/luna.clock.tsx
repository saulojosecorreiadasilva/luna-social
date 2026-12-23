'use client';

import { useEffect, useState } from 'react';
import { useT } from '@gitroom/react/translation/get.transation.service.client';

const CX = 460;
const CY = 440;
const point = (r: number, i: number) => {
  const a = (i * 15 * Math.PI) / 180;
  return { x: CX + r * Math.sin(a), y: CY - r * Math.cos(a) };
};

// Posts do desenho: exemplo fixo, nunca dados de alguem.
const dots = [
  { x: 635.4, y: 615.4 },
  { x: 460, y: 688 },
  { x: 220.5, y: 375.8 },
];

export const LunaClock = ({ compact = false }: { compact?: boolean }) => {
  const t = useT();
  const [small, setSmall] = useState(false);

  // Teclado aberto ou tela baixa no celular: o relogio sai da frente.
  useEffect(() => {
    const view = window.visualViewport;
    if (!compact || !view) return;
    const check = () => setSmall(view.height < 700);
    check();
    view.addEventListener('resize', check);
    return () => view.removeEventListener('resize', check);
  }, [compact]);

  if (compact && small) return null;

  const gradient = compact ? 'luna-ring-compact' : 'luna-ring';

  return (
    <svg
      className={compact ? 'luna-clock luna-clock-compact' : 'luna-clock'}
      viewBox={compact ? '82 107 756 651' : '0 0 920 900'}
      aria-hidden="true"
    >
      <defs>
        <linearGradient
          id={gradient}
          gradientUnits="userSpaceOnUse"
          x1="40"
          y1="40"
          x2="160"
          y2="160"
        >
          <stop offset="0" stopColor="#7C3AED" />
          <stop offset="0.55" stopColor="#FF2E93" />
          <stop offset="1" stopColor="#FF8A1F" />
        </linearGradient>
      </defs>
      <g className="luna-ring">
        <path
          transform={`translate(${CX} ${CY}) scale(3.875) translate(-100 -100)`}
          fillRule="evenodd"
          d="M36 100A64 64 0 1 0 164 100A64 64 0 1 0 36 100ZM55.6 93.4A52.4 52.4 0 1 1 160.4 93.4A52.4 52.4 0 1 1 55.6 93.4Z"
          fill={`url(#${gradient})`}
        />
        {Array.from({ length: 24 }, (_, i) => {
          const major = i % 6 === 0;
          const from = point(major ? 264 : 265, i);
          const to = point(major ? 278 : 273, i);
          return (
            <line
              key={i}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={major ? '#ABA7C2' : '#45435C'}
              strokeWidth={compact ? 2.9 : 1.5}
            />
          );
        })}
      </g>
      {dots.map((dot, i) => (
        <circle
          key={dot.y}
          className="luna-dot"
          style={{ animationDelay: `${0.5 + i * 0.2}s` }}
          cx={dot.x}
          cy={dot.y}
          r={(i === 2 ? 9 : 7) * (compact ? 1.4 : 1)}
          fill="#F6F4FF"
          stroke="#05060A"
          strokeWidth={compact ? 8 : 5}
        />
      ))}
      <g textAnchor="middle" fill="#F6F4FF">
        <text
          x={CX}
          y={compact ? 447 : 424}
          fontSize={compact ? 116 : 96}
          fontWeight="200"
        >
          19:00
        </text>
        <text x={CX} y={compact ? 512 : 476} fontSize={compact ? 30 : 18}>
          <tspan fill="#A78BFA">☾ </tspan>
          {compact
            ? t('luna_next_post', 'Next post')
            : t('luna_next_post_today', 'The next post goes out today')}
        </text>
        {!compact && (
          <text x={CX} y={506} fontSize="16" fill="#ABA7C2">
            {t('luna_example_next', '3 signs you are losing customers')}
          </text>
        )}
      </g>
      {!compact && (
        <>
          <g fill="#ABA7C2" fontSize="17" textAnchor="middle">
            <text x="460" y="148">0h</text>
            <text x="758" y="446">6h</text>
            <text x="162" y="446">18h</text>
          </g>
          <g className="luna-cards">
            {[
              {
                x: 663,
                y: 601,
                w: 208,
                time: '09:00',
                title: t('luna_example_hours', 'Holiday opening hours'),
              },
              {
                x: 348,
                y: 750,
                w: 224,
                time: '12:00',
                title: t('luna_example_backstage', 'This week backstage'),
              },
            ].map((card) => (
              <g key={card.time} transform={`translate(${card.x} ${card.y})`}>
                <rect
                  width={card.w}
                  height="68"
                  rx="10"
                  fill="#0F101A"
                  stroke="#26273A"
                />
                <circle cx="22" cy="22" r="5" fill="#F6F4FF" />
                <text x="36" y="27" fontSize="15" fill="#ABA7C2">
                  {card.time} · {t('luna_published', 'Published')}
                </text>
                <text x="16" y="52" fontSize="17" fill="#F6F4FF">
                  {card.title}
                </text>
              </g>
            ))}
          </g>
        </>
      )}
    </svg>
  );
};
