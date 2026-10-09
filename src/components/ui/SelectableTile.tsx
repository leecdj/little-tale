import * as React from "react";
import { cn } from "@/lib/utils";
import { PRIMARY } from "@/components/ui/button";

interface SelectableTileProps {
  selected: boolean;
  onClick: () => void;
  label?: string;
  emoji?: string;
  /** 배경 이미지 타일 변형(테마 선택) — 정사각 크롭 + 하단 스크림 위 라벨. emoji/icon 대신 사용. */
  imageSrc?: string;
  icon?: React.ReactNode;
  layout?: "grid" | "chip";
  children?: React.ReactNode;
  disabled?: boolean;
  className?: string;
  /**
   * 라벨 글자에만 얹는 클래스 — `className`은 **버튼**에 붙어서 글자 크기를 못 바꾼다
   * (라벨은 자식 span이고 제 `text-sm`을 갖는다). 색 칩처럼 한 곳만 글자를 줄여야 할 때 쓴다.
   * 생략하면 기존 렌더 그대로 — 안 넘긴 호출부는 한 픽셀도 안 바뀐다.
   */
  labelClassName?: string;
  /**
   * 고른 칸을 무엇으로 칠할지. 기본 `"wash"` = 지금까지의 연한 그라데이션 + 코랄 링.
   * `"brand"`는 상단바 CTA와 같은 코랄 면 — **언어 칩 전용**이다(아래 `BRAND_SELECTED` 주석).
   * 안 넘긴 호출부는 한 픽셀도 안 바뀐다.
   */
  selectedTone?: "wash" | "brand" | "ring";
  style?: React.CSSProperties;
}

const SELECTED =
  "bg-gradient-to-r from-peach/20 via-lilac/15 to-primary/10 shadow-md ring-2 ring-primary/30 border-primary/20";
const UNSELECTED = "bg-card border-border/60 hover:bg-muted/30";
/**
 * `selectedTone="brand"` — 고른 칸을 **상단바 CTA와 같은 면**으로 칠한다(편집장 결정 2026-09-20).
 *
 * 🔴 면은 `button.tsx`의 `PRIMARY`를 **import 한다.** 그 파일이 "면이 필요하면 손으로 칠하지
 *    말고 이걸 가져다 쓰라"고 못 박아 뒀다 — 복제하면 다음 통일에서 이 자리만 빠진다.
 * ⚠️ `shadow-sm`으로 글로우를 **낮춘다**(상단바 `NAV_CTA`와 같은 이유·같은 방법).
 *    PRIMARY 기본 그림자 `0 6px 16px`는 랜딩 한복판 큰 버튼용이라, 40px 칩에 그대로
 *    붙으면 칩이 카드 위에 떠 보인다. `cn`이 twMerge라 **뒤에 온 shadow가 이긴다.**
 * ⚠️ 글자 굵기는 **안 건드린다.** PRIMARY의 `font-extrabold`는 버튼에 붙지만 라벨은 제
 *    `font-medium`을 가진 자식 span이라 그대로다 — 의도한 것이다. 선택할 때 굵기가 바뀌면
 *    글자 폭이 변해 칩이 움찔한다(요청은 «색»이었다).
 */
const BRAND_SELECTED = "border-transparent shadow-sm";
/**
 * `selectedTone="ring"` — [2026-10-09 편집장 «외모 하이라이트가 색상 하이라이트보다 이상하게 옅다»] 연한 «wash»(/30 링)는
 * 밤 테마에서 거의 안 보였다. 바로 아래 색 동그라미(불투명 3px 링)와 **같은 세기**로 — 불투명 링 + 옅은 면.
 */
const RING_SELECTED = "ring-[3px] ring-primary border-primary/50 bg-primary/10 shadow-md";
// 이미지 타일: /30 링은 사진 위에서 안 보여서 불투명 링으로 강조.
const IMAGE_SELECTED = "shadow-md ring-2 ring-primary border-primary/40";
const IMAGE_UNSELECTED = "border-border/60 hover:brightness-105";

/** 공유 선택 타일 — 종류·시그니처·색·테마·언어·레벨 통일. children 있으면 리치 콘텐츠(레벨). */
export const SelectableTile = ({
  selected,
  onClick,
  label,
  emoji,
  imageSrc,
  icon,
  layout = "grid",
  children,
  disabled,
  className,
  labelClassName,
  selectedTone = "wash",
  style,
}: SelectableTileProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    style={style}
    className={cn(
      "relative border rounded-xl transition-all duration-150 active:scale-[0.97] touch-target animate-pop text-foreground",
      children
        ? "p-4 text-left"
        : imageSrc
        ? "aspect-square overflow-hidden p-0"
        : layout === "grid"
        ? "flex flex-col items-center justify-center gap-0.5 p-2.5 text-center"
        : "flex flex-row items-center gap-2 px-3 py-2 text-left",
      selected
        ? imageSrc
          ? IMAGE_SELECTED
          : selectedTone === "brand"
          ? [PRIMARY, BRAND_SELECTED]
          : selectedTone === "ring"
          ? RING_SELECTED
          : SELECTED
        : imageSrc
        ? IMAGE_UNSELECTED
        : UNSELECTED,
      disabled && "opacity-50 cursor-not-allowed",
      className,
    )}
  >
    {children ??
      (imageSrc ? (
        <>
          <img
            src={imageSrc}
            alt=""
            aria-hidden="true"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
          {label && (
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/55 to-transparent pt-5 pb-1.5 text-center text-sm sm:text-base font-bold text-white [text-shadow:0_1px_3px_rgba(0,0,0,0.45)]">
              {label}
            </span>
          )}
        </>
      ) : (
        <>
          {emoji && <span className="text-2xl sm:text-3xl">{emoji}</span>}
          {icon}
          {label && (
            <span
              className={cn(
                /* 🔴 **10px → 12px, /70 → 불투명 [2026-08-23].** 아이가 제품에서 가장 먼저
                   만지는 화면(주인공 종류 10칸 · 시그니처 아이템 10칸)의 라벨이 10px에
                   `foreground/70`이었다 — 4~8세가 읽어야 하는 글자다.
                   ⚠️ 폰에서 못 키웠던 진짜 이유는 **열 수가 아니라 `aspect-square`**다.
                   390px에서 칸 폭이 57px인데 정사각이라 높이도 57로 묶이고, 안쪽
                   37px에 글리프 28px가 들어가면 라벨 자리가 7px밖에 안 남았다.
                   그래서 호출부에서 폰만 정사각을 풀었다(`sm:aspect-square`) — 5열은 그대로다.
                   5열은 편집장 결정이다(2026-08-14): 10÷5=2줄로 줄 수가 고정되고
                   종류·시그니처·색 세 그리드의 세로선이 맞는다. 그걸 건드리지 않는다. */
                layout === "grid"
                  ? "text-xs font-medium text-foreground leading-tight"
                  : "text-sm font-medium",
                labelClassName,
              )}
            >
              {label}
            </span>
          )}
        </>
      ))}
  </button>
);
