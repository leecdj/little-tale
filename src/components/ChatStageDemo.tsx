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
          { id: 'magic.explore.0.a', label: '살금살금 다가가자!' },
          { id: 'magic.explore.0.b', label: '괜찮니? 물어보자!' },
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
          { id: 'magic.goal.0', label: '아기 별을 켜 주자!' },
          { id: 'magic.goal.1', label: '요정을 웃게 하자!' },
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
          { id: 'magic.explore.0.a', label: "Let's tiptoe closer" },
          { id: 'magic.explore.0.b', label: "Let's say hello" },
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
          { id: 'magic.goal.0', label: "Light up the star" },
          { id: 'magic.goal.1', label: "Make the fairy smile" },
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
/** 대화 칸(데스크탑)에 동시에 서는 최대 묶음 수 — 넘치면 가장 오래된 줄이 빠진다(위를 흐리게 자르지 않는다). */
const WINDOW_LG = 4;

/**
 * 🔴 [2026-10-15] `fixedLang` 추가 — **`ChoiceDemo` 와 같은 이름·같은 뜻**으로 맞췄다
 *    (그 언어만 돈다 · 스위치 없음 · 자동 교대 없음). 영어 랜딩(`/`)은 부모 화면이 한국어,
 *    **책은 영어**로 정해져 있어서 언어 스위치가 뜨면 안 된다 — 고를 것이 아닌데 고르라고 묻게 된다.
 * ⚠️ 기본값은 종전 그대로(`'ko'` + 스위치 + 교대)라 **기존 호출부 동작은 안 바뀐다.**
 *    지금 호출부는 `EnglishLanding` 한 곳뿐이다(2026-10-15 grep 전수).
 */
