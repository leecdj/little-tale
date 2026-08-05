import { useCallback, useEffect, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { confettiColors } from "@/lib/confettiColors";
import { WordArtZoom } from "./WordArtZoom";
import { CollectedWords } from "./CollectedWords";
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
import { markSlotSolved, markWordSolved, setActiveWord, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { bookQuoteFor, clozeFor } from "@/lib/appendix/bookQuote";

/**
 * 무엇을 단서로 주는가 — **이 하나가 슬롯을 가른다.**
 *   sentence = **책의 그 문장**을 읽어주고, 그 안에 나온 낱말을 찾는다 (슬롯 1 만나기 —
 *              편집장 2026-08-06 "문장이 나와서 듣고 찾는 식이어야 한다". 문장·TTS 스코프가
 *              없으면 word로 물러선다 — 활동이 막히는 것보다 낫다)
 *   word     = 낱말 소리 (sentence의 폴백)
 *   gloss    = 뜻을 먼저 들려주고 묻는다 (슬롯 2 의미 — teach→test)
 *   onset    = 첫소리만 준다 (슬롯 4 인출 — 음운 변별)
 */
export type ClueKind = "sentence" | "word" | "gloss" | "onset";

export interface ListenAndFindProps {
  questions: ListenQuestion[];
  /** 기본 word(슬롯 1). 같은 화면을 세 번 쓰지 않으려고 단서만 바꾼다. */
  clue?: ClueKind;
  slotIndex?: number;
  /**
   * 맞힌 순간 **책의 그 문장**을 보여주기 위한 본문. 없으면(또는 못 찾으면) 뜻풀이로 물러선다.
   *
   * 슬롯 1·2에 넘긴다 — 같은 문장을 **다르게** 쓴다:
   *   슬롯 1(만나기) = 문장을 그대로 보여준다("네 책에 이렇게 나왔어").
   *   슬롯 2(뜻 알기) = 그 낱말 자리를 비워 두고 맞힌 낱말이 **거기 가서 앉는다**.
   *
   * 🔴 슬롯 2에 이게 없던 동안 그 화면은 **같은 말을 세 번** 했다(2026-08-05):
   *    단서로 뜻풀이를 들려주고 → 맞히면 뜻풀이를 또 들려주고 → 화면에도 뜻풀이를 썼다.
   *    보상 자리에 새 정보가 0이었다. 뜻풀이의 집이 슬롯 2인 것은 맞지만, 그 집은
   *    **단서 자리**지 보상 자리가 아니다.
   */
  pages?: readonly { number: number; content?: string }[];
  /** 페이지가 넉넉한가(`isRoomyPage`). 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy?: boolean;
  /**
   * 책 문장 TTS의 스토리 스코프 — `clue="sentence"`일 때만 쓴다.
   *
   * ⚠️ 문장은 낱말·뜻풀이와 달리 **씨딩돼 있지 않고, 주인공 이름(아이 자유 입력 —
   *    제 이름을 붙일 수 있다)이 실릴 수 있다.** storyId가 없으면 문장 단서를 **포기하고
   *    word로 물러선다**(`useAppendixAudio`의 scoped 가드와 이중 방어) — 이름 실린 문장이
   *    전역 q9/ 캐시에 새는 것(P0-4)보다 문장 없는 듣고-찾기가 낫다.
   *    근거·한계 상세 = `appendixAudio.ts`의 `appendixStoryTtsBody` 주석.
   */
  tts?: { storyId?: string | null; childName?: string | null };
  /**
   * 지금 **펼쳐져 있는** 장인가 — 자동재생의 유일한 허가다.
   *
   * 🔴 react-pageflip은 모든 리프를 DOM에 상주시킨다. 그래서 이 컴포넌트는 아이가 부록을
   *    열지 않아도 마운트돼 있고, 종전에는 마운트 즉시 자동재생이 울렸다. 미결제라도 슬롯
   *    1·2·4가 동시에 살아 있었으므로 **책에 들어서는 순간 세 목소리가 겹쳐 났다**
   *    (브라우저 실측 2026-08-05: 조작 0회에 `generate-tts` 30건, 낱말·뜻풀이 교대 반복).
   *    사용자 보고 그대로다 — "동화책 진입하면 부록 음성이 바로 나온다".
   *
   * 기본값을 `true`로 두지 않는다 — 안 넘기면 조용한 쪽이 안전하다(소리는 스피커 탭으로
   * 언제든 난다). 넘겨받은 장이 아닐 때는 카드 탭 소리도 날 일이 없다(안 보이므로).
   */
  active?: boolean;
  onAllDone?: () => void;
}

/**
 * 슬롯 1 — **소리 듣고 찾기**(스펙 D16).
 *
 * 왜 이 활동인가: 낱말 오디오만으로 **100% 성립**한다(문장 빈칸은 65%). 그리고
 * **글자를 못 읽는 4세도 카드를 탭해 소리로 판별**한다 — 그게 통글자 학습 그 자체다(§3.2).
 *
 * 소리 예산(§5): 카드 탭은 **낱말 TTS만**(SFX 없음) · 오답은 **무음**(카드가 되돌아가는
 * 모션이 이미 말한다) · 새 SFX 0.
 *
 * 오디오는 `q9/` 전역 캐시에서 온다(씨딩 완료 — `scripts/seed_appendix_tts.ts`).
 * 실패해도 조용하다 — 낱말은 글자로 화면에 있다.
 */
export function ListenAndFind({ questions, clue = "word", slotIndex = 1, pages, roomy = true, active = false, tts, onAllDone }: ListenAndFindProps) {
  const [qi, setQi] = useState(0);
  const [support, setSupport] = useState<SupportLevel>(initialSupport());
  const [solved, setSolved] = useState(false);
  /** 스피커를 한 번이라도 눌렀나 — 어포던스 맥동을 멈추는 신호. */
  const [touched, setTouched] = useState(false);

  const { play } = useAppendixAudio(true, tts);
  const q = questions[qi];
  /** 찾을 낱말이 책에서 처음 나온 문장 — sentence **단서**와 정답 보상 양쪽이 쓴다. */
  const quote = q && pages ? bookQuoteFor(pages, q.answer.word) : null;
  /**
   * sentence 단서의 성립 조건 — 그 낱말의 책 문장이 실재하고, 스토리 스코프가 있어야 한다.
   * 아니면 **word로 물러선다**(활동이 막히는 것도, 이름 문장이 전역 캐시로 새는 것도 안 된다).
   */
  const effClue: ClueKind = clue === "sentence" && (!quote || !tts?.storyId) ? "word" : clue;
  /** 문장은 스토리 스코프로 재생한다(`useAppendixAudio`의 scoped) — 낱말·뜻풀이는 전역 그대로. */
  const cueScoped = effClue === "sentence";
  /** 모은 낱말 줄이 읽는 진행 — 버스가 진실이다(같은 값을 무대도 쓴다). */
  const progress = useAppendixProgress();
  /** 자리 다섯의 순서 = 문항 순서. 문항이 곧 이 책의 낱말 다섯이다. */
  const answers = questions.map((item) => item.answer);
  /**
   * ⑤ 맞힌 그림이 **제자리에서 부풀었다 내려앉는다**(편집장 D3-A · 2026-08-05).
   *
   * 🔴 종전에는 첫 정답에서 `WordArtZoom`이 **화면 전체를 덮는 포털**을 1.1초 열었다.
   *    목적은 "그림을 탭하면 커진다"는 걸 아무도 모르던 문제를 보상으로 알려주는 것이었는데,
   *    편집장 검수에서 **"카드 위에 또 이미지가 생기는 에러 같은 것"** 으로 읽혔다.
   *    사용법을 가르치려던 장치가 오작동으로 읽히면 목적이 뒤집힌 것이다 — 그래서 폐지한다.
   *    탭해서 크게 보기는 그대로 산다(`WordArtZoom` 자체는 유지 · 자동으로 열지만 않는다).
   */
  const [artLanded, setArtLanded] = useState(false);
  useEffect(() => {
    if (!solved) { setArtLanded(false); return; }
    // 다음 프레임에 목표 크기로 — 같은 프레임에 바꾸면 전이가 없던 일이 된다.
    const t = setTimeout(() => setArtLanded(true), 40);
    return () => clearTimeout(t);
  }, [solved]);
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

  /**
   * 문항이 바뀌면 목표 낱말을 들려준다 — **이게 "듣고" 찾기의 '듣고'다.**
   * 자동재생은 오디오 잠금이 풀린 뒤에만 울린다(모바일 정책). 안 울려도 아이는
   * 카드를 탭해 소리를 들을 수 있으므로 활동이 막히지 않는다.
   */
  const answerId = q?.answer.id ?? null;
  /** 들려줄 말 — 단서 종류가 고른다. **값**이라 렌더마다 바뀌지 않는다(아래 deps 주석). */
  const cueText = q
    ? (effClue === "sentence" ? quote!.sentence : effClue === "gloss" ? q.answer.gloss : q.answer.word)
    : "";

  useEffect(() => {
    if (!answerId) return;
    // 펼쳐진 장에서만 운다 — 안 그러면 책에 들어서는 순간 세 슬롯이 동시에 말한다(`active` 주석).
    if (!active) return;
    void play(cueText, { auto: true, scoped: cueScoped });
    setActiveWord(answerId);
    /*
      ⚠️ deps가 **값**이어야 한다(`q` 객체가 아니라 `cueText`·`answerId`).
         `questions`는 `buildAppendixLeaves`가 렌더마다 새로 만드는 배열이라(`buildListenQuestions`)
         `q`의 identity가 매 렌더 바뀐다 → 종전엔 같은 낱말을 **렌더 수만큼 다시 재생**했다
         (실측: 진입 몇 초에 30건). 값으로 바꾸면 낱말이 진짜 바뀔 때만 한 번 운다.
    */
  }, [answerId, cueText, cueScoped, active, play]);

  const pick = useCallback(
    (id: string, word: string) => {
      if (!q || solved) return;
      if (id === q.answer.id) {
        setSolved(true);
        markWordSolved(q.answer.id);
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
            슬롯 1(문장)·4(첫소리): 단서가 뜻이 아니었다 → **뜻**을 들려준다.
            슬롯 2  : 단서가 이미 뜻이었다 → **낱말**을 들려준다. 종전엔 여기서도 뜻을 울려
                      한 문항에 같은 뜻풀이가 두 번 났다(위 `pages` 주석의 "같은 말 세 번").
                      teach→test의 test가 닫히는 소리는 뜻이 아니라 **그 뜻의 이름**이다.
          ⚠️ 정답 소리는 둘 다 씨딩된 클립이다(`seed_appendix_tts.ts`가 낱말·뜻풀이를 굽는다) —
             **유저당 실비 0.** 문장(단서)만 스토리 스코프 합성이고, 그 비용은 단서 쪽에서 진다.
        */
        void play(effClue === "gloss" ? q.answer.word : q.answer.gloss);
        return;
      }
      // 오답 카드는 **탭하면 그 낱말을 읽어준다** — 글자를 못 읽는 4세가 소리로 판별하는 길(§3.2).
      // 부정음은 없다(불변식 2). 들려주는 것 자체가 "이건 다른 낱말이야"를 말한다.
      void play(word);
      // 오답 = 벌이 아니라 도움이 세지는 것. 부정음·문구 없음(불변식 2).
      setSupport((s) => nextSupport(s));
    },
    [q, solved, play, effClue],
  );

  const goNext = useCallback(() => {
    if (qi + 1 >= questions.length) {
      // 슬롯 1 완주 — 무대가 자라고 지도가 나타난다(§7.2 ②: 정점에 보여준다).
      markSlotSolved(slotIndex);
      onAllDone?.();
      return;
    }
    setQi((i) => i + 1);
    setSupport(initialSupport());
    setSolved(false);
    setTouched(false);
  }, [qi, questions.length, onAllDone, slotIndex]);

  if (!q) return null;
  const choices = visibleChoices(q, support);
  /**
   * 슬롯 2에서만 문장에 **빈칸을 판다**. 낱말이 곧 문장 전체인 자리("해냈다!")는 `null`이 되어
   * 아래에서 문장을 그대로 보여준다 — 실측 240건 중 34건(14.2%)이 그렇다(`clozeFor` 주석).
   */
  const cloze = quote && effClue === "gloss" ? clozeFor(quote, q.answer.word) : null;
  /**
   * 슬롯 1(문장 단서)의 보상 — 방금 **귀로 들은** 문장이 눈앞에 서고, 찾아낸 낱말이 그 안에서
   * 칠해진다("네가 찾은 낱말이 여기 있었어"). 빈칸이 아니라 **하이라이트**다 — 빈칸 놀이는
   * 슬롯 2의 것이고, 여기서는 이미 답을 찾았으니 감출 것이 없다.
   * 낱말이 곧 문장 전체면 `null` → 아래 quote 분기가 문장을 그대로 보여준다.
   */
  const hit = quote && effClue === "sentence" ? clozeFor(quote, q.answer.word) : null;
  // 들려주는 것 — 문장 / 낱말 / 뜻 / 첫소리. 카드는 같아도 **단서가 다르면 다른 활동이다.**
  // (같은 값을 자동재생 effect도 쓴다 — 위 `cueText`. 두 벌로 두면 어긋난다.)
  const clueLabel = effClue === "sentence" ? "문장에 나온 낱말을 찾아 봐"
    : effClue === "gloss" ? "무슨 낱말일까요"
    : effClue === "onset" ? "이 소리로 시작해요"
    : "듣고 골라 봐";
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

  return (
    <div className={cn("flex h-full flex-col", roomy ? "gap-3" : "gap-2")}>
      {/*
        🔊가 이 활동의 **주인공**이다 — 소리를 듣고 고르는 놀이인데 이전엔 스피커가
        가장 작고 흐린 요소였다(사용자 검수: "룰이 이해가 안 된다").

        무언 어포던스(game-design 스킬): 아직 아무것도 안 눌렀을 때만 **은은히 맥동**한다.
        "여길 만져"만 몸으로 말하고, **대신 눌러주지는 않는다**(AI 자동 시연 폐기, 2026-07-23).
      */}
      <div className="flex flex-col items-center gap-1.5 pt-1">
        <button
          type="button"
          data-testid="speak"
          /**
           * ⚠️ 포인터 전파를 끊는다 — 이 버튼은 페이지 **상단**에 있어 react-pageflip이
           * 모서리 근처 눌림으로 보고 페이지 넘김을 시작한다(브라우저 실측: 탭하면 리프가
           * 사라졌다). 카드는 중앙~하단이라 같은 일이 안 난다.
           */
          onPointerDown={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => { setTouched(true); void play(cueText, { scoped: cueScoped }); }}
          aria-label={effClue === "sentence" ? "문장 다시 듣기" : "낱말 다시 듣기"}
          className={cn(
            // 좁은 페이지에서 한 치수 작다 — 44px 터치 최소치는 여전히 크게 넘는다(56px).
            "grid place-items-center rounded-full border-[3px] border-primary text-primary",
            // 풀고 나면 스피커는 제 할 일을 했다 — 좁은 페이지에서 한 치수 더 접어 보상에 자리를 준다.
            roomy ? "h-16 w-16" : collapsed ? "h-10 w-10" : "h-14 w-14",
            "bg-primary/10 transition-transform duration-200 active:scale-95",
            !touched && !solved && "animate-pulse",
          )}
        >
          {/*
            🔴 이모지 🔊 → lucide(DESIGN §9 "이모지 전면 금지 · 시스템 아이콘은 lucide 단일 세트").
               이모지는 OS마다 다른 3D 글리프로 렌더돼 **어떤 그림이 나올지 우리가 못 정하고**
               팔레트도 안 따른다 — 이 활동의 주인공 버튼이 제품 밖 그래픽이었다(2026-08-05).
          */}
          <Volume2 className={cn(roomy ? "h-8 w-8" : collapsed ? "h-5 w-5" : "h-7 w-7")} strokeWidth={2} aria-hidden />
        </button>
        {/* 첫소리 단서는 **맞히는 데** 쓰는 것이다 — 풀고 나면 소음이라 접는다(`다음`에 자리를 준다). */}
        {effClue === "onset" && !solved && (
          <span className="text-2xl font-extrabold text-primary" data-testid="onset-clue">
            {q.answer.onsetKey}
          </span>
        )}
        <span className="text-[11px] text-muted-foreground">
          {solved ? "잘했어요" : support > 0 ? "천천히 들어 볼까요" : clueLabel}
        </span>
      </div>

      {/*
        🔴 숫자 카운터("낱말 1 / 5")를 **모은 낱말 자리**로 바꾼다(개선안 ③·④ · 2026-08-05).
           "1 / 5"는 글자와 숫자를 읽을 수 있는 사람의 진행 표시다. 이 활동의 주 사용자는
           통글자도 아직인 4~8세인데, 그 아이도 **내 것이 몇 개인지는 센다.**
        ⚠️ **쌓지 않고 바꾼다.** 폰(371px)에서 활동이 페이지 밖으로 밀려 `다음` 버튼이 사라졌던
           사고가 두 번 있었다(2026-08-04). 새 층을 얹는 대신 있던 줄을 대체하는 것이 이 배치의
           안전 조건이다. 접힌 상태(좁은 페이지 + 정답)는 종전처럼 자리를 보상에 넘긴다.
        ④ 지금 찾는 자리만 숨을 쉰다 — 소리를 내는 쪽은 안 건드렸다(오디오 경로는 방금 고친 참).
      */}
      {!collapsed && (
        <CollectedWords
          words={answers}
          solvedIds={progress.solvedWordIds}
          activeId={q.answer.id}
          className={roomy ? "px-6" : "px-3"}
        />
      )}

      {/*
        보기는 **3개 그대로**다(편집장 판정 2026-08-04 · 배치 B). 4지선다는 4세에게 더 어렵고,
        오답 때 보기를 줄이는 지원 단계(3→2)가 4→3이 되면 "줄었다"는 체감이 사라진다.

        ⚠️ **한 줄로 눕힌다**(2026-08-04 · 2×2에서 교체). 책 페이지는 늘어나지 않는 정사각이라
           (`flipbookDims.ts`) 세로가 유일한 희소 자원인데, 2×2는 그 세로를 두 줄로 쓰면서
           정작 가로는 버리고 있었다 — 브라우저 실측(480×480): 카드 폭 **209px인데 그림은 74px**.
           한 줄로 눕히면 세로 253px → 142px(-111px)이고 그림은 74px → 100px로 **커진다**.
           지원 단계로 보기가 2개가 되면 두 칸이 되어 카드가 더 커진다 — 쉬워진 게 몸으로 보인다.
      */}
      {!collapsed && (
      /*
        🔴 **그림이 칸을 채운다**(2026-08-05 · 편집장 "그림 칸도 이상해요").
           종전엔 `max-w-[6.5rem]`(104px) 상한이 걸려 있어, 카드가 137px로 넓어져도 그림은
           104px에 멈추고 좌우가 빈 채로 남았다(브라우저 실측 390px 폭). 상한은 2×2 그리드
           시절의 잔재다 — 한 줄 배치에서는 **칸 폭 자체가 이미 상한**이라 이중으로 조일 이유가 없다.
           `flex-1`을 준 것도 같은 이유: 카드가 세로로 남는 자리를 그림이 먹는다.
        `pop`(stagger)은 §6 등장 모션 — 박스가 있는 그리드 아이템의 표준이다.
      */
      <ul className={cn("grid min-h-0 flex-1 content-center gap-2", choices.length === 3 ? "grid-cols-3" : "grid-cols-2")}>
        {choices.map((c, i) => (
          <li key={c.id} className="min-h-0">
            <button
              type="button"
              data-testid="choice-card"
              onClick={() => pick(c.id, c.word)}
              disabled={solved}
              style={{ animationDelay: `${i * 60}ms` }}
              className={cn(
                /*
                  🔴 **선을 얇게, 대신 그림자로 세운다**(편집장 D4-B · 2026-08-05).
                     종전은 `border-[3px]` + 클레이 그림자(안쪽 하이라이트 + 아래 단차)였다.
                     같은 3px이 카드 크기에 따라 전혀 다르게 읽힌 것이 문제였다 — 데스크탑
                     169px 카드에서 1.8%인 선이 슬롯 5의 62px 카드에서는 **폭의 4.8%**였다.
                     선은 크기를 따라가지 않으므로, 두께로 입체를 만들면 작은 카드일수록 촌스러워진다.
                     그림자는 크기와 무관하게 같은 깊이로 읽히므로 그쪽으로 옮긴다.
                  ⚠️ 그림자는 **토큰 매핑된 유틸리티만** 쓴다(`shadow-md`/`lg` → `--shadow-*`,
                     tailwind.config.ts). 임의 hex 그림자 금지(DESIGN.md).
                */
                "flex w-full min-h-[44px] flex-col items-center justify-center gap-1.5 rounded-2xl border-[1.5px] p-2",
                "border-border bg-card text-center text-base font-bold shadow-md",
                /*
                  선택이 **툭** 바뀌지 않게 한다 — 종전엔 색만 즉시 갈렸다(편집장 "매끄럽지 않다").
                  테두리색·그림자·크기가 함께 200ms로 옮겨 가면 그 자체가 "골랐다"는 몸의 신호다.
                */
                "transition-[border-color,box-shadow] duration-200 ease-out",
                "animate-pop motion-reduce:animate-none",
                "active:scale-[.98] disabled:opacity-70",
                shouldNudgeAnswer(support) && c.id === q.answer.id && "animate-pulse border-primary",
                /*
                  맞힌 카드는 **테두리 두께를 바꾸지 않고** 링과 그림자로 도드라진다.
                  ⚠️ 처음엔 `border-[3px] -translate-y-0.5`로 굵혀 띄웠는데, 넓은 페이지에서
                     보기 카드가 커지자 그리드가 **134px 넘쳤다**(실측 2026-08-05 · 576px).
                     넓은 쪽은 카드와 보상이 같은 화면에 쌓이므로(`collapsed` 아님) 카드가 1px만
                     커져도 갈 곳이 없다. `ring`은 레이아웃 밖에 그려지고 `translate`는 조상의
                     스크롤 범위에 더해지므로, 링과 그림자만 남긴다.
                */
                solved && c.id === q.answer.id && "border-primary shadow-lg ring-2 ring-primary/45",
              )}
            >
              {/* 글자를 못 읽는 4세의 **두 번째 단서**. 없으면 조용히 빠진다(글자는 남는다). */}
              <img
                src={wordArtSrc(c.id)}
                alt=""
                aria-hidden
                loading="lazy"
                onError={(e) => { e.currentTarget.style.display = "none"; }}
                /* 정사각 에셋이라 `object-cover`로도 잘리지 않는다 — 칸 폭을 그대로 그림이 먹는다.
                   `flex-1 + object-contain`으로 늘리면 카드가 세로로 길어지고 그림 위아래에
                   레터박스(빈 흰 면)가 생긴다 — 실측 253px 카드 안에 그림 201px. */
                className="w-full rounded-xl object-cover aspect-square"
              />
              <span className="shrink-0">{c.word}</span>
            </button>
          </li>
        ))}
      </ul>
      )}

      {solved && (
        /*
          불변식 1 — 축하만 하고 넘어가지 않는다. 뜻을 한 번 더 **들려준다**(PEER-E, 위 `pick`).
          화면은 **책의 그 문장**을 보여준다(편집장 판정 2026-08-04): 부록은 "네 책에서 낱말이
          걸어 나왔어요"라고 주장하는데 아이가 보는 건 사전 뜻풀이뿐이라 **증거가 없었다**.
          낱말이 책에 실재하는 것 자체는 `check_book_prose.ts` 차단 게이트가 이미 강제한다.

          ⚠️ 소리는 **뜻풀이 그대로** 둔다 — 책 문장은 씨딩된 적이 없어(`seed_appendix_tts.ts`는
             낱말·뜻풀이만 굽는다) 읽히면 유저당 실비가 붙고 실패 위험도 는다.
             그래서 귀(뜻)와 눈(문장)이 다른 말을 한다. 4~8세는 글을 못 읽는 쪽이 많아
             가르치는 일은 여전히 소리가 하고, 문장은 "내 책"이라는 **증거** 노릇을 한다.
          ⚠️ 못 찾으면 조용히 뜻풀이로 돌아간다 — 없는 문장을 지어내면 그 주장이 거짓이 된다.
        */
        /* 좁은 페이지에서 보상 여백을 한 치수 줄인다 — 책 문장은 뜻풀이보다 한 줄 길어서
           (실측 2026-08-05: 뜻풀이 1줄 → 문장 2줄) 종전 여백 그대로면 +7px이 페이지 밖으로 나간다. */
        <div className={cn("flex flex-col gap-2 rounded-xl bg-primary/10 px-4", collapsed ? "py-2" : "py-3")}>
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
              className={cn("shrink-0 overflow-hidden rounded-xl", roomy ? "h-14 w-14" : "h-10 w-10")}
            >
              <div
                data-testid="solved-word-art-inner"
                className={cn(
                  "h-full w-full",
                  /*
                    ⚠️ **좁은 페이지에서는 부풀리지 않는다.** `overflow-hidden`은 눈으로만 자르고
                       `scrollHeight`는 그대로라(하네스가 그걸 잰다) 폰에서 넘침이 4→18px로 늘었다
                       (실측 2026-08-05). 종이 한 장은 늘어나지 않으므로 폰에서는 연출보다 들어가는
                       것이 먼저다 — 이 파일이 좁은 페이지에서 늘 하는 선택이다.
                  */
                  roomy && [
                    "transition-transform duration-500 ease-out motion-reduce:transition-none",
                    artLanded ? "scale-100" : "scale-[1.6]",
                  ],
                )}
              >
                <WordArtZoom
                  wordId={q.answer.id}
                  word={q.answer.word}
                  className="h-full w-full border-primary/40"
                  /* 자동으로 열지 않는다 — 탭했을 때만 크게 보기(D3-A). */
                />
              </div>
            </div>
            <div className="min-w-0 flex-1">
              {hit ? (
                /*
                  슬롯 1 — 방금 귀로 들은 문장이 눈앞에 서고, **찾아낸 낱말이 그 안에서 칠해진다.**
                  귀(문장)와 눈(문장)이 같은 말을 하는 유일한 슬롯이다 — 단서가 이미 책이었으니까.
                  뜻은 소리가 가르친다(`pick`의 gloss 재생). 넓은 페이지에서만 글로도 한 줄 —
                  좁은 페이지는 세로가 희소 자원이라 소리에 맡긴다(이 파일이 늘 하는 선택).
                */
                <>
                  <p data-testid="book-sentence" className="text-sm leading-snug">
                    {hit.before}
                    <span
                      data-testid="sentence-hit"
                      className="mx-0.5 inline-block rounded-md bg-primary/25 px-1 font-bold text-primary animate-pop motion-reduce:animate-none"
                    >
                      {hit.word}
                    </span>
                    {hit.after}
                  </p>
                  <span data-testid="book-quote-page" className="text-[11px] font-semibold text-primary">
                    내 책 {hit.page}쪽
                  </span>
                  {roomy && <p className="text-xs text-muted-foreground">{q.answer.gloss}</p>}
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
                  <p data-testid="book-cloze" className="text-sm leading-snug">
                    {cloze.before}
                    <span
                      data-testid="cloze-blank"
                      className={cn(
                        "mx-0.5 inline-block rounded-md px-1 font-bold transition-colors duration-300",
                        blankFilled
                          ? "bg-primary/25 text-primary animate-pop motion-reduce:animate-none"
                          : "border-b-[3px] border-dashed border-primary/60 text-transparent",
                      )}
                    >
                      {cloze.word}
                    </span>
                    {cloze.after}
                  </p>
                  <span data-testid="book-quote-page" className="text-[11px] font-semibold text-primary">
                    내 책 {cloze.page}쪽
                  </span>
                </>
              ) : quote ? (
                <>
                  <p data-testid="book-quote" className="text-sm leading-snug">{quote.sentence}</p>
                  <span data-testid="book-quote-page" className="text-[11px] font-semibold text-primary">
                    내 책 {quote.page}쪽
                  </span>
                </>
              ) : (
                <p className="text-sm">{q.answer.gloss}</p>
              )}
            </div>
          </div>
          <button
            type="button"
            data-testid="next-question"
            onClick={goNext}
            className="self-end min-h-[44px] rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            다음
          </button>
        </div>
      )}
    </div>
  );
}
