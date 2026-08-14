/**
 * review_gate.ts — **push하기 전에 "이건 검수받았나"를 기계가 묻는다.**
 *
 * ## 왜 있나 (2026-08-14 · 편집장 지적)
 *
 * CLAUDE.md DoD에 **"비자명한 변경은 commit/merge 전 reviewer 통과"**가 이미 못박혀 있었다.
 * 그런데 한 세션에서 PR 6건을 내는 동안 reviewer를 **한 번도 안 돌렸다** — 결제 경로 −472줄,
 * 레이트리밋 축 전환 10곳, 공유 색 토큰 13곳, Edge 응답 규약 변경까지 전부.
 * 편집장이 "왜 계속 안 돌리냐"고 말하고 나서야 돌렸고, 그때 **진짜 결함이 나왔다**:
 * toss-webhook에 넣은 레이트리밋이 XFF 스푸핑으로 **결제 복구 채널을 침묵시킬 수 있었다**
 * (없던 공격면을 만든 변경 — PR#1203에서 되돌림).
 *
 * ## 진단 — 규칙이 없어서가 아니라 **트리거가 사람 판단에 걸려 있어서**
 *
 * 규칙은 문서와 메모리 양쪽에 있었다. 문제는 "비자명한가?"를 **내가 매번 판단**해야 했다는 것.
 * 판단은 세션이 길어지면 무너진다 — 항목이 연달아 이어지면 각 PR이 "방금 한 것의 연장"으로
 * 느껴져 새 검수 단위로 안 보인다. 그리고 typecheck·테스트·브라우저 증거가 쌓일수록
 * **"충분히 검증했다"는 자기 판정**이 서서 독립 검수를 건너뛴 것이 오히려 안 보인다.
 * (자가검증은 내가 세운 가설 안에서만 촘촘하다. reviewer가 잡는 건 정확히 그 바깥이다.)
 *
 * → 그래서 **문서를 더 쓰지 않는다.** 이미 있는 규칙이 안 걸렸는데 문장을 늘리면 같은 실패다.
 *   `branch_guard.ts`가 택한 길을 그대로 간다: **행동을 요구하지 말고, 산출물을 요구하고
 *   없으면 막는다.**
 *
 * ## 무엇을 막나
 *
 * push하려는 커밋들이 **blast-radius 경로**를 건드리는데 검수 트레일러가 없으면 막는다.
 * 판정은 **diff 줄 수가 아니라 경로**로 한다 — "이건 작으니까"라고 내가 우길 여지를 없앤다.
 *
 * ## 무엇을 안 막나
 *
 * 문서·이력·워크북만 바꾼 push는 통과한다. `branch_guard`의 교훈 그대로 —
 * **가드는 사고가 실제로 나는 자리에만 둔다.** 안 그러면 정상 작업이 막혀 `--no-verify`가
 * 습관이 되고, 그 순간 가드 전체가 죽는다.
 *
 * ## 정직한 한계
 *
 * 이 훅은 **자기신고를 검증하지 못한다** — reviewer를 안 돌리고 트레일러만 쓸 수도 있다.
 * 하지만 실제 실패 모드는 거짓말이 아니라 **망각**이었고, 망각에는 속도방지턱이 먹는다.
 * "안 돌리면 못 민다"가 되면 매 push마다 의식적 선택이 강제된다.
 */

/** blast-radius 규칙 — 경로 정규식과 "왜 위험한가" 한 줄. */
export interface RadiusRule {
  /** 이 정규식에 걸리면 검수 대상. */
  pattern: RegExp;
  /** 사람에게 보여줄 이유 — 왜 이 경로가 비자명인가. */
  why: string;
}

/**
 * 이 목록은 **이 리포에서 실제로 사고가 났거나 날 뻔한 자리**다. 추측으로 늘리지 않는다.
 * 늘릴 때는 사고 근거(DEV-LESSONS 항목·PR 번호)를 `why`에 같이 적는다.
 */
