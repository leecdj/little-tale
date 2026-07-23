/**
 * [게임화 · 성장 책] 무대 위 "내 책" 진행 오브젝트 — StoryFragments(헤더 조각바)의 후신.
 * 조각을 모을수록 책이 두꺼워지고 **표지 그림이 한 겹씩 그려진다**(해→언덕→길→나무). 진행바·숫자 없음.
 * Q10 인터스티셜에서 태어나는 `book` 글리프와 같은 벡터 화풍 — 처음부터 그 책이 만들어지는 게 보인다.
 *
 * 배치:
 *  - 모바일(<sm): 왼쪽 가장자리 **얇은 책등**(채팅 패딩 안, 저가림) → 장면 완성 순간만 오른쪽으로 **펼침**(bloom).
 *  - 데스크탑(sm+): 좌측 **gutter에 상주**하는 펼친 책 (콘텐츠 컬럼 바깥이라 가림 0).
 *  - 왼쪽 가장자리를 고정하고 오른쪽으로만 펼쳐, fly-to 슬롯([data-story-fragment])의 실측 좌표가
 *    펼침 여부와 무관하게 안정적이다(MascotReaction 좌표 조회 계약 보존).
 *
 * 표지 그림은 지금 토큰색 SVG 레이어(대역). 래스터 일러스트 자산이 확정되면 `.sb-panel` 안을 <img>로 교체.
 */
import { useEffect, useRef, useState } from "react";
import { m } from "motion/react";
import { cn } from "@/lib/utils";
import { completedFragments, coverLayerVisible, TOTAL_FRAGMENTS } from "@/lib/storyFragments";
import { bookCoverSrc } from "@/lib/bookCoverArt";

interface StoryBookProps {
  currentQuestion: number;
  /** 방금 완성한 장면(1~5) 또는 null(홀수 질문). 있으면 모바일 책이 펼쳐진다. */
  sceneComplete?: number | null;
  className?: string;
}

/** 표지 그림 레이어(토큰색 SVG) — completed가 이 번호 이상이면 그려진다. 래스터 자산으로 교체 지점. */
const CoverScene = ({ completed }: { completed: number }) => (
  <svg viewBox="0 0 40 40" preserveAspectRatio="xMidYMid slice" className="h-full w-full" aria-hidden>
    <rect x="0" y="0" width="40" height="40" fill="hsl(var(--paper, 40 60% 96%))" />
    {/* 1 해 */}
    <g className={cn("transition-opacity duration-500 motion-reduce:transition-none", coverLayerVisible(1, completed) ? "opacity-100" : "opacity-0")}>
      <circle cx="29" cy="12" r="5.4" fill="hsl(46 90% 66%)" />
      <circle cx="29" cy="12" r="5.4" fill="none" stroke="hsl(42 70% 52%)" strokeWidth="1" />
    </g>
    {/* 2 뒤 언덕 */}
    <path className={cn("transition-opacity duration-500 motion-reduce:transition-none", coverLayerVisible(2, completed) ? "opacity-100" : "opacity-0")} d="M-2 40 Q13 22 42 30 V42 H-2 Z" fill="hsl(150 44% 74%)" />
    {/* 3 앞 언덕 + 길 */}
    <g className={cn("transition-opacity duration-500 motion-reduce:transition-none", coverLayerVisible(3, completed) ? "opacity-100" : "opacity-0")}>
      <path d="M-2 40 Q17 30 42 37 V42 H-2 Z" fill="hsl(150 42% 58%)" />
      <path d="M6 40 Q15 33 24 40" fill="none" stroke="hsl(40 55% 82%)" strokeWidth="2.4" strokeLinecap="round" />
    </g>
    {/* 4 나무 */}
    <g className={cn("transition-opacity duration-500 motion-reduce:transition-none", coverLayerVisible(4, completed) ? "opacity-100" : "opacity-0")}>
      <rect x="9" y="24" width="2.4" height="8" rx="1" fill="hsl(24 46% 40%)" />
      <circle cx="10.2" cy="22" r="5" fill="hsl(150 46% 46%)" />
    </g>
    {/* 5 별 (피날레 직전) */}
    <path className={cn("transition-opacity duration-500 motion-reduce:transition-none", coverLayerVisible(5, completed) ? "opacity-100" : "opacity-0")} d="M31 27l1 3.2 3.3.2-2.6 2 .9 3.2-2.6-1.9-2.6 1.9.9-3.2-2.6-2 3.3-.2z" fill="hsl(46 92% 62%)" />
  </svg>
);

