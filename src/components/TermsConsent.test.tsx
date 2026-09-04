/**
 * TermsConsent.RefundNotice — [Q3 페이월 Fix round 1 · Finding 2] OFF 문구 동결 핀
 * → [점화 Phase 1 Task 2 후속 — Fix round 1, 2026-09-04 검수 지적] 화면별(variant) 렌더
 * 검증으로 확장.
 *
 * 왜 필요한가: 결제대행사 가맹 심사가 지금 라이브 사이트를 대상으로 진행 중이다. 플래그가
 * 미설정(OFF)인 동안 이 문구가 조용히 바뀌면 심사 중인 화면이 검증 없이 달라진다.
 * 이 세션이 손으로 한 번 대조한 것(임시 파일, 이미 삭제됨)은 `npm test`에 남지 않으므로
 * 여기 리터럴로 얼려 회귀를 CI가 잡게 한다.
 *
 * 🔴 [Fix round 1 — 검수 지적] `RefundNotice`는 `CheckoutSheet`(레거시·챗 페이월 공유
 * 화면)와 `ChatPaywall`(챗 페이월 전용)이 함께 쓰는데, 종전엔 플래그 하나로만 갈려
 * 플래그 ON 시 **레거시 결제 화면에도** "결제 즉시 다음 이야기가 열리므로 단순 변심
 * 환불은 제한돼요"가 떴다 — 그 화면엔 "다음 이야기"가 없다(책이 이미 완성돼 있다).
 * 이 문단은 전상법 17조 6항 요건 ①(명확한 표시)·②(실제로 제공한 시험 사용)를 담당하는
 * 법정 고지라, 결제 버튼 바로 옆에서 잘못된 시험 사용을 말하는 것이 이 결함의 가장
 * 비싼 배치다. 아래 테스트가 `variant`별로 렌더 결과를 직접 확인한다 — 소스에 두 문장이
 * "존재"하는지가 아니라 **어느 화면에 어느 문장이 실제로 그려지는지**를 본다(raw 소스
 * 스캔으로는 두 문장이 파일 어딘가에 항상 같이 있어 이 결함을 못 잡는다 —
 * `paywallCopy.test.ts`의 관련 주석 참조).
 *
 * 🔓 얼림 해제 조건: `VITE_CHAT_PAYWALL_Q3`를 켜는 커밋 — 그 커밋에서 라이브 문구 자체가
 * ON 버전으로 바뀌므로, 그때 이 테스트가 무엇을 고정할지(OFF 유지 여부)도 함께 재검토한다.
 *
 * 🔴 [Task 5, 2026-09-04 — 점화 리허설 F1 반영, 위 "해제 조건" 정정] 위 문단은 **틀렸다** —
 * 점화는 커밋 없이 Vercel 환경변수 + Edge 시크릿 전환만으로 일어난다(체크리스트 그룹 4).
 * "켜는 커밋"은 영원히 안 생기므로 저 트리거는 발화하지 않는다. 그 사이 65번째 줄 테스트
 * ("플래그 OFF면 variant=\"chatPaywall\"이어도 레거시 문구다")는 `vi.stubEnv` 없이
 * **ambient 빌드 env를 그대로 물려받고 있었다** — 실측: 로컬 `.env`에
 * `VITE_CHAT_PAYWALL_Q3=on`을 넣고 돌리면(점화 리허설이 실제로 한 상태) 이 테스트가 ON
 * 렌더를 받고도 자기 이름("OFF면…")과 반대로 실패했다. 점화 후 CI env가 계속
 * 미설정(OFF)으로 남는 한 아무도 못 알아채고, 로컬에서 플래그를 켠 사람만 "내 환경이
 * 이상한가?"로 오독한다.
 *
 * → **처방(옵션 1 — 명시적 스텁)을 택한다.** 65번째 줄 테스트가 `vi.stubEnv(..., undefined)`
 * 로 플래그를 **직접** 끈다(스텁을 지우면 실제 프로덕션의 "변수 자체가 없다"는 상태와
 * 같아진다 — 문자열 "off"보다 정확하다). 옵션 2(ON 짝 추가)는 이 파일에 이미 59번째 줄에
 * ON을 직접 스텁하는 대조 테스트가 있어 중복이고, 옵션 3(해제 트리거를 다른 것으로 교체)은
 * 이 테스트의 주장이 애초에 "지금이 점화 전이냐 후냐와 무관하게 항상 참"이어야 하는
 * 안전장치라 애초에 만기 자체가 필요 없다 — "해제 조건"이라는 틀 자체가 오적용이었다.
 * 명시적 스텁 뒤로는 이 describe 블록에 더 이상 해제 조건이 없다 — ON·OFF 두 방향 다
 * 각자 스텁으로 고정돼 있어 점화가 와도 재검토할 것이 없다.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { RefundNotice } from "./TermsConsent";

const LEGACY_SENTENCE =
  "책이 잘못 만들어지면 전액 환불해 드려요. 결제하면 전체가 바로 열려 그 외에는 환불이 제한되니, 무료 미리보기로 먼저 확인해 주세요.";
const CHAT_PAYWALL_SENTENCE =
  "그림이 빠지는 등 책이 잘못 만들어지면 전액 환불해 드려요. 결제 즉시 다음 이야기가 열리므로 단순 변심 환불은 제한돼요. 결제 전 무료 대화로 먼저 확인해 주세요.";

beforeEach(() => vi.unstubAllEnvs());
afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("RefundNotice — OFF 문구 동결", () => {
  it("플래그 미설정(OFF), variant 안 줌(기본값 legacy) 시 오늘 라이브 문구와 바이트 단위로 같다", () => {
    const { container } = render(<RefundNotice />);
    expect(container.textContent).toBe(LEGACY_SENTENCE);
  });
});

/**
 * [Fix round 1 — 검수 지적] **핵심 회귀 가드.** `CheckoutSheet`(variant="legacy",
 * `PreviewStory`가 여는 화면)는 플래그가 켜져도 이 문장을 유지해야 한다 — 그 화면은
 * 결제 시점에 책이 이미 완성돼 있어 "다음 이야기"가 존재하지 않는다.
 */
