import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { choiceCardSrc } from '@/lib/choiceDemoSets';
import { DemoLangSwitch, type DemoLang } from '@/components/ui/DemoLangSwitch';
import { cn } from '@/lib/utils';

/**
 * 랜딩 Step 1 **데스크탑 «무대» 시연** — 실제 챗 화면(살아 있는 무대, `VITE_LIVING_STAGE` ON)을 재생한다.
 * 폰·태블릿은 종전 `ChoiceDemo`(카드 시연) 그대로다.
 *
 * 🔴 **연출이 아니라 실물이다.** 대사·질문·카드·결과는 마법 테마 시드 0(마법 숲 · 우는 요정)의
 *    Q2·Q3을 렌더러가 실제로 내는 문장 그대로다.
 *    · 한국어 — `scripts/workbook_map.ts` `renderedSlots` 출력 + `companionPalette.ts`
 *      (`magic.explore.0.a.result` · 시드 0 `goalResults[0]`)
 *    · 영어 — `companionChatI18n.ts` 의 같은 키(`magic.episodes.0.senseChat` 등) + `companionChatFramesEn`
 *    카드 그림은 그 선택지 id 의 실제 카드, 벽지는 그 이야기가 Q2~Q3에 까는 실제 무대 벽지
 *    (`magic-5-wide` — `sceneProgress` 시드 매핑 magic[0] = 5, 1막). 팔레트 문장이 바뀌면 이 표도 고친다.
 *
 * ⚠️ Q2·Q3 첫 줄(「우리의 모험이 두근두근 이어지고 있어!」 / 「Our story keeps going!」)은 뺐다 —
 *    내용 없는 잇기 문장이라 랜딩에서는 군더더기다(편집장 2026-10-08 「이거는 없애」).
 * ⚠️ 밀리 포즈는 줄마다 정한 임시 배정이다(ADR-0060 «연달아 같은 포즈 금지»는 바퀴 경계까지 지킨다).
 */
type Option = { id: string; label: string };
type Step =
  | { kind: 'milli'; text: string }
  | { kind: 'cards'; options: readonly [Option, Option] }
  | { kind: 'pick' };

const BACKDROP = '/assets/scenes/magic-5-wide.webp';
/** 폰(세로) 무대 벽지 — 실제 챗이 768px 미만에서 까는 세로판(3:4). 같은 장면의 세로 구도다. */
const BACKDROP_TALL = '/assets/scenes/magic-5.webp';
/** 데스크탑 판형이 시작하는 폭 — `lg`(1024)와 같다. */
const LG_QUERY = '(min-width: 1024px)';
const poseSrc = (id: string) => `/characters/milli-stage/${id}.webp`;
/**
 * 밀리 포즈 — **줄마다 바뀐다**(질문 SCRIPT의 단계와 1:1). 편집장 2026-10-08 「밀리가 계속 바뀌긴 해야 해,
 * 어지럽지 않게 자연스럽게」.
 * 🔴 «어지러움»의 원인은 포즈 수가 아니라 **바뀌는 방식**이었다 — 종전엔 줄마다 그림을 새로 마운트해
 *    빈 칸에서 떠오르게(fade-in) 했고, 그게 1초꼴 깜빡임으로 읽혔다. 실제 무대(`StageMilli`)는 같은
 *    자리에서 **그림만 갈아 끼우고**(스프라이트가 같은 바닥선·같은 캔버스라 몸이 튀지 않는다) 그 위로
 *    기울기·호흡이 끊김 없이 흐른다. 여기도 똑같이 한다 — 노드는 하나, src만 바뀐다(미리 당겨 둬 빈 칸 없음).
 * ⚠️ 이웃 포즈는 몸짓이 크게 튀지 않는 것끼리 잇는다. 바퀴 경계까지 «연달아 같은 포즈 금지»(ADR-0060).
 */
/* 줄마다 «그 말을 몸으로» — 놀람(어? 훌쩍이는 소리) → 궁금(어떻게 살펴볼까) → 내밀기(카드) →
   살금살금(고른 것) → 쪼그려 들여다보기(버섯 뒤 요정) │ 시무룩(요정의 사연) → 앞을 가리킴(어떤 모험) →
   손 뻗기(카드) → 주먹 불끈(별을 켜자) → 만세(반짝이게 만들어 주자). */
