import { useState } from "react";
import { cn } from "@/lib/utils";
import type { WordEntry } from "@/lib/appendix/appendixTypes";
import { promptForWord, talkQuestionFor, todayWords } from "@/lib/appendix/parentTalk";
import { promptForWordEn, talkQuestionForEn } from "@/lib/appendix/parentTalkEn";
import { markSlotSolved, markWordSolved } from "@/lib/appendix/appendixBus";
import { wordArtSrc } from "@/lib/appendix/wordArt";
import { ActivityBoard } from "./kit/ActivityBoard";
import { WordCard } from "./kit/WordCard";

export interface ParentTalkCardProps {
  /**
   * 낱말이 실제로 나온 언어. 이 장은 **부모가 소리 내어 건네는 말**이라 낱말과 같은 언어여야 한다 —
   * 영어 낱말에 한국어 질문이 붙으면 부모가 두 언어를 섞어 읽게 된다.
   * 없으면 "ko"(기존 호출부 불변).
   */
  wordLanguage?: "ko" | "en";
  words: readonly WordEntry[];
  authorName: string;
  pages: readonly { number: number; content?: string }[];
  /** 페이지가 넉넉한가(`isRoomyPage`). 뷰포트가 아니라 **페이지 한 변**이 기준이다. */
  roomy?: boolean;
  /** 좁은 폰(304px 리프) — 안내문·틈을 접는다(QA 실측 넘침 20px). */
  narrow?: boolean;
  /** 이 장의 번호 — 완주를 어느 칸에 기록할지(레일·로드맵이 그 값을 읽는다). */
  slotIndex?: number;
  /**
   * 이 책에 실제로 선 장 수 — `markSlotSolved`가 "끝까지 갔나"를 판정하는 분모.
   * 없으면 종전(4) — 기존 호출부는 한 글자도 안 바뀐다.
   */
  slotCount?: number;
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
  words, authorName, pages, roomy = true, narrow = false, slotIndex = 4, slotCount = 4, wordLanguage = "ko", className,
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
  /* 갈래도 질문도 언어가 고른다 — 영어 사전은 품사를 noun·verb로 적어서
     한국어 kindForPos에 넣으면 전부 share로 떨어진다(그게 영어판을 나눈 첫째 이유). */
  const en = wordLanguage === "en";
  const prompt = picked ? (en ? promptForWordEn(picked) : promptForWord(picked)) : null;

  /** 고르는 순간 이 장은 끝난 것으로 친다 — 정답이 없는 장이라 **참여가 곧 완주**다(결정 3-A). */
  const pick = (id: string) => {
    setPickedId(id);
    markWordSolved(slotIndex, id);
    markSlotSolved(slotIndex, slotCount);
  };
  /**
   * 좁은 페이지(폰 한 장 = 371px)에서 고른 뒤 **틈만** 한 치수 접는다.
   * 종전엔 그림까지 28px 띠(`h-7`)로 눌렀는데("찌부" 보고 2026-08-07), 그 축소의 이유였던
   * 질문 패널의 갈래 배지·쪽 링크가 사라져 세로가 풀렸다 — 그림은 정사각 그대로 두고
   * 틈(gap)만 접는다. 수정 후 폰 고른 상태 실측 = 하네스 fit-badge 들어감.
   */
  const compact = !roomy && picked !== null;

