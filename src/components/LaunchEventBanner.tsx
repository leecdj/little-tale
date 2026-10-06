/**
 * LaunchEventBanner — 랜딩 맨 위 이벤트 띠. 누르면 인스타로 나간다.
 *
 * 문구·수명·주소의 단일 소스는 `src/lib/launchEvent.ts`다(날짜 경계 테스트도 거기 붙어 있다).
 * 이 파일은 **그리는 일만** 한다.
 *
 * 🔴 발표일(KST)이 되면 스스로 사라진다 — 사람이 내리는 것에 의존하지 않는다(그 파일 주석).
 * 🔴 모든 방문자에게 보인다(편집장 2026-10-06 수정 — 종전 안은 `src=ig*`만이었다).
 *    응모는 인스타에서만 받으므로 이 띠는 **사이트에서 인스타로 돌려보내는 문구**다.
 * ⚠️ 탭 높이 44px 이상 — 이 리포의 탭 타깃 규율(`TermsConsent.tsx:49-51`과 같은 처방: 글자
 *    크기는 그대로 두고 `min-h`+패딩으로 높이만 키운다).
 * ⚠️ 색은 토큰만 쓴다(하드코딩 hex 금지 — DESIGN.md). 히어로 배지와 같은 `peach/hero-ink` 짝을
 *    쓰는 이유는 첫 화면의 색 가족 안에 있어야 **광고 띠처럼 읽히지 않기** 때문이다.
 */
import { ExternalLink } from "lucide-react";
import {
  LAUNCH_EVENT_BANNER_COPY,
  LAUNCH_EVENT_BANNER_HREF,
  isLaunchEventBannerVisible,
} from "@/lib/launchEvent";

export const LaunchEventBanner = ({ now = new Date() }: { now?: Date }) => {
  // `now`가 주입 가능한 이유: 컴포넌트 테스트가 경계일을 재현해야 한다(기본값은 실시간).
  if (!isLaunchEventBannerVisible(now)) return null;

  return (
    <a
      href={LAUNCH_EVENT_BANNER_HREF}
      target="_blank"
      rel="noopener noreferrer"
      className="flex min-h-[44px] w-full items-center justify-center gap-2 bg-peach/25 px-4 py-2.5 text-center text-sm font-semibold text-hero-ink transition-colors hover:bg-peach/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50 break-keep"
    >
      <span>{LAUNCH_EVENT_BANNER_COPY}</span>
      {/* 새 탭으로 나간다는 신호 — 글자의 「→」와 중복이 아니라, 아이콘은 **외부 링크**를 말한다. */}
      <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
    </a>
  );
};
