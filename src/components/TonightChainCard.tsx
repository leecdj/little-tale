/**
 * TonightChainCard — 두 리포트(기질 `/child-report` · 양육 `/parenting-test`)가 같이 쓰는 «오늘 밤, 동화 읽고 물어보세요» 칸.
 *
 * [2026-10-22 견본 3 회신 C1-A·P2-A] 옛 «오늘 밤 서아에게» 한 줄은 무엇을 왜 묻는지가 없어 동화로 이어지지 않았다.
 * 이 칸은 한 줄로 잇는다: **왜 동화로 묻는지 → 어떤 동화 → 다 읽고 먼저 동화 이야기 → 그다음 아이 이야기 → 대답에서 보이는 것 → 만들기.**
 * 질문이 곧 동화를 만들 이유가 된다. 편집장 «« » 대신 quote» — 질문은 인용 상자로 보이고 문안에 « » 를 쓰지 않는다.
 *
 * 버튼 위계(D2-A): 결과에서는 1분이 주 버튼, 아이와 직접 만들기(15분)는 링크.
 */
import type { ReactNode } from 'react';
import { BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { FreeBookLine } from '@/components/FreeBookLine';
import { STORY_THEMES } from '@/lib/storyThemes';
import { THEME_SHORT, THEME_STORY_LINE, THEME_VALUE, type StoryThemeValue } from '@/lib/themeStoryLines';
import type { AskNames, TonightChain } from '@/lib/childReport';

export const TonightChainCard = ({
  chain, names, heroSubject, callName, theme, onQuick, onTogether, nameSlot, title, recommendWhy,
}: {
  /** [2026-10-26 리포트 본문 개편] 칸 제목 — «그래서 서아에게 이 동화를 추천해요». 없으면 옛 제목. */
  title?: string;
  /** 왜 이 아이(엄마)에게 이 동화인지 한 줄 — 책 소개 바로 아래. */
  recommendWhy?: string;
  chain: TonightChain;
  names: AskNames;
  /** «서아가» / «우리 아이가» — «… 주인공인 마법 동화». */
  heroSubject: string;
  /** 버튼 이름 — «서아» / «민준이» / 없으면 빈 문자열. */
  callName: string;
  theme: StoryThemeValue;
  onQuick: () => void;
  onTogether: () => void;
  /** 양육 리포트는 여기에 아이 이름 칸을 끼운다(D6-A). */
  nameSlot?: ReactNode;
}) => {
  const img = STORY_THEMES.find((t) => t.value === theme)?.image;
  const short = THEME_SHORT[theme];
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-primary/40 bg-primary/10 p-5" aria-label="오늘 밤, 동화 읽고 물어보세요">
      {!title && (
        <div className="flex flex-col gap-2">
          <h2 className="text-xl font-bold leading-snug break-keep">오늘 밤, 동화 읽고 물어보세요</h2>
          <p className="text-base leading-relaxed break-keep">{chain.why}</p>
        </div>
      )}
      {title && <h2 className="text-xl font-bold leading-snug break-keep">{title}</h2>}

      <div className="flex items-center gap-3 rounded-xl bg-card p-3">
        {img && <img src={img} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" loading="lazy" decoding="async" />}
        <div className="flex min-w-0 flex-col gap-0.5">
          {/* [2026-10-26 리포트→랜딩 회신 D] 랜딩 카드 칩(«마법 · 배려»)과 같은 말 — 키우는 마음까지. */}
          <p className="text-base font-semibold break-keep">{heroSubject} 주인공인 {short} 동화 · {THEME_VALUE[theme]}</p>
          <p className="text-sm text-muted-foreground break-keep">{THEME_STORY_LINE[theme]}</p>
        </div>
      </div>

      {recommendWhy && <p className="text-base leading-relaxed break-keep">{recommendWhy}</p>}

      {title && (
        <div className="flex flex-col gap-1">
          <p className="text-base font-semibold break-keep">오늘 밤, 다 읽고 이렇게 물어보세요</p>
          <p className="text-sm leading-relaxed text-muted-foreground break-keep">{chain.why}</p>
        </div>
      )}

      {nameSlot}

      <ol className="flex flex-col gap-3" aria-label="다 읽고 물어볼 질문">
        <Ask label="다 읽고 먼저 · 동화 이야기" text={chain.askBook(names)} />
        <Ask label="그다음 · 아이 이야기" text={chain.askChild(names)} />
      </ol>
      <p className="text-sm font-semibold text-primary break-keep">{chain.hear}</p>

      <div className="flex flex-col gap-2">
        <Button size="xl" className="w-full font-extrabold" onClick={onQuick}>
          <BookOpen aria-hidden />{callName ? `${callName} ` : ''}{short} 동화 만들기 · 1분
        </Button>
        <FreeBookLine />
        <Button variant="ghost" className="self-center text-base underline underline-offset-4" onClick={onTogether}>아이가 직접 만들기 · 15분</Button>
      </div>
    </section>
  );
};

/** 질문 하나 — 따옴표 대신 인용 상자(왼쪽 금빛 줄). */
const Ask = ({ label, text }: { label: string; text: string }) => (
  <li className="flex flex-col gap-1">
    <p className="text-sm font-semibold text-muted-foreground break-keep">{label}</p>
    <blockquote className="rounded-r-xl border-l-4 border-primary bg-card px-4 py-3 text-lg font-semibold leading-snug break-keep">{text}</blockquote>
  </li>
);
