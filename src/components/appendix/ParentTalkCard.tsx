import { useState } from "react";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { promptForWord, talkQuestionFor, todayWords } from "@/lib/appendix/parentTalk";
import { markSlotSolved, markWordSolved } from "@/lib/appendix/appendixBus";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { wordArtRow } from "@/lib/appendix/appendixSizing";

export interface ParentTalkCardProps {
  words: readonly WordEntry[];
  authorName: string;
  pages: readonly { number: number; content?: string }[];
  /** 페이지가 넉넉한가(`isRoomyPage`). 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy?: boolean;
  /** 좁은 폰(304px 리프) — 안내문·틈을 접는다(QA 실측 넘침 20px). */
  narrow?: boolean;
  /** 이 장의 번호 — 완주를 어느 칸에 기록할지(레일·로드맵이 그 값을 읽는다). */
  slotIndex?: number;
  className?: string;
}

/**
 * 슬롯 4 — **부록의 마지막 장**(스펙 §3.5. 5번이었다가 낱말 쓰기 폐지로 4번이 됐다).
 *
 * 여기엔 **정답도 채점도 없다.** §1.2의 child-analytic talk 효과는 아이가 말할 때 나오고,
 * 앱이 3지선다로 채점하는 건 토론이 아니라 시험이기 때문이다.
 *
 * 🔴 **질문이 집으로 나간다**(편집장 결정 2026-08-06). 종전 질문은 `"성벽"이 책 어디서
 *    나왔는지 기억나?` 였고 편집장 판정은 "너무 교육식이어서 애들 기억도 못 할 것 같은데"였다.
 *    이제 낱말은 **집 안에서 찾아오거나, 몸으로 해 보거나, 이야기하는** 것이 된다 —
 *    아이가 화면 밖으로 나가는 것이 이 장의 목적이다. 근거 = `parentTalk.ts` 머리 주석.
 *
 * 🔴 **여기가 부록의 끝이다**(결정 3-A). 종전엔 이 장에 완주 개념이 없어 네 장을 다 해도
 *    아무 일도 일어나지 않았다. 낱말을 하나라도 고르면 이 장이 끝난 것으로 기록하고
 *    (정답이 없는 장이니 참여가 곧 완주다), 다섯 카드가 곧 **오늘 모은 낱말 다섯**이 된다.
 *
 * 화면의 주인이 아이가 아니라 **부모**라 어투가 다르다 — 안내문은 해요체
 * (`docs/PRODUCT.md` 부모 카피 규칙), 질문은 부모가 아이에게 건네는 말이다.
 */
