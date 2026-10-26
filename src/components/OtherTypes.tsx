/**
 * OtherTypes — 두 리포트의 «다른 유형도 있어요» 한 줄 세 칸. [2026-10-26 리포트 본문 개편 · 편집장 «클릭해서 이런 형도 있다를 볼 수 있게, 한 로우로 세 개»]
 * 카드를 누르면 그 아래에 한 줄 설명과 그 유형에 추천하는 동화가 펼쳐진다(한 번에 하나).
 */
import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface OtherTypeItem { key: string; label: string; img: string; blurb: string; book: string }

export const OtherTypes = ({ items }: { items: OtherTypeItem[] }) => {
  const [open, setOpen] = useState<string | null>(null);
  const cur = items.find((t) => t.key === open);
  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="다른 유형도 있어요">
      <p className="text-base font-semibold break-keep">다른 유형도 있어요</p>
      <ul className="grid grid-cols-3 gap-2">
        {items.map((t) => (
          <li key={t.key}>
            <button
              type="button" aria-expanded={open === t.key} onClick={() => setOpen(open === t.key ? null : t.key)}
              className={cn('flex w-full flex-col overflow-hidden rounded-xl border bg-background text-left', open === t.key ? 'border-primary' : 'border-border')}
            >
              <img src={t.img} alt="" className="aspect-square w-full object-cover" loading="lazy" decoding="async" />
              <span className="px-1.5 py-2 text-center text-xs font-semibold leading-snug break-keep">{t.label}</span>
            </button>
          </li>
        ))}
      </ul>
      {cur && (
        <div className="flex flex-col gap-1 rounded-xl bg-primary/10 px-4 py-3" role="region" aria-label={cur.label}>
          <p className="text-sm font-semibold break-keep">{cur.label}</p>
          <p className="text-sm break-keep">{cur.blurb}</p>
          <p className="text-sm text-muted-foreground break-keep">추천 동화 · {cur.book}</p>
        </div>
      )}
    </section>
  );
};