describe("RefundNotice — variant별 분기 (Fix round 1)", () => {
  it("플래그 ON이어도 variant=\"legacy\"는 오늘 문구 그대로다", () => {
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    const { container } = render(<RefundNotice variant="legacy" />);
    expect(container.textContent).toBe(LEGACY_SENTENCE);
  });

  it("플래그 ON + variant=\"chatPaywall\"이면 새 모델 문구로 바뀐다", () => {
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    const { container } = render(<RefundNotice variant="chatPaywall" />);
    expect(container.textContent).toBe(CHAT_PAYWALL_SENTENCE);
  });

  it("플래그 OFF면 variant=\"chatPaywall\"이어도 레거시 문구다 (안전한 기본값)", () => {
    // [Task 5] ambient 빌드 env에 기대지 않는다 — 실제 프로덕션의 "미설정" 상태와 같도록
    // undefined로 스텁해 명시적으로 끈다(파일 상단 주석 참조).
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", undefined);
    const { container } = render(<RefundNotice variant="chatPaywall" />);
    expect(container.textContent).toBe(LEGACY_SENTENCE);
  });
});

/**
 * [Fix round 1 — 검수 지적] 전상법 17조 6항 3요소(① 회사 귀책 전액 환불 ② 제공 개시 후
 * 환불 제한 ③ 시험 사용 안내)를 **렌더된 텍스트**에서 화면별로 확인한다. 종전
 * `paywallCopy.test.ts`의 raw 소스 스캔은 두 화면의 문장이 한 파일에 공존해 이 구분을
 * 못 쟀다 — 그 테스트는 이제 화면과 무관한 축(만족 보장 금지어)만 본다.
 */
describe("RefundNotice — 전상법 17조 6항 3요소 (화면별 렌더 확인)", () => {
  it("레거시(오늘 문구): 귀책 전액환불·제공개시후 제한·무료 미리보기 안내가 모두 렌더된다", () => {
    const { container } = render(<RefundNotice variant="legacy" />);
    const text = container.textContent ?? "";
    expect(text).toMatch(/전액 환불/);
    expect(text).toMatch(/환불이 제한/);
    expect(text).toMatch(/무료 미리보기/);
  });

  it("챗 페이월(ON 문구): 귀책 전액환불·제공개시후 제한·무료 대화(시험 사용) 안내가 모두 렌더된다", () => {
    vi.stubEnv("VITE_CHAT_PAYWALL_Q3", "on");
    const { container } = render(<RefundNotice variant="chatPaywall" />);
    const text = container.textContent ?? "";
    expect(text).toMatch(/전액 환불/);
    expect(text).toMatch(/단순 변심 환불은 제한/);
    expect(text).toMatch(/무료 대화/);
  });
});