export function ParentTalkCard({
  words, authorName, pages, roomy = true, narrow = false, slotIndex = 4, className,
}: ParentTalkCardProps) {
  const rows = todayWords(words, pages);
  /**
   * 🔴 **오늘의 질문은 아이가 고른다**(2026-08-05 · 편집장 B안).
   *
   * 종전엔 부모용 질문 3줄과 낱말 5줄이 **한 화면에 전부 쌓여** 있었다. 결과 둘:
   *   ① 폰(371px)에서 이 장만 +162px 넘쳤다 — 부록 다섯 장 중 최악이었다.
   *   ② 부록의 마지막 장인데 **아이가 할 일이 하나도 없었다.** 앞 네 장을 아이가 다 하고
   *      와서, 정작 "이야기 나누는 장"에서는 관객이 된다.
   * 낱말을 고르는 일 하나를 아이에게 돌려주면 질문은 **한 번에 하나만** 서면 되고,
   * 넘침은 그 구조 변경의 부산물로 사라진다(문구를 줄여서 고친 게 아니다).
   *
   * ⚠️ 채점은 여전히 없다(스펙 §3.5) — 고르는 것에 정답·오답이 없다. 무엇을 고르든
   *    질문이 하나 열릴 뿐이고, 그 질문에 답하는 사람은 화면이 아니라 부모와 아이다.
   */
  const [pickedId, setPickedId] = useState<string | null>(null);
  const pickedAt = rows.findIndex((r) => r.id === pickedId);
  const picked = pickedAt >= 0 ? rows[pickedAt] : null;
  /**
   * 낱말 → 질문. 갈래는 **그 낱말의 품사**가 정한다(`promptForWord`).
   *
   * 🔴 종전엔 세 갈래를 낱말 **순서**로 돌려 배정했다(`pickedAt % 3`). 그러면 `찰방찰방`에
   *    "집에서 찾아와 볼까?"가 걸리는 식으로 품사와 어긋난 심부름이 나온다. 무엇을 시킬 수
   *    있는지는 자리가 아니라 낱말이 정한다.
   */
  const prompt = picked ? promptForWord(picked) : null;

  /** 고르는 순간 이 장은 끝난 것으로 친다 — 정답이 없는 장이라 **참여가 곧 완주**다(결정 3-A). */
  const pick = (id: string) => {
    setPickedId(id);
    markWordSolved(slotIndex, id);
    markSlotSolved(slotIndex);
  };
  /**
   * 좁은 페이지(폰 한 장 = 371px)에서 고른 뒤 **틈만** 한 치수 접는다.
   * 종전엔 그림까지 28px 띠(`h-7`)로 눌렀는데("찌부" 보고 2026-08-07), 그 축소의 이유였던
   * 질문 패널의 갈래 배지·쪽 링크가 사라져 세로가 풀렸다 — 그림은 정사각 그대로 두고
   * 틈(gap)만 접는다. 수정 후 폰 고른 상태 실측 = 하네스 fit-badge 들어감.
   */
  const compact = !roomy && picked !== null;

  return (
    /* `overflow-x-hidden` 명시 이유 = `SlotActivity`와 같다(CSS가 가로도 auto로 강제한다 — 그쪽 주석). */
    /* 🔴 세로 폰 리듬은 **슬롯 1·2와 같은 식**이다(편집장 지시 2026-08-14 "4부록은 카드들이
          너무 위에 있고"). 종전엔 카드 줄이 맨 위에 붙고 그 아래가 통째로 비었다 —
          `justify-center gap-8`이 두 덩어리(카드 줄 · 질문 패널)를 균등 32px로 띄우고
          남는 세로를 위아래로 나눈다. 넓은 페이지·가로 폰·고른 뒤(compact)는 종전 그대로. */
    <div className={cn("flex h-full min-h-0 flex-col overflow-x-hidden overflow-y-auto",
      compact || narrow ? "gap-2" : roomy ? "gap-3" : "justify-center gap-8", className)}>
      <section className={cn("flex flex-col", compact ? "gap-1.5" : "gap-2")}>
        {/* 🔴 머리글(`오늘 모은 낱말 다섯 · 아이가 하나를 고르게 해 주세요`)은 폐지했다
               (편집장 지시 2026-08-14 — 부록 안내문 일괄 정리). 좁은 폰에서는 이미 접혀 있던
               줄이고(QA 넘침 20px 회수), 같은 말을 아래 팁 말풍선이 한다. 회수한 세로는
               다섯 카드가 먹는다. */}
        {/*
          ⚠️ 다섯을 **한 줄로 눕힌다.** 세로가 이 페이지의 유일한 희소 자원이다
             (`flipbookDims.ts` — 페이지는 늘어나지 않는 정사각). 카드가 곧 터치 타깃이라
             44px은 그림 크기만으로 이미 넘는다.
        */}
        {/* px-0.5 — 고른 카드의 링(상자 밖 2px)이 양 끝에서 잘리지 않을 여유(편집장 보고 2026-08-07). */}
        {/* 🔴 `py-0.5`가 없어 **고른 카드의 링 윗변이 잘렸다**(편집장 보고 2026-08-14 "위에 보면
               잘려있어" · 실측). 링(`ring-2`)은 상자 **밖 2px**에 그려지는데 이 줄의 여유가
               좌우(`px-0.5`)뿐이었고, 부모가 `overflow-y-auto`라 위로 넘친 2px이 그대로 깎였다.
               좌우를 고친 2026-08-07 수정이 세로를 빠뜨린 자리다 — 링은 네 변이 같이 있어야 링이다. */}
        <ul className="grid grid-cols-5 gap-1.5 p-0.5">
          {rows.map((r) => (
            <li key={r.id} data-testid="today-word" className="min-w-0">
              <button
                type="button"
                data-testid="pick-word"
                aria-pressed={r.id === pickedId}
                onClick={() => pick(r.id)}
                className={cn(
                  /* 🔴 중립 헤어라인 + 그림자(부록 재마감 2026-08-06 · 결정 3-A — 그림 카드의
                     색 테두리·색 밑줄 전면 폐지). 무지개는 아래 점 하나로만 남는다(시연 규율:
                     점·배지가 무지개의 유일한 자리). */
                  /* 그림 담는 카드는 헤어라인 0.12 — 연한 그림 배경이 종이에 녹는 것 방지(`ListenAndFind` 같은 자리 주석). */
                  "flex w-full min-h-[44px] flex-col items-center gap-1 rounded-xl border border-black/[0.12] bg-card p-1",
                  /* 두께로 "눌린다"를 말한다 — 보기 카드·조각과 같은 언어(`ListenAndFind` 주석). */
                  "shadow-[0_3px_0_0_hsl(var(--border))] active:translate-y-[3px] active:shadow-none",
                  "transition-[box-shadow,transform] duration-200 ease-out",
                  /*
                    고른 것만 링과 그림자로 도드라진다. ⚠️ 테두리를 굵히거나 `translate`로 띄우지
                    않는다 — 상자 크기가 바뀌거나 변형이 조상의 스크롤 범위에 더해지면 늘어나지
                    않는 종이 한 장에서 그대로 넘침이 된다(`ListenAndFind` 같은 자리 주석).
                  */
                  r.id === pickedId && "shadow-md ring-2 ring-primary",
                )}
              >
                {/* 글자를 못 읽는 아이가 고를 수 있게 — 없으면 조용히 빠진다(글자는 남는다). */}
                {/* 🔴 고른 뒤에도 **정사각 그대로**다(편집장 보고 2026-08-07 "이미지 선택하면
                    찌부"). 종전 compact `h-7`은 그림을 28px 띠로 눌렀는데, 그 축소의 이유였던
                    질문 패널의 갈래 배지·쪽 링크가 사라져(아래) 세로가 풀렸다.
                    좁은 폰(304px)만 예외 — 고른 뒤 그림을 **접는다**(누르는 게 아니라). 질문
                    패널이 들어올 세로가 없고(실측 넘침 14px), 갈아탈 길은 라벨 칩으로 남는다. */}
                {!(narrow && picked) && (
                <img
                  src={wordArtSrc(r.id)}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  onError={(e) => { e.currentTarget.style.display = "none"; }}
                  /* 🔴 **줄 치수를 체계에서 고른다**(`appendixSizing.ts` ② · 2026-08-14).
                     종전 `w-full`은 격자 칸 폭(69px)을 그대로 먹어 **61px**이 됐는데, 같은
                     "다섯이 한 줄" 자리인 모은 낱말 선반은 56px이었다 — 같은 듯 다른 짝. */
                  className={cn("shrink-0 rounded-lg object-cover", wordArtRow({ narrow }))}
                />
                )}
                {/* 점·색 표식 없음 — 3차 지시 "동그라미 없애고 글자만"과 같은 규율. */}
                {/* 🔴 말줄임 폐지(QA 2026-08-07 "바스락바…") — 학습 대상 낱말은 잘리면 안 된다.
                    긴 낱말은 음절 단위로 두 줄 감싼다(카드가 몇 px 자라는 것은 아래 flex-1이 흡수). */}
                {/* break-normal — 전역 keep-all이 한글 낱말 안 줄바꿈을 막아 "바스락바…"로 잘렸다(QA 실측). */}
                <span className={cn("w-full break-normal text-center font-bold leading-tight", narrow ? "text-[10px]" : "text-[11px]")}>{r.word}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {/*
        고르기 전에는 **빈 자리를 그대로 둔다.** 미리 질문 하나를 띄워 두면 아이가 고르는 일이
        장식이 되고, 부모는 이미 뜬 질문을 읽어 버린다. 안내는 부모에게 한 줄이면 족하다.
      */}
      {picked && prompt ? (
        /*
          🔴 **질문은 말풍선으로 선다**(결정 2-A · 2026-08-06). 갈래 배지·쪽 링크는 걷어냈다
             (편집장 2026-08-07 "질문만 있으면 되잖아") — 갈래는 질문 **문장**을 고르는 내부
             장치로 산다(`promptForWord`). **아이 대답 버블은 없다** — 대답하는 사람은
             화면이 아니라 아이다.
          🔴 **고른 낱말이 아래 공간의 주인이 된다**(편집장 2026-08-07 "너무 위에만 있어서
             아래 공간이 너무 비어"). 남는 세로(flex-1)에 큰 그림 + 낱말·뜻 + 질문을 세로
             가운데로 세운다 — 우표만 하던 카드 그림이 여기서 제 크기를 얻고, 빈 바닥이
             사라진다. 뜻은 **폰에서도** 보인다(같은 날 지적 "왜 질문에 뜻이 안 나오냐").
        */
        <section
          data-testid="picked-talk"
          className={cn("flex min-h-0 flex-1 flex-col justify-center", compact ? "gap-2" : "gap-3")}
        >
          <div className={cn("flex items-center", roomy ? "gap-4" : "gap-3")}>
            {/* 좁은 폰은 히어로 그림을 접는다(고른 상태 넘침 22px 실측 2026-08-07) —
                고른 카드의 링·그림이 같은 것을 이미 보여준다. */}
            {!narrow && (
            <img
              src={wordArtSrc(picked.id)}
              alt=""
              aria-hidden
              loading="lazy"
              onError={(e) => { e.currentTarget.style.display = "none"; }}
              className={cn(
                "shrink-0 rounded-2xl border border-black/[0.12] object-cover aspect-square",
                roomy ? "h-28" : "h-16",
              )}
            />
            )}
            <div className="min-w-0 flex-1">
              <p className={cn("font-extrabold", roomy ? "text-xl" : "text-base")}>{picked.word}</p>
              <p className={cn("leading-snug break-keep text-muted-foreground", roomy ? "text-sm" : "text-xs")}>
                {picked.gloss}
              </p>
            </div>
          </div>
          <div className={cn("mr-8 w-fit rounded-[16px] rounded-bl-[4px] bg-muted/70 px-3.5", compact ? "py-2" : "py-2.5")}>
            <p className={cn("leading-snug break-keep", roomy ? "text-base" : "text-sm")}>{talkQuestionFor(prompt, authorName, picked)}</p>
          </div>
        </section>
      ) : (
        /* 고르기 전 안내도 같은 말풍선 언어 — 같은 flex-1 자리에서 가운데 선다(빈 바닥 방지). */
        <div className="flex min-h-0 flex-1 items-center">
          {/* 좁은 폰은 여백 한 치수 아래 — 라벨 두 줄 감김(+15px)과 합쳐 4px 넘치던 것 회수(실측 2026-08-07). */}
          <p className={cn("w-fit rounded-[12px] rounded-bl-[4px] bg-muted/40 px-3.5 text-sm text-muted-foreground", narrow ? "py-1.5" : "py-3")}>
낱말을 하나 골라 보라고 해 주세요. 고른 낱말로 같이 할 일이 열려요.
          </p>
        </div>
      )}
    </div>
  );
}
