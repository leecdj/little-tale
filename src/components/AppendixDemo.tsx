import { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import {
  DEMO_BEATS,
  DEMO_CHOICES,
  DEMO_QUOTE,
  DEMO_TALK,
  DEMO_WORD,
  appendixArtSrc,
} from '@/lib/appendixDemoBeats';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { cn } from '@/lib/utils';

/**
 * 랜딩 "낱말놀이 시연" — 책 뒤에 붙는 부록이 무엇을 하는 물건인지 **재생해서 보여준다.**
 *
 * 낱말 하나(`폭신한`)를 화면에 **고정**해 두고, 그 위에서 활동 넷이 차례로 실행된다:
 * 듣고 찾기 → 뜻 알기 → 글자 쌓기 → 질문하기 (= 부록 **네 장 전부**).
 *
 * 🔴 **채팅 시연(`ChoiceDemo`)과 축이 달라야 한다**(편집장 결정 1-B, 2026-08-06).
 *    채팅은 **세로로 자란다**(버블 → 카드 → 결과가 아래로 쌓인다). 여기는 **제자리에서
 *    갈아 끼워진다** — 낱말 칩은 안 움직이고 무대만 바뀐다. 두 시연이 같은 형식이면
 *    아래로 스크롤할 이유가 없다는 게 이 컴포넌트의 존재 이유다.
 *    무대에 `min-h`를 두는 것도 그래서다 — 비트가 바뀔 때 높이가 출렁이면 "제자리"가 깨진다.
 *
 * 🔴 **무엇이 제품 자산이고 무엇이 랜딩 카피인지** — 이 경계를 흐리면 시연이 광고가 된다.
 *    - 제품 자산(원본 대조 테스트가 잡는다): 낱말·뜻·음절·보기 3장·책 문장·쪽수·부모 질문·
 *      비트 안내문·장 이름. 값은 `appendixDemoBeats.ts`, 그림은 `public/assets/appendix/`.
 *      원본과 어긋나면 `appendixDemoBeats.test.ts`가 깨진다.
 *    - 랜딩 카피(제품 화면에 없는 문장, 여기서 새로 쓴 것): 칩의 "이 책 전용 낱말"과
 *      슬롯 5 아래 한 줄. 부모에게 이 시연이 무엇인지 말하는 액자이지 활동 화면의 일부가 아니다.
 *    ⚠️ 한때 이 주석이 "전부 실제 제품 자산"이라고 썼는데 위 둘이 그 예외였다 —
 *       선언이 실제보다 넓으면 다음 사람이 그 선언을 믿고 창작 문구를 얹는다(검수 지적 2026-08-06).
 *
 * 🔴 부록 낱말의 출처를 "책에 나온"으로 말하지 말 것 — 허위 표시다. 금지어 원본은
 *    `checkoutProduct.ts`의 `APPENDIX_WORD_BANNED_PHRASES`, 가드는 `appendixDemoBeats.test.ts`.
 *
 * ⚠️ 자동 재생인 이유는 `ChoiceDemo`와 같다 — 클릭을 요구하면 대부분 누르지 않아
 *    시연이 없는 것과 같아진다. 대신 (a) 뷰포트에 들어와야 시작하고 (b) 한 바퀴 돌면
 *    멈추며(WCAG 2.2.2 — 5초 넘게 자동 갱신되는 콘텐츠엔 멈출 수단이 있어야 하는데
 *    랜딩에 정지 버튼을 두는 건 과하다) (c) reduced-motion이면 넷을 한꺼번에 정지 상태로 편다.
 */

/** 한 비트(활동 하나)에 주는 시간. 4비트 × 2초 = 8초에 스스로 멈춘다. */
const BEAT_MS = 2000;
/**
 * 비트 안에서의 단계 시각(ms). 0=안내문 · 1=판이 깔린다 · 2=결과.
 * 마지막 단계가 750ms 남는 이유: 결과(고른 카드·채워진 빈칸·완성된 낱말)를 읽을 시간이다.
 * 그보다 줄이면 매 비트의 요지를 못 읽고 다음으로 넘어간다.
 */
const STEP_AT = [0, 500, 1250] as const;
const LAST = { beat: DEMO_BEATS.length - 1, step: STEP_AT.length - 1 };

export const AppendixDemo = () => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [beat, setBeat] = useState(0);
  /** 0=안내문 1=판 2=결과 */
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

  /** 낱말 칩은 첫 비트에서 **골라진 순간** 나타나 그 뒤로 계속 남는다 — 이게 "고정"의 실체다. */
  const pinned = reduced || beat > 0 || step >= LAST.step;

  return (
    <div ref={ref} className="w-full max-w-[600px] mx-auto">
      <div className="bg-card rounded-2xl border border-border shadow-lg p-4 sm:p-5">
        <WordChip shown={pinned} />

        {reduced ? (
          /* 모션을 끄면서 콘텐츠까지 감추면 안 된다 — 그건 정보 손실이다.
             넷을 세로로 펴서 전부 완성 상태로 보여준다. */
          <div className="mt-4 flex flex-col gap-5">
            {DEMO_BEATS.map((_, i) => (
              <div key={i}>
                <BeatBody index={i} step={LAST.step} />
              </div>
            ))}
          </div>
        ) : (
          /* 🔴 비활성 비트를 DOM에서 **지우지 않는다**. 보이지 않게만 겹쳐 두면
             스크린리더는 넷을 순서대로 읽을 수 있다(aria-live는 쓰지 않는다 —
             2초마다 전체를 다시 낭독하면 방해가 된다, WCAG 2.2.2).
             min-h = 가장 큰 비트 기준. 없으면 비트마다 카드 높이가 출렁여 "제자리"가 깨지고,
             모자라면 무대가 **아래 레일을 덮는다**(첫 실측 1440px에서 26px 침범).
             `justify-center` = 키 작은 비트를 무대 가운데 앉힌다 — 위로 몰리면 아래가 빈 칸이 된다. */
          <div className="relative mt-4 min-h-[196px] sm:min-h-[224px]">
            {DEMO_BEATS.map((_, i) => (
              <div
                key={i}
                className={cn(
                  'absolute inset-0 flex flex-col justify-center transition-opacity duration-300 ease-out',
                  i === beat ? 'opacity-100' : 'opacity-0 pointer-events-none',
                )}
              >
                <BeatBody index={i} step={i === beat ? step : 0} />
              </div>
            ))}
          </div>
        )}

        <Rail active={reduced ? -1 : beat} />
      </div>
    </div>
  );
};