const POSE_SEQ: readonly (readonly string[])[] = [
  ['05-surprised', '02-wonder', '04-invite', '10-hesitate', '22-crouch'],
  ['17-slump', '03-resolve', '19-reachout', '07-brave', '08-cheer'],
];
const ALL_POSES = Array.from(new Set(POSE_SEQ.flat()));

const SCRIPT: Record<DemoLang, readonly (readonly Step[])[]> = {
  ko: [
    [
      { kind: 'milli', text: '어? 갑자기 노래하던 나무들이 조용해졌어.\n그런데 어디선가 훌쩍이는 소리가 들려!' },
      { kind: 'milli', text: '어떻게 살펴볼까?' },
      {
        kind: 'cards',
        options: [
          { id: 'magic.explore.0.a', label: '🤫 살금살금 다가가자!' },
          { id: 'magic.explore.0.b', label: '📣 괜찮니~? 물어보자!' },
        ],
      },
      { kind: 'pick' },
      { kind: 'milli', text: '살금살금… 버섯 뒤에서 꼬마 요정이 콧물을 훌쩍이며 울고 있어!' },
    ],
    [
      { kind: 'milli', text: '"아기 별이 하늘에서 떨어졌는데… 다시 못 올려 줬어." 요정이 훌쩍였어.' },
      { kind: 'milli', text: '우리 어떤 마법 모험을 떠날까?' },
      {
        kind: 'cards',
        options: [
          { id: 'magic.goal.0', label: '⭐ 꺼진 아기 별을 켜 주자!' },
          { id: 'magic.goal.1', label: '🧚 우는 요정을 웃게 하자!' },
        ],
      },
      { kind: 'pick' },
      { kind: 'milli', text: '좋아, 아기 별을 다시 반짝이게 만들어 주자!' },
    ],
  ],
  en: [
    [
      { kind: 'milli', text: 'Oh? The singing trees suddenly stopped.\nBut I hear someone crying!' },
      { kind: 'milli', text: 'What should we do to check?' },
      {
        kind: 'cards',
        options: [
          { id: 'magic.explore.0.a', label: "🤫 Let's tiptoe closer!" },
          { id: 'magic.explore.0.b', label: "📣 Let's ask, are you okay?" },
        ],
      },
      { kind: 'pick' },
      { kind: 'milli', text: 'Tiptoe, tiptoe... Behind the mushroom, a tiny fairy is crying with a sniffle!' },
    ],
    [
      { kind: 'milli', text: '"A baby star fell from the sky... I couldn\'t send it back." The fairy cried.' },
      { kind: 'milli', text: 'What magic adventure should we go on?' },
      {
        kind: 'cards',
        options: [
          { id: 'magic.goal.0', label: "⭐ Let's light up the baby star!" },
          { id: 'magic.goal.1', label: "🧚 Let's make the fairy smile!" },
        ],
      },
      { kind: 'pick' },
      { kind: 'milli', text: "Alright, let's make the baby star shine again!" },
    ],
  ],
};

/** 한 줄이 뜨는 간격(ms). 카드가 뜬 뒤 고르기까지는 조금 더 머문다 — 아이가 고르는 시간이다. */
const STEP_MS = 1300;
const PICK_WAIT_MS = 1600;
/** 마지막 줄을 읽는 시간 — 다음 질문으로 넘어가기 전. */
const HOLD_MS = 2600;
/** 대화 칸에 동시에 서는 최대 묶음 수 — 넘치면 가장 오래된 줄이 빠진다(위를 흐리게 자르지 않는다).
 *  폰은 세로 판이 좁아 셋. */
const WINDOW_LG = 4;
/* 폰은 둘 — 「지저분하다」(편집장 2026-10-08). 세로 판에 셋 이상이 서면 종이·카드·버블이 엉긴다. */
const WINDOW_SM = 2;