  return (
    /*
      `overflow-x-hidden` 명시 이유 = `SlotActivity`와 같다 — 한 축이 스크롤이면 CSS가 다른 축의
      `visible`을 `auto`로 강제한다(CSS Overflow 3). 이 장은 `SlotActivity` 밖에 있어(고르는
      순간 완주로 기록되는데 그 래퍼는 완주 시 활동을 지도로 **교체**한다) 스크롤 상자를 직접 두른다.
    */
    <div className={cn("h-full min-h-0 overflow-x-hidden overflow-y-auto", className)}>
      <ActivityBoard
        roomy={roomy}
        narrow={narrow}
        /* 이 장에는 단서 소리가 없다 — 도구 층이 통째로 빈다(부품이 다루는 정상 케이스).
           선반도 없다: 다섯 카드가 곧 "오늘 모은 낱말 다섯"이라 같은 것을 두 줄로 두지 않는다. */
        board={<>
        <section className={cn("flex shrink-0 flex-col", compact ? "gap-1.5" : "gap-2")}>
          {/*
            ⚠️ 다섯을 **한 줄로 눕힌다.** 세로가 이 페이지의 유일한 희소 자원이다
               (`flipbookDims.ts` — 페이지는 늘어나지 않는 정사각).
            🔴 **카드 문법이 보기 카드와 같아졌다**(편집장 결정 2-A · 2026-08-15 "4번째 장은
               카드 자체가 우리 기존모양이랑 다르네"). 종전엔 이 자리만 안여백 4px에 56px 그림을
               넣은 별도 마크업이라, 같은 물건이 장마다 다른 생김새로 섰다. 이 장에서 아이가
               하는 일도 **하나를 고르는 것**이라 행동과 모양이 일치한다.
            ⚠️ 그림 크기를 여기서 안 정한다 — 칸 폭이 곧 크기다(`WordCard` 주석). 그래서
               `appendixSizing.ts` ②("줄" 56px)는 이제 **선반 전용**이다.
            ⚠️ 좌우 안여백은 `ActivityBoard`가 준다 — 링(상자 밖 2px)이 양 끝에서 잘리던
               자리다(편집장 보고 2026-08-07 · 2026-08-14 "위에 보면 잘려있어").
          */}
          {/*
            🔴 **다섯은 어느 치수에서나 한 줄이다** — 좁은 페이지도 5열을 지킨다.
               3열 두 줄도 시도했으나(글자 잘림은 사라졌다) 좁은 폰에서 **세로를 27px 더 먹었다**
               (카드가 넓어지면 정사각이라 같이 높아진다). 잘림을 세로로 바꾼 셈이라 되돌렸다 —
               해법은 열 수가 아니라 **라벨이 마지막에 줄을 바꾸는 것**이었다(`WordCard` 라벨 주석).
            🔴 좁은 페이지는 틈만 접어 카드 폭을 넓힌다(편집장 지시 2026-08-15 · 컷 12·16·20).
          */}
          <ul className={cn("grid grid-cols-5", roomy ? "gap-2" : "gap-1")}>
            {rows.map((r) => (
              <li key={r.id} data-testid="today-word" className="min-w-0">
                {/* 좁은 폰은 고른 뒤 그림을 접는다 — 질문 패널이 들어올 세로가 없다(실측 넘침 14px).
                    갈아탈 길은 라벨로 남는다. */}
                <WordCard
                  wordId={r.id}
                  word={r.word}
                  showLabel
                  hideArt={narrow && picked !== null}
                  selected={r.id === pickedId}
                  onPress={() => pick(r.id)}
                  roomy={roomy}
                  narrow={narrow}
                  /* 🔴 격자 칸을 채운다(검수 경고 2026-08-16). 격자는 칸 높이를 맞추는데
                     (`align-items:stretch`) 카드는 제 높이만 써서, 줄바꿈된 카드와 아닌 카드의
                     **바닥선이 최대 12px 어긋났다**. 칸을 채우면 다섯 장이 한 줄로 정렬된다. */
                  className="h-full"
                  testId="pick-word"
                />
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
              /* 🔴 **`loading="lazy"`를 뺐다**(편집장 컷 지적 후속 · 2026-08-15 · BACKLOG 결정 ⒜).
                 책 페이지는 화면 밖에 변형으로 놓여 있어 lazy 이미지가 **넘겨서 도착할 때까지 안 뜬다** —
                 CDP 실측에서 `complete:false · naturalWidth:0`인 채로 빈 카드가 섰고, 안 불러왔으니
                 `onError`도 안 나서 대체 표시조차 안 걸렸다. 아이가 장을 펼친 순간 빈 카드를 본다.
                 비용 실측: 낱말 그림 장당 평균 **10.2KB**, 한 책이 쓰는 것은 **5장 ≈ 51KB**
                 (네 슬롯이 같은 다섯 장을 돌려 쓴다). 지연시켜 아낄 값이 아니다. */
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
            <p className={cn("leading-snug break-keep", roomy ? "text-base" : "text-sm")}>{(en ? talkQuestionForEn : talkQuestionFor)(prompt, authorName, picked)}</p>
          </div>
        </section>
      ) : (
        /* 고르기 전 안내도 같은 말풍선 언어 — 같은 flex-1 자리에서 가운데 선다(빈 바닥 방지). */
        <div className="flex min-h-0 flex-1 items-center">
          {/* 좁은 폰은 여백 한 치수 아래 — 라벨 두 줄 감김(+15px)과 합쳐 4px 넘치던 것 회수(실측 2026-08-07). */}
          <p className={cn("w-fit rounded-[12px] rounded-bl-[4px] bg-muted/40 px-3.5 text-sm text-muted-foreground", narrow ? "py-1.5" : "py-3")}>
            {en
              ? "Ask your child to pick one word. Something to do together will open up."
              : "낱말을 하나 골라 보라고 해 주세요. 고른 낱말로 같이 할 일이 열려요."}
          </p>
        </div>
      )}
        </>}
      />
    </div>
  );
}