/** 고정된 주인공 낱말 — 그림 + 글자. 비트가 바뀌어도 이것만은 안 움직인다. */
const WordChip = ({ shown }: { shown: boolean }) => (
  <div
    className={cn(
      'flex items-center gap-2.5 transition-all duration-300 ease-out',
      shown ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-1',
    )}
  >
    <WordArt id={DEMO_WORD.id} className="w-11 h-11 rounded-lg" />
    <div className="min-w-0">
      <span className="block text-[15px] font-semibold leading-tight text-foreground">{DEMO_WORD.word}</span>
      {/* 🔴 "책에서 나온 낱말"로 쓰지 말 것 — 낱말은 본문 추출이 아니라 테마·배경으로 고른다
          (`selectAppendixWords`). 승인된 표현은 "이 책 전용"이고 금지어 원본은
          `checkoutProduct.ts`의 `APPENDIX_WORD_BANNED_PHRASES`다. 이 줄이 한 번 그 위반이었다. */}
      <span className="block text-[11px] leading-tight text-muted-foreground">이 책 전용 낱말</span>
    </div>
  </div>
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

/** 비트마다 맨 위에 붙는 안내문 — 실제 활동 화면의 그 문장이다. */
const Cue = ({ index }: { index: number }) => (
  <span className="block text-[11px] tracking-wide text-primary">{DEMO_BEATS[index].cue}</span>
);

const BeatBody = ({ index, step }: { index: number; step: number }) => {
  const slot = DEMO_BEATS[index].slot;
  if (slot === 1) return <ListenBeat index={index} step={step} />;
  if (slot === 2) return <GlossBeat index={index} step={step} />;
  if (slot === 3) return <StackBeat index={index} step={step} />;
  return <TalkBeat index={index} step={step} />;
};

/** 슬롯 1 — 소리를 듣고 낱말 카드를 고른다. */
const ListenBeat = ({ index, step }: { index: number; step: number }) => (
  <div>
    <div className="flex items-center gap-2.5">
      {/* 스피커가 이 활동의 주인공이다(실제 부록에서도 가장 큰 요소). 소리는 내지 않는다 —
          랜딩에서 TTS를 부르면 무인증 Edge 호출이고, 자동재생은 어차피 브라우저가 막는다.
          그래서 "소리가 난다"는 사실만 링으로 말한다. */}
      <span className="relative grid place-items-center w-10 h-10 shrink-0">
        <span
          className={cn(
            'absolute inset-0 rounded-full border-2 border-primary/40',
            step >= 1 && 'animate-ping',
          )}
          aria-hidden
        />
        <span className="relative grid place-items-center w-10 h-10 rounded-full border-[3px] border-primary text-primary">
          <Volume2 className="w-4 h-4" aria-hidden />
        </span>
      </span>
      <Cue index={index} />
    </div>
    {/* 🔴 `max-w`가 없으면 데스크탑에서 카드 한 장이 180px 정사각이 되어 이 비트만 262px로
        솟는다(실측 1440px). 나머지 셋은 130px대라 무대 높이가 그 하나에 끌려가고,
        6초 동안 카드 절반이 빈 채로 남는다. 폭을 묶어 네 비트의 키를 맞춘다. */}
    <div
      className={cn(
        'grid grid-cols-3 gap-2.5 mt-3.5 max-w-[400px] transition-all duration-300 ease-out',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2.5',
      )}
    >
      {DEMO_CHOICES.map((c) => {
        const chosen = c.id === DEMO_WORD.id;
        return (
          <div
            key={c.id}
            className={cn(
              'rounded-xl overflow-hidden bg-card border-2 shadow-md transition-all duration-300 ease-out',
              step >= 2 && chosen && 'border-primary -translate-y-1 scale-[1.02]',
              step >= 2 && !chosen && 'opacity-40 border-transparent',
              step < 2 && 'border-transparent',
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

/** 슬롯 2 — 뜻을 먼저 들려주고, 맞히면 책 문장의 빈칸이 채워진다. */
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
        'mt-4 rounded-xl bg-muted px-3.5 py-3 transition-all duration-[400ms] ease-out',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <p className="text-sm leading-relaxed text-foreground break-keep">
        {DEMO_QUOTE.before}
        {/* 빈칸과 낱말이 **한 요소**다 — 낱말은 처음부터 자리에 있고 색만 투명하다.
            채워질 때 문장이 한 글자도 밀리지 않고, 밑줄도 글자 베이스라인에 정확히 붙는다.
            실제 활동(`ListenAndFind`의 `cloze-blank`)이 쓰는 기법과 같다 — 그쪽 주석의 이유도
            같다("새로 끼워 넣으면 문장 폭이 바뀌어 한 줄이 두 줄로 접힌다").

            🔴 두 요소를 겹치는 방식(inline-grid)으로 먼저 만들었다가 되돌렸다 —
               브라우저 실측 1440px: 겹친 상자의 베이스라인이 어긋나 **밑줄이 문장 아래로
               떨어져** 떠 보였다. 인라인 요소를 겹치면 베이스라인이 예측 밖으로 간다. */}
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
      {/* 🔴 라벨을 문장 **위**에 두지 않는다 — 실제 화면은 쪽수를 문장 **아래**에 붙인다
          (`ListenAndFind`의 `book-quote-page`). 한때 여기 "책에 나온 문장"이라고 적었는데,
          그건 제품에 없는 문장인 데다 `APPENDIX_WORD_BANNED_PHRASES`에 걸리는 표현이었다. */}
      <span className="mt-1.5 block text-[11px] font-semibold text-primary">
        내 책 {DEMO_QUOTE.page}쪽
      </span>
    </div>
  </div>
);

/** 슬롯 3 — 흩어진 글자 조각을 앞에서부터 차례로 쌓는다. */
const StackBeat = ({ index, step }: { index: number; step: number }) => (
  <div>
    <Cue index={index} />
    {/* 왼쪽 정렬 — 이 카드의 다른 비트(안내문·뜻·책 문장·질문)가 전부 왼쪽에서 시작한다.
        여기만 가운데면 비트가 넘어갈 때 눈이 좌우로 튄다(reduced-motion에서 넷을 한 번에
        폈을 때 특히 드러났다 — 브라우저 실측 1440px). */}
    <div className="mt-4 flex gap-2.5">
      {DEMO_WORD.syllables.map((s, i) => (
        <span key={i} className="relative grid place-items-center w-[52px] h-[52px] sm:w-[58px] sm:h-[58px]">
          {/* 빈칸은 늘 있다 — 조각이 "어디로 가야 하는지"를 말한다(무언 어포던스). */}
          <span className="absolute inset-0 rounded-xl border-2 border-dashed border-border" aria-hidden />
          {/* 조각은 위에서 기울어진 채 떨어져 제자리에 앉는다. 앞 글자부터 순서대로. */}
          <span
            className={cn(
              'relative grid place-items-center w-full h-full rounded-xl bg-secondary/25 border-2 border-secondary/50',
              // duration-500 = 표준 스케일. 임의값(`duration-[420ms]`)은 Tailwind가
              // "모호하다"고 경고한다(transition/animation 양쪽에 걸린다) — 빌드 로그를 더럽힌다.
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
        'mt-4 text-sm text-muted-foreground transition-opacity duration-300',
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
const TalkBeat = ({ index, step }: { index: number; step: number }) => (
  <div>
    {/* 🔴 여기만 `Cue`를 위에 두지 않는다 — 슬롯 5의 안내문은 실제 화면에서 **카드 안**,
        질문 바로 위에 붙는다(`ParentTalkCard`). 위에도 두면 한 화면에 같은 이름이 두 번 뜬다
        (브라우저 실측 1440px에서 실제로 그랬다). 부록 본체가 `title`/`layer` 두 벌을 없앤 것과
        같은 결함이라 같은 답을 쓴다 — 이름은 한 자리에 하나. */}
    <div
      className={cn(
        'rounded-xl border border-border bg-muted px-3.5 py-3.5 transition-all duration-[400ms] ease-out',
        step >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2',
      )}
    >
      <span className="block text-[10.5px] font-semibold tracking-wide text-primary mb-1.5">
        {DEMO_BEATS[index].cue}
      </span>
      <p className="text-[15px] leading-relaxed text-foreground break-keep">{DEMO_TALK.question}</p>
    </div>
    <p
      className={cn(
        'mt-3 text-xs leading-relaxed text-muted-foreground break-keep transition-opacity duration-300',
        step >= 2 ? 'opacity-100' : 'opacity-0',
      )}
    >
      정답이 없어요. 아이가 화면을 벗어나 집에서 낱말을 찾아오는 것이 이 장의 목적이에요.
    </p>
  </div>
);

/**
 * 아래 레일 — 넷이 **한 낱말의 네 장**임을 말한다.
 * 실제 부록에도 같은 성격의 레일이 있다(`AppendixMap`) — 거기서는 이동 수단이고,
 * 여기서는 진행 표시다(랜딩에는 갈 곳이 없다).
 */
const Rail = ({ active }: { active: number }) => (
  <div className="mt-4 pt-3.5 border-t border-border flex items-center gap-1.5">
    {DEMO_BEATS.map((b, i) => (
      <span
        key={b.slot}
        className={cn(
          'flex-1 min-w-0 rounded-full px-1.5 py-1 text-center text-[10.5px] leading-tight break-keep',
          'transition-colors duration-300',
          i === active ? 'bg-secondary/25 text-foreground font-semibold' : 'text-muted-foreground',
        )}
      >
        {b.title}
      </span>
    ))}
  </div>
);
