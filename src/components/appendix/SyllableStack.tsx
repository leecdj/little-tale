import { useCallback, useEffect, useRef, useState } from "react";
import { bookShellCopy, fill } from "@/lib/bookShellCopy";
import { PRIMARY } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { AppendixWordSet } from "@/lib/appendix/appendixTypes";
import { initStackAt, stackWordsFor, tapPiece, isStackDone, filledSyllables, type StackState } from "@/lib/appendix/syllableStack";
import { pieceColor } from "@/lib/rewardPieces";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { wordArtRewardMax } from "@/lib/appendix/appendixSizing";
import { useAppendixAudio } from "@/hooks/useAppendixAudio";
import { markSlotSolved, markWordSolved, setActiveWord, solvedWordsIn, useAppendixProgress } from "@/lib/appendix/appendixBus";
import { CollectedWords } from "./CollectedWords";
import { ActivityBoard } from "./kit/ActivityBoard";
import { CueButton } from "./kit/CueButton";

export interface SyllableStackProps {
  wordSet: AppendixWordSet;
  /** 결정론 씨앗 — 같은 경로면 늘 같은 배치(불변식 5). */
  seed: string;
  slotIndex?: number;
  /** 페이지가 넉넉한가(`isRoomyPage`) — 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy?: boolean;
  /** 좁은 폰(304px 리프) — 안내문·틈을 접는다. 371px 실측(넘침 0)은 이 축이 안 건드린다. */
  narrow?: boolean;
  /** 그 책의 언어 (ADR-0052). */
  lang?: "ko" | "en";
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
export function SyllableStack({ wordSet, seed, slotIndex = 3, roomy = true, narrow = false, lang = "ko", onDone }: SyllableStackProps) {
  const shell = bookShellCopy(lang);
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

  /**
   * 이 낱말에서 아이가 아직 아무것도 안 눌렀는가 — 참이면 스피커가 빛난다.
   *
   * 형제(슬롯 1·2)와 **같은 규칙**이다: 조각을 먼저 눌러도 화면이 함께 깨어난다 — 반쯤 잠든
   * 채로 남지 않게. 낱말이 바뀌면 되살아난다(다음 낱말도 단서부터 듣는 것이 이 놀이의 규칙).
   */
  const [cued, setCued] = useState(false);

  const onTap = useCallback((pieceId: string) => {
    setCued(true);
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
    /* 다음 낱말도 **단서부터**다 — 유도는 온보딩이 아니라 규칙 그 자체라 낱말마다 되살아난다. */
    setCued(false);
    setState(initStackAt(wordSet, seed, at));
  }, [last, wi, wordSet, seed, slotIndex, onDone]);

  if (!state) return null;
  const { word, pieces } = state;
  const placed = filledSyllables(state);

  return (
    /*
      🔴 **자리와 순서는 `ActivityBoard`가 정한다**(2026-08-15). 종전엔 이 파일도 선반을 두 곳에
         두고 치수가 자리를 골랐다(122행 위 · 318행 아래) — `ListenAndFind`와 똑같은 이중 구조라
         한쪽을 고치면 다른 쪽이 어긋났다.
      ⚠️ 빈칸 줄과 조각 줄은 **판 안에서** 8px로 붙어야 "이 조각을 저 빈칸에"가 읽힌다 —
         그건 판 내부의 리듬이라 여기가 정하고, 층 사이 리듬은 부품이 정한다.
    */
    <ActivityBoard
      roomy={roomy}
      narrow={narrow}
      /*
        🔴 **스피커가 판 안에서 도구 층으로 올라왔다**(편집장 지시 2026-08-15 "3번째 장도 좀
           조잡스럽고 여긴 음성 클릭해야 한다는 게 안 보이고").

        종전엔 빈칸 줄 **끝**에 끼어 있었고 근거는 "폰에서 새 층을 세우면 어디든 넘친다"였다.
        그 실측은 활동 칸 **362px** 전제였는데 2026-08-15 4치수 전수 실측에서 실제값은
        **449px**로 나왔다 — 근거 숫자가 낡은 것이지 판단이 어려웠던 게 아니다.
        형제(슬롯 1·2)와 같은 자리에 서면 후광도 같이 상속받는다: 어제 붙인 후광이 이 장에만
        안 온 이유가 스피커를 이 파일이 따로 그리고 있었기 때문이다.
        ⚠️ 폰 완성 화면은 종전대로 물러난다 — 그 자리에 보상 그림이 들어선다(결정 1-B).
      */
      /*
        🔴 **넓은 페이지는 도구 층을 비운다**(편집장 지시 2026-08-15 · 컷 03·07 "스피커를 첫 4개 칸
           오른쪽에 두는 거야"). 스피커가 빈칸 줄 **안**으로 들어가 지금 세우는 낱말에 붙는다 —
           옆에 가로 자리가 있는 페이지에서는 그게 "이 낱말을 들려준다"를 더 곧게 말한다.

        ⚠️ 층 계약을 깨는 게 아니다 — 도구 층이 **비는** 것은 부품이 다루는 정상 케이스이고
           (슬롯 4가 이미 그렇다), 순서는 여전히 도구(없음) → 판 → 선반이다. 세로 폰은 옆으로
           벌릴 자리가 없어 종전대로 도구 층에 선다.
      */
      tool={!roomy && !done ? (
        <CueButton
          onPress={() => { setCued(true); void play(word.word); }}
          label={shell.hearWord}
          /*
            🔴 **형제(슬롯 1·2)와 같은 크기다**(편집장 지적 2026-08-16 · 컷 11·15 "왜 여기만
               음성 버튼이 작지"). 종전엔 한 치수 아래였고 근거가 둘이었는데 **둘 다 무너졌다**:

            ⑴ "여기 첫째 단서는 그림이라 소리는 둘째" — 세로 폰에서는 거짓이다. 놀이 중에는
               그림이 아예 안 나온다(결정 1-B "맞춰야 보인다"). 소리가 **유일한** 단서인 화면에서
               그 버튼만 작았다.
            ⑵ "primary면 58px 넘친다" — **깨진 하네스로 잰 값**이다(액자가 실물보다 269px 짧던
               시절 · 2026-08-15 정정). 진짜 치수에서는 자리가 남는다.

            낡은 근거로 줄여 둔 치수는 낡은 근거가 무너지면 같이 무너진다.
          */
          cued={!cued}
          roomy={roomy}
          narrow={narrow}
        />
      ) : undefined}
      shelf={
        <CollectedWords
          words={words}
          solvedIds={solvedWordsIn(progress, slotIndex)}
          activeId={done ? null : word.id}
          dense={narrow}
          roomy={roomy}
          fluid
        />
      }
      board={
      /*
        판 **안**의 리듬은 여기가 정한다(층 사이는 `ActivityBoard`).
        🔴 세로 폰에서 빈칸 줄과 조각 줄이 서로 붙어 있었다(편집장 지시 2026-08-15 · 컷 11·15
           "스피커 밑 4칸과 단어 4칸이 서로 너무 붙어 있어"). 종전엔 이 조각들이 `activity-play`에
           그냥 쌓여 틈이 0이었다 — 층을 나누면서 판 안 리듬을 아무도 안 정하게 된 자리다.
      */
      <div className={cn("flex min-h-0 flex-col", roomy ? "gap-3" : narrow ? "gap-1.5" : "gap-3")}>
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
          🔊 넓은 페이지의 낱말 듣기 — **빈칸 줄의 끝**(편집장 지시 2026-08-15 · 컷 03·07).
          부품은 그대로 `CueButton`이고 `inline`으로 부른다 — 크기·포인터 격리·후광을 여기서
          다시 그리지 않는다(그렇게 갈라졌다가 슬롯 3만 후광을 못 받은 것이 이 개편의 발단이다).
          ⚠️ 빈칸 줄과 한 뼘 띄운다 — 안 띄우면 "5번째 빈칸"으로 읽힌다(QA 2026-08-07).
        */}
        {roomy && (
          <li className="grid place-items-center pl-2">
            <CueButton
              variant="inline"
              onPress={() => { setCued(true); void play(word.word); }}
              label={shell.hearWord}
              cued={!cued}
              roomy={roomy}
              narrow={narrow}
            />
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
          /* 🔴 **`loading="lazy"`를 뺐다**(편집장 컷 지적 후속 · 2026-08-15 · BACKLOG 결정 ⒜).
             책 페이지는 화면 밖에 변형으로 놓여 있어 lazy 이미지가 **넘겨서 도착할 때까지 안 뜬다** —
             CDP 실측에서 `complete:false · naturalWidth:0`인 채로 빈 카드가 섰고, 안 불러왔으니
             `onError`도 안 나서 대체 표시조차 안 걸렸다. 아이가 장을 펼친 순간 빈 카드를 본다.
             비용 실측: 낱말 그림 장당 평균 **10.2KB**, 한 책이 쓰는 것은 **5장 ≈ 51KB**
             (네 슬롯이 같은 다섯 장을 돌려 쓴다). 지연시켜 아낄 값이 아니다. */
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
            className={cn(PRIMARY, "self-end min-h-[44px] rounded-full px-5 text-sm")}
          >
            {last ? shell.allDone : shell.next}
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

      </div>}
    />
  );
}
