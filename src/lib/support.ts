/**
 * 문의(=환불 접수) 진입점의 단일 소스.
 *
 * ## 왜 필요한가 (2026-08-05)
 * 약관 제8조 ③은 **"환불은 제12조의 문의처로 신청하실 수 있습니다"** 라고 적어 뒀는데,
 * 앱에는 그 문의처로 가는 길이 없었다 — `mailto` 링크 0건이었고, 주소는 푸터
 * 사업자정보 표의 **텍스트 한 줄**뿐이라 눈으로 읽어 메일 앱에 직접 옮겨 적어야 했다.
 * 우리가 불편한 문제가 아니라 **소비자가 권리를 행사할 방법을 못 찾는** 문제다.
 *
 * ## 왜 제목·본문을 채우나
 * 환불 처리의 첫 단계는 "이 사람의 주문이 무엇인가"를 찾는 일이다. `payment_orders`는
 * `user_id`/`story_id`로 조회하므로, **가입 이메일과 책 제목**만 있으면 바로 찾는다.
 * 빈 메일로 오면 그걸 되묻는 왕복이 한 번 더 생기고, 그 왕복이 약관이 약속한
 * "사유 확인일부터 3영업일"을 잡아먹는다.
 *
 * 🔴 주소를 여기에 문자열로 박지 않는다 — `BUSINESS_INFO.email`이 사업자등록증·법정
 *    페이지와 함께 쓰는 단일 소스다. 두 벌이 되면 한쪽만 바뀐다.
 */
/* ⚠️ 상대경로 + `.ts` 확장자 — 이 모듈은 `node --test`가 직접 로드한다(`@/` 별칭은 Vite 전용). */
import { BUSINESS_INFO } from "./businessInfo.ts";

/** 문의 주소 — 약관 제12조 문의처와 **같은 값**이어야 한다(support.test.ts가 잠근다). */
export const SUPPORT_EMAIL = BUSINESS_INFO.email;

/**
 * 카카오톡 1:1 채팅 진입점. 채널 홈이 아니라 **채팅 딥링크**를 쓴다 — 문의를 누른
 * 사람의 목적은 대화지 채널 구경이 아니다. 모바일은 카카오톡 앱, PC는 QR 안내로
 * 이어지며 그 분기는 카카오가 처리한다(우리 쪽 분기 금지).
 */
export const KAKAO_CHAT_URL = `${BUSINESS_INFO.kakaoChannelUrl}/chat`;

export type SupportTopic = "refund" | "payment" | "general";

const SUBJECT: Record<SupportTopic, string> = {
  refund: "[리틀테일] 환불 문의",
  payment: "[리틀테일] 결제 문의",
  general: "[리틀테일] 문의",
};

/**
 * 메일 본문 뼈대. **우리가 물어야 할 것을 미리 적어 둔다** — 부모가 빈 화면 앞에서
 * 무엇을 써야 할지 고민하지 않게, 그리고 우리가 되묻지 않게.
 *
 * ⚠️ 아이 이름을 넣지 않는다. 메일은 제3자(메일 사업자)를 거치고 스레드로 보존되므로
 *    아동 개인정보를 실어 보낼 이유가 없다 — 주문 조회엔 **가입 이메일**이면 충분하다.
 */
function buildBody(accountEmail?: string | null, storyTitle?: string | null): string {
  const account = accountEmail?.trim() || "";
  const title = storyTitle?.trim() || "";
  return [
    "아래를 채워 보내 주시면 더 빨리 도와드릴 수 있어요.",
    "",
    `· 가입 이메일: ${account}`,
    `· 책 제목: ${title}`,
    "· 어떤 일이 있었나요:",
    "",
  ].join("\n");
}

/**
 * `mailto:` URL. 제목·본문은 반드시 인코딩한다 — 한글과 줄바꿈이 그대로 들어가면
 * 메일 앱이 파라미터 경계를 잘못 읽어 본문이 통째로 날아간다.
 */
export function supportMailtoUrl(input?: {
  topic?: SupportTopic;
  accountEmail?: string | null;
  storyTitle?: string | null;
}): string {
  const topic = input?.topic ?? "general";
  const subject = encodeURIComponent(SUBJECT[topic]);
  const body = encodeURIComponent(buildBody(input?.accountEmail, input?.storyTitle));
  return `mailto:${SUPPORT_EMAIL}?subject=${subject}&body=${body}`;
}
