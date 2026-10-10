import type { CSSProperties } from 'react';
import { BookOpen, Heart } from 'lucide-react';
import { ChildFace } from '@/components/HeroTalkCard';
import { cn } from '@/lib/utils';

/**
 * 첫 화면 **결과 장면** — [2026-10-10 편집장 «이해하는 데 설명이 필요하다» → 시안 B 채택]
 * 설명 대신 보여 준다: 책 그림 → (0.5초) 책 끝 속마음 질문 → (1.5초) 아이 대답 → (2.5초) 속마음.
 * 움직임 줄이기면 한 번에 다 보인다. 내용은 «몰라» 섹션(`LandingTalkSpread`)과 같은 지우 장면(지어낸 시연 — 그 파일 머리 주석).
 *
 * 두 모양: 폰 = 정사각 그림 위에 말풍선(질문 위 · 대답 아래) + 아래 속마음.
 *          데스크탑 = **가로** — 그림(작은 정사각) 왼쪽, 대화·속마음 오른쪽. 편집장 «데스크탑은 왼쪽이 너무 길어진다» →
 *          히어로 왼쪽 칸 높이가 오른쪽 시작 카드와 비슷하게 남는다.
 * [2026-10-10 편집장 «색이 너무 많아 지저분하다 — 질문 배경 흰색 말고»] 질문 = 밤하늘 유리(반투명 남색 + 흰 글씨),
 *   «지우가 주인공인 책» 배지 제거, 속마음은 상자 없이 한 줄. 금빛은 아이 대답 하나에만 남긴다.
 */
const IMG = '/assets/sample-books/magic-s0B/p01.webp';
/* [2026-10-10 편집장 «어떤 아이로 크면 좋겠어요? → 그 마음을 책 끝에서 묻는다» 구조] 이 책(마법 · «다정한 아이»)의 마음 질문. 대답·속마음은 지어낸 시연. */
/* [2026-10-10 편집장 «대답·속마음이 공감이 안 된다» · «너도 요정처럼… 이런 식으로»] 책 장면에서 아이에게 잇는 «너도» 질문. */
const QUESTION = '너도 친구가 울면 옆에 있어 줄 수 있어?';
const QLABEL = '다정한 아이 이야기 · 대화 카드 1';
const ANSWER = ['응! 나도 울 때', '엄마가 안아 줬으니까.'] as const;
const INSIGHT = '받은 다정함을 기억하고, 친구에게 돌려주고 싶어 해요';

const step = (delayMs: number) => ({
  className: 'animate-fade-in motion-reduce:animate-none',
  style: { animationDelay: `${delayMs}ms`, animationFillMode: 'backwards' as const },
});

const Question = ({ className, style }: { className?: string; style?: CSSProperties }) => (
  <div className={cn('w-fit rounded-[16px_16px_5px_16px] bg-[hsl(240_40%_14%/.72)] px-3 py-2 ring-1 ring-white/15 backdrop-blur-sm', className)} style={style}>
    <p className="flex items-center gap-1 text-[11px] font-medium text-white/65 break-keep">
      <BookOpen className="h-3 w-3 shrink-0" aria-hidden />
      {QLABEL}
    </p>
    <p className="mt-0.5 text-[14px] leading-snug text-white break-keep">{QUESTION}</p>
  </div>
);

const Answer = ({ className, style }: { className?: string; style?: CSSProperties }) => (
  <div className={cn('flex items-end gap-2', className)} style={style}>
    {/* [2026-10-10 편집장 «말풍선이 어차피 두 줄 — 얼굴 동그라미를 그만큼 키우자»(데스크탑 → 폰도)] 36px → 52px(두 줄 높이). */}
    <ChildFace className="h-[52px] w-[52px]" />
    <p className="w-fit max-w-[85%] talk-answer rounded-[16px_16px_16px_5px] bg-primary px-3 py-2 text-[14px] font-semibold leading-snug text-primary-foreground shadow-md break-keep">
      {ANSWER[0]}<br />{ANSWER[1]}
    </p>
  </div>
);

const Insight = ({ className, style }: { className?: string; style?: CSSProperties }) => (
  <p className={cn('flex items-start gap-2 text-sm leading-snug text-muted-foreground break-keep', className)} style={style}>
    <Heart className="mt-0.5 h-4 w-4 shrink-0 fill-primary text-primary" aria-hidden />
    <span><b className="font-bold text-foreground">속마음</b> · {INSIGHT}</span>
  </p>
);

export function HeroScene({ className }: { className?: string }) {
  const q = step(500);
  const a = step(1500);
  const i = step(2500);
  return (
    <figure className={cn('w-full', className)} aria-label="대화 카드 질문에 아이가 답하는 장면">
      {/* 폰·태블릿 — 정사각 그림 위 말풍선 */}
      <div className="lg:hidden mx-auto max-w-[400px]">
        {/* [2026-10-10 편집장 «폰 히어로 그림 높이가 너무 크다»] 정사각 → 5:4. */}
        <div className="relative aspect-[5/4] overflow-hidden rounded-3xl ring-2 ring-primary/50 shadow-[0_18px_44px_rgba(0,0,0,.35)]">
          <img src={IMG} alt="사진 속 아이가 주인공인 동화 속 장면" className="absolute inset-0 h-full w-full object-cover object-[50%_60%]" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/45" />
          <Question className={cn('absolute right-3 top-3 max-w-[88%]', q.className)} style={q.style} />
          <Answer className={cn('absolute inset-x-3 bottom-3', a.className)} style={a.style} />
        </div>
        <Insight className={cn('mt-3', i.className)} style={i.style} />
      </div>

      {/* 데스크탑 — 가로: 그림 왼쪽, 대화·속마음 오른쪽 */}
      <div className="hidden lg:block">
      <div className="flex items-stretch gap-4">
        {/* [2026-10-10 편집장 «데스크탑은 사진이 너무 멀다 — 줌인해서 아이가 머리부터 발끝까지 잘 보이게»]
            1024px 그림에서 아이는 (520~760, 385~770)에 작게 서 있다 → 아이를 감싼 480px 정사각(400~880, 335~815)만 보이게
            그림을 213%로 키워 옮긴다. 그림을 바꾸면 이 좌표도 다시 잰다. */}
        <div className="relative aspect-square w-[176px] xl:w-[190px] shrink-0 overflow-hidden rounded-3xl ring-2 ring-primary/50 shadow-[0_18px_44px_rgba(0,0,0,.35)]">
          <img
            src={IMG}
            alt="사진 속 아이가 주인공인 동화 속 장면"
            className="absolute max-w-none"
            style={{ width: '213.3%', height: '213.3%', left: '-83.3%', top: '-69.8%' }}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5">
          <Question className={q.className} style={q.style} />
          <Answer className={a.className} style={a.style} />
          {/* [2026-10-10 편집장 «속마음은 지우 글 밑에»] 대답 말풍선 바로 아래 한 줄(들여쓰면 1440px에서도 두 줄로 접혀 지우 동그라미 쪽에서 시작). */}
          <Insight className={cn('-mt-0.5 text-[12.5px]', i.className)} style={i.style} />
        </div>
      </div>
      </div>
    </figure>
  );
}
