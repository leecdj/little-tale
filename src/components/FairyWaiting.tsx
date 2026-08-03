/**
 * 요정 대기 화면 — 동화책이 만들어지는 동안(첫 페이지 준비 전·나머지 생성 중) 뜨는 화면.
 *
 * ## 왜 별도 파일이 됐나 (2026-08-03)
 * PreviewStory 안에 인라인으로 있었다. 문구를 세트째 갈아 끼우며 비교해야 해서(`/lab`)
 * 밖으로 꺼냈다 — **비교할 수 없는 카피는 고칠 수 없다.** 렌더 결과는 이전과 동일하다
 * (`copySet` 기본값이 `current`).
 *
 * ## 문구가 흐르는 이유
 * 대기는 수십 초인데 예전 문구는 **한 문장이 끝까지 고정**이었다. 아이는 같은 줄을 서른 번
 * 읽는다. 세트를 고르면 아래 줄이 몇 초마다 바뀌며 요정의 작업을 중계한다 — 기다림 자체가
 * 볼거리가 된다. 근거·후보 전문은 `lib/fairyWaitingCopy.ts`.
 *
 * ⚠️ Lottie placeholder(CSS 애니). 화려한 bespoke 요정 비주얼은 §8.3 디자인 패스에서 교체 예정.
 */
import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BrandFace } from "@/components/ui/BrandFace";
import { GameGlyph } from "@/components/GameGlyph";
import {
  FAIRY_LINE_MS,
  fairyAnchor,
  fairyCopySet,
  fairyLineAt,
  type FairyCopySetId,
} from "@/lib/fairyWaitingCopy";

export type FairyWaitingProps = {
  childName?: string;
  phase: "foreground" | "background" | "error";
  onRetry?: () => void;
  /** 문구 세트. 기본 `current` = 라이브와 동일. 갈아 끼우는 곳은 `/lab` 하나뿐이다. */
  copySet?: FairyCopySetId;
};

export const FairyWaiting = ({ childName, phase, onRetry, copySet = "current" }: FairyWaitingProps) => {
  const who = childName?.trim() ? childName.trim() : "우리 아이";
  const set = fairyCopySet(copySet);
  const lines = phase === "background" ? set.background : set.foreground;

  /** 흐르는 줄의 인덱스. 줄이 하나뿐인 세트(현행)에서는 타이머를 아예 안 건다. */
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (lines.length < 2) return;
    const id = setInterval(() => setTick((t) => t + 1), FAIRY_LINE_MS);
    return () => clearInterval(id);
  }, [lines.length]);
  // 단계가 바뀌면(첫 장면 → 나머지) 줄도 처음부터 — 이어서 세면 진행이 안 보인다
  useEffect(() => setTick(0), [phase]);

  if (phase === "error") {
    return (
      <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
        {/* 생성 실패 = 고객이 가장 실망하는 순간이라 브랜드가 가장 필요한 자리.
            OS마다 다르게 렌더되는 😢(48px) 대신 토큰 글리프로 (DESIGN.md §9 이모지 전면 금지). */}
        <GameGlyph name="sparkle" className="h-12 w-12 opacity-50 saturate-0" />
        <p className="text-base font-semibold text-foreground">동화책을 만들지 못했어요</p>
        <p className="text-sm text-muted-foreground">잠시 후 다시 시도해주세요.</p>
        {/* 복구 버튼 — 없으면 이 화면이 막다른 골목(수동 새로고침만이 탈출구인데 부모는 모른다. 감사 P0-2①) */}
        {onRetry && (
          <Button size="sm" variant="outline" className="mt-1" onClick={onRetry}>
            <RefreshCw className="w-3.5 h-3.5 mr-1.5" aria-hidden />
            다시 만들기
          </Button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-4 py-24 text-center" aria-live="polite" role="status">
      {/* animate: 여긴 생성 대기 화면이라 얼굴도 숨쉬게 둔다(기본값은 고정 — BrandFace.tsx) */}
      <BrandFace size={56} animate />
      <div className="h-2 w-48 overflow-hidden rounded-full bg-muted/50">
        <div className="h-full w-full bg-gradient-to-r from-primary via-peach to-primary bg-[length:200%_100%] animate-shim" />
      </div>
      <p className="text-base font-semibold text-foreground break-keep animate-twinkle">
        {fairyAnchor(set, who)}
      </p>
      {/* key로 줄이 바뀔 때마다 재마운트 — 페이드가 매번 처음부터 돈다(같은 노드면 안 바뀐 것처럼 보인다) */}
      <p key={tick} className="text-sm text-muted-foreground break-keep animate-fade-in">
        {fairyLineAt(lines, tick)}
      </p>
    </div>
  );
};
