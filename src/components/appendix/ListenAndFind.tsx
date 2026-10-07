import { useCallback, useEffect, useRef, useState } from "react";
import { bookShellCopy, fill } from "@/lib/bookShellCopy";
import { PRIMARY } from "@/components/ui/button";
import confetti from "canvas-confetti";
import { cn } from "@/lib/utils";
import { confettiColors } from "@/lib/confettiColors";
import { WordArtZoom } from "./WordArtZoom";
import { CollectedWords } from "./CollectedWords";
import { ActivityBoard } from "./kit/ActivityBoard";
import { CueButton } from "./kit/CueButton";
import { WordCard } from "./kit/WordCard";
import { WordWalkIn } from "./WordWalkIn";
import type { ListenQuestion } from "@/lib/appendix/appendixQuestions";
import {
  initialSupport,
  nextSupport,
  shouldNudgeAnswer,
  visibleChoices,
  type SupportLevel,
} from "@/lib/appendix/appendixProgress";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { wordArtReward } from "@/lib/appendix/appendixSizing";
import { markSlotSolved, markWordSolved, setActiveWord, solvedWordsIn, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { bookQuoteFor, clozeFor } from "@/lib/appendix/bookQuote";

/**
 * 무엇을 단서로 주는가 — **이 하나가 슬롯을 가른다.**
 *   word  = 낱말 소리를 들려주고 그 낱말을 찾는다 (슬롯 1 · 맞히면 **책 문장**이 보상)
 *   gloss = 뜻을 들려주고 **그림으로** 고르게 한다 (슬롯 2 — teach→test)
 *
 * 🔴 `sentence`(책 문장을 단서로 읽어주기)는 **지웠다**(편집장 지시 2026-08-06).
 *    하루 전에 넣은 것을 되돌린 것인데, 판정은 명확했다 — 버튼은 낱말을 읽고, 문장은
 *    **맞힌 뒤에** 온다. 단서가 문장이면 버튼이 무엇을 하는지 아이가 못 잡고, 문장이
 *    보상이면 "네 책에 이렇게 나왔어"가 성취의 자리에 선다.
 * ⚠️ `onset`(첫소리)도 앞서 지워졌다 — 그 슬롯 자체가 없어졌다.
 */
export type ClueKind = "word" | "gloss";

export interface ListenAndFindProps {
  /**
   * 화면에 뜨는 말의 언어 — **낱말과 같아야 한다**(책 안에 인쇄되는 면).
   * ⚠️ `CueButton`의 `label`은 이 축이 아니다 — 그건 화면에 안 나오는 스크린리더 문구이고,
   *    조작하는 사람은 한국어 앱을 쓰는 부모다. **아이가 노는 면은 그 책의 언어,
   *    부모가 조작·결제하는 면은 한국어**가 이 부록의 선이다.
   */
  lang?: "ko" | "en";
  questions: ListenQuestion[];
  /** 기본 word(슬롯 1). 같은 화면을 세 번 쓰지 않으려고 단서만 바꾼다. */
  clue?: ClueKind;
  slotIndex?: number;
  /**
   * 이 책에 실제로 선 장 수 — `markSlotSolved`가 "끝까지 갔나"를 판정하는 분모.
   * 없으면 종전(4) — 기존 호출부는 한 글자도 안 바뀐다.
   */
  slotCount?: number;
  /**
   * 맞힌 순간 **책의 그 문장**을 보여주기 위한 본문. 없으면(또는 못 찾으면) 조용히 빠진다.
   *
   * 슬롯 1·2에 넘긴다 — 같은 문장을 **다르게** 쓴다:
   *   슬롯 1 = 문장을 그대로 보여주고 **읽어준다**("네 책에 이렇게 나왔어").
   *   슬롯 2 = 그 낱말 자리를 비워 두고 맞힌 낱말이 **거기 가서 앉는다**.
   */
  pages?: readonly { number: number; content?: string }[];
  /** 페이지가 넉넉한가(`isRoomyPage`). 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy?: boolean;
  /** 좁은 폰(304px 리프) — 틈·여백을 한 치수 더 접는다(QA 실측 넘침 9px). */
  narrow?: boolean;
  /**
   * 책 문장 TTS의 스토리 스코프 — 슬롯 1의 **정답 보상**(문장 낭독)에만 쓴다.
   *
   * ⚠️ 문장은 낱말·뜻풀이와 달리 **씨딩돼 있지 않고, 주인공 이름(아이 자유 입력 —
   *    제 이름을 붙일 수 있다)이 실릴 수 있다.** storyId가 없으면 문장을 **읽지 않는다**
   *    (`useAppendixAudio`의 scoped 가드와 이중 방어) — 이름 실린 문장이 전역 q9/ 캐시에
   *    새는 것(P0-4)보다 조용한 보상이 낫다. 문장은 글자로는 그대로 뜬다.
   *    근거·한계 상세 = `appendixAudio.ts`의 `appendixStoryTtsBody` 주석.
   */
  tts?: { storyId?: string | null; childName?: string | null };
  onAllDone?: () => void;
}

/**
 * 슬롯 1·2 — **듣고 찾기 / 뜻 알기**(스펙 D16).
 *
 * 왜 이 활동인가: 낱말 오디오만으로 **100% 성립**한다(문장 빈칸은 65%). 그리고
 * **글자를 못 읽는 4세도 카드를 탭해 소리로 판별**한다 — 그게 통글자 학습 그 자체다(§3.2).
 *
 * 🔴 **이 화면은 스스로 말하지 않는다**(편집장 지시 2026-08-06 — "소리는 저 버튼을 눌러야만
 *    나올 수 있는 거예요"). 종전엔 문항이 바뀔 때마다 단서를 자동재생했다. 그 자동재생이
 *    결제 직후 생성 화면에서 "부록이 혼자 말한다"로 나타났고, 맥동·반짝임과 합쳐져
 *    "혼자 엄청 움직인다"가 됐다. 지금 소리가 나는 경로는 **아이가 누른 것 셋뿐**이다:
 *      ① 스피커 버튼 → 단서(낱말 또는 뜻)
 *      ② 오답 카드 탭 → 그 카드의 낱말(소리로 변별하는 길 — 글 못 읽는 4세의 유일한 단서)
 *      ③ 정답 카드 탭 → 슬롯 1은 **책 문장**, 슬롯 2는 **낱말**
 *
 * 소리 예산(§5): 새 SFX 0 · 오답은 부정음 없음 · 한 사건에 한 소리.
 * 오디오는 `q9/` 전역 캐시에서 온다(씨딩 완료 — `scripts/seed_appendix_tts.ts`).
 * 실패해도 조용하다 — 낱말은 글자로 화면에 있다.
 */
export function ListenAndFind({ questions, clue = "word", slotIndex = 1, slotCount = 4, pages, roomy = true, narrow = false, lang = "ko", tts, onAllDone }: ListenAndFindProps) {
  const shell = bookShellCopy(lang);
  const [qi, setQi] = useState(0);
  const [support, setSupport] = useState<SupportLevel>(initialSupport());
  /** 방금 틀린 카드 — 흔들림 한 번(420ms) 뒤 스스로 지워진다(아래 `pick` 주석). */
  const [shakeId, setShakeId] = useState<string | null>(null);
  const shakeTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(shakeTimer.current), []);
  const [solved, setSolved] = useState(false);
  /**
   * 🔴 **이 문항에서 아이가 아직 아무것도 안 눌렀는가**(편집장 지시 2026-08-15).
   *
   * 2026-08-14에 네 슬롯의 안내 줄이 일괄 폐지됐다("쓸데없는 텍스트"). 그 판정은 옳았다 —
   * 글은 글자를 아직 못 읽는 4~5세에게 애초에 안 닿는다. 틀린 것은 **대신 세울 것을 안 세운
   * 것**이라, 펼친 화면이 무엇을 하는 곳인지 아무것도 말하지 않게 됐다(편집장 보고 2026-08-15
   * "유저 입장에서 설명이 없어서 뭘 해야 할지 모르겠다").
   *
   * 글을 되돌리는 대신 **화면이 몸짓으로 말한다**: 아직 안 눌렀으면 스피커만 깨어 있고
   * (링 + 색 후광) 보기 카드는 눌리는 물건의 표시(두께·진한 테두리)를 아직 안 입는다.
   * 누르는 순간 카드가 깨어나 고를 수 있는 판이 된다 — 순서가 그대로 규칙이 된다.
   *
   * ⚠️ **움직이지 않는다.** 2026-08-06에 이 버튼의 `animate-pulse`를 편집장이 직접 걷어냈고
   *    ("그냥 심플하게 버튼만, 아무런 이펙트 두지 말고" — 혼자 반짝거리는 것은 고장으로 읽힌다),
   *    그 판정은 그대로 산다. 링·후광은 **정지한 형태**라 그 판정과 충돌하지 않는다.
   * ⚠️ 카드를 `disabled`로 막지 않는다 — 오답 카드 탭은 그 낱말을 읽어 주는 정규 경로이고
   *    (글 못 읽는 4세의 유일한 단서), 막으면 첫 탭이 아무 일도 안 일어나는 막다른 길이 된다.
   *    그래서 카드를 누른 경우에도 `cued`를 세운다 — 화면이 반쯤 잠든 채로 남지 않는다.
   */
  const [cued, setCued] = useState(false);
  /**
   * 🔴 **그림이 안 뜬 카드는 글자로 되돌린다**(감사 A11Y-P1-006 · 2026-08-06).
   *
   * 결정 2-A로 슬롯 2 카드에서 글자를 뺐는데, 그림 로드가 실패하면 `onError`가 그림을 숨기므로
   * 카드가 **완전히 빈 상자**가 된다 — 슬롯 1은 글자가 남아 활동이 계속되지만 슬롯 2는
   * 고를 근거가 하나도 없어 찍기가 된다. 자산 존재는 게이트가 보장하지만(`wordArt.test.ts`)
   * **네트워크 실패는 런타임 사건**이라 게이트 밖이다.
   * 카드 **단위**로 기억한다 — 한 장이 실패했다고 나머지 글자까지 켜면 그건 다른 화면이 된다.
   */
  const [brokenArt, setBrokenArt] = useState<ReadonlySet<string>>(() => new Set());

  const { play, prewarm } = useAppendixAudio(true, tts);
  const q = questions[qi];
  /** 찾을 낱말이 책에서 처음 나온 문장 — 슬롯 1의 정답 보상(눈+귀)과 슬롯 2의 빈칸이 쓴다. */
  const quote = q && pages ? bookQuoteFor(pages, q.answer.word) : null;
  /**
   * 책 문장을 **읽어줄 수 있는가** — 문장이 실재하고 스토리 스코프가 있어야 한다.
   * 없으면 글자로만 보여준다(이름 실린 문장이 전역 캐시로 새면 안 된다 · P0-4).
   */
  const canSpeakQuote = !!quote && !!tts?.storyId;
  const effClue: ClueKind = clue;
  /** 모은 낱말 줄이 읽는 진행 — **이 장의** 것만 센다(`solvedWordsIn` 주석). */
  const progress = useAppendixProgress();
  /** 자리 다섯의 순서 = 문항 순서. 문항이 곧 이 책의 낱말 다섯이다. */
  const answers = questions.map((item) => item.answer);
  /*
   * 🔴 **맞힌 그림의 자동 확대 연출도 폐지됐다**(결정 1-B · 2026-08-06).
   *
   * 이력: ①전체화면 포털(1.1초) → 오작동으로 읽혀 폐기 → ②제자리에서 1.6배로 부풀었다
   * 내려앉기(D3-A) → 이번에 **그것도 폐기**. 이유는 같다 — 아이가 아무것도 안 했는데
   * 화면이 저 혼자 움직인다. 게다가 `overflow-hidden`은 눈으로만 자르고 `scrollHeight`는
   * 그대로라 늘어나지 않는 종이에서 넘침으로 잡혔다(실측 2026-08-06: 데스크탑 +4 · 폰 +21).
   * 탭해서 크게 보기는 그대로 산다(`WordArtZoom` 자체는 유지).
   */
  /**
   * 빈칸이 **잠깐 비어 있다가** 낱말이 앉는다(슬롯 2). 그 0.5초가 이 연출의 전부다 —
   * 곧바로 채우면 그냥 문장이 뜬 것이고, 아이는 자기 낱말이 돌아간 것을 못 본다.
   * 글자는 처음부터 DOM에 있고 색만 투명이라 **채워질 때 문장이 흔들리지 않는다.**
   */
  const [blankFilled, setBlankFilled] = useState(false);
  useEffect(() => {
    if (!solved) { setBlankFilled(false); return; }
    const t = setTimeout(() => setBlankFilled(true), 480);
    return () => clearTimeout(t);
  }, [solved]);

  const answerId = q?.answer.id ?? null;
  /** 스피커가 들려줄 말 — 단서 종류가 고른다. 슬롯 1 = 낱말 · 슬롯 2 = 뜻. */
  const cueText = q ? (effClue === "gloss" ? q.answer.gloss : q.answer.word) : "";

  /**
   * 🔴 **이 문항에서 울릴 소리를 미리 굽는다** (편집장 ⑤, 2026-10-07).
   *
   * 「부록 2장 버튼 클릭하면 너무 오래 걸린다, **여러 번 눌려야 된다**.」 원인은 지연이 아니라
   * **구조**였다 — 챗은 다음 턴을 미리 굽는데 **부록은 미리 굽는 코드가 0곳**이라, 탭하고
   * 서버를 다녀오는 1~4초가 **통째로 침묵**이었다. 아이는 안 눌린 줄 알고 또 누른다.
   *
   * 데우는 것은 **이 문항에서 실제로 울릴 것**뿐이다:
   *   · 단서(`cueText`) — 스피커를 누르면 첫 번째로 울린다
   *   · 보기 낱말들 — 오답을 누르면 그 낱말을 읽어 준다(§3.2 글자 못 읽는 아이의 길)
   *   · 정답 소리 — 맞히면 낱말(슬롯 2) 또는 책 문장(슬롯 1)
   *
   * 🔴 **안 쓸 것은 안 굽는다.** 이 넷은 아이가 **거의 반드시** 듣는 것들이라 미리 굽기가
   *    헛되지 않는다 — 안 그러면 쓰지도 않을 합성에 지갑과 디스크를 쓴다.
   * 🔴 **책 문장은 스코프가 있을 때만**(`canSpeakQuote`) — 없으면 `play` 가 조용히 무시하므로
   *    데우는 것도 의미가 없고, 이름 실린 문장을 전역으로 보내면 안 된다(P0-4).
   * ⚠️ 한 번 데운 것은 다시 안 굽는다 — 그 기억은 훅(`warmedRef`)이 갖는다.
   */
  useEffect(() => {
    if (!q) return;
    void prewarm([cueText, ...q.choices.map((c) => c.word), effClue === "gloss" ? q.answer.word : null]);
    if (canSpeakQuote && quote?.sentence) void prewarm([quote.sentence], { scoped: true });
    // deps 는 **값**으로 — `q` 객체는 렌더마다 새로 만들어진다(아래 effect 와 같은 함정).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answerId, cueText, effClue, canSpeakQuote, prewarm]);

  /**
   * 🔴 **자동재생은 없다**(편집장 지시 2026-08-06). 여기 있던 effect는 문항이 바뀔 때마다
   *    단서를 저 혼자 읽었다. 지금 이 effect가 하는 일은 **무대에 지금 찾는 낱말이 누구인지
   *    알리는 것뿐**이다 — 소리는 한 줄도 내지 않는다.
   *
   * ⚠️ deps가 **값**이어야 한다(`q` 객체가 아니라 `answerId`). `questions`는
   *    `buildAppendixLeaves`가 렌더마다 새로 만드는 배열이라 `q`의 identity가 매 렌더 바뀐다.
   */
  useEffect(() => {
    if (!answerId) return;
    setActiveWord(slotIndex, answerId);
  }, [answerId, slotIndex]);

  const pick = useCallback(
    (id: string, word: string) => {
      if (!q || solved) return;
      // 카드를 눌렀다는 것도 "아이가 움직였다"이다 — 화면이 반쯤 잠든 채로 남지 않게 깨운다.
      setCued(true);
      if (id === q.answer.id) {
        setSolved(true);
        markWordSolved(slotIndex, q.answer.id);
        /*
          🔴 맞힌 순간이 **눈에도 남는다**(2026-08-05 · 편집장 "이펙트 있게").
             종전엔 카드 테두리 색만 바뀌어, 아이가 해낸 일이 화면에서 0.2초 만에 사라졌다.
             수단은 새로 만들지 않는다 — 챗·게임이 이미 쓰는 `canvas-confetti` 그대로다
             (색 = 토큰 런타임 참조, reduced-motion 자동 비활성 · DESIGN §6).
             양은 게임(90)보다 적게 — 책 페이지 안의 작은 성취라 축포가 아니라 반짝임이다.
        */
        try {
          confetti({
            particleCount: 46,
            spread: 62,
            startVelocity: 26,
            origin: { y: 0.62 },
            colors: confettiColors(),
            scalar: 0.9,
            disableForReducedMotion: true,
          });
        } catch {
          /* 파티클은 가산점 — 실패해도 활동은 그대로다 */
        }
        /*
          불변식 1 — 맞힌 순간 **아이가 아직 못 들은 쪽**을 들려준다(PEER-E). 한 사건에 한 소리(§5).

          🔴 슬롯 1의 보상이 뜻 → **책 문장**으로 바뀌었다(편집장 지시 2026-08-06:
             "성벽 카드를 누르면 그 동화책에서 나왔던 문장을 읽어주는 거야. 여기서는
             이 단어의 뜻을 말하는 게 아니야"). 뜻풀이는 슬롯 2의 것이고, 슬롯 1에서는
             소리로도 글자로도 나오지 않는다.
             문장을 못 읽는 경우(문장 없음·스토리 스코프 없음)에는 **조용히 넘어간다** —
             이름 실린 문장이 전역 캐시로 새는 것보다 낫고, 문장은 글자로 그대로 뜬다.
          슬롯 2 : 단서가 이미 뜻이었으니 **낱말**을 들려준다 — teach→test의 test가 닫히는
             소리는 뜻이 아니라 그 뜻의 **이름**이다.

          ⚠️ 슬롯 2의 정답 소리는 씨딩된 클립이라 **유저당 실비 0**이다
             (`seed_appendix_tts.ts`가 낱말·뜻풀이를 굽는다). 슬롯 1의 문장만 스토리 스코프
             합성이고, 그 비용은 **아이가 맞힌 순간에만** 든다(종전엔 문항마다 자동으로 울렸다).
        */
        if (effClue === "gloss") void play(q.answer.word);
        else if (canSpeakQuote) void play(quote!.sentence, { scoped: true });
        return;
      }
      /*
        🔴 **틀린 카드는 흔들린다**(편집장 지시 2026-08-14 "틀렸다는 걸 좀 더 시각적으로").
           종전엔 소리만 났다 — 소리를 끈 집에서는 아무 일도 안 일어난 것과 같았고, 보기가
           3→2로 줄어드는 것만으로는 "**내가 누른 그것**이 아니었다"가 안 읽혔다.
        ⚠️ 새 언어를 만들지 않는다 — 형제 활동(`SyllableStack`)이 이미 틀린 조각을 흔든다
           ("틀린 조각 — 흔들림만. 부정음·문구·차감 없음"). 보기 카드만 그 언어를 안 쓰고 있었다.
        ⚠️ 벌이 아니다(ADR-0015 · 불변식 2) — 문구·부정음·차감 0, 흔들림은 카드가 "나 아니야"라고
           고개를 젓는 몸짓이다. 그래서 지원 단계는 종전대로 **도움이 세지는** 쪽으로만 움직인다.
      */
      setShakeId(id);
      clearTimeout(shakeTimer.current);
      shakeTimer.current = setTimeout(() => setShakeId((cur) => (cur === id ? null : cur)), 420);
      // 오답 카드는 **탭하면 그 낱말을 읽어준다** — 글자를 못 읽는 4세가 소리로 판별하는 길(§3.2).
      // 부정음은 없다(불변식 2). 들려주는 것 자체가 "이건 다른 낱말이야"를 말한다.
      void play(word);
      // 오답 = 벌이 아니라 도움이 세지는 것. 부정음·문구 없음(불변식 2).
      setSupport((s) => nextSupport(s));
    },
    [q, solved, play, effClue, slotIndex, canSpeakQuote, quote],
  );

  const goNext = useCallback(() => {
    if (qi + 1 >= questions.length) {
      // 슬롯 1 완주 — 무대가 자라고 지도가 나타난다(§7.2 ②: 정점에 보여준다).
      markSlotSolved(slotIndex, slotCount);
      onAllDone?.();
      return;
    }
    setQi((i) => i + 1);
    setSupport(initialSupport());
    setSolved(false);
    /* 다음 낱말도 **스피커부터**다 — 단서를 안 듣고는 고를 수가 없으니 이 유도는 온보딩이
       아니라 규칙 그 자체다. 그래서 문항마다 되살아나고, 누르면 그 문항 동안 사라진다. */
    setCued(false);
  }, [qi, questions.length, onAllDone, slotIndex, slotCount]);

  if (!q) return null;
  /**
   * 🔴 **줄어들어도 남은 카드가 움직이지 않는다**(편집장 보고 2026-08-14 — "카드가 왔다 갔다").
   *
   * 종전엔 `visibleChoices`가 거른 배열을 그대로 그렸다. 그러면 한 장이 **DOM에서 빠지고**
   * 줄이 `justify-center`라 남은 두 장이 통째로 밀린다 — 브라우저 실측:
   * 데스크탑 x633·809 → **x721·898(+88px)** · 폰 390 x37·145 → **x91·199(+54px)**.
   * 게다가 transition 목록이 `box-shadow, opacity`뿐이라 그 이동에 **애니메이션이 0**이다
   * (순간이동). 아이가 누른 건 3번 카드인데 **안 누른 두 장이 옆으로 뛴다.**
   *
   * 그래서 자리는 셋 그대로 두고 **사라질 카드만 투명하게** 한다. "줄었다"는 체감(카드 하나가
   * 없어진다)은 그대로 남고, 남은 카드는 1px도 안 움직인다. `invisible`은 자리를 유지하므로
   * 레이아웃이 아예 다시 계산되지 않는다(`hidden`이었으면 같은 사고가 난다).
   */
  const visibleIds = new Set(visibleChoices(q, support).map((c) => c.id));
  /**
   * 슬롯 2에서만 문장에 **빈칸을 판다**. 낱말이 곧 문장 전체인 자리("해냈다!")는 `null`이 되어
   * 아래에서 문장을 그대로 보여준다 — 실측 240건 중 34건(14.2%)이 그렇다(`clozeFor` 주석).
   */
  const cloze = quote && effClue === "gloss" ? clozeFor(quote, q.answer.word) : null;
  /**
   * 슬롯 1의 보상 — 맞힌 순간 **귀로 듣는 그 문장**이 눈앞에 서고, 찾아낸 낱말이 그 안에서
   * 칠해진다("네가 찾은 낱말이 여기 있었어"). 빈칸이 아니라 **하이라이트**다 — 빈칸 놀이는
   * 슬롯 2의 것이고, 여기서는 이미 답을 찾았으니 감출 것이 없다.
   * 낱말이 곧 문장 전체면 `null` → 아래 quote 분기가 문장을 그대로 보여준다.
   */
  const hit = quote && effClue === "word" ? clozeFor(quote, q.answer.word) : null;
  /** 보상 듣기 버튼이 읽을 것 — 보상 화면이 **보여주는 것**과 같은 것을 읽는다(눈·귀 일치). */
  /* 라벨에 "다시"를 쓰지 않는다 — 슬롯 2는 정답 순간 낱말을 들었지 문장을 들은 적이 없어서
     "다시"가 재생된 적 없는 오디오를 가리키게 된다(검수 지적 2026-08-07). */
  const rewardSpeech = quote && tts?.storyId
    ? { text: quote.sentence, scoped: true, label: shell.hearSentence }
    : effClue === "gloss"
      ? { text: q.answer.gloss, scoped: false, label: shell.hearMeaning }
      : { text: q.answer.word, scoped: false, label: shell.hearWord };
  /**
   * 보기 카드에 **글자를 빼는가** — 슬롯 2(뜻 알기)만 그렇다(편집장 결정 2-A · 2026-08-06).
   * 뜻을 듣고 **그림으로** 고르는 것이 이 장의 몸짓이고, 그래야 슬롯 1과 다른 판이 된다.
   */
  const pictureOnly = effClue === "gloss";
  /**
   * **풀면 화면이 정리된다** — 보상을 카드 아래에 *쌓지 않고* 카드와 *바꾼다*.
   *
   * 쌓으면 폰(371px)에서 `다음` 버튼이 **화면 밖 147px**로 밀린다(실측 2026-08-04).
   * 아이는 맞히고 칭찬까지 들었는데 누를 게 없다 — 4세는 그림책 페이지 안을 스크롤하지 않는다.
   * 같은 실수를 한 단계 위에서 이미 했다: `SlotActivity`가 완주 시 활동을 지도로 **교체**하며
   * 남긴 주석이 "둘을 쌓으면 페이지 높이를 넘어 하단 컨트롤을 덮는다"다.
   *
   * 🔴 **넓은 페이지도 마찬가지다 — 종전 주석이 틀렸다**(실측으로 반증 2026-08-05).
   *    여기엔 "넓은 페이지(576)는 쌓아도 들어가므로 그대로 둔다"고 적혀 있었는데, 재 보니
   *    데스크탑 정답 화면에서 보기 카드가 **199px인데 담긴 칸은 65px**이었다(카드 높이는
   *    칸 폭이 정하는 정사각 그림이 쥐고 있어서 칸이 줄어도 안 줄어든다). `content-center`라
   *    위아래로 흘러넘쳐 **카드가 책 문장과 `다음` 버튼을 122px 덮고 있었다.**
   *    "들어간다"는 판정은 **진입 화면만** 보고 내린 것이었고 정답 화면은 아무도 안 쟀다.
   *    폰에서 하던 그대로 넓은 쪽에서도 바꾼다 — 다 푼 활동을 계속 두는 값어치보다
   *    보상이 가려지는 대가가 크다.
   */
  const collapsed = solved;

  /**
   * 모은 낱말 다섯 — **자리는 하나뿐이다**(`ActivityBoard`의 선반 층 · 2026-08-15).
   *
   * 🔴 종전엔 이 줄을 두 벌 만들어 페이지 넓이가 자리를 골랐다 — 넓은 페이지·가로 폰은 스피커
   *    바로 밑, 세로 폰만 카드 아래. 편집장 지시("음성 버튼 아래 카드가 있고 카드 선택된 건
   *    그 밑에 나와야 하고")로 자리를 **하나로 접었다.** 자리를 고르는 코드가 없으니 두 문법이
   *    다시 갈릴 경로도 없다.
   * ⚠️ 좌우 안여백은 여기서 안 준다 — `ActivityBoard`가 세 층에 같은 `px-1`을 준다.
   */
  const collectedRow = (
    <CollectedWords
      words={answers}
      solvedIds={solvedWordsIn(progress, slotIndex)}
      activeId={q.answer.id}
      /* 납작(32px)은 가로 폰뿐 — 세로 폰은 카드 아래에 자리가 있어 데스크탑과 같은 56px 칸이다. */
      dense={narrow}
      roomy={roomy}
      /* 줄이 받은 세로만큼만 쓴다(상한 56px) — 짧은 페이지에서 고정 높이가 활동 칸을 41px
         뚫은 적이 있다(실측 362×434). 세로가 모자랄 때 가장 먼저 양보하는 층이다. */
      fluid
    />
  );

  /*
    🔊가 이 활동의 **주인공**이다 — 소리를 듣고 고르는 놀이인데 이전엔 스피커가 가장 작고
    흐린 요소였다(사용자 검수: "룰이 이해가 안 된다").

    🔴 **크기·후광·포인터 격리·클리어런스가 전부 `CueButton`으로 갔다**(2026-08-15). 종전엔
       이 파일이 제 스피커를 직접 그렸고 `SyllableStack`이 또 하나를 그렸다 — 그래서 어제
       붙인 후광이 슬롯 1·2에만 가고 **슬롯 3은 못 받았다**(편집장 "3번째 장은 여긴 음성
       클릭해야 한다는 게 안 보이고"). 부품이 하나면 그 갈림이 생길 자리가 없다.
    ⚠️ 좁은 폰 정답 화면은 이 열이 물러난다 — 보상 듣기 버튼이 같은 일을 하고, 320 정답 화면은
       세로 예산(146px)이 콘텐츠보다 71px 모자랐다(실측 2026-08-07).
  */
  const tool = !(narrow && collapsed) ? (
    <CueButton
      onPress={() => { setCued(true); void play(cueText); }}
      label={effClue === "gloss" ? shell.hearMeaningAgain : shell.hearWordAgain}
      cued={!cued}
      roomy={roomy}
      narrow={narrow}
      collapsed={collapsed}
    />
  ) : undefined;

  return (
    /*
      🔴 **자리와 순서는 이제 `ActivityBoard`가 정한다**(편집장 지시 2026-08-15 "음성버튼 아래
         카드가 있고 카드 선택된 건 그 밑에 나와야 하고").

      종전엔 이 파일이 층 순서·층간 간격·좌우 안여백을 전부 스스로 정했고, 그래서 치수마다
      다른 순서를 썼다(넓은 페이지·가로 폰은 선반이 카드 위, 세로 폰만 아래). 한 제품에 진행
      문법이 둘이면 어느 쪽을 고쳐도 다른 쪽이 어긋난다 — 지난 30일 부록 재작업 37건의 실체다.
      이제 이 파일은 **무엇을** 넣을지만 정하고 **어디에·얼마나 떨어져**는 못 정한다.
      🔴 **남는 세로를 완전히 없앨 수는 없다.** 보기 3장이 한 줄·정사각이라 카드 폭이
         `(100%-1rem)/3`으로 묶여 있고 그림은 그 폭이 곧 크기다 — 이 파일 안에 그림을 더 키울
         길이 없다. 그 너머는 **열 수(3열) 결정**의 몫이다(편집장 판정 2026-08-04 "보기 3개 고정").
    */
    <ActivityBoard
      roomy={roomy}
      narrow={narrow}
      tool={tool}
      /* 정답 화면은 자리를 보상에 넘긴다 — 다 푼 줄을 남겨 둘 값어치보다 보상이 가려지는 대가가 크다. */
      shelf={!collapsed ? collectedRow : undefined}
      board={<>

      {/*
        보기는 **3개 그대로**다(편집장 판정 2026-08-04 · 배치 B). 4지선다는 4세에게 더 어렵고,
        오답 때 보기를 줄이는 지원 단계(3→2)가 4→3이 되면 "줄었다"는 체감이 사라진다.

        ⚠️ **한 줄로 눕힌다**(2026-08-04 · 2×2에서 교체). 책 페이지는 늘어나지 않는 정사각이라
           (`flipbookDims.ts`) 세로가 유일한 희소 자원인데, 2×2는 그 세로를 두 줄로 쓰면서
           정작 가로는 버리고 있었다 — 브라우저 실측(480×480): 카드 폭 **209px인데 그림은 74px**.
           한 줄로 눕히면 세로 253px → 142px(-111px)이고 그림은 74px → 100px로 **커진다**.

        🔴 **지원 단계에서 카드는 커지지 않는다**(실측 반증 2026-08-07 — 종전 문장 "두 칸이
           되어 카드가 더 커진다"를 뒤집는다). `grid-cols-2`가 남은 두 카드를 칸 폭대로 키우면
           넓은 리프에서는 `aspect-square` 그림이 폭을 따라 255px로 자라 **페이지를 82px
           뚫었고**(진입 화면만 재고 오답 상태는 아무도 안 쟀다 — 정답 화면 122px 사고와 같은
           함정), 폰에서는 폭만 104→163px로 늘고 높이는 그대로라 그림 잘림이 55%→**71%**로
           악화됐다(편집장 보고 "틀린 걸 선택했을 때 카드가 커지는 이슈"가 이 화면이다).
           카드 치수는 보기 수와 무관하게 **3열 등가로 고정**하고 남은 카드를 가운데 모은다 —
           "줄었다"는 체감은 카드 하나가 사라지는 것으로 충분히 몸에 남는다.

        🔴 **"가운데 모은다"까지 폐기했다**(편집장 보고 2026-08-14 · 실측). 치수를 고정해도
           한 장이 DOM에서 빠지면 `justify-center`가 남은 둘을 통째로 민다(데스크탑 +88px ·
           폰 +54px). 이제 **자리 셋이 언제나 그대로 있고** 빠지는 카드만 투명해진다
           (`visibleIds` 주석). 아이가 안 누른 카드는 1px도 안 움직인다.
      */}
      {!collapsed && (
      /*
        🔴 **그림이 칸을 채운다**(2026-08-05 · 편집장 "그림 칸도 이상해요").
           종전엔 `max-w-[6.5rem]`(104px) 상한이 걸려 있어, 카드가 137px로 넓어져도 그림은
           104px에 멈추고 좌우가 빈 채로 남았다(브라우저 실측 390px 폭). 상한은 2×2 그리드
           시절의 잔재다 — 한 줄 배치에서는 **칸 폭 자체가 이미 상한**이라 이중으로 조일 이유가 없다.
           `flex-1`을 준 것도 같은 이유: 카드가 세로로 남는 자리를 그림이 먹는다.

        🔴 **등장 `pop`(stagger)을 뺐다**(편집장 지시 2026-08-14 — "정적으로 깔끔하게").
           둘이 걸린다. ①`@keyframes pop`은 60%에서 `scale(1.04)`로 **오버슈트**하는데,
           변형은 조상 스크롤 상자의 범위에 더해진다 — 이 활동을 감싼 `SlotActivity`가
           스크롤 상자라 카드가 부푸는 동안 **오른쪽·아래 스크롤바가 깜빡였다**(실측
           1200×760: 탭 직후 x1 y2가 64ms · 편집장 보고 "1·2번에서 클릭하면 스크롤 라인").
           ②부록은 이미 "아이가 안 했는데 저 혼자 움직이는 것"을 전부 없앤 화면이다
           (자동재생·맥동·진입 연출·자동 확대). 등장 애니만 남아 있을 이유가 없다.
           새 keyframe을 만들지 않는다 — `fade-in`·`rise-in`도 translate가 있어 같은 병이다.
      */
      /*
        ⚠️ 폰(371px)에서는 **칸이 카드 높이를 정한다**. 넓은 페이지처럼 `aspect-square` 그림이
           높이를 쥐면 3열 기준 그림만 110px이 되어 카드가 페이지 밖으로 79~90px 나갔다
           (실측 2026-08-04·2026-08-06 · 같은 자리에서 두 번). `content-center` 대신
           `items-stretch`로 칸에 꽉 채우고, 그림이 남는 세로를 먹는다.
      */
      /* p-0.5 — 고른 카드의 링(ring-2, 상자 **밖** 2px)이 잘리지 않을 여유. 2026-08-07엔 좌우만
         줬는데 부모가 `overflow-y-auto`라 **윗변이 깎였다**(편집장 보고 2026-08-14 · 같은 결함이
         `ParentTalkCard`에도 있었다). 링은 네 변이 같이 있어야 링이다 — 여유도 네 변에 준다. */
      /*
        🔴 **카드를 칸에 늘리는 것은 이제 `narrow`뿐이다**(2026-08-14 · 축 정정의 후속).
           위 `items-stretch` 설계는 "폰은 활동 세로가 모자란다"를 전제로 했는데, 그 전제는
           **여백 축이 틀려 있던 동안 잰 것**이다(폰이 데스크탑 분기를 타서 카드가 넘쳤다).
           축을 리프 짧은 변으로 고친 뒤 실측하니 세로 폰 리프는 371×640이라 활동 칸이
           **346px**이고, 여기서 `h-full`을 주면 카드가 **106×346(1:3.3) 기둥**이 된다
           (브라우저 실측 2026-08-14 · 그림이 위아래로 크게 잘린다).
           세로가 정말 없는 곳은 가로 폰(리프 264px = `narrow`)뿐이므로 늘이기는 거기만 남긴다.
      */
      /*
        🔴 **카드는 위 덩어리에 붙는다**(2026-08-14 · 편집장 "정적으로 깔끔하게").
           `flex-1 + items-center`는 카드를 남는 세로의 **한가운데**에 띄운다 — 폰에서는 활동
           칸이 434px인데 카드가 136px이라 위아래로 150px씩 벌어져 "떠 있는" 판이 됐다.
           그리고 그게 정답 순간의 점프도 만든다: 카드가 사라지면 중앙 기준이 옮겨져
           **콘텐츠가 통째로 94px 위로 뛴다**(데스크탑 실측 2026-08-14).
           스피커 → 모은 낱말 → 카드를 위에서부터 쌓으면 그 기준이 움직이지 않고, 남는 세로는
           **보상이 들어올 한 자리**로 아래에 모인다(정답 시 그 자리에 그대로 선다).
        ⚠️ 가로 폰(`narrow`)만 예외 — 거기선 남는 세로가 없어 카드가 칸을 먹어야 한다.
      */
      /* ⚠️ 줄 자체는 `flex-1`로 남긴다 — `shrink-0`으로 두면 남는 세로를 흡수할 칸이 없어져
         내용 합이 3px만 넘어도 스크롤 상자가 다시 켜진다(실측 1440×900: scrollH 411 / 408).
         카드를 위로 붙이는 일은 `items-start`가 한다. */
      /* ⚠️ 세로 폰만 `shrink-0`이다 — `flex-1`이면 이 줄이 남는 세로 45px을 통째로 흡수해
            **카드 아래에만** 붙는다(실측: 위 틈 32 대 아래 틈 77). 그러면 균등 리듬이 깨진다.
            치수 합이 317px < 활동 칸 362px이라 여기서는 넘칠 여지가 없고, 남는 세로는
            `justify-center`가 위아래로 나눈다. 넓은 페이지·가로 폰은 종전대로 flex-1. */
      /* p-1 — 링 2px에 더해 **흔들림(±2deg)의 회전 여유**까지 담는다. 카드 151px이 2도 돌면
         모서리가 약 3px 밖으로 나가는데, 부모가 `overflow-y-auto`라 여유가 없으면 그만큼 잘리고
         스크롤 상자가 켜진다(오늘 `animate-pop`이 만든 그 결함과 같은 경로). */
      <ul className={cn("flex min-h-0 justify-center gap-2",
        /* 줄 자체는 남는 세로를 흡수한다 — `shrink-0`으로 두면 내용 합이 3px만 넘어도
           스크롤 상자가 켜진다(실측 1440×900: scrollH 411 / 408). 카드를 위로 붙이는 일은
           `items-start`가 하고, 남는 세로는 이 줄 안에서 아래로 모인다. */
        "flex-1",
        /* 카드를 칸에 늘리는 것은 가로 폰뿐이다 — 세로 폰 리프(371×640)에서 `h-full`을 주면
           카드가 106×346(1:3.3) 기둥이 되어 그림이 위아래로 크게 잘린다(실측 2026-08-14). */
        /* 🔴 `items-start` → **`items-center`**(편집장 지시 2026-08-15 "완전 중앙에 위치하도록").
           판 칸이 곧 도구와 선반 사이이므로, 그 칸의 세로 가운데가 편집장이 말한 자리다. */
        narrow ? "items-stretch" : "items-center")}>
        {q.choices.map((c) => {
        /* 지원 단계에서 빠진 카드 — 자리는 남기고 눈에서만 사라진다(위 `visibleIds` 주석).
           자리 셋은 언제나 그대로다: 한 장이 DOM에서 빠지면 `justify-center`가 남은 둘을
           통째로 민다(데스크탑 +88px · 폰 +54px 실측 2026-08-14). */
        const hidden = !visibleIds.has(c.id);
        return (
          /* 폭 = 3열 등가 고정(gap-2 두 틈 = 1rem). 카드 수와 무관하게 자리 셋이 그대로다. */
          <li key={c.id} className={cn("min-h-0 w-[calc((100%-1rem)/3)]", narrow && "h-full", hidden && "invisible")} aria-hidden={hidden || undefined}>
            {/*
              🔴 **카드 문법이 `WordCard` 하나로 갔다**(2026-08-15 · 편집장 결정 2-A).
                 두께·에지·링·흔들림·그림 채움 규칙이 여기 있던 것과 슬롯 4에 있던 것으로
                 두 벌이었다 — 그래서 "4번째 장은 카드 자체가 우리 기존모양이랑 다르네"가 났다.
              ⚠️ 슬롯 2는 라벨이 없다(`pictureOnly`) — 뜻을 듣고 **그림으로** 고르는 장이라
                 글자가 있으면 글 읽는 아이가 듣지 않고 통과한다. 그림이 깨진 낱말만 예외로
                 라벨을 되살린다(단서가 하나도 없는 카드를 남기지 않는다).
            */}
            <WordCard
              wordId={c.id}
              word={c.word}
              showLabel={!pictureOnly || brokenArt.has(c.id)}
              pressable={cued}
              selected={solved && c.id === q.answer.id}
              nudged={shouldNudgeAnswer(support) && c.id === q.answer.id}
              shaking={shakeId === c.id}
              dimmed={solved}
              disabled={solved || hidden}
              onPress={() => pick(c.id, c.word)}
              onArtError={() => setBrokenArt((prev) => (prev.has(c.id) ? prev : new Set(prev).add(c.id)))}
              roomy={roomy}
              narrow={narrow}
              fill={narrow}
              testId="choice-card"
            />
          </li>
        );
        })}
      </ul>
      )}

      {/* 🔴 선반은 여기 없다 — `ActivityBoard`의 세 번째 층이 그 자리다(위 `collectedRow` 주석).
             종전엔 이 자리와 카드 **위** 두 곳에 선반 코드가 있었고 치수가 자리를 골랐다. */}

      {solved && (
        /*
          불변식 1 — 축하만 하고 넘어가지 않는다. 화면은 **책의 그 문장**을 보여준다: 부록은
          "네 책에서 낱말이 걸어 나왔어요"라고 주장하는데 아이가 보는 게 사전 뜻풀이뿐이면
          **증거가 없다**. 낱말이 책에 실재하는 것 자체는 `check_book_prose.ts` 차단 게이트가
          이미 강제한다.

          🔴 **보상이 커졌다**(편집장 지시 2026-08-06 — "선택이 되었을 때 카드가 너무 작고,
             책에서 어떤 글이 나왔는지도 크기가 너무 작아. 잘 보여야 돼"). 종전 그림 56px ·
             문장 `text-sm`(14px)에서, 넓은 페이지 기준 그림 96px · 문장 `text-lg`(18px)로 올린다.
             자리는 카드를 접어서 만든다(`collapsed`) — 새 층을 쌓지 않는 것이 이 페이지의 규율이다.
          ⚠️ 못 찾으면 조용히 뜻풀이로 돌아간다 — 없는 문장을 지어내면 그 주장이 거짓이 된다.
        */
        /* 좁은 페이지에서 보상 여백을 한 치수 줄인다 — 책 문장은 뜻풀이보다 한 줄 길어서
           (실측 2026-08-05: 뜻풀이 1줄 → 문장 2줄) 종전 여백 그대로면 +7px이 페이지 밖으로 나간다. */
        /* 책 문장 상자 = 중립 옅은 채움(시연 `GlossBeat`의 그 상자) — 색은 상자가 아니라
           문장 속 낱말 하이라이트와 쪽수가 말한다(부록 재마감 2026-08-06).
           반경은 종이보다 둥글지 않게(시연 규율 — 자식이 부모보다 둥글면 안쪽이 헐거워 보인다). */
        /*
          🔴 **보상이 남는 세로의 가운데에 선다**(편집장 보고 2026-08-14 · 실측 "모바일은 너무
             비어 있잖아"). 정답이 되면 보기 카드 줄이 통째로 빠지는데(`!collapsed`), 보상 상자는
             스피커 바로 밑에 붙은 채라 **아래로 340px(세로 폰 화면의 40%)가 빈 채로 남았다.**
             `my-auto`는 상자를 키우지 않고 남는 세로를 위아래로 **나눠 준다** — 상자가 자라면
             회색 면이 페이지를 덮어 보상이 아니라 빈 판으로 읽힌다(그래서 flex-1이 아니다).
          ⚠️ 가로 폰(`narrow`)은 제외 — 거기는 남는 세로가 0이라 나눌 것이 없다.
        */
        <div className={cn("flex flex-col rounded-xl bg-muted/60", !narrow && "my-auto",
          roomy ? "gap-2 px-4 py-3.5" : narrow ? "gap-1 px-2.5 py-1.5" : "gap-1.5 px-3 py-2")}>
          {/*
            카드를 접으면 "내가 이걸 맞혔다"가 그림으로 안 남는다 — 글 못 읽는 4세에게는
            그게 보상의 전부다. 그래서 맞힌 낱말 그림만 **글 옆에** 데려온다.
            제 줄을 주면 48px이 더 들고, 폰에서는 그 48px이 `다음` 버튼을 화면 밖으로 민다.
          */}
          <div className="flex items-start gap-2">
            {/*
              🔴 맞힌 그림은 **넓은 페이지에서도 남는다**(2026-08-05). 종전엔 `collapsed`(좁은
                 페이지)에서만 나왔는데, 그림이야말로 글 못 읽는 아이가 받는 보상 그 자체다.
                 그리고 이제 **탭하면 커진다** — 부록 안에서 그림을 크게 볼 유일한 길이었다.
            */}
            {/*
              ⑤ **제자리에서 부풀었다 내려앉는다**(D3-A) — 화면을 덮지 않으므로 오작동으로 안 읽힌다.
                 `origin-left`라 왼쪽 끝에 못 박힌 채 오른쪽·위로만 자라고, 문장을 잠깐 스쳤다 비켜난다.
                 크기(`h-10`/`h-14`)는 그대로다 — 레이아웃은 안 움직이고 **변형만** 움직이므로
                 부푸는 동안에도 `다음` 버튼이 밀리지 않는다(폰에서 버튼이 밀려났던 사고와 같은 종류).
            */}
            {/*
              🔴 **상자는 고정, 그림만 안에서 커진다.**
                 처음엔 상자째 `scale`을 걸었더니 넘침이 폰 4→19px · 데스크탑 0→119px로 뛰었다
                 (실측 2026-08-05). 변형은 레이아웃을 안 바꾸지만 **조상의 스크롤 범위에는 더해진다** —
                 늘어나지 않는 종이 한 장에서는 그게 곧 "페이지 밖으로 나갔다"로 읽힌다
                 (하네스가 자손 전부의 `scrollHeight - clientHeight` 최악을 잡는다).
                 바깥에서 잘라 내면 커지는 것은 보이면서 **넘칠 경로 자체가 없어진다.**
            */}
            {/*
              ⚠️ 크기와 연출은 **페이지 넓이**(`roomy`)가 정한다 — 풀었는지(`collapsed`)가 아니다.
                 둘을 한 변수로 묶었더니 "정답이면 카드를 바꾼다"를 넓은 쪽까지 넓히는 순간
                 그림까지 같이 작아지고 연출이 죽었다(2026-08-05).
            */}
            <div
              data-testid="solved-word-art"
              /*
                ⚠️ `flex`여야 한다 — `WordArtZoom`의 뿌리가 `<button>`(인라인 블록)이라 블록 문맥에
                   두면 **글꼴 디센더 4px**이 상자 아래 붙어 그대로 넘침이 된다(실측 2026-08-06).
                `overflow-clip` — hidden은 스크롤 컨테이너를 만들어 `scrollHeight`가 남는다.
              */
              /* 확대(WordArtZoom)는 진짜 버튼이다 — narrow에서도 44px 유지(검수 지적: 36px 반려). */
              /*
                🔴 **축이 `roomy` → `narrow`로 바뀐다**(2026-08-14 · 여백 축 정정의 후속).
                   보상 크기는 **세로 예산**의 문제인데 `roomy`(짧은 변 = 가로)로 갈라 놓았다.
                   축을 리프 짧은 변으로 고치자 세로 폰이 `roomy=false`가 되면서 이 그림이
                   96px → 44px로 **작아졌다** — 편집장이 직접 뒤집은 항목이다("선택이 되었을 때
                   카드가 너무 작고 … 잘 보여야 돼", 2026-08-06). 세로가 정말 없는 곳은
                   가로 폰(`narrow`)뿐이고, 세로 폰은 지금 활동 칸에 세로가 **남는다**(실측).
              */
              /* 치수는 **체계에서 고른다**(`appendixSizing.ts` ① 보상) — 슬롯 3 완성 그림과
                 같은 값이어야 "보상"이 한 가지로 읽힌다(종전 126 대 48로 어긋나 있었다). */
              className={cn("flex shrink-0 overflow-clip rounded-xl", wordArtReward({ roomy, narrow }))}
            >
              {/* 자동으로 열지 않는다 — 탭했을 때만 크게 보기. 안쪽 래퍼는 확대 연출이
                  사라지면서 함께 없앴다(빈 블록이 디센더 4px을 만들고 있었다). */}
              <WordArtZoom
                wordId={q.answer.id}
                word={q.answer.word}
                className="h-full w-full"
              />
            </div>
            <div className="min-w-0 flex-1">
              {hit ? (
                /*
                  슬롯 1 — **책 문장이 눈과 귀에 동시에 온다**(`pick`이 같은 문장을 읽어준다).
                  찾아낸 낱말은 그 안에서 칠해진다("네가 찾은 낱말이 여기 있었어").

                  🔴 **뜻풀이는 여기서 나오지 않는다**(편집장 지시 2026-08-06 — "여기서는 이
                     단어의 뜻을 말하는 게 아니야"). 종전엔 넓은 페이지에서 문장 아래 뜻을 한 줄
                     더 썼는데, 그러면 1장이 2장(뜻 알기)의 일을 미리 해 버린다. 뜻의 집은 2장이다.
                */
                <>
                  <p data-testid="book-sentence" className={cn("leading-snug", narrow ? "text-xs" : "text-lg")}>
                    {hit.before}
                    <span
                      data-testid="sentence-hit"
                      /* 🔴 `animate-pop` 제거(2026-08-14) — 카드와 같은 이유다. 이 span은 문장
                         한가운데라 클리핑 조상이 없어 `scale(1.04)`가 그대로 `SlotActivity`의
                         스크롤 범위로 새어 나갔다. 하이라이트는 **색이 이미 말한다.** */
                      /* 🔴 잉크는 `--book-caption`이다 [2026-09-03]. 대사색이 코랄 잉크(14 70% 42%)로
                         밝아지면서 **틴트 위에서만** AA가 깨졌다 — `bg-primary/20`을 종이에 얹은
                         이 칩에서 4.12:1(기준 4.5:1). 종이 위 맨 글자는 4.99:1로 통과하므로
                         다른 대사색 사용처는 그대로 두고 이 칩만 어두운 쪽을 쓴다. */
                      className="mx-0.5 inline-block rounded-md bg-primary/20 px-1 font-bold text-book-caption"
                    >
                      {hit.word}
                    </span>
                    {hit.after}
                  </p>
                  <span data-testid="book-quote-page" className={cn("font-semibold text-book-dialogue", narrow ? "text-[11px]" : "text-sm")}>
                    {lang === "en" ? `My book, p.${hit.page}` : `내 책 ${hit.page}쪽`}
                  </span>
                </>
              ) : cloze ? (
                /*
                  슬롯 2 — **낱말이 제 문장으로 돌아가 앉는다.**
                  ⚠️ 낱말 글자는 처음부터 여기 있고 색만 투명이다. 채울 때 새로 끼워 넣으면
                     문장 폭이 바뀌어 한 줄이 두 줄로 접히고, 좁은 페이지(371)에서 그 한 줄이
                     `다음` 버튼을 밀어낸다. 스크린리더에는 처음부터 완성된 문장으로 읽힌다 —
                     빈칸은 눈으로 하는 놀이지 낭독의 대상이 아니다.
                */
                <>
                  <p data-testid="book-cloze" className={cn("leading-snug", narrow ? "text-xs" : "text-lg")}>
                    {cloze.before}
                    {/*
                      ⚠️ **잉크가 왼쪽에서 차오른다**(시연 4차 이식 — 편집장 "글자 채워지는 게
                         이상해, 좀 끊기는 기분"). bg·글자색·밑줄이 300ms에 한꺼번에 튀던 것을
                         셋으로 가른다: 채움이 700ms에 걸쳐 가로로 자라고(scale-x), 밑줄은
                         그동안 천천히 사라지며, 글자는 마지막에 색을 얻는다.
                         낱말은 처음부터 자리에 있어 채울 때 문장이 한 글자도 안 밀린다(종전 규율).
                    */}
                    <span
                      data-testid="cloze-blank"
                      data-filled={String(blankFilled)}
                      className="relative mx-0.5 inline-block px-1 text-center align-baseline font-bold"
                    >
                      <span
                        aria-hidden
                        className={cn(
                          "absolute inset-0 origin-left rounded-md bg-primary/20",
                          "transition-transform duration-700 ease-out",
                          blankFilled ? "scale-x-100" : "scale-x-0",
                        )}
                      />
                      <span
                        aria-hidden
                        className={cn(
                          "absolute inset-x-0 bottom-0 border-b-[3px] border-dashed border-primary/60",
                          "transition-opacity duration-500 ease-out",
                          blankFilled ? "opacity-0" : "opacity-100",
                        )}
                      />
                      <span
                        data-testid="cloze-word"
                        /* 🔴 잉크는 `--book-caption` — 위 `sentence-hit` 칩과 **같은 이유·같은 값**이다
                           (`bg-primary/20` 채움 위 4.12:1). 두 형제 분기라 한쪽만 고치면 조용히 갈린다
                           (2026-09-03 reviewer [심각] — 초판이 정확히 그랬다). */
                        className={cn(
                          "relative transition-colors duration-500 ease-out",
                          blankFilled ? "text-book-caption" : "text-transparent",
                        )}
                      >
                        {cloze.word}
                      </span>
                    </span>
                    {cloze.after}
                  </p>
                  <span data-testid="book-quote-page" className={cn("font-semibold text-book-dialogue", narrow ? "text-[11px]" : "text-sm")}>
                    {lang === "en" ? `My book, p.${cloze.page}` : `내 책 ${cloze.page}쪽`}
                  </span>
                </>
              ) : quote ? (
                <>
                  <p data-testid="book-quote" className={cn("leading-snug", narrow ? "text-xs" : "text-lg")}>{quote.sentence}</p>
                  <span data-testid="book-quote-page" className={cn("font-semibold text-book-dialogue", narrow ? "text-[11px]" : "text-sm")}>
                    {lang === "en" ? `My book, p.${quote.page}` : `내 책 ${quote.page}쪽`}
                  </span>
                </>
              ) : (
                /* 문장을 못 찾은 자리 — 슬롯 2에서만 뜻으로 물러선다. 슬롯 1은 뜻을 말하지
                   않기로 했으므로(위 주석) 낱말 글자만 크게 세운다. */
                effClue === "gloss"
                  ? <p className={cn(roomy ? "text-base" : "text-sm")}>{q.answer.gloss}</p>
                  : <p className={cn("font-extrabold", roomy ? "text-xl" : "text-lg")}>{q.answer.word}</p>
              )}
            </div>
            {/*
              🔊 보상도 귀로 온다(신선한 눈 QA 1순위 · 2026-08-07) — 정답 보상의 백미(책 문장)를
              글 못 읽는 4세는 눈으로 소비할 수 없다. 침묵 규율과 충돌 없음 — **눌러야만** 난다.
              문장은 스토리 스코프라 슬롯 1 단서와 같은 문장 = 합성 캐시 재사용(실비 ~0).
              행 높이는 그대로다(보상 그림 44px↑ 행 안의 40px 버튼 — 세로 비용 0).
            */}
            {/* 판 **안**에서 곁들여 나는 소리라 `inline` — 주인공(단서 스피커)보다 한 치수 아래다.
                포인터 격리·터치 하한은 부품이 지킨다(좁은 페이지 44px). */}
            <CueButton
              variant="inline"
              onPress={() => {
                if (rewardSpeech.scoped) void play(rewardSpeech.text, { scoped: true });
                else void play(rewardSpeech.text);
              }}
              label={rewardSpeech.label}
              roomy={roomy}
              narrow={narrow}
              className="self-center"
              testId="reward-speak"
            />
          </div>
          <button
            type="button"
            data-testid="next-question"
            onClick={goNext}
            className={cn(PRIMARY, "self-end min-h-[44px] rounded-full px-5 text-sm")}
          >
            {lang === "en" ? "Next" : "다음"}
          </button>
        </div>
      )}
      </>}
    />
  );
}
