import { ChildDot } from '@/components/HeroTalkCard';
import { PenLine, Sparkles, X } from 'lucide-react';

/**
 * 랜딩 «몰라» 섹션 — **그냥 물으면 vs 아이가 만든 동화로 물으면** 나란히 [2026-10-08 편집장 재설계].
 * 왼쪽(문제) = 막연한 질문에 «몰라.»로 끝나는 대화. 오른쪽(해결) = 아이가 만든 책 장면 위의 속마음 질문과 아이 대답.
 * - 그림 = 샘플 책 「꼬마 요정을 웃게 할 수 있을까?」(`magic-s0B`, 지우 작가) 1쪽.
 * - 질문 = 랜딩 편집장 문안(책 1쪽 질문 「별가루로 뭘 하고 싶어?」를 장면 없이 읽히게 고친 것).
 * - 대답 = 🔴 **지어낸 문안**(편집장 결정 — 실제 대답 수집 전). 실제 대답이 모이면 바꾼다.
 * 폰은 위아래로 쌓는다(왼쪽 대화는 낮게).
 */
const AUTHOR = '지우';
const IMG = '/assets/sample-books/magic-s0B/p01.webp';
const QUESTION = '너도 마법을 부릴 수 있다면, 뭘 해보고 싶어?';
const ANSWER = ['동생을 아기 나라로 보내는 마법!', '그럼 엄마랑 나만 놀 수 있잖아.'] as const;

/**
 * [2026-10-09 편집장 «그냥 물으면 / 아이가 만든 동화로 물으면 — 잘 보이게 강조»] 14px 회색·금색 글씨 → **알약 배지**.
 * 비교의 두 축이 이 섹션의 요점이라 제목급으로 읽혀야 한다. 문제 쪽은 회색 + ✕, 해결 쪽은 브랜드 면 + 반짝.
 */
const Label = ({ children, tone }: { children: string; tone: 'muted' | 'primary' }) => (
  <p
    className={`mb-3 inline-flex w-fit items-center gap-1.5 rounded-full px-3.5 py-1.5 text-base sm:text-lg font-bold break-keep ${
      tone === 'primary'
        ? 'bg-primary text-primary-foreground shadow-[0_6px_16px_hsl(var(--primary)/.35)]'
        : 'bg-muted text-muted-foreground ring-1 ring-border'
    }`}
  >
    {tone === 'primary' ? <Sparkles aria-hidden className="h-4 w-4" /> : <X aria-hidden className="h-4 w-4" />}
    {children}
  </p>
);

export const LandingTalkSpread = () => (
  <div className="mx-auto grid w-full max-w-[920px] gap-5 md:grid-cols-[0.8fr_1fr] md:items-stretch">
    {/* 그냥 물으면 */}
    <div className="flex flex-col">
      <Label tone="muted">그냥 물으면</Label>
      <div className="talk-plain flex flex-1 flex-col justify-center gap-4 rounded-3xl bg-background p-5 md:p-6 ring-2 ring-border">
        {/* 폰은 한 번만, 데스크탑은 «묻고 또 물어도 몰라»를 세 번 — 오른쪽 카드 높이만큼 빈칸이 생기던 자리(편집장 2026-10-08). */}
        {([
          ['오늘 어땠어?', '몰라.', true],
          ['유치원에서 뭐 했어?', '그냥…', false],
          ['친구랑은 재밌게 놀았어?', '몰라.', false],
        ] as const).map(([q, a, phone]) => (
          <div key={q} className={phone ? 'flex flex-col gap-2.5' : 'hidden md:flex flex-col gap-2.5'}>
            <p className="ml-auto w-fit rounded-[16px_16px_5px_16px] bg-muted px-3.5 py-2 text-[15px] text-foreground">{q}</p>
            <div className="flex items-end gap-2">
              <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-muted text-sm font-bold text-muted-foreground">…</span>
              <p className="w-fit rounded-[16px_16px_16px_5px] bg-muted/70 px-3.5 py-2 text-[15px] text-muted-foreground">{a}</p>
            </div>
          </div>
        ))}
      </div>
    </div>

    {/* 아이가 만든 동화로 물으면 */}
    <div className="flex flex-col">
      <Label tone="primary">아이가 만든 동화로 물으면</Label>
      <div className="relative aspect-[4/3] md:aspect-auto md:min-h-[380px] flex-1 overflow-hidden rounded-3xl shadow-[0_16px_40px_rgba(70,40,90,.16)]">
        <img src={IMG} alt="지우가 만든 동화 속 장면: 별가루를 손에 모은 주인공" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/25 via-transparent to-black/40" />
        <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-xs font-bold text-primary-foreground shadow">
          <PenLine className="h-3.5 w-3.5" aria-hidden />
          {AUTHOR} 작가
        </span>
        <p className="absolute left-3.5 right-3.5 top-14 w-fit max-w-[90%] rounded-[16px_16px_16px_5px] bg-white/95 px-3.5 py-2 text-[14px] sm:text-[15px] leading-snug text-foreground shadow-md break-keep">
          {QUESTION}
        </p>
        <div className="absolute inset-x-3.5 bottom-3.5 flex items-end gap-2">
          <ChildDot name={AUTHOR} />
          <p className="w-fit max-w-[85%] talk-answer rounded-[16px_16px_16px_5px] bg-[hsl(40_80%_96%)] px-3.5 py-2 text-[14px] sm:text-[15px] font-semibold leading-snug text-hero-ink shadow-md break-keep">
            {ANSWER[0]}<br />{ANSWER[1]}
          </p>
        </div>
      </div>
    </div>
  </div>
);