export const RADIUS_RULES: RadiusRule[] = [
  {
    pattern: /^supabase\/functions\//,
    why: "Edge 함수 — 배포가 따로라 코드만 고치면 운영 미반영(절대룰 #3). 응답 규약·레이트리밋 변경이 조용히 사고가 된다(PR#1200 → #1203 되돌림)",
  },
  {
    pattern: /^supabase\/migrations\//,
    why: "스키마 — 되돌리기가 비싸다",
  },
  {
    /**
     * ⚠️ **디렉토리 프리픽스로 잡지 않는다** (2026-08-14 reviewer [심각] — 초판이 그랬다가 미탐).
     *
     * 초판은 `^src/(lib|pages)/…`였는데, 실사용 인증 파일 대부분이 그 밖에 있었다:
     * `src/hooks/useAuth.ts`(7개 화면이 import) · `src/hooks/useOAuthReturn.ts` ·
     * `src/components/GoogleLoginButton.tsx` · `KakaoLoginButton.tsx` · `PaywallGate.tsx`.
     * 게이트가 막으려던 **바로 그 사고 유형**을 통째로 놓치고 있었다.
     *
     * → 위치가 아니라 **파일 이름**으로 잡는다. 인증·결제 코드는 어느 폴더로 옮겨도 이름을 지킨다.
     *
     * ⚠️ `auth`에 단어 경계를 준다 — 없으면 `authorLetter.ts`(편지 카피, 인증 무관)가 오탐된다.
     *    오탐은 "안전한 방향"이 아니다. 정상 작업이 막히면 `--no-verify`가 습관이 되고
     *    그 순간 게이트 전체가 죽는다.
     */
    pattern: /(?:^|\/)(?:[A-Za-z]*(?:PayStepGate|payStepGate|Payment|payment|Paywall|paywall|ClaimStory|claimStory|Checkout|checkout)[A-Za-z]*|use?Auth[A-Za-z]*|auth|authGuard|OAuth[A-Za-z]*|useOAuthReturn|Login|SignUp|signUp|KakaoLoginButton|GoogleLoginButton|socialAuthFlow|kakaoAccount|googleAccount|legalConsent)\.(ts|tsx)$/,
    why: "결제·인증 경로 — 뚫리면 돈이 걸리고, fail-open은 조용하다",
  },
  {
    pattern: /^src\/pages\/PreviewStory\.tsx$/,
    why: "결제 시트가 사는 화면 — 결제 상태 전이 커버리지가 0인 구간이다(BACKLOG)",
  },
  {
    pattern: /^(src\/index\.css|tailwind\.config\.ts)$/,
    why: "공유 디자인 토큰 — 한 줄이 전 화면을 바꾼다. 토큰이 두 역할을 겸하고 있으면 한쪽이 조용히 깨진다(PR#1194에서 5파일 13곳)",
  },
  {
    pattern: /(launchCriticalGuards|payStepGate|claimStory|socialAuthFlow|clientFunnelWiring|backlog_verify|branch_guard|review_gate)\.test\.ts$/,
    why: "가드 테스트 — 이걸 고치는 것은 **계약을 바꾸는 것**이다. 통과시키려고 약화시켰는지 사람이 봐야 한다",
  },
  {
    pattern: /^supabase\/config\.toml$/,
    why: "Edge 설정(verify_jwt 등) — 인증 경계가 여기서 바뀐다",
  },
];

export interface RadiusVerdict {
  required: boolean;
  /** 걸린 경로와 이유 — 사람에게 그대로 보여준다. */
  hits: Array<{ path: string; why: string }>;
}

/** 바뀐 경로들이 검수를 요구하는가. */
export function needsReview(changedPaths: string[]): RadiusVerdict {
  const hits: Array<{ path: string; why: string }> = [];
  const seen = new Set<string>();
  for (const p of changedPaths) {
    // 자동 백업은 소스가 아니다 — 확장자가 같아 모든 도구가 코드로 오해한다(DEV-LESSONS L5).
    if (p.includes("/_versions/")) continue;
    for (const rule of RADIUS_RULES) {
      if (!rule.pattern.test(p)) continue;
      const key = `${p}::${rule.why}`;
      if (seen.has(key)) continue;
      seen.add(key);
      hits.push({ path: p, why: rule.why });
      break; // 한 경로는 한 이유만 — 목록이 길어지면 안 읽는다
    }
  }
  return { required: hits.length > 0, hits };
}

export type TrailerKind = "reviewed" | "skipped" | null;

export interface TrailerVerdict {
  kind: TrailerKind;
  /** `Reviewed-by:`의 괄호 안 판정 또는 `Review-skip:`의 사유. */
  detail: string;
}

/**
 * 커밋 메시지들에서 검수 트레일러를 찾는다.
 *
 * ⚠️ **하나라도 있으면 통과**다 — push 단위로 본다. 커밋을 쪼개 올릴 때 매 커밋마다
 *    트레일러를 요구하면 정상 작업이 막혀 `--no-verify`가 습관이 된다.
 */
export function findReviewTrailer(commitMessages: string[]): TrailerVerdict {
  const joined = commitMessages.join("\n");
  const reviewed = joined.match(/^\s*Reviewed-by:\s*(.+)$/mi);
  if (reviewed) return { kind: "reviewed", detail: reviewed[1].trim() };
  const skipped = joined.match(/^\s*Review-skip:\s*(.+)$/mi);
  if (skipped) return { kind: "skipped", detail: skipped[1].trim() };
  return { kind: null, detail: "" };
}

/** 훅이 사람에게 출력할 안내문. 막을 때는 **따라 할 수 있는 절차**를 같이 낸다. */
export function blockMessage(verdict: RadiusVerdict): string {
  const lines = verdict.hits.slice(0, 6).map((h) => `    · ${h.path}\n      ${h.why}`);
  const more = verdict.hits.length > 6 ? `\n    … 외 ${verdict.hits.length - 6}건` : "";
  return [
    "⛔ push를 멈춘다 — 이 변경은 **검수 대상 경로**를 건드리는데 reviewer 판정이 없다.",
    "",
    ...lines,
    more,
    "",
    "  고침 — 둘 중 하나:",
    "",
    "  ① reviewer 에이전트를 1스폰하고, 판정을 마지막 커밋에 트레일러로 남긴다:",
    "       git commit --amend        (또는 빈 커밋 하나)",
    "       Reviewed-by: reviewer (PASS)",
    "       Reviewed-by: reviewer (FAIL → 3건 반영)",
    "",
    "  ② 정말 검수가 불필요하면 **이유를 기록에 남기고** 통과한다:",
    "       Review-skip: 오탈자 1자 수정 — 로직 무변경",
    "",
    "  ⚠️ `--no-verify`로 넘기지 말 것. 그건 이유가 안 남아서, 다음 사람이",
    "     '왜 안 받았나'를 영영 알 수 없다. ②가 그 자리를 대신한다.",
  ].join("\n");
}
