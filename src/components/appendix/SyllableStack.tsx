import { useCallback, useEffect, useRef, useState } from "react";
import { Volume2 } from "lucide-react";
import { cn } from "@/lib/utils";
import type { AppendixWordSet } from "@/lib/appendix/appendixTypes";
import { initStackAt, stackWordsFor, tapPiece, isStackDone, filledSyllables, type StackState } from "@/lib/appendix/syllableStack";
import { pieceColor } from "@/lib/rewardPieces";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { wordArtRewardMax } from "@/lib/appendix/appendixSizing";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { markSlotSolved, markWordSolved, setActiveWord, solvedWordsIn, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { CollectedWords } from "./CollectedWords";

export interface SyllableStackProps {
  wordSet: AppendixWordSet;
  /** 결정론 씨앗 — 같은 경로면 늘 같은 배치(불변식 5). */
  seed: string;
  slotIndex?: number;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy?: boolean;
  /** 좁은 폰(304px 리프) — 안내문·틈을 접는다. 371px 실측(넘침 0)은 이 축이 안 건드린다. */
  narrow?: boolean;
  onDone?: () => void;
}

/**
 * 슬롯 3 — **순서대로 쌓기**.
 *
 * 감정 5줄(`game-design` 스킬 게이트 1, 편집장 승인 2026-08-04):
 *  ① 흩어진 순서를 내가 알아내 낱말이 완성되는 뿌듯함
 *  ② 탭 하나 (드래그 0 · 멀티터치 0)
 *  ③ 맞는 조각이 빈칸으로 들어가며 그 자리 색이 켜진다
 *  ④ 마지막 칸이 채워지면 낱말·뜻이 서고 낭독 1회
 *     (🔴 파티클(`BurstFx`)은 뺐다 — 아이가 안 건드려도 화면이 튀는 것을 이 개편에서 전부
 *      없앴고(결정 1-B), 그 층이 늘어나지 않는 종이의 스크롤 범위를 96px 늘리고 있었다.)
 *  ⑤ 무대의 그 낱말이 조각 색으로 물든다(무대가 곧 진행 표시 — §4.1)
 *
 * 이전과 무엇이 다른가: 부록 1·2는 **고르기**, 여기는 **쌓기**다. 화면도 카드 격자가 아니라
 * 빈칸 줄이다.
 *
 * 🔴 **다섯 낱말을 차례로 세운다**(편집장 결정 2026-08-06). 종전엔 세트에서 낱말 **하나**만
 *    뽑아 그것만 세우고 장이 끝났다 — 실측 보고가 "하나만 되고 그다음 건 안 되더라"였다.
 *    다른 장이 전부 다섯인데 여기만 하나면 다섯 낱말의 여정이 이 장에서 끊긴다.
 * 🔴 **그림이 판 안에 있다**(같은 판정 — "글자 밑에 사진이 있어야 사진을 보고 글자 맞추기를
 *    하지"). 종전엔 다 맞힌 뒤에야 그림이 나왔다. 무엇을 세우는 중인지 모르는 채로 순서를
 *    맞히는 것은 글 읽는 아이만 할 수 있는 일이다.
 *
 * 수치 기준(스킬 v2): 탭 타깃 **≥44px**(2cm 권고의 실용 하한) · 정밀 드래그 0 ·
 * 시각+청각 동시 발화 · **무벌**. 맥동(무언 어포던스)은 2026-08-06에 걷어냈다 —
 * 부록에서 아이가 안 건드렸는데 움직이는 것은 전부 폐지(결정 1-B).
 */
export function SyllableStack({ wordSet, seed, slotIndex = 3, roomy = true, narrow = false, onDone }: SyllableStackProps) {
  const words = stackWordsFor(wordSet);
  /** 지금 몇 번째 낱말인가 — 다섯을 차례로 세운다. */
  const [wi, setWi] = useState(0);
  const [state, setState] = useState<StackState | null>(() => initStackAt(wordSet, seed, 0));
  const { play } = useAppendixAudio();
  const progress = useAppendixProgress();
  const done = state ? isStackDone(state) : false;
  const last = wi + 1 >= words.length;

  // 무대의 그 낱말을 짚어 준다 — 왼쪽 면에서 자리가 빈다(슬롯 1과 같은 장치).
  useEffect(() => {
    if (state && !done) setActiveWord(slotIndex, state.word.id);
  }, [state, done, slotIndex]);

  const onTap = useCallback((pieceId: string) => {
    // updater는 순수하게 — 부수효과(낭독·진행 버스)는 아래 완성 effect가 진다.
    setState((prev) => (prev ? tapPiece(prev, pieceId) : prev));
  }, []);

  /**
   * 완성 부수효과 — 낱말 1회 낭독(불변식 1 · §5 한 사건에 한 소리) + 진행 기록.
   * 🔴 종전엔 setState **updater 안**에서 진행 버스를 갱신해 "Cannot update a component
   *    (AppendixStage) while rendering a different component" 콘솔 오류가 났다
   *    (신선한 눈 QA 실측 2026-08-07). effect로 옮기면 렌더 밖에서 안전하게 흐른다.
   *    낱말당 1회 가드 — done은 다음 낱말로 넘어가기 전까지 참으로 남아 있다.
   */
  const doneWordRef = useRef<string | null>(null);
  useEffect(() => {
    if (!state || !done || doneWordRef.current === state.word.id) return;
    doneWordRef.current = state.word.id;
    void play(state.word.word);
    markWordSolved(slotIndex, state.word.id);
    setActiveWord(slotIndex, null);
  }, [state, done, slotIndex, play]);

  /** 다음 낱말로 — 마지막이면 이 장을 닫는다(다른 장의 `다음` 버튼과 같은 규율). */
  const goNext = useCallback(() => {
    if (last) {
      markSlotSolved(slotIndex);
      onDone?.();
      return;
    }
    const at = wi + 1;
    setWi(at);
    setState(initStackAt(wordSet, seed, at));
  }, [last, wi, wordSet, seed, slotIndex, onDone]);

  if (!state) return null;
  const { word, pieces } = state;
  const placed = filledSyllables(state);

  return (
    /*
      세로 폰 리듬(2026-08-14 저녁). 슬롯 1과 다른 점 하나 — 여기서는 **빈칸 줄과 조각 줄이 짝**이라
      둘 사이는 8px로 붙여야 "이 조각을 저 빈칸에" 가 읽힌다(그래서 균등 32px을 못 쓴다).
      대신 그 **짝 덩어리와 선반 사이**를 32px로 두고(아래 선반의 `mt-8`), 남는 세로는
      `justify-center`가 위아래로 나눈다.
    */
    <div className={cn("relative flex h-full min-h-0 flex-col", roomy ? "gap-3" : narrow ? "gap-1" : "justify-center gap-2")} data-testid="syllable-stack">
      {/* 🔴 안내문(`앞에서부터 차례로 눌러 봐` / `다 맞췄어요`)은 폐지했다(편집장 지시 2026-08-14).
             슬롯 1·2의 스피커 밑줄과 **같은 판정**이다 — 글 못 읽는 아이에게 규칙을 전하는 것은
             글이 아니라 조각의 생김새와 흔들림이다. 좁은 폰에서 이미 접혀 있던 줄이라
             (실측 넘침 35px 회수) 그 화면은 전부터 이 줄 없이 성립하고 있었다.
             회수한 세로는 아래 조각 판이 먹는다. */}

      {/* 모은 낱말 다섯 — 슬롯 1·2와 **같은 줄**이라 세 장의 진행이 한 언어로 읽힌다.
          🔴 세로 폰에서는 이 줄이 **판 아래**로 내려간다(슬롯 1과 같은 규칙 · 2026-08-14 저녁).
             종전엔 이 줄이 위에 있고 빈칸 줄과 조각 줄 사이를 `flex-1` 스페이서가 벌려
             **227px 떨어져** 있었다(실측) — 조각을 어디에 넣는 놀이인지 화면이 말하지 못했다.
             빈칸과 조각은 붙어야 짝으로 읽히고, 남는 세로는 아래 선반이 가져간다. */}
      {(roomy || narrow) && <CollectedWords
        words={words}
        solvedIds={solvedWordsIn(progress, slotIndex)}
        activeId={done ? null : word.id}
        /* 슬롯 1·2와 같은 규칙 — 납작은 가로 폰뿐이다(편집장 2026-08-14 "데스크탑을 따라해 모바일도").
           세로 폰은 이 판 가운데의 `flex-1` 스페이서가 남는 세로를 갖고 있어 56px 칸이 들어간다. */
        dense={narrow}
        className={roomy ? "px-6" : "px-3"}
      />}

      {/*
        빈칸 줄 — 왼쪽부터 채워진다.
        🔴 **글자를 키웠다**(편집장 지시 2026-08-06 "좀 더 글자를 키워야 하고").
           종전 칸 44px·글자 18px에서 넓은 페이지 기준 칸 64px·글자 30px로 올린다.
      */}
      {/*
        ⚠️ 폰 완성 화면에서는 빈칸 줄이 **통째로 물러난다**(결정 1-B 구현 실측 2026-08-07 —
           안 접으면 보상 그림 몫이 16px뿐이라 "맞춰야 보인다"가 빈말이 된다). 완성 낱말은
           바로 아래 패널이 글자로, 그림이 보상으로 다시 말한다 — `ListenAndFind`의 규율
           그대로("보상을 카드 아래에 쌓지 않고 카드와 바꾼다"). 넓은 페이지는 그대로다.
      */}
      {(roomy || !done) && (
      <ol className={cn("flex shrink-0 flex-wrap justify-center", narrow ? "gap-1" : "gap-1.5")} data-testid="stack-holes">
        {word.syllables.map((syl, i) => {
          const filled = i < placed.length;
          return (
            <li
              key={i}
              data-testid="stack-hole"
              data-filled={String(filled)}
              className={cn(
                /* 🔴 빈칸은 점선이 아니라 **옅은 채움 한 장**이다(부록 재마감 2026-08-06 —
                   시연 `StackBeat`와 같은 언어. 점선 테두리·색 테두리 전부 폐지, 채워지면
                   그 자리에 조각색이 **채움으로** 켜진다 — ③ "그 자리 색이 켜진다"는 그대로다). */
                "grid place-items-center rounded-xl font-extrabold",
                /* ⚠️ 폰에서 다 세우면 한 치수 접는다 — 완성 패널이 들어올 자리를 만든다
                   (실측 2026-08-06 +19px). 세운 낱말은 바로 아래 패널이 글자로 다시 말한다.
                   좁은 폰은 표시 전용 칸이라 한 치수 더(h-9) — 터치 하한과 무관하다. */
                roomy ? "h-16 min-w-[3.5rem] px-2 text-3xl"
                  : narrow ? "h-9 min-w-[2rem] px-1 text-base"
                  : done ? "h-9 min-w-[2.1rem] px-2 text-base"
                  : "h-11 min-w-[2.4rem] px-2 text-lg",
                "transition-[background-color] duration-200 ease-out",
              )}
              style={{
                backgroundColor: filled
                  ? `color-mix(in srgb, ${pieceColor(i)} 16%, hsl(var(--card)))`
                  : "hsl(var(--muted) / .6)",
              }}
            >
              {filled ? syl : ""}
            </li>
          );
        })}
        {/*
          🔊 낱말 듣기 — 빈칸 줄의 끝. 그림이 "무엇"을 보여주고 이 버튼이 그 이름을 **말한다**
          (글 못 읽는 아이의 둘째 단서 · 그림이 없는 낱말에겐 유일한 단서). 침묵 규율
          (`appendixSilence.test`)대로 소리는 **눌러야만** 난다 — 자동재생 없음.
          ⚠️ 왜 빈칸 줄인가: 폰 판의 세로는 전부 고정 행이라 남는 것은 그림 행뿐인데, 실측
             (하네스 fit-badge) 그 몫이 33px라 44px 버튼을 새 층으로 세우면 어디든 `넘침`이
             붉는다. 빈칸 줄은 폰 놀이 상태에서 이미 44px(h-11)라 **높이 비용 0**이고, 줄이
             길어 넘치면 flex-wrap이 받는다. 폰 완성 화면은 줄이 h-9로 접히는 자리라(실측
             +11px 사고) 버튼은 물러나고 그 자리에 보상 그림이 들어선다(결정 1-B) —
             완성 낭독은 마지막 탭이 이미 했다.
          치수는 형제(슬롯 1·2) 주인공 스피커의 한 치수 아래 — 여기의 첫째 단서는 그림이다.
        */}
        {(roomy || !done) && (
          /* 빈칸 줄과 한 뼘 띄운다(QA "5번째 빈칸처럼 읽힌다") — 채움 원형·색이 이미 다르고, 틈이 그 구분을 마저 말한다. */
          <li className={cn("grid place-items-center", roomy ? "pl-2" : "pl-1.5")}>
            <button
              type="button"
              data-testid="speak"
              /* 포인터 전파 차단 — 형제 스피커와 같은 이유(react-pageflip이 눌림을 넘김으로 오독). */
              onPointerDown={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              onClick={() => void play(word.word)}
              aria-label="낱말 듣기"
              className={cn(
                "grid shrink-0 place-items-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30",
                /* 폰 44 → 48px — 슬롯 1·2 스피커와 같은 치수(편집장 지시 2026-08-14 "+10%"). */
                roomy ? "h-14 w-14" : "h-12 w-12",
                "transition-transform duration-200 active:scale-95",
              )}
            >
              <Volume2 className={roomy ? "h-7 w-7" : "h-5 w-5"} strokeWidth={2} aria-hidden />
            </button>
          </li>
        )}
      </ol>
      )}

      {/*
        🔴 **폰에서 그림은 완성 보상이다**(편집장 결정 1-B · 2026-08-07 결정 브리프 — 8/6
           "글자 밑에 그림"을 뒤집는다. 그때는 스피커가 없었다). 놀이 중 단서는 이제 귀
           ('낱말 듣기' 버튼)가 맡고, 그림은 "맞춰야 보인다"로 옮겨 완성의 보상이 됐다.
           넓은 페이지는 자리가 있으므로 놀이 중에도 그대로 보여준다.
        ⚠️ 컨테이너는 폰 놀이 중에도 남는다 — flex-1 스페이서가 남는 세로를 먹어 조각 줄이
           페이지 바닥으로 쏠리지 않는다. 그림이 없으면 조용히 빠진다(`wordArt.ts`의 규율).
      */}
      {/* 🔴 스페이서는 **그림이 있을 때만** 자리를 잡는다(2026-08-14 저녁). 세로 폰 놀이 중에는
             그림이 안 나오는데(결정 1-B "맞춰야 보인다") `flex-1`만 남아 빈칸 줄과 조각 줄을
             227px 벌려 놓았다 — 그 결정은 지키되, 없는 그림의 자리까지 비워 두지는 않는다. */}
      {(roomy || done) && (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <img
          src={wordArtSrc(word.id)}
          alt=""
          aria-hidden
          data-testid="stack-word-art"
          loading="lazy"
          onError={(e) => { e.currentTarget.style.display = "none"; }}
          /* 🔴 **보상 치수를 체계에서 고른다**(`appendixSizing.ts` ① · 편집장 지시 2026-08-14
             "글자 쌓기 성공했을 때 이미지 사이즈가 상단에 너무 작잖아"). 종전 폰 상한은
             `max-h-12`(48px)이었는데 같은 "보상"인 슬롯 1의 그림은 126px이었다 — 한 부록 안에서
             보상이 두 크기로 서 있었다.
          ⚠️ `max-h`(상한)로 준다 — 고정 높이를 주면 조각 줄·완성 패널이 페이지 밖으로 밀린다
             (실측 2026-08-06 +18px·+33px). 판이 좁아지면 그림이 먼저 줄어드는 성질은 그대로다. */
          className={cn("aspect-square h-full w-auto rounded-2xl object-cover", wordArtRewardMax({ roomy, narrow }))}
        />
      </div>
      )}

      {done ? (
        /* 다 세운 낱말 — 뜻이 여기서 한 줄로 붙고, `다음`이 그 아래 선다(다른 장과 같은 자리).
           보상 상자 = 중립 옅은 채움(`ListenAndFind` 보상 상자와 같은 언어 · 부록 재마감). */
        <div className={cn("flex shrink-0 flex-col rounded-xl bg-muted/60",
          roomy ? "gap-1.5 px-4 py-3" : "gap-1 px-3 py-2")}>
          {/* ⚠️ 폰에서는 낱말과 뜻이 **한 줄**이다 — 두 줄이면 `다음` 버튼(44px 터치 하한)이
                 페이지 밖으로 밀린다(실측 2026-08-06 +11px). 넓은 쪽은 두 줄 그대로. */}
          {roomy ? (
            <>
              <p className="text-xl font-extrabold">{word.word}</p>
              <p className="text-base leading-snug">{word.gloss}</p>
            </>
          ) : (
            <p className="text-xs leading-snug">
              <span className="font-extrabold">{word.word}</span> {word.gloss}
            </p>
          )}
          <button
            type="button"
            data-testid="next-word"
            onClick={goNext}
            className="self-end min-h-[44px] rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
          >
            {last ? "다 했어요" : "다음"}
          </button>
        </div>
      ) : (
        /* 흩어진 조각 — 놓인 것은 자리를 지키되 흐려진다(사라지면 몇 개였는지 잊는다) */
        /*
          🔴 6음절(바스락바스락 등)은 폰에서 조각 줄이 두 줄(120px)로 접혀 **페이지를 32px
             뚫었다**(실측 2026-08-07 · nature/큰 나무/분기 B). 조각이 6개면 틈과 폭을 한
             치수 접어 한 줄(56px)에 세운다 — 조각 폭 46px은 여전히 터치 하한(44px) 위다.
        */
        <ul className={cn("flex shrink-0 flex-wrap justify-center",
          !roomy && pieces.length >= 6 ? (narrow ? "gap-0.5" : "gap-1.5") : narrow ? "gap-1" : "gap-2")}>
          {pieces.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                data-testid="stack-piece"
                data-placed={String(p.placed)}
                onClick={() => onTap(p.id)}
                disabled={p.placed}
                aria-label={p.syllable}
                className={cn(
                  // 터치 타깃 ≥44px — 아동 미스율이 급등하는 하한(스킬 수치 기준 v2)
                  /* 🔴 색 테두리 + 베벨 → **중립 헤어라인 + 그림자**(부록 재마감 2026-08-06).
                     조각 자체는 무색이다 — 색은 조각이 **제 빈칸에 앉는 순간** 그 자리 채움으로
                     켜진다(위 빈칸 줄). 무지개를 두 곳에 두면 어느 쪽이 진행인지 흐려진다. */
                  "grid place-items-center rounded-xl border border-black/[0.06] font-extrabold",
                  /* 좁은 폰은 조각 h-12(48px)·6조각 44px — 둘 다 터치 하한(44) 위다(QA 넘침 35px 회수). */
                  roomy ? "h-16 min-w-[3.75rem] px-3 text-2xl"
                    : pieces.length >= 6 ? (narrow ? "h-12 min-w-[2.75rem] px-1 text-lg" : "h-14 min-w-[2.9rem] px-2 text-xl")
                    : narrow ? "h-12 min-w-[3rem] px-2 text-lg"
                    /* 세로 폰 56 → 62px(+10% · 편집장 지시 2026-08-14). 조각 줄은 판의 주인공이고,
                       선반이 아래로 내려가며 생긴 세로가 여기로 온다. */
                    : "h-[3.875rem] min-w-[3.6rem] px-3 text-xl",
                  /* 두께로 "눌린다"를 말한다 — 보기 카드와 같은 언어(`ListenAndFind` 주석). */
                  "bg-card shadow-[0_3px_0_0_hsl(var(--border))] transition-[box-shadow,transform] duration-200 ease-out",
                  !p.placed && "active:translate-y-[3px] active:shadow-none",
                  p.placed && "opacity-30",
                  // 틀린 조각 — 흔들림만. 부정음·문구·차감 없음(스테이크≠벌)
                  state.shakeId === p.id && "animate-wiggle",
                )}
              >
                {p.syllable}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* 세로 폰의 **전리품 선반** — 슬롯 1과 같은 자리·같은 규칙(위 `CollectedWords` 주석).
          `mt-auto`가 남는 세로를 조각 줄과 이 줄 **사이**로 밀어 넣는다. */}
      {!roomy && !narrow && (
        <div className="mt-5 min-h-0 shrink basis-14 px-0.5">
          <CollectedWords
            words={words}
            solvedIds={solvedWordsIn(progress, slotIndex)}
            activeId={done ? null : word.id}
            dense={false}
          />
        </div>
      )}
    </div>
  );
}