export const ChatStageDemo = () => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [lang, setLang] = useState<DemoLang>('ko');
  const [q, setQ] = useState(0);
  /** 지금 질문에서 몇 단계까지 보였나(0 = 아무것도). */
  const [shown, setShown] = useState(0);
  const [restart, setRestart] = useState(0);
  const timers = useRef<number[]>([]);
  const [isLg, setIsLg] = useState(
    () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(LG_QUERY).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(LG_QUERY);
    const on = () => setIsLg(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 화면에 들어오면 벽지·카드·포즈를 미리 당겨 둔다 — 줄이 뜨는 순간 빈 칸이 안 보이게. */
  useEffect(() => {
    if (!inView) return;
    const srcs = new Set([isLg ? BACKDROP : BACKDROP_TALL]);
    ALL_POSES.forEach((id) => srcs.add(poseSrc(id)));
    SCRIPT.ko.flat().forEach((s) => {
      if (s.kind === 'cards') s.options.forEach((o) => srcs.add(choiceCardSrc(o.id)));
    });
    srcs.forEach((src) => { const im = new Image(); im.src = src; });
  }, [inView, isLg]);

  useEffect(() => {
    if (!inView) return;
    const steps = SCRIPT[lang][q];
    if (reduced) { setShown(steps.length); return; }
    const clear = () => { timers.current.forEach(clearTimeout); timers.current = []; };
    clear();
    setShown(0);
    let t = 300;
    steps.forEach((s, i) => {
      timers.current.push(window.setTimeout(() => setShown(i + 1), t));
      t += s.kind === 'cards' ? PICK_WAIT_MS : STEP_MS;
    });
    timers.current.push(
      window.setTimeout(() => {
        const next = (q + 1) % SCRIPT[lang].length;
        /* 한 바퀴(Q2→Q3)가 끝나면 언어를 갈아 끼운다 — 폰 카드 시연·부록 시연과 같은 규율. */
        if (next === 0) setLang((l) => (l === 'ko' ? 'en' : 'ko'));
        setQ(next);
      }, t + HOLD_MS),
    );
    return clear;
  }, [inView, reduced, q, lang, restart]);

  const onSwitchLang = (next: DemoLang) => {
    if (next === lang) return;
    setLang(next);
    setQ(0);
    setRestart((n) => n + 1);
  };

  const steps = SCRIPT[lang][q];
  const visible = steps.slice(0, shown);
  const pickedStep = visible.find((s) => s.kind === 'pick');
  const cards = steps.find((s): s is Extract<Step, { kind: 'cards' }> => s.kind === 'cards');
  const seq = POSE_SEQ[q % POSE_SEQ.length];
  const pose = seq[Math.min(seq.length - 1, Math.max(0, shown - 1))];

  /* 화면에 세울 묶음 — 밀리 줄·카드·아이의 대답(고른 카드 문구). 'pick'은 아이의 대답 버블이 된다. */
  /* 폰은 아이 대답 버블을 세우지 않는다 — 고른 카드의 코랄 테두리·체크가 이미 «골랐다»를 말한다. */
  const items = visible.map((s, i) => ({ s, i })).filter(({ s }) => isLg || s.kind !== 'pick');
  const windowed = items.slice(Math.max(0, items.length - (isLg ? WINDOW_LG : WINDOW_SM)));

  return (
    <div ref={ref} className="w-full max-w-[440px] lg:max-w-[1040px] mx-auto">
      <DemoLangSwitch ariaLabel="이야기 만들기 시연 언어" lang={lang} onSwitch={onSwitchLang} className="mx-auto mb-3 lg:mb-4" />
      <div className="relative aspect-[3/4] lg:aspect-[16/9] overflow-hidden rounded-[22px] lg:rounded-[28px] ring-1 ring-white/70 shadow-[0_18px_44px_rgba(40,20,70,.22)] lg:shadow-[0_24px_60px_rgba(40,20,70,.22)]">
        {/* 벽지 — 폰은 세로판, 데스크탑은 넓은판(실제 무대와 같은 분기). */}
        <picture>
          <source media={LG_QUERY} srcSet={BACKDROP} />
          <img src={BACKDROP_TALL} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
        </picture>

        {/* 왼쪽: 무대 밀리 — 노드 하나, 줄마다 src만 바뀐다(실제 무대와 같은 방식). 바깥 두 겹이 기울기·호흡. */}
        <div aria-hidden className="absolute bottom-0 left-[-7%] h-[34%] lg:left-[-2%] lg:h-[84%] aspect-[962/920]">
          <span className="absolute bottom-[1%] left-1/2 h-[7%] w-[55%] -translate-x-1/2 rounded-[50%] bg-black/25 blur-md" />
          <span className="milli-stage-tilt relative block h-full">
            <span className="milli-stage-breath relative block h-full">
              <img
                src={poseSrc(pose)}
                alt=""
                draggable={false}
                className="absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-[0_8px_14px_rgba(0,0,0,.22)]"
              />
            </span>
          </span>
        </div>

        {/* 오른쪽: 대화 — 아래부터 쌓인다. 오래된 줄은 흐리게 자르지 않고 통째로 빠진다. */}
        {/* 폰: 위쪽 전체 폭(밀리 머리 위까지) · 데스크탑: 오른쪽 55%. */}
        <div
          key={`${lang}-${q}`}
          className="absolute left-[5%] right-[5%] top-[5%] bottom-[33%] flex flex-col justify-end gap-3.5 lg:left-auto lg:right-[3.5%] lg:top-[5%] lg:bottom-[5%] lg:w-[55%] lg:gap-3"
        >
          {windowed.map(({ s, i }) => {
            if (s.kind === 'milli') {
              return (
                <div key={i} className="stage-paper stage-paper-torn w-fit max-w-full px-[14px] pt-[10px] pb-[16px] lg:px-[19px] lg:pt-[14px] lg:pb-[22px] animate-fade-in">
                  <p className="stage-paper-ink whitespace-pre-line break-keep text-[15px] lg:text-[19px] font-bold leading-[1.45] text-[#33291d]">
                    {s.text}
                  </p>
                </div>
              );
            }
            if (s.kind === 'cards') {
              return (
                <div key={i} className="grid grid-cols-2 gap-2.5 px-0.5 pt-1.5 lg:gap-4 lg:px-1 lg:pt-2 animate-fade-in">
                  {s.options.map((opt, j) => {
                    const chosen = !!pickedStep && j === 0;
                    const other = !!pickedStep && j !== 0;
                    return (
                      <div
                        key={opt.id}
                        className={cn(
                          'relative rounded-[16px] lg:rounded-[20px] bg-white p-1.5 lg:p-2 transition-all duration-300 ease-out',
                          'shadow-[0_8px_22px_rgba(40,20,70,.22)]',
                          chosen && '-translate-y-1 lg:-translate-y-1.5 scale-[1.03] ring-[3px] lg:ring-4 ring-primary shadow-[0_14px_30px_hsl(12_80%_55%/.45)]',
                          other && 'scale-[.95]',
                        )}
                      >
                        <img src={choiceCardSrc(opt.id)} alt="" loading="lazy" className="block w-full aspect-[4/3] rounded-[11px] lg:rounded-[14px] object-cover" />
                        <span
                          className={cn(
                            'mt-1.5 lg:mt-2 block rounded-lg lg:rounded-xl px-1.5 py-1.5 lg:px-2.5 lg:py-2 text-center text-[12.5px] lg:text-[15px] font-bold leading-snug break-keep transition-colors duration-300',
                            chosen ? 'bg-primary text-primary-foreground' : 'bg-peach/25 text-foreground',
                          )}
                        >
                          {opt.label}
                        </span>
                        {chosen && (
                          <span className="absolute -right-2 -top-2 lg:-right-2.5 lg:-top-2.5 flex h-7 w-7 lg:h-9 lg:w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg animate-fade-in">
                            <Check className="h-4 w-4 lg:h-5 lg:w-5" strokeWidth={3} />
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            }
            /* 'pick' — 아이의 대답이 오른쪽 버블로 선다(실제 챗의 아이 버블과 같은 색·꼬리). */
            return cards ? (
              <div key={i} className="flex justify-end animate-fade-in">
                <p className="rounded-[18px_18px_5px_18px] lg:rounded-[20px_20px_6px_20px] bg-primary px-3.5 py-2 text-[14px] lg:px-5 lg:py-2.5 lg:text-[17px] font-semibold text-primary-foreground shadow-[0_4px_12px_hsl(12_80%_60%/.35)] break-keep">
                  {cards.options[0].label}
                </p>
              </div>
            ) : null;
          })}
        </div>
      </div>
    </div>
  );
};