export const ChatStageDemo = ({ fixedLang }: { fixedLang?: DemoLang } = {}) => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [lang, setLang] = useState<DemoLang>(fixedLang ?? 'ko');
  const [q, setQ] = useState(0);
  /** 지금 질문에서 몇 단계까지 보였나(0 = 아무것도). */
  const [shown, setShown] = useState(0);
  const [restart, setRestart] = useState(0);
  const timers = useRef<number[]>([]);

  const reduced =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 화면에 들어오면 벽지·카드·포즈를 미리 당겨 둔다 — 줄이 뜨는 순간 빈 칸이 안 보이게. */
  useEffect(() => {
    if (!inView) return;
    const srcs = new Set([BACKDROP]);
    ALL_POSES.forEach((id) => srcs.add(poseSrc(id)));
    SCRIPT.ko.flat().forEach((s) => {
      if (s.kind === 'cards') s.options.forEach((o) => srcs.add(choiceCardSrc(o.id)));
    });
    srcs.forEach((src) => { const im = new Image(); im.src = src; });
  }, [inView]);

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
        if (next === 0 && !fixedLang) setLang((l) => (l === 'ko' ? 'en' : 'ko'));
        setQ(next);
      }, t + HOLD_MS),
    );
    return clear;
  }, [inView, reduced, q, lang, restart, fixedLang]);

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

  /* [데스크탑] 화면에 세울 묶음 — 밀리 줄·카드·아이의 대답(고른 카드 문구). 'pick'은 아이의 대답 버블이 된다. */
  const items = visible.map((s, i) => ({ s, i }));
  const windowed = items.slice(Math.max(0, items.length - WINDOW_LG));

  /* [폰] 무대 위엔 밀리의 «지금 줄» 하나만, 카드는 무대 아래 따로. */
  /** 폰 무대의 대화 기록 — 밀리 줄 + 아이 대답(pick), 최근 셋. */
  const talk = visible
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.kind === 'milli' || s.kind === 'pick')
    .slice(-3);

  /* 밀리 — 노드 하나, 줄마다 src만 바뀐다(실제 무대와 같은 방식). 바깥 두 겹이 기울기·호흡. */
  const milli = (
    <>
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
    </>
  );

  return (
    <div ref={ref} data-demo="stage" className="w-full max-w-[440px] lg:max-w-[1040px] mx-auto">
      {!fixedLang && <DemoLangSwitch ariaLabel="이야기 만들기 시연 언어" lang={lang} onSwitch={onSwitchLang} className="mx-auto mb-3 lg:mb-4" />}
      {/* ── 폰: 위는 작은 가로 무대(밀리 + 지금 줄), 아래는 카드 줄. 실제 챗과 배치는 다르지만
          좁은 화면에서 «카드가 밀리를 덮는» 일이 없게 둘을 갈랐다(편집장 2026-10-08 「깔끔하게」). ── */}
      <div className="lg:hidden">
        {/* 한 상자 안에 전부 — 위는 밀리와 대화, 아래는 반투명 판 위의 선택 카드(편집장 2026-10-08 「박스 하나에」). */}
        <div className="relative aspect-[9/10.4] overflow-hidden rounded-[22px] ring-1 ring-white/70 shadow-[0_16px_40px_rgba(40,20,70,.22)]">
          <img src={BACKDROP} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[30%_70%]" />
          <div aria-hidden className="absolute bottom-[49%] left-[-7%] h-[44%] aspect-[962/920]">{milli}</div>
          {/* 무대 위 대화 기록 — 밀리 줄과 아이 대답이 아래부터 차례로 쌓이고, 넘치면 가장 오래된 줄이 통째로 빠진다.
              «물음 → 대답 → 다음 말»이 한 화면에서 이어져 읽힌다(편집장 2026-10-08 「대화가 이어지는 것처럼」). */}
          <div key={`${lang}-${q}`} className="absolute right-[3%] top-[2.5%] bottom-[51.5%] flex w-[61%] flex-col justify-end gap-2">
            {talk.map(({ s: st, i: idx }) =>
              st.kind === 'milli' ? (
                <div key={idx} className="stage-paper stage-paper-torn w-fit max-w-full self-start px-[12px] pt-[9px] pb-[14px] animate-fade-in">
                  <p className="stage-paper-ink whitespace-pre-line break-keep text-[13.5px] font-bold leading-[1.45] text-[#33291d]">
                    {st.text}
                  </p>
                </div>
              ) : cards ? (
                <p
                  key={idx}
                  className="self-end rounded-[16px_16px_5px_16px] bg-primary px-3 py-1.5 text-[13px] font-semibold text-primary-foreground shadow-[0_4px_12px_hsl(12_80%_60%/.35)] break-keep animate-fade-in"
                >
                  {cards.options[0].label}
                </p>
              ) : null,
            )}
          </div>
          {/* 선택 카드 판 — 상자 아래쪽에 **늘** 서 있다(편집장 2026-10-08 「항상 있도록, 빈 공간 없어 보이게」).
              질문이 바뀌면 그 질문의 카드로 갈리고(`key`), 아이가 고르는 순간 한 장이 들린다.
              🔴 [2026-10-16 편집장 «2개 카드 선택 뒤에 투명 배지 없애고»] 판의 **면을 걷는다** —
              `bg-white/35` · `backdrop-blur-sm` · `ring-1 ring-white/60`. 카드가 저마다 제 면을
              갖고 있어서 그 뒤의 반투명 판은 **액자 안의 액자**였다(편집장이 「하얀 선」이라 부른 것이
              이 판의 `ring-white/60` 이다). 자리잡기(`absolute`·`grid`)만 남긴다. */}
          <div
            key={`cards-${lang}-${q}`}
            className="absolute inset-x-[3%] bottom-[3%] grid grid-cols-2 gap-2.5 animate-fade-in"
          >
          {cards?.options.map((opt, j) => {
            const chosen = !!pickedStep && j === 0;
            const other = !!pickedStep && j !== 0;
            /* 🔴 [2026-10-16 편집장 «카드 선택됐다고 카드가 더 커질 필요 없고 · 저렇게 하얀 선 없고»]
               ⑴ **흰 테두리 삭제** — 종전 `bg-white p-1.5` 가 그림 둘레에 6px 흰 띠를 둘렀다.
                  그림이 카드 모서리까지 꽉 차고(`overflow-hidden`), 글만 아래에 앉는다.
               ⑵ **크기 변화 삭제** — `other` 의 `scale-[.96]` 을 걷는다. 고른 쪽이 커 보이던 것은
                  사실 **안 고른 쪽이 줄어든** 것이었다. 크기 대신 **밝기**로 가른다 — 글자 크기가
                  춤추지 않아 읽기가 편하다.
               ⚠️ `-translate-y-1`(살짝 들림)은 남긴다 — 크기가 아니라 **위치**고, 「골랐다」를
                  말하는 가장 조용한 신호다. 테두리(`ring-primary`)와 체크 배지는 그대로.
               ⚠️ 이 주석은 `return (` **밖**에 둔다 — 안에 JSX 주석 컨테이너로 넣으면 `<div>` 와
                  **형제 표현식**이 되어 JSX 가 깨진다(2026-10-16 실제로 깨뜨렸다).
               ⚠️ 그리고 블록 주석 안에 JSX 주석의 **닫는 기호를 글자로 적지 않는다** — 그 두 글자가
                  이 주석을 거기서 닫아 버린다(같은 날 두 번째로 깨뜨린 원인이다).
               🔴 [2026-10-16 편집장 «아니 더 지저분해졌어»] 내가 넣은 `overflow-hidden` 이 **체크
                  배지를 잘라먹고 있었다**(배지는 `-right-2 -top-2` 로 카드 **밖**에 뜬다). 흰 매트를
                  없애려고 쓴 건데 엉뚱한 것을 같이 잘랐다. ⇒ `overflow-hidden` 을 걷고 **그림에
                  직접** 위쪽 둥근 모서리를, 글줄에 아래쪽 모서리를 준다. 배지는 다시 온전히 보인다.
               🔴 [편집장 «텍스트 카드 안에 들어간 크기는 다 똑같아야 해 · 1줄로»] 글줄을
                  `whitespace-nowrap` + `leading-none` 고정 크기로 둔다. 두 장의 글이 길이가 달라
                  한쪽만 두 줄이 되면 카드 높이가 갈려 «지저분»해진다. 라벨은 **한 줄에 들어가는
                  길이로 줄여 뒀다**(아래 SCRIPT) — 길어지면 넘치므로 라벨을 고칠 때 폭을 재야 한다. */
            return (
              <div
                key={opt.id}
                className={cn(
                  'relative rounded-[16px] bg-card shadow-[0_6px_18px_rgba(40,20,70,.16)] transition-all duration-300 ease-out',
                  chosen && '-translate-y-1 ring-[3px] ring-primary shadow-[0_10px_24px_hsl(12_80%_55%/.4)]',
                  other && 'opacity-60',
                )}
              >
                <img src={choiceCardSrc(opt.id)} alt="" loading="lazy" className="block w-full aspect-[4/3] rounded-t-[16px] object-cover" />
                <span
                  className={cn(
                    'block rounded-b-[16px] px-1 py-2 text-center text-[12px] font-bold leading-none whitespace-nowrap transition-colors duration-300',
                    chosen ? 'bg-primary text-primary-foreground' : 'bg-peach/25 text-foreground',
                  )}
                >
                  {opt.label}
                </span>
                {chosen && (
                  <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg animate-fade-in">
                    <Check className="h-4 w-4" strokeWidth={3} />
                  </span>
                )}
              </div>
            );
          })}
          </div>
        </div>
      </div>

      {/* ── 데스크탑: 실제 챗 무대와 같은 배치 ── */}
      <div className="relative hidden lg:block aspect-[16/9] overflow-hidden rounded-[28px] ring-1 ring-white/70 shadow-[0_24px_60px_rgba(40,20,70,.22)]">
        <img src={BACKDROP} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full object-cover" />

        {/* 왼쪽: 무대 밀리 */}
        <div aria-hidden className="absolute bottom-0 left-[-2%] h-[84%] aspect-[962/920]">{milli}</div>

        {/* 오른쪽 55%: 대화 — 아래부터 쌓인다. */}
        <div key={`${lang}-${q}`} className="absolute right-[3.5%] top-[5%] bottom-[5%] flex w-[55%] flex-col justify-end gap-3">
          {windowed.map(({ s, i }) => {
            if (s.kind === 'milli') {
              return (
                <div key={i} className="stage-paper stage-paper-torn w-fit max-w-full px-[19px] pt-[14px] pb-[22px] animate-fade-in">
                  <p className="stage-paper-ink whitespace-pre-line break-keep text-[19px] font-bold leading-[1.45] text-[#33291d]">
                    {s.text}
                  </p>
                </div>
              );
            }
            if (s.kind === 'cards') {
              return (
                <div key={i} className="grid grid-cols-2 gap-4 px-1 pt-2 animate-fade-in">
                  {s.options.map((opt, j) => {
                    const chosen = !!pickedStep && j === 0;
                    const other = !!pickedStep && j !== 0;
                    return (
                      <div
                        key={opt.id}
                        className={cn(
                          'relative rounded-[20px] bg-white p-2 transition-all duration-300 ease-out',
                          'shadow-[0_8px_22px_rgba(40,20,70,.22)]',
                          /* 🔴 [2026-10-16 편집장 «데스크탑은 선택했을 때 카드 크기가 커지는 것만 수정»]
                             폰과 **같은 처방**: 크기를 건드리지 않고 **밝기**로 가른다.
                             `scale-[1.03]`(고른 쪽 확대)과 `scale-[.95]`(안 고른 쪽 축소)를 **둘 다** 걷는다 —
                             둘 중 하나만 남기면 두 장의 크기가 여전히 달라 「커졌다」로 읽힌다.
                             ⚠️ 지시는 「커지는 것만」이지만 축소도 같이 걷은 이유가 이것이다.
                             들림(`-translate-y-1.5`)·테두리·그림자는 **그대로** — 크기가 아니다.
                             ⚠️ 흰 매트(`p-2`)와 라벨 줄바꿈은 **안 건드렸다** — 지시는 크기 하나였다. */
                          chosen && '-translate-y-1.5 ring-4 ring-primary shadow-[0_14px_30px_hsl(12_80%_55%/.45)]',
                          other && 'opacity-60',
                        )}
                      >
                        <img src={choiceCardSrc(opt.id)} alt="" loading="lazy" className="block w-full aspect-[4/3] rounded-[14px] object-cover" />
                        <span
                          className={cn(
                            'mt-2 block rounded-xl px-2.5 py-2 text-center text-[15px] font-bold leading-snug break-keep transition-colors duration-300',
                            chosen ? 'bg-primary text-primary-foreground' : 'bg-peach/25 text-foreground',
                          )}
                        >
                          {opt.label}
                        </span>
                        {chosen && (
                          <span className="absolute -right-2.5 -top-2.5 flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg animate-fade-in">
                            <Check className="h-5 w-5" strokeWidth={3} />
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
                <p className="rounded-[20px_20px_6px_20px] bg-primary px-5 py-2.5 text-[17px] font-semibold text-primary-foreground shadow-[0_4px_12px_hsl(12_80%_60%/.35)] break-keep">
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
