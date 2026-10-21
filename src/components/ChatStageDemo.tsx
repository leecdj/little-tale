import { useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { useInViewOnce } from '@/hooks/useInViewOnce';
import { choiceCardSrc } from '@/lib/choiceDemoSets';
import { DemoLangSwitch, type DemoLang } from '@/components/ui/DemoLangSwitch';
import { cn } from '@/lib/utils';

/**
 * 랜딩 Step 1 **«무대» 시연** — 실제 챗 화면(살아 있는 무대, `VITE_LIVING_STAGE` ON)을 재생한다.
 *
 * 화면이 **둘**이다:
 *   · 데스크탑(`md:block`) — 타이머가 두 갈림길을 순회한다. **보는** 시연.
 *   · 폰(`md:hidden`)      — 부모가 **직접 카드를 눌러** 한 갈림길을 고른다(2026-10-16 편집장).
 * 🔴 옛 주석은 「폰·태블릿은 종전 `ChoiceDemo` 그대로다」였는데 **지금은 거짓**이다 —
 *    폰은 이 파일이 그리고, `ChoiceDemo` 는 여기서 안 쓴다.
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

/* 🔴 [2026-10-16 편집장 «lets say hello 가 아니잖아»] 카드 라벨 **여덟 개가 전부** 제품 문구가
   아니었다 — 한 줄에 넣으려고 줄여 쓴 것이 그대로 굳었다. 팔레트 `display` 에서 이모지만
   뺀 **원문**으로 되돌린다(DESIGN §9 이모지 금지 · `choiceDemoSets.ts` 와 같은 규율).
     ko = companionPalette.ts `display` · en = companionChatI18n.ts `…display`
   ⚠️ 그래서 라벨이 길어졌다 — 폰은 10px, 데스크탑은 13px 로 줄여 **한 줄**에 맞췄다
      (편집장 「둘 다 카드 밑에서 한 줄로」). 넘치는지는 320·360·390px 에서 재서 확인한다. */
const SCRIPT: Record<DemoLang, readonly (readonly Step[])[]> = {
  ko: [
    [
      { kind: 'milli', text: '어? 갑자기 노래하던 나무들이 조용해졌어.\n그런데 어디선가 훌쩍이는 소리가 들려!' },
      { kind: 'milli', text: '어떻게 살펴볼까?' },
      {
        kind: 'cards',
        options: [
          { id: 'magic.explore.0.a', label: '살금살금 다가가자!' },
          { id: 'magic.explore.0.b', label: '괜찮니~? 물어보자!' },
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
          { id: 'magic.goal.0', label: '꺼진 아기 별을 켜 주자!' },
          { id: 'magic.goal.1', label: '우는 요정을 웃게 하자!' },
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
          { id: 'magic.explore.0.a', label: "Let's tiptoe closer!" },
          { id: 'magic.explore.0.b', label: "Let's ask, are you okay?" },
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
          { id: 'magic.goal.0', label: "Let's light up the baby star!" },
          { id: 'magic.goal.1', label: "Let's make the fairy smile!" },
        ],
      },
      { kind: 'pick' },
      { kind: 'milli', text: "Alright, let's make the baby star shine again!" },
    ],
  ],
};

/**
 * 두 번째 카드를 고른 뒤 이어지는 말 — **제품 원문이다(지어낸 문장 0).**
 *   ko = `companionPalette.ts` 시드 0(마법 숲·우는 요정)의 `goalResults[1]`
 *   en = `companionChatI18n.ts` 의 `magic.episodes.0.goalResults.1`
 *
 * 🔴 처음엔 이 줄을 **내가 지어냈다.** 팔레트를 뒤져 보니 **이미 있었다** — 제품에 있는 말을
 *    두고 지어낸 것이라 그 줄은 버렸다. 시연은 실물이어야 한다.
 * ⚠️ 첫 번째 카드의 말은 여기 **적지 않는다** — `SCRIPT` 의 그 묶음 **끝줄**이 바로 그 말이라
 *    거기서 파생시킨다(같은 말을 두 곳에 적지 않는다).
 * ⚠️ `choiceDemoSets.ts` 와 같은 **스냅샷** 규율이다 — 팔레트 문구를 고치면 여기도 고친다.
 *    원문 대조는 `chatStageDemoCopy.test.ts` 가 한다(이 파일과 `SCRIPT` 라벨 8개).
 */
const PICK_SECOND_RESULT: Record<DemoLang, string> = {
  ko: '좋아, 요정을 웃게 해 주자! 그럼 요정의 웃음소리가 숲을 가득 채울 거야!',
  en: "Alright, let's make the fairy smile! Then the fairy's laugh will fill the forest!",
};

/** 카드를 부르는 줄 — 첫 탭 전/후. 「눌러 보세요」만으로는 **왜** 눌러야 하는지가 없다. */
/* [편집장 «아래 그림을 클릭해보세요 라고 해야하나»] 그렇게 하되 두 가지를 고쳤다:
   ⑴ 「클릭」 → **「눌러」** — 폰 화면이고, 제품이 이미 그렇게 말한다(`questCopy` 의
      「그림을 눌러 고르면 돼요」). 같은 뜻에 말투를 둘로 만들지 않는다.
   ⑵ **왜 눌러야 하는지**를 붙인다. 「눌러 보세요」만으로는 누를 이유가 없다.
   ⑶ [편집장] 두 문장 사이는 **마침표**로 가른다(줄표 아님).
   ⚠️ 부모에게 하는 말이라 영어판에서도 한국어다(이 랜딩의 규율). */
const C_PICK_CALL: Record<DemoLang, string> = {
  ko: '아래 그림을 눌러 보세요. 고른 대로 달라져요',
  en: '아래 그림을 눌러 보세요. 고른 대로 달라져요',
};
const C_PICK_AGAIN: Record<DemoLang, string> = {
  ko: '아이가 그림으로 골라요',
  en: '아이가 그림으로 골라요',
};

/** 폰 시연이 도는 갈림길 = «어떤 마법 모험을 떠날까»(아기 별 / 요정). 랜딩 샘플 책 두 권이
    이 선택에서 갈린다 — 시연과 샘플이 같은 이야기를 말하게 하려고 이것만 쓴다. */
const PHONE_TURN = 1;
/**
 * 폰 시연의 포즈 — [묻는 중, 0번을 고름, 1번을 고름]. 타이머가 아니라 **고른 것**이 정한다.
 * `POSE_SEQ` 와 같은 자산(`/characters/milli-stage/`)에서 고른다.
 */
const PHONE_POSE = ['02-wonder', '08-cheer', '19-reachout'] as const;

/** 폰 시연의 말풍선 상한 — 넘으면 가장 오래된 줄부터 빠진다(쌓임이 「지저분」의 원인이었다). */
const WINDOW_SM = 3;

/** [데스크탑 전용] 한 줄이 뜨는 간격(ms). 카드가 뜬 뒤 고르기까지는 조금 더 머문다.
    ⚠️ 이 설명은 한때 `PICK_SECOND_RESULT` 위에 고아로 떠 있었다 — 상수 옆으로 돌려놨다. */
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
 * [2026-10-21] `autoSwitch` 추가 — L11 한국어 랜딩(`QuestHome` `koreanLp`)은 스위치는 두되 **자동 교대는 끈다**
 *    (한국어 부모가 보는 도중 영어로 바뀌면 «한국어 기본» 약속이 깨진다). 호출부 셋: `EnglishLanding`(fixedLang='en') · `QuestHome` L11(autoSwitch=false) · `QuestHome` L15 직접 판(fixedLang='ko' — 스위치 없음, 2026-10-21).
 */
export const ChatStageDemo = ({ fixedLang, autoSwitch = !fixedLang }: { fixedLang?: DemoLang; autoSwitch?: boolean } = {}) => {
  const { ref, inView } = useInViewOnce<HTMLDivElement>();
  const [lang, setLang] = useState<DemoLang>(fixedLang ?? 'ko');
  const [q, setQ] = useState(0);
  /** 지금 질문에서 몇 단계까지 보였나(0 = 아무것도). */
  const [shown, setShown] = useState(0);
  const [restart, setRestart] = useState(0);
  /* 폰 시연은 타이머가 아니라 **부모의 손**이 움직인다(편집장 2026-10-16).
     🔴 한 갈림길만 돌기 때문에 **잠그지 않는다** — 다른 카드를 누르면 그쪽 이야기로 갈린다.
        고르고 끝내 버리면 「고른 대로 달라진다」를 **한 번밖에** 못 보여 준다. */
  const [picked, setPicked] = useState<number | null>(null);
  /* 🔴 [편집장 «부모들이 실제로 클릭하게끔 유도해»] 아무 일도 안 일어나면 그냥 지나간다.
     첫 탭 전까지 카드를 **살짝 흔들고** 한 줄로 부른다. 누르는 순간 멈춘다 — 흔들림이
     남아 있으면 「고른 뒤」까지 산만해진다. */
  const [touched, setTouched] = useState(false);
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
        if (next === 0 && autoSwitch) setLang((l) => (l === 'ko' ? 'en' : 'ko'));
        setQ(next);
      }, t + HOLD_MS),
    );
    return clear;
  }, [inView, reduced, q, lang, restart, autoSwitch]);

  const onSwitchLang = (next: DemoLang) => {
    /* 🔴 [검수 지적] 같은 언어를 다시 눌러도 `setPicked(null)` 이 먼저 돌아 **고른 것이 날아갔다**.
       되돌아가는 판정을 **맨 앞**에 둔다 — 아래 초기화는 «언어가 실제로 바뀔 때»의 일이다. */
    if (next === lang) return;
    setPicked(null);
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

  /* 밀리 — 노드 하나, 줄마다 src만 바뀐다(실제 무대와 같은 방식). 바깥 두 겹이 기울기·호흡. */
  /* ── 폰 시연: 부모가 직접 끝까지 눌러 본다 ─────────────────────────────────────
     물음·카드·밀리의 말은 **SCRIPT 에서 그대로** 가져온다(같은 말을 두 곳에 안 적는다).
     각 묶음의 **마지막 밀리 줄**은 「0번을 고른 뒤 이어지는 말」이라 물음이 아니다 — 빼고 읽는다.
     고른 뒤 이어지는 말: 0번은 **그 끝줄 그대로**, 1번은 `PICK_SECOND_RESULT`. ── */
  /* 🔴 [2026-10-16 편집장 «샘플은 light up the star · 저거 데모만 보여주자»]
     폰 시연은 **한 갈림길만** 돈다 — 랜딩의 샘플 책(《마법 숲의 아기 별》 / 《꼬마 요정을
     웃게 할 수 있을까?》)이 바로 이 선택에서 갈린 두 권이라, 시연과 샘플이 **같은 이야기**를
     말하게 된다. 탐색(살금살금/괜찮니) 묶음은 데스크탑 순회에만 남는다. */
  const phoneBlock = SCRIPT[lang][PHONE_TURN];
  const phoneLines = phoneBlock.filter((st): st is Extract<Step, { kind: 'milli' }> => st.kind === 'milli');
  /* 끝줄은 «0번을 고른 뒤» 의 말이라 물음 묶음이 아니다 — 0번의 결과로 쓴다. */
  const phoneSay = phoneLines.slice(0, Math.max(0, phoneLines.length - 1)).map((st) => st.text);
  const phoneFirstResult = phoneLines[phoneLines.length - 1]?.text ?? '';
  const pickOptions =
    phoneBlock.find((st): st is Extract<Step, { kind: 'cards' }> => st.kind === 'cards')?.options ?? [];

  type Line = { who: 'milli' | 'kid'; text: string };
  const lines: Line[] = phoneSay.map((t) => ({ who: 'milli' as const, text: t }));
  if (picked !== null && pickOptions[picked]) {
    lines.push({ who: 'kid', text: pickOptions[picked].label });
    const res = picked === 0 ? phoneFirstResult : PICK_SECOND_RESULT[lang];
    if (res) lines.push({ who: 'milli', text: res });
  }
  const smLines = lines.slice(Math.max(0, lines.length - WINDOW_SM));

  const onPick = (j: number) => {
    setTouched(true);
    setPicked(j);          // 다시 눌러 **갈아탈 수 있다** — 그게 이 시연의 요지다
  };

  /* 밀리 그림 한 벌 — 포즈만 갈아 끼운다(같은 바닥선·같은 캔버스라 몸이 안 튄다). */
  const milliWith = (poseId: string) => (
    <>
      <span className="absolute bottom-[1%] left-1/2 h-[7%] w-[55%] -translate-x-1/2 rounded-[50%] bg-black/25 blur-md" />
      <span className="milli-stage-tilt relative block h-full">
        <span className="milli-stage-breath relative block h-full">
          <img
            src={poseSrc(poseId)}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full object-contain object-bottom drop-shadow-[0_8px_14px_rgba(0,0,0,.22)]"
          />
        </span>
      </span>
    </>
  );
  /** 데스크탑 — 타이머가 줄을 넘길 때마다 포즈가 바뀐다(ADR-0060 «연달아 같은 포즈 금지»). */
  const milli = milliWith(pose);
  /**
   * 🔴 [검수 지적] 폰은 타이머를 안 쓰는데 포즈만 타이머에 묶여 있었다 — 부모가 읽고 누르는
   * 동안 밀리가 1.3초마다 **대화와 무관하게** 갈아입었고, 요정을 골랐는데 만세 포즈가 뜨기도 했다.
   * 폰 포즈는 **고른 것**에만 묶는다: 고르기 전 = 묻는 얼굴, 고른 뒤 = 그 선택의 얼굴.
   */
  const phoneMilli = milliWith(PHONE_POSE[picked === null ? 0 : picked + 1]);

  return (
    <div ref={ref} data-demo="stage" className="w-full max-w-[440px] md:max-w-[1040px] mx-auto">
      {!fixedLang && <DemoLangSwitch ariaLabel="이야기 만들기 시연 언어" lang={lang} onSwitch={onSwitchLang} className="mx-auto mb-3 md:mb-4" />}
      {/* ── 폰: 위는 작은 가로 무대(밀리 + 지금 줄), 아래는 카드 줄. 실제 챗과 배치는 다르지만
          좁은 화면에서 «카드가 밀리를 덮는» 일이 없게 둘을 갈랐다(편집장 2026-10-08 「깔끔하게」). ── */}
      {/* ── 폰 [2026-10-16 편집장 판정] — **부모가 직접 끝까지 눌러 보는 시연** ──────────────
          지시: 「카드는 밑으로 내리고, 배경 안에는 데스크탑처럼 큰 밀리와 채팅만」
               「카드를 선택하면 그 선택 글이 나오고 다음 이어서 나오는 대로 부모가 직접 시연할 수 있게」

          그래서 셋을 바꿨다:
          ⑴ **카드가 배경 밖으로** 나왔다. 종전엔 같은 상자 안 아래쪽에 얹혀 벽지·밀리·말풍선과
             네 겹으로 겹쳤다(편집장이 「지저분하다」고 한 것의 큰 몫).
          ⑵ **타이머가 아니라 부모의 손**이 움직인다. 종전엔 혼자 돌며 **한 장을 대신 골라** 줬고
             말풍선 셋이 처음부터 쌓인 채 보였다.
          ⑶ **고른 글이 아이 버블로 선다** → 그 선택의 **진짜 결과**가 붙고 → 한 박자 뒤 **다음 물음의
             카드로 갈아 끼워진다.** 즉시 넘기면 방금 고른 글이 상한에 밀려 **보이지도 않고 사라진다**
             (브라우저 실측으로 잡았다). ⇒ 지금은 **한 갈림길만** 돌아 다음 물음이 없고,
             대신 **다른 카드를 누르면 그쪽으로 갈린다**(잠그지 않는다).

          🔴 문구는 **전부 제품 원문**이다 — 라벨 8개·밀리 대사 전부·이어지는 말을
             `chatStageDemoCopy.test.ts` 가 팔레트와 **글자 그대로** 대조한다.
             상호작용은 `chatStageDemoPick.test.tsx` 가 쥔다.
             ⚠️ 두 자[尺] 모두 **미끼를 심어** 날을 확인했다 — 종수는 여기 안 적는다
                (늘어날 때마다 이 주석이 낡는다). 목록은 `docs/charter/BASELINE.md` 의
                「챗 시연」 절에 있다.
             처음엔 한 줄을 내가 지어냈는데 팔레트에 **이미 있었다**. 시연은 실물이어야 한다.
          ⚠️ 데스크탑 블록의 **배치·타이머는 그대로**다(판정이 폰 화면이었고, 데스크탑은 이미
             「큰 밀리 + 채팅」이다). 타이머(`shown`·`q`)는 이제 **데스크탑만** 쓴다.
          🔴 [검수 2차] 다만 「데스크탑은 **안 건드렸다**」고 적었던 것은 **거짓이었다** — 카드 두 곳은
             폰과 같은 처방을 받았다: 고른 카드의 들림(`-translate-y-1.5`)을 걷고 테두리를
             안쪽으로(`ring-inset`), 라벨을 15px 두 줄 허용 → **13px 한 줄**(`whitespace-nowrap`).
             편집장 지시(「커지지 않도록」·「한 줄로」)가 폰만의 것이 아니었기 때문인데, 문서에는
             0 변경이라고 써 두어 **아무도 데스크탑을 재지 않을 뻔했다.**
             실측(1024·1440px, 라벨 4종 전수): 가장 빠듯한 자리가 1024px 의
             `Let's light up the baby star!` 로 글자 167.9 / 담을 폭 222 → **여유 54.1px**. 안 넘친다. ── */}
      <div data-phone-demo className="md:hidden">
        {/* 무대 — 배경과 큰 밀리는 그대로, 안에는 대화만. 카드는 이 상자 **밖**으로 내려갔다. */}
        <div className="qh-demo-stage relative aspect-[4/3] overflow-hidden rounded-[22px] ring-1 ring-white/70 shadow-[0_16px_40px_rgba(40,20,70,.22)]">
          <img src={BACKDROP} alt="" aria-hidden loading="lazy" className="absolute inset-0 h-full w-full object-cover object-[30%_60%]" />
          {/* 🔴 [편집장 «밀리 크기가 너무 커 채팅이랑 겹치잖아»] `h-[88%] left-[-4%]` 는 **21px 겹쳤다**
             (브라우저에서 스프라이트 알파를 훑어 잰 값 — 잉크 오른쪽 끝 151px vs 말풍선 왼쪽 131px).
             스프라이트는 좌우에 **투명 여백**이 있어 박스가 아니라 **잉크**로 재야 한다.
             `h-[72%] left-[-11%]` — 포즈 3종(`02-wonder`·`08-cheer`·`19-reachout`)을 전수로 재서
             가장 넓은 포즈(`08-cheer`, 잉크 0.802)에서도 뜬다.
          🔴 **밀리는 무대 높이로 커지고 채팅 칸은 무대 폭으로 밀린다** — 비율이 바뀌면 둘이 어긋난다.
             320px 에서 무대를 정방형으로 돌렸더니(말풍선 잘림 보정) 밀리가 143→191px 로 커져
             **채팅을 29px 파고들었다**(실측). 그래서 320px 에서는 높이를 따로 깎는다
             (`questHome.css` 끝 블록의 `.qh-demo-milli`).
             ⚠️ 포즈마다 잉크 폭이 다르다 — 크기나 무대 비율을 바꿀 땐 320/360/390 세 폭에서
                **알파를 훑어 다시 재야** 한다(박스가 아니라 잉크). */}
          <div aria-hidden className="qh-demo-milli absolute bottom-0 left-[-11%] h-[72%] aspect-[962/920]">{phoneMilli}</div>
          {/* 대화는 **아래부터 쌓인다** — 새 줄이 손 가까운 쪽에 선다. 상한을 넘으면 옛 줄이 빠진다. */}
          {/* 누르면 새 줄이 선다 — 스크린리더에도 전해지도록 `polite` 로 알린다(검수 지적).
              🔴 [검수 2차] key 에 `picked` 가 들어 있어서 **누를 때마다 안 바뀐 물음 줄까지**
                 리마운트됐다 — `aria-live` 영역이라 읽기 도구가 그 줄을 **다시 읽는다**.
                 key 를 **글 내용**으로 바꾼다: 같은 줄은 그대로 남고, 새로 선 줄만 등장 연출을 탄다. */}
          <div aria-live="polite" className="absolute right-[3%] top-[4%] bottom-[4%] flex w-[58%] flex-col justify-end gap-1.5">
            {smLines.map((ln, i) =>
              ln.who === 'milli' ? (
                <div data-who="milli" key={`${lang}-m-${ln.text}`} className="stage-paper stage-paper-torn w-fit max-w-full self-start px-[12px] pt-[9px] pb-[14px] animate-fade-in">
                  <p className="stage-paper-ink whitespace-pre-line break-keep text-[13px] font-bold leading-[1.42] text-[#33291d]">
                    {ln.text}
                  </p>
                </div>
              ) : (
                /* 아이가 고른 글 — 실제 챗의 아이 버블과 같은 색·꼬리(편집장 「그 선택 글이 나오고」). */
                <p data-who="kid" key={`${lang}-k-${ln.text}`} className="self-end rounded-[16px_16px_5px_16px] bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground shadow-[0_4px_12px_hsl(12_80%_60%/.35)] break-keep animate-fade-in">
                  {ln.text}
                </p>
              ),
            )}
          </div>
        </div>

        {/* 카드 — 배경 밖, 아래로. 누르면 그 선택 글이 뜨고 그 갈래의 이야기가 이어진다.
            🔴 **잠그지 않는다** — 다른 카드를 누르면 그쪽으로 갈린다. 부모가 두 갈래를 **직접
               번갈아 보는 것**이 「고른 대로 달라진다」를 가장 짧게 증명한다(편집장 2026-10-16). */}
        <div key={`cards-${lang}`} className="mt-3 animate-fade-in">
          <p className="mb-2 text-center text-xs font-bold leading-none text-[color:var(--qh-mute)]">
            {touched ? C_PICK_AGAIN[lang] : C_PICK_CALL[lang]}
          </p>
          <div className="grid grid-cols-2 gap-2.5">
          {pickOptions.map((opt, j) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={picked === j}
              onClick={() => onPick(j)}
              className={cn(
                'relative block rounded-[16px] bg-card text-left shadow-[0_6px_18px_rgba(40,20,70,.16)] transition-all duration-200 ease-out',
                'focus-visible:outline focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-[hsl(var(--primary))]',
                /* [편집장 «선택했을 때 카드 크기가 커지지 않도록»] 테두리를 **안쪽**에 둔다
                   (`ring-inset`) — 밖으로 나가는 테두리와 들림(`-translate-y`)은 «커졌다»로 읽힌다. */
                'active:ring-[3px] active:ring-inset active:ring-primary',
                picked === j && 'ring-[3px] ring-inset ring-primary shadow-[0_8px_20px_hsl(12_80%_55%/.35)]',
                picked !== null && picked !== j && 'opacity-60',
              )}
            >
              {/* 🔴 [편집장 «부모들이 실제로 클릭하게끔 유도해»] 부르는 신호는 **카드 둘레**에만 준다.
                  처음엔 카드 자체를 흔들었는데(`bounce-gentle`) 타깃이 계속 움직여
                  **누르기 어려워졌다** — 자동 클릭조차 「element is not stable」로 실패했다.
                  사람 손가락에도 같은 문제이고, 멈추지 않는 움직임은 모션 민감에도 나쁘다.
                  ⇒ 카드는 가만히 두고 테두리만 맥동한다(`pointer-events-none`).
                  🔴 [검수 2차] 처음엔 `animate-twinkle` 을 썼는데 그건 **크기**가 변하는 연출이다
                  (`scale(0.7) ↔ scale(1.15)`). 화면을 멈춰 찍어 보니 테두리가 카드 **안쪽으로
                  쪼그라든 사각형**이 돼 그림 위에 떠 있었고, 커질 땐 카드 밖으로 9.6px(320px 기준)
                  삐져나왔다 — 「둘레가 맥동」이 아니라 딴 물체로 읽힌다. 눈으로 안 봤으면 그대로 나갔다.
                  ⇒ `animate-pulse`(투명도만, 변형 없음)로 바꾼다. 크기가 안 변하니
                     DESIGN §10 의 「확대분이 gutter 를 넘는가」 계산도 필요 없어진다. */}
              {!touched && picked === null && (
                <span
                  aria-hidden
                  style={{ animationDelay: `${j * 0.5}s` }}
                  className="pointer-events-none absolute inset-0 rounded-[16px] ring-2 ring-primary/70 animate-pulse motion-reduce:animate-none"
                />
              )}
              <img src={choiceCardSrc(opt.id)} alt="" loading="lazy" className="block w-full aspect-[4/3] rounded-t-[16px] object-cover" />
              <span
                className={cn(
                  /* 🔴 [2026-10-16 **2차** 편집장 «텍스트 더 크게 해서 2개 다 2줄로»]
                     1차 지시는 「둘 다 한 줄로 · 폰트 줄이고」였고 10px 한 줄로 맞췄었다 —
                     **뒤집혔다.** 크기·줄수·두 줄 자리는 `questHome.css` 끝 블록이 쥔다
                     (`.qh-demo-cardlabel`): 14px(320px 에선 13px) · `min-height` 로 **두 줄 자리**.
                     ⚠️ 여기 Tailwind 쪽에는 **크기를 적지 않는다** — 두 곳에 적으면 갈린다.
                        면(`bg-*`)과 모서리만 남긴다.
                     ⚠️ 라벨이나 크기를 바꾸면 320/360/390 에서 **줄 수를 다시 재야** 한다 —
                        세 줄이 되면 자리가 모자라고, 한 줄이 되면 지시를 어긴다. */
                  'qh-demo-cardlabel block rounded-b-[16px] px-0.5 text-center font-bold transition-colors duration-300',
                  /* 🔴 [2026-10-16 편집장 «글자가 하얀색으로 뒤에 되어 있는 거 별로»]
                     안 고른 라벨이 `bg-peach/25` 였는데, 밤 배경 위에서는 복숭아색이 아니라
                     **회백색 판**으로 뜬다(실측 `rgba(244,159,123,.25)` → 그림·밤하늘 사이에서 죽은 블록).
                     밤 토큰으로 바꿔 **그림 아래 자막 띠**처럼 읽히게 한다 — 새 hex 0개(DESIGN §0-1).
                     고른 쪽은 `primary` 그대로라 두 상태 대비는 오히려 세진다(밤 ↔ 주황). */
                  picked === j
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-[color:var(--qh-night2)] text-[color:var(--qh-ink)]',
                )}
              >
                {opt.label}
              </span>
            </button>
          ))}
          </div>
        </div>
      </div>

      {/* ── 데스크탑: 실제 챗 무대와 같은 배치 ── */}
      <div className="relative hidden md:block aspect-[16/9] overflow-hidden rounded-[28px] ring-1 ring-white/70 shadow-[0_24px_60px_rgba(40,20,70,.22)]">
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
                             🔴 [2026-10-16 2차] 편집장이 「선택했을 때 카드 크기가 커지지 않도록」을
                             다시 말해, **들림(`-translate-y-1.5`)도 걷고** 테두리를 안쪽(`ring-inset`)으로
                             옮겼다 — 밖으로 나가는 테두리는 «커졌다»로 읽힌다.
                             ⚠️ 라벨은 한 줄(`whitespace-nowrap` 13px)로 바꿨다 — 제품 원문이 길어져
                                15px 로는 넘쳤다(실측 284px > 274px). */
                          /* [편집장 «선택했을 때 카드 크기가 커지지 않도록»] 안쪽 테두리로. */
                          chosen && 'ring-4 ring-inset ring-primary shadow-[0_12px_26px_hsl(12_80%_55%/.4)]',
                          other && 'opacity-60',
                        )}
                      >
                        <img src={choiceCardSrc(opt.id)} alt="" loading="lazy" className="block w-full aspect-[4/3] rounded-[14px] object-cover" />
                        <span
                          className={cn(
                            /* [편집장 «둘 다 한 줄로»] 폰과 같은 처방 — 제품 문구가 길어져
                               15px 로는 넘쳤다(실측 284px > 274px). 재서 잡은 크기다. */
                            'mt-2 block rounded-xl px-2 py-1.5 text-center text-[13px] font-bold leading-none tracking-tight whitespace-nowrap transition-colors duration-300',
                            chosen ? 'bg-primary text-primary-foreground' : 'bg-[color:var(--qh-night2)] text-[color:var(--qh-ink)]',  /* 폰과 같은 처방 — 같은 결함이 여기에도 있었다 */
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
