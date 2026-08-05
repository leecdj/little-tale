import { useEffect, useRef, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import {
  DEMO_BEATS,
  DEMO_CHOICES,
  DEMO_QUOTE,
  DEMO_STAGE_WORDS,
  DEMO_TALK,
  DEMO_TALK_MORE,
  DEMO_WORD,
  appendixArtSrc,
} from '@/lib/appendixDemoBeats';
import { pieceColor } from '@/lib/rewardPieces';
import { journeyArtSrc } from '@/lib/appendix/wordArt';
import { PAGE_SHELL, PAGE_SHELL_LEFT, PAGE_SHELL_RIGHT } from '@/components/book/pageShell';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { cn } from '@/lib/utils';

/**
 * 랜딩 "낱말놀이 시연" — 책 뒤에 붙는 부록이 무엇을 하는 물건인지 **재생해서 보여준다.**
 *
 * 네 비트 = 듣고 찾기 → 뜻 알기 → 글자 쌓기 → 질문하기 (= 부록 **네 장 전부**, 2026-08-06).
 *
 * 🔴 **형식 = 실제 제품의 펼침**(편집장 지시 2026-08-06 — "실제 UI 그대로, 양쪽 페이지로").
 *    데스크탑 부록은 한 펼침이 **왼쪽 종이 = 무대(여정 레일·삽화·낱말) / 오른쪽 종이 = 활동 장**
 *    이다(`appendixPages.tsx`의 `buildAppendixLeaves` — "왼쪽 = 무대, 오른쪽 = 그 슬롯").
 *    이 시연이 그 펼침을 그대로 세운다. 종이도 같은 종이다(`pageShell.ts` — 본문·부록과 동일 셸).
 *    종전의 단일 카드(낱말 칩 + 무대 교체)는 "교육이 된다"가 구조로 안 읽혀 반려됐다.
 *
 * 🔴 **표면은 제품보다 앞서간다**(편집장 지시 2026-08-06 2차 — "실제 부록과 같을 필요는 없어,
 *    부록도 디자인 개선할 거라"). 구조(펼침·레일·무대·활동)는 제품을 따르되, 마감은 랜딩이
 *    개선 방향을 먼저 세운다: **두꺼운 색 테두리 + 옅은 채움 조합 금지**(편집장 "촌스러움" 판정),
 *    베벨(inset) 그림자 금지. 상태는 테두리가 아니라 **채움 강도**로 말하고, 무지개 정체성은
 *    작은 점·배지에만 남긴다. 색은 여전히 조각 토큰만(`pieceColor` — 새 hex 0).
 *
 * 🔴 **채팅 시연(`ChoiceDemo`)과 축이 달라야 한다**(편집장 결정 1-B, 2026-08-06 유지).
 *    채팅은 **세로로 자란다**(버블 → 카드 → 결과가 아래로 쌓인다). 여기는 **책이 제자리에서
 *    장을 넘긴다** — 펼침 틀은 고정이고 종이 위 내용만 갈아 끼워진다. 오른쪽 종이의 스택이
 *    `absolute` + 고정 높이인 것도 그래서다(내용마다 높이가 출렁이면 "종이"가 깨진다).
 *
 * 🔴 **무엇이 제품 자산이고 무엇이 랜딩 카피인지** — 이 경계를 흐리면 시연이 광고가 된다.
 *    - 제품 자산(원본 대조 테스트가 잡는다): 낱말·뜻·음절·보기 3장·책 문장·쪽수·부모 질문·
 *      비트 안내문·장 이름. 값은 `appendixDemoBeats.ts`, 그림은 `public/assets/appendix/`.
 *    - 제품 구조(코드가 원본): 쪽 머리글(쪽수 + 장 이름 — `AppendixSlotPage`), 여정 레일·무대
 *      칩의 무지개 테두리(`AppendixStage` — 색은 `pieceColor` 같은 함수), 여정 삽화(`journeyArtSrc`).
 *      번호는 보여주는 네 장 기준 연속 위치다 — 근거는 `PageHeader` 주석.
 *    - 랜딩 카피(제품이 만드는 문장이 아닌 것, 여기서 쓴 것): 질문하기 장의 **아이 대답
 *      버블 한 줄**("찾았다! …" — 편집장 지시의 경험 연출, 경계 상세는 `TalkBeat` 주석)과
 *      "다른 낱말은 이런 질문이 돼요" 안내 한 줄. 금지어 가드는 `appendixDemoBeats.test.ts`가
 *      이 파일의 렌더 리터럴을 훑는다.
 *
 * 🔴 부록 낱말의 출처를 "책에 나온"으로 말하지 말 것 — 허위 표시다. 금지어 원본은
 *    `checkoutProduct.ts`의 `APPENDIX_WORD_BANNED_PHRASES`, 가드는 `appendixDemoBeats.test.ts`.
 *
 * ⚠️ 여정 서사(`appendixJourney.ts`의 narration)는 **일부러 안 가져온다** — 서사는 아이 이름
 *    자리를 전제로 저작되는데 랜딩엔 이름이 없다. 실제로 옛 슬롯 5 서사는 이름 없이 렌더하면
 *    비문이 됐다("다섯 낱말이 것이 되었어요"). 쪽 머리글(쪽수 + 장 이름)이 제품 오른쪽 종이의
 *    머리글이고, 그것만으로 위치는 선다.
 *
 * ⚠️ 자동 재생인 이유는 `ChoiceDemo`와 같다 — 클릭을 요구하면 대부분 누르지 않아
 *    시연이 없는 것과 같아진다. 대신 (a) 뷰포트에 들어와야 시작하고 (b) 한 바퀴 돌면
 *    멈추며(WCAG 2.2.2 — 5초 넘게 자동 갱신되는 콘텐츠엔 멈출 수단이 있어야 하는데
 *    랜딩에 정지 버튼을 두는 건 과하다) (c) reduced-motion이면 네 장을 정지 상태로 편다.
 *
 * ⚠️ 모바일(<sm)은 왼쪽 종이를 접고 **레일 + 활동 낱장**만 남긴다 — 실제 제품도 폰에서
 *    같은 접기를 한다(`MobileAppendixLeaf`: 레일만 남기고 삽화·무대는 데스크탑의 강점으로).
 *    스프레드를 우겨넣으면 종이 한 장이 160px대라 활동이 서질 않는다.
 */

/**
 * 한 비트(장 하나)에 주는 시간. 4비트 × 2.4초 ≈ 9.6초에 스스로 멈춘다.
 * 종전 2.0초에서 늘렸다 — 쪽 머리글(쪽수·장 이름)이 생겨 비트마다 읽을 것이 한 줄 늘었다.
 */
const BEAT_MS = 2400;
/**
 * 비트 안에서의 단계 시각(ms). 0=머리글·안내문 · 1=판이 깔린다 · 2=결과.
 * 마지막 단계가 ~1초 남는 이유: 결과(고른 카드·채워진 빈칸·완성된 낱말)를 읽을 시간이다.
 */
const STEP_AT = [0, 500, 1350] as const;
const LAST = { beat: DEMO_BEATS.length - 1, step: STEP_AT.length - 1 };

/**
 * 비트 자리 → 여정 삽화 번호. **자리(슬롯 번호)가 아니라 그 장의 정체를 따른다** —
 * 질문하기(슬롯 4)의 그림은 부모와 아이가 같이 책을 보는 **journey-5**다
 * (`appendixJourney.ts`의 `art` 필드와 같은 값·같은 이유 — 슬롯 번호로 유도하면
 * 폐기된 낱말 쓰기용 그림 journey-4가 붙는다). 그래서 여기 못박는다.
 */
const BEAT_ART = [1, 2, 3, 5] as const;

export const AppendixDemo = () => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [beat, setBeat] = useState(0);
  /** 0=머리글 1=판 2=결과 */
  const [step, setStep] = useState(0);
  const timers = useRef<number[]>([]);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!inView || reduced) return;
    // 타이머를 **처음에 전부** 깔아 둔다 — 비트 안에서 다음 비트를 예약하는 방식은
    // 언마운트 뒤에 예약이 더 생겨 정리 배열을 빠져나갈 수 있다(정리 시점이 예약보다 앞선다).
    timers.current = DEMO_BEATS.flatMap((_, b) =>
      STEP_AT.map((at, s) =>
        window.setTimeout(() => { setBeat(b); setStep(s); }, b * BEAT_MS + at),
      ),
    );
    return () => { timers.current.forEach(clearTimeout); timers.current = []; };
  }, [inView, reduced]);

  if (reduced) {
    /* 모션을 끄면서 콘텐츠까지 감추면 안 된다 — 그건 정보 손실이다.
       네 장을 세로로 펴서 전부 완성 상태로 보여준다(각 장이 제 종이를 두른다).
       왼쪽 종이(무대)는 뺀다 — 삽화는 장식이고 레일·낱말은 머리글·활동이 다시 말한다. */
    return (
      <div ref={ref} className="w-full max-w-[560px] mx-auto flex flex-col gap-4">
        {DEMO_BEATS.map((b, i) => (
          <div key={b.slot} className={cn(PAGE_SHELL, 'p-5 sm:p-6')}>
            <PageHeader index={i} />
            <div className="mt-2">
              <BeatBody index={i} step={LAST.step} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  /** 주인공 낱말 칩은 첫 장에서 **골라진 순간** 색이 차고 그 뒤로 계속 남는다 — "낱말이 남는다"의 실체. */
  const heroLit = beat > 0 || step >= LAST.step;

  return (
    <div ref={ref} className="w-full max-w-[840px] mx-auto">
      <div className="flex items-stretch sm:h-[400px]">
        {/* ── 왼쪽 종이: 무대 (여정 레일 + 지금 장의 삽화 + 낱말) ──────────────
            실제 `AppendixStage`의 3단 구성 그대로다. aria-hidden: 레일의 장 이름은 오른쪽
            머리글이, 낱말은 활동 카드가 전부 다시 말한다 — 스크린리더에 같은 걸 두 번 읽히지
            않는다(그림은 어차피 장식이다). */}
        <div className={cn(PAGE_SHELL_LEFT, 'hidden sm:flex w-1/2 flex-col gap-3 p-5')} aria-hidden>
          <Rail beat={beat} step={step} />

          {/* 지금 장의 삽화 — 넷을 겹쳐 두고 크로스페이드. 없는 그림은 조용히 빠지고
              레일·무대는 그대로 선다(깨진 이미지 아이콘 금지). 틀은 중립 헤어라인 —
              색 테두리를 두르지 않는다(진행은 레일이 말하고, 그림은 그림이 말한다). */}
          <div className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-black/[0.06] bg-card shadow-sm">
            {DEMO_BEATS.map((_, i) => (
              <img
                key={i}
                src={journeyArtSrc(BEAT_ART[i])}
                alt=""
                loading="lazy"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
                className={cn(
                  'absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ease-out',
                  i === beat ? 'opacity-100' : 'opacity-0',
                )}
              />
            ))}
          </div>

          {/* 무대 — 이 책의 낱말 **다섯**(실제 세트 크기), **가운데** 선다(편집장 2026-08-06).
              설명 라벨은 없다(같은 날 삭제 지시 — 위 섹션 부제가 이미 말한다). 주인공 낱말만
              제 그림(`WordArt`)을 달고 색이 찬다(heroLit) — 나머지는 점 하나가 제 조각색을
              조용히 말하는 알약이다. */}
          <ul className="flex flex-wrap items-center justify-center gap-1.5">
            {DEMO_STAGE_WORDS.map((c, i) => {
              const hero = c.id === DEMO_WORD.id;
              const lit = hero && heroLit;
              return (
                <li
                  key={c.id}
                  className={cn(
                    'flex items-center rounded-full font-bold leading-none',
                    'transition-colors duration-300 ease-out',
                    hero ? 'gap-1.5 py-1 pl-1 pr-2.5 text-[13px]' : 'gap-1 px-2.5 py-1.5 text-[12px]',
                    lit ? 'text-foreground' : 'text-muted-foreground',
                  )}
                  style={{
                    backgroundColor: lit
                      ? `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`
                      : 'hsl(var(--muted) / .5)',
                  }}
                >
                  {hero ? (
                    /* 주인공은 그림째 — "낱말이 걸어 나왔다"의 실체(편집장 "폭신한 그림도"). */
                    <WordArt id={c.id} className="h-7 w-7 rounded-full" />
                  ) : (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full"
                      style={{ backgroundColor: pieceColor(i) }}
                      aria-hidden
                    />
                  )}
                  {c.word}
                </li>
              );
            })}
          </ul>
        </div>

        {/* ── 오른쪽 종이: 활동 장 (쪽 머리글 + 활동) ──────────────────────────
            🔴 네 장을 DOM에서 **지우지 않는다**. 보이지 않게만 겹쳐 두면 스크린리더는
            넷을 순서대로 읽을 수 있다(aria-live는 쓰지 않는다 — 2.4초마다 전체를 다시
            낭독하면 방해가 된다, WCAG 2.2.2). 높이는 펼침 틀(sm:h-[400px])이 고정한다 —
            장마다 종이 키가 출렁이면 "책"이 깨진다. 모바일은 스택에 min-h를 준다. */}
        <div className={cn(PAGE_SHELL_RIGHT, 'w-full sm:w-1/2 flex flex-col')}>
          {/* 폰 접기: 실제 제품처럼 레일만 남는다(파일 머리 주석) */}
          <div className="sm:hidden px-5 pt-5">
            <Rail beat={beat} step={step} />
          </div>
          <div className="relative flex-1 min-h-[330px] sm:min-h-0">
            {DEMO_BEATS.map((b, i) => (
              <div
                key={b.slot}
                className={cn(
                  'absolute inset-0 flex flex-col px-6 py-5',
                  'transition-opacity duration-300 ease-out',
                  i === beat ? 'opacity-100' : 'opacity-0 pointer-events-none',
                )}
              >
                <PageHeader index={i} />
                {/* 머리글 바로 아래에서 시작한다 — 세로 가운데에 띄우면 머리글과 활동 사이가
                    장마다 다르게 벌어져 "스페이싱이 이상하다"로 읽혔다(편집장 2026-08-06).
                    책 조판처럼 위에서 아래로, 남는 여백은 바닥에 모은다. */}
                <div className="min-h-0 flex-1 pt-4">
                  <BeatBody index={i} step={i === beat ? step : 0} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

/**
 * 쪽 머리글 — 실제 오른쪽 종이의 머리글(`AppendixSlotPage`: 쪽수 + 장 이름)과 같은 구성.
 *
 * 🔴 번호는 슬롯 원번호가 아니라 **보여주는 네 장 기준의 연속 위치**(1/4~4/4)다.
 *    부록이 다섯 장이던 동안 시연은 슬롯 4를 빼고 넷을 보여줬는데, 그때 `slot` 값을 그대로
 *    찍으면 화면에 **1·2·3·5**가 서서 결번이 버그로 읽혔다 — 증거로 신뢰를 만들려는 섹션이
 *    신뢰를 깎는다(검수 지적 2026-08-06). 지금은 부록이 네 장이라(슬롯 4 폐지·질문하기=4번)
 *    위치와 슬롯 번호가 같지만, 표기는 위치 기반으로 남긴다 — 장 구성이 또 바뀌어도
 *    결번이 화면에 서지 않는 쪽이 안전하다.
 */
const PageHeader = ({ index }: { index: number }) => (
  <header className="flex flex-col gap-0.5">
    <span className="text-[11px] font-semibold tabular-nums tracking-[0.14em] text-muted-foreground">
      {index + 1} / {DEMO_BEATS.length}
    </span>
    <h3 className="text-lg font-bold tracking-tight text-foreground">{DEMO_BEATS[index].title}</h3>
  </header>
);

/**
 * 여정 레일 — 네 장의 진행. **테두리 없는 알약**이다(편집장 판정 2026-08-06: 두꺼운 색
 * 테두리 + 옅은 채움 = 촌스러움). 상태는 채움 강도와 배지가 말한다:
 * 끝낸 장 = 그 장의 조각색 배지에 **체크** + 옅은 색 채움 · 지금 장 = 색 배지에 번호 +
 * 더 옅은 채움 · 남은 장 = 회색. 한 바퀴가 끝나면 네 배지가 전부 체크다.
 *
 * ⚠️ 칸 수를 클래스에 박지 않는다(`grid-cols-4` 금지) — 실제 레일이 같은 이유로 style을
 *    쓴다("장수가 바뀌었을 때 빈 칸 하나가 따라다녔다").
 */
const Rail = ({ beat, step }: { beat: number; step: number }) => (
  <ol
    className="grid gap-1.5"
    style={{ gridTemplateColumns: `repeat(${DEMO_BEATS.length}, minmax(0, 1fr))` }}
  >
    {DEMO_BEATS.map((b, i) => {
      const done = i < beat || (i === beat && step >= LAST.step);
      const now = i === beat && !done;
      return (
        <li
          key={b.slot}
          className={cn(
            'flex items-center justify-center gap-1 rounded-full px-1 py-1.5',
            'transition-colors duration-500 ease-out',
            done || now ? 'text-foreground' : 'text-muted-foreground/80',
          )}
          style={{
            backgroundColor: done
              ? `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`
              : now
                ? `color-mix(in srgb, ${pieceColor(i)} 9%, hsl(var(--card)))`
                : 'hsl(var(--muted) / .45)',
          }}
        >
          {/* 배지 — 무지개 정체성이 남는 유일한 자리. 번호 = 연속 위치(`PageHeader` 주석). */}
          <span
            className={cn(
              'grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] font-bold tabular-nums',
              'transition-colors duration-500 ease-out',
              done || now ? 'text-white' : 'bg-muted-foreground/20 text-muted-foreground',
            )}
            style={done || now ? { backgroundColor: pieceColor(i) } : undefined}
          >
            {done ? <Check className="h-2.5 w-2.5" strokeWidth={3.5} aria-hidden /> : i + 1}
          </span>
          {/* ⚠️ 줄바꿈 금지 — 제목이 두 줄로 접히는 칸만 키가 자라 줄이 어긋난다 */}
          <span className="whitespace-nowrap text-[10.5px] font-bold leading-none">{b.title}</span>
        </li>
      );
    })}
  </ol>
);

/**
 * 낱말 그림. 없는 그림은 조용한 색 타일로 대체한다 — 이 섹션의 존재 이유가 **증거**라
 * 깨진 이미지 아이콘이 뜨면 아무것도 안 보여주는 것보다 신뢰를 더 깎는다
 * (`ChoiceDemo`와 같은 규율. 정적 번들 자산이라 재시도 machinery까지는 과하다).
 */
const WordArt = ({ id, className }: { id: string; className?: string }) => {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className={cn('block bg-muted', className)} aria-hidden />;
  return (
    <img
      src={appendixArtSrc(id)}
      alt=""
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn('block object-cover', className)}
    />
  );
};

/** 비트마다 활동 위에 붙는 안내문 — 실제 활동 화면의 그 문장이다. */
const Cue = ({ index, className }: { index: number; className?: string }) => (
  <span className={cn('block text-[11px] font-semibold tracking-wide text-primary', className)}>
    {DEMO_BEATS[index].cue}
  </span>
);

const BeatBody = ({ index, step }: { index: number; step: number }) => {
  const slot = DEMO_BEATS[index].slot;
  if (slot === 1) return <ListenBeat index={index} step={step} />;
  if (slot === 2) return <GlossBeat index={index} step={step} />;
  if (slot === 3) return <StackBeat index={index} step={step} />;
  return <TalkBeat index={index} step={step} />;
};

/**
 * 듣고 찾기 — 소리를 듣고 낱말 카드를 고른다.
 *
 * 스피커 버튼이 **중앙의 주인공**이다(편집장 지시 2026-08-06 — "소리듣기 버튼도 중앙에").
 * 윤곽선 원이 아니라 **가득 찬 원 + 색 그림자**(DESIGN.md §5 아이 대상 컬러 CTA 관례).
 * 소리는 내지 않는다 — 랜딩에서 TTS를 부르면 무인증 Edge 호출이고, 자동재생은 어차피
 * 브라우저가 막는다. "소리가 난다"는 사실만 퍼지는 링으로 말한다.
 */
const ListenBeat = ({ index, step }: { index: number; step: number }) => (
  <div className="flex flex-col items-center text-center">
    <span className="relative grid h-12 w-12 place-items-center">
      <span
        className={cn(
          'absolute inset-0 rounded-full border-2 border-primary/30',
          step >= 1 && 'animate-ping',
        )}
        aria-hidden
      />
      <span className="relative grid h-12 w-12 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30">
        <Volume2 className="h-5 w-5" aria-hidden />
      </span>
    </span>
    <Cue index={index} className="mt-2" />
    {/* max-w: 종이 폭이 넓어져도 카드 한 장이 정사각으로 솟지 않게 묶는다 — 네 장의 키를 맞춘다 */}
    <div
      className={cn(
        'grid grid-cols-3 gap-2.5 mt-3 w-full max-w-[340px] transition-all duration-300 ease-out',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2.5',
      )}
    >
      {DEMO_CHOICES.map((c) => {
        const chosen = c.id === DEMO_WORD.id;
        return (
          <div
            key={c.id}
            className={cn(
              /* 선택 = 두꺼운 테두리가 아니라 **가는 링 + 들림 + 나머지 흐림**. */
              'overflow-hidden rounded-xl border border-black/[0.06] bg-card shadow-sm',
              'transition-all duration-300 ease-out',
              step >= 2 && chosen && 'ring-2 ring-primary shadow-md -translate-y-1',
              step >= 2 && !chosen && 'opacity-40 saturate-50',
            )}
          >
            <WordArt id={c.id} className="w-full aspect-square" />
            <span className="block px-2 py-1.5 text-xs leading-snug text-center text-foreground break-keep">
              {c.word}
            </span>
          </div>
        );
      })}
    </div>
  </div>
);

/** 뜻 알기 — 뜻을 먼저 들려주고, 맞히면 책 문장의 빈칸이 채워진다. */
const GlossBeat = ({ index, step }: { index: number; step: number }) => (
  <div>
    <Cue index={index} />
    <p
      className={cn(
        'mt-2.5 text-sm leading-relaxed text-foreground break-keep transition-all duration-300 ease-out',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      {DEMO_WORD.gloss}
    </p>
    <div
      className={cn(
        'mt-4 rounded-2xl bg-muted/60 px-4 py-3 transition-all duration-[400ms] ease-out',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <p className="text-sm leading-relaxed text-foreground break-keep">
        {DEMO_QUOTE.before}
        {/* 빈칸과 낱말이 **한 요소**다 — 낱말은 처음부터 자리에 있고 색만 투명하다.
            채워질 때 문장이 한 글자도 밀리지 않고, 밑줄도 글자 베이스라인에 정확히 붙는다.
            실제 활동(`ListenAndFind`의 `cloze-blank`)이 쓰는 기법과 같다.
            🔴 두 요소를 겹치는 방식(inline-grid)은 베이스라인이 어긋나 반려된 전례가 있다. */}
        <span
          className={cn(
            'mx-0.5 inline-block rounded-md px-1 text-center align-baseline font-bold transition-colors duration-300 ease-out',
            step >= 2
              ? 'bg-primary/25 text-primary'
              : 'border-b-[3px] border-dashed border-primary/60 text-transparent',
          )}
          style={{ minWidth: `${DEMO_QUOTE.word.length + 0.25}em` }}
        >
          {DEMO_QUOTE.word}
        </span>
        {DEMO_QUOTE.after}
      </p>
      {/* 쪽수는 문장 **아래** — 실제 화면(`ListenAndFind`의 `book-quote-page`)과 같은 자리 */}
      <span className="mt-1.5 block text-[11px] font-semibold text-primary">
        내 책 {DEMO_QUOTE.page}쪽
      </span>
    </div>
  </div>
);

/**
 * 글자 쌓기 — 흩어진 글자 조각을 앞에서부터 차례로 쌓는다.
 * 중앙 정렬 — 놀이 비트 둘(듣고 찾기·글자 쌓기)은 판이 무대처럼 가운데 선다.
 * 읽기 비트 둘(뜻 알기·질문하기)은 문장이라 왼쪽에서 시작한다.
 */
const StackBeat = ({ index, step }: { index: number; step: number }) => (
  <div className="flex flex-col items-center text-center">
    <Cue index={index} />
    <div className="mt-3.5 flex gap-2">
      {DEMO_WORD.syllables.map((s, i) => (
        <span key={i} className="relative grid place-items-center w-[52px] h-[52px] sm:w-[56px] sm:h-[56px]">
          {/* 빈칸은 늘 있다 — 조각이 "어디로 가야 하는지"를 말한다. 점선 테두리 대신
              옅은 채움 한 장(테두리 규율은 파일 머리 주석). */}
          <span className="absolute inset-0 rounded-2xl bg-muted/60" aria-hidden />
          {/* 조각은 위에서 기울어진 채 떨어져 제자리에 앉는다. 앞 글자부터 순서대로. */}
          <span
            className={cn(
              'relative grid h-full w-full place-items-center rounded-2xl bg-secondary/30 shadow-sm',
              'text-xl sm:text-2xl font-bold text-foreground transition-all duration-500 ease-out',
              step >= 1 ? 'opacity-100 translate-y-0 rotate-0' : 'opacity-0 -translate-y-4 -rotate-6',
            )}
            style={{ transitionDelay: step >= 1 ? `${i * 180}ms` : '0ms' }}
          >
            {s}
          </span>
        </span>
      ))}
    </div>
    <p
      className={cn(
        'mt-3.5 text-sm font-semibold text-muted-foreground transition-opacity duration-300',
        step >= 2 ? 'opacity-100' : 'opacity-0',
      )}
    >
      {DEMO_WORD.word}
    </p>
  </div>
);

/**
 * 마지막 장 — 부모가 아이에게 건네는 **심부름**. 여기만 아이가 아니라 부모의 자리다.
 * (2026-08-06: 이 장이 인출 시험에서 "집에서 찾아오기"로 바뀌었다 — `parentTalk.ts`.)
 */
/**
 * 🔴 **말풍선 대화다**(편집장 지시 2026-08-06 3차 — "엄마랑 애가 진짜 말풍선으로 대답하는
 *    것처럼, 경험을 파는 거야"). 질문 카드를 읽히는 게 아니라 **그 질문이 만드는 대화**를
 *    보여준다.
 *    - 부모 버블(왼쪽·중립) = 실제 생성기 질문(제품 자산 — `DEMO_TALK`).
 *    - 아이 버블(오른쪽·primary) = **연출된 대답**(랜딩 카피 — 제품이 만드는 문장이 아니다.
 *      편집장이 명시 지시한 경험 연출이라 경계를 여기 적는다). 자리·색은 앱 챗 관례 그대로 —
 *      아이 = 오른쪽 primary(`DESIGN.md` §7 사용자 버블).
 *    - 꼬리 모양도 앱 관례(`ChatBubble`): 왼쪽 화자 bl 꼬리 · 오른쪽 화자 br 꼬리.
 */
const TalkBeat = ({ index, step }: { index: number; step: number }) => (
  <div className="flex flex-col gap-2">
    {/* 안내문(갈래 이름)은 실제 화면처럼 대화 위에 작게 — 한 자리에 하나. */}
    <span className="inline-flex w-fit items-center rounded-full bg-primary/10 px-2 py-0.5 text-[10.5px] font-bold tracking-wide text-primary">
      {DEMO_BEATS[index].cue}
    </span>
    <div
      className={cn(
        'mr-8 w-fit rounded-[16px] rounded-bl-[4px] bg-muted/70 px-3.5 py-2.5 transition-all duration-300 ease-out',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <p className="text-[13px] sm:text-[14px] leading-relaxed text-foreground break-keep">
        {DEMO_TALK.question}
      </p>
    </div>
    <div
      className={cn(
        'ml-8 w-fit self-end rounded-[16px] rounded-br-[4px] bg-primary px-3.5 py-2.5 shadow-sm transition-all duration-300 ease-out',
        step >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <p className="text-[13px] sm:text-[14px] leading-relaxed text-primary-foreground break-keep">
        찾았다! 폭신폭신 내 베개!
      </p>
    </div>
    {/* 질문은 낱말마다 갈래째 달라진다 — 다른 낱말 둘의 실제 생성기 출력.
        한 줄 강제(편집장 "글들은 한 줄을 넘지 않도록") — 좁은 폰에서는 끝이 줄어든다. */}
    <div
      className={cn(
        'mt-1 flex flex-col gap-1 transition-opacity duration-300',
        step >= 2 ? 'opacity-100' : 'opacity-0',
      )}
    >
      <span className="text-[10.5px] font-semibold text-muted-foreground">
        다른 낱말은 이런 질문이 돼요
      </span>
      {DEMO_TALK_MORE.map((m) => (
        <p
          key={m.word}
          className="overflow-hidden text-ellipsis whitespace-nowrap rounded-[12px] rounded-bl-[4px] bg-muted/40 px-3 py-1.5 text-[11px] sm:text-xs text-muted-foreground"
        >
          {m.question}
        </p>
      ))}
    </div>
  </div>
);