export const StoryBook = ({ currentQuestion, sceneComplete, className }: StoryBookProps) => {
  const completed = completedFragments(currentQuestion); // 대화 구간 0~4
  const bloom = sceneComplete != null;
  const coverSrc = bookCoverSrc(completed);

  // 표지 래스터 로드 실패 시 SVG CoverScene로 폴백(안 깨짐 — choiceCardArt 원칙).
  // ⚠️ coverSrc가 바뀌면(조각 증가로 다음 표지) 실패 플래그를 리셋 — 안 그러면 한 장이 한 번
  //    실패했을 때 이후 멀쩡한 표지까지 세션 내내 폴백으로 남는다(StoryBook은 세션 중 안 언마운트).
  const [coverFailed, setCoverFailed] = useState(false);
  useEffect(() => {
    setCoverFailed(false);
  }, [coverSrc]);

  // 조각이 새로 꽂히면(완성 수 증가) 책이 통통 튀어 '받는다'.
  const [pop, setPop] = useState(false);
  const prev = useRef(completed);
  useEffect(() => {
    if (completed > prev.current) {
      setPop(true);
      const t = setTimeout(() => setPop(false), 560);
      prev.current = completed;
      return () => clearTimeout(t);
    }
    prev.current = completed;
  }, [completed]);

  return (
    <div
      className={cn(
        "pointer-events-none absolute z-20 select-none",
        // 모바일: 좌하단 코너(입력영역 위) · 데스크탑: 좌측 gutter
        "left-0 bottom-[92px] sm:left-4 lg:left-8 sm:bottom-6",
        className,
      )}
      aria-hidden
    >
      {/* 접근성: 책은 장식(aria-hidden) — 진행은 sr-only로 별도 노출 */}
      <span className="sr-only" aria-live="polite">
        이야기 조각 {completed}/{TOTAL_FRAGMENTS}
      </span>

      {/* clip: 모바일 rest=책등(18px) → bloom(62px), 데스크탑=항상 펼침(64px). 왼쪽 고정, 오른쪽으로만 확장. */}
      <div
        className={cn(
          "overflow-hidden rounded-[4px_12px_12px_4px] p-[5px]",
          "bg-[hsl(var(--halo,0_0%_100%)/0.45)] shadow-[0_6px_15px_hsl(var(--ink,28_32%_20%)/0.2)] backdrop-blur-[6px]",
          "transition-[width] duration-300 ease-out motion-reduce:transition-none",
          // 모바일: rest=책등(24px) ↔ bloom(64px). 데스크탑(sm+): 항상 펼침(68px, 좌측 gutter).
          bloom ? "w-16" : "w-6",
          "sm:w-[68px]",
        )}
      >
        <m.div
          animate={pop ? { scale: [1, 1.13, 1] } : { scale: 1 }}
          transition={{ duration: 0.55, ease: [0.34, 1.5, 0.5, 1] }}
          className="relative h-[70px] w-14 origin-bottom [transform:rotate(-3deg)]"
        >
          {/* 페이지 블록(두께) — completed로 두꺼워짐 */}
          <div
            className="absolute -right-0.5 top-[5px] bottom-[5px] rounded-r-[3px] shadow-[1px_1px_3px_hsl(var(--ink,28_32%_20%)/0.22)] transition-[width] duration-500 motion-reduce:transition-none"
            style={{
              width: `${3 + completed * 2.6}px`,
              background: "repeating-linear-gradient(hsl(42 45% 97%) 0 2px, hsl(38 20% 84%) 2px 3px)",
            }}
          />
          {/* 하드커버 표지 */}
          <div className="absolute inset-0 flex flex-col gap-[3px] rounded-[3px_8px_8px_3px] border-[1.5px] border-[hsl(var(--gold,42_66%_54%)/0.9)] bg-[linear-gradient(150deg,hsl(var(--hardcover-hi,12_54%_50%)),hsl(var(--hardcover,8_46%_40%)))] p-[5px_5px_5px_10px] shadow-[inset_0_0_0_2.5px_hsl(var(--gold,42_66%_54%)/0.3),0_3px_8px_hsl(var(--ink,28_32%_20%)/0.3)]">
            {/* 책등 그늘 */}
            <span className="absolute left-[3px] top-1 bottom-1 w-[3px] rounded-[2px] bg-[hsl(var(--hardcover,8_46%_40%)/0.7)]" />
            {/* 표지 그림 패널(.sb-panel): 래스터 표지(book-cover-{n}.webp) 우선, 로드 실패 시 SVG CoverScene 폴백.
                completed 0(빈 표지)이면 coverSrc=null → 종이색 패널만(빈 첫 페이지). */}
            <div className="sb-panel relative flex-1 overflow-hidden rounded-[2px_3px_3px_2px] border border-[hsl(var(--gold,42_66%_54%)/0.55)] bg-[hsl(var(--paper,40_60%_96%))]">
              {coverSrc && !coverFailed ? (
                <img
                  src={coverSrc}
                  alt=""
                  className="h-full w-full object-cover"
                  onError={() => setCoverFailed(true)}
                />
              ) : (
                coverSrc && <CoverScene completed={completed} />
              )}
            </div>
            {/* 제목 줄(추상) */}
            <div className="flex flex-col gap-[2px] px-[1px]">
              <i className="h-[2px] rounded-[2px] bg-[hsl(var(--gold,42_66%_54%)/0.75)]" />
              <i className="h-[2px] w-2/3 rounded-[2px] bg-[hsl(var(--gold,42_66%_54%)/0.75)]" />
            </div>
          </div>

          {/* 책등 눈금 = fly-to 슬롯([data-story-fragment]). 왼쪽 고정(펼침 무관하게 실측 안정).
              MascotReaction이 fragmentTargetIndex(sceneIndex)로 이 슬롯을 찾아 조각을 '박는다'. */}
          <div className="absolute left-[2px] top-2 z-10 flex flex-col gap-[3px]">
            {Array.from({ length: TOTAL_FRAGMENTS }, (_, i) => (
              <span
                key={i}
                data-story-fragment={i}
                className={cn(
                  "block h-[3px] w-2 rounded-[2px] transition-colors duration-300 motion-reduce:transition-none",
                  i < completed ? "bg-[hsl(var(--gold,42_66%_54%))]" : "bg-[hsl(var(--muted,25_12%_46%)/0.3)]",
                )}
              />
            ))}
          </div>
        </m.div>
      </div>
    </div>
  );
};
