import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { KAKAO_CHAT_URL, SUPPORT_EMAIL, supportMailtoUrl } from "./support.ts";
import { BUSINESS_INFO } from "./businessInfo.ts";

const src = (rel: string) => readFileSync(new URL(rel, import.meta.url), "utf8");

test("문의 주소는 사업자 정보 단일 소스를 따른다 (복제 금지)", () => {
  assert.equal(SUPPORT_EMAIL, BUSINESS_INFO.email);
  assert.ok(SUPPORT_EMAIL.includes("@"), "주소 형식이 아니다");
});

test("mailto URL: 제목·본문이 인코딩된다 (한글·줄바꿈이 파라미터를 깨지 않게)", () => {
  const url = supportMailtoUrl({ topic: "refund", accountEmail: "parent@example.com" });
  assert.ok(url.startsWith(`mailto:${SUPPORT_EMAIL}?`), "수신 주소가 앞에 와야 한다");
  // 원시 한글·줄바꿈·공백이 남아 있으면 메일 앱이 파라미터 경계를 잘못 읽는다.
  const query = url.slice(url.indexOf("?") + 1);
  for (const raw of ["\n", " ", "환불"]) {
    assert.ok(!query.includes(raw), `쿼리에 인코딩 안 된 "${JSON.stringify(raw)}"가 남았다`);
  }
  assert.ok(decodeURIComponent(query).includes("parent@example.com"), "가입 이메일이 본문에 안 담겼다");
});

test("mailto 본문: 주문을 찾는 데 필요한 것만 묻는다 — 아이 이름은 넣지 않는다", () => {
  const body = decodeURIComponent(supportMailtoUrl({ storyTitle: "루비와 숲속 친구들" }));
  assert.ok(body.includes("가입 이메일"), "주문 조회 키(가입 이메일)를 안 묻는다");
  assert.ok(body.includes("책 제목"), "주문 조회 키(책 제목)를 안 묻는다");
  assert.ok(body.includes("루비와 숲속 친구들"), "아는 값은 미리 채워야 왕복이 줄어든다");
  // 메일은 제3자를 거쳐 스레드로 보존된다 — 아동 개인정보를 실어 보낼 이유가 없다.
  for (const banned of ["아이 이름", "아이이름", "자녀 이름"]) {
    assert.ok(!body.includes(banned), `본문이 아동 개인정보("${banned}")를 요구한다`);
  }
});

test("빈 입력에도 본문 뼈대가 유지된다 (로그인 전 진입점)", () => {
  const body = decodeURIComponent(supportMailtoUrl());
  assert.ok(body.includes("가입 이메일"));
  assert.ok(body.includes("어떤 일이 있었나요"));
});

/**
 * 🔴 약관 제8조 ③은 "환불은 제12조의 문의처로 신청"이라고 **경로를 지정**한다.
 * 그 주소가 화면에서 클릭 불가면 소비자가 눈으로 옮겨 적어야 하고, 그건 권리 행사에
 * 마찰을 얹는 것이다. 텍스트로 되돌아가면 여기서 잡는다(2026-08-05).
 */
test("약관의 환불 신청 주소가 링크로 렌더된다", () => {
  const terms = src("../pages/Terms.tsx");
  assert.match(terms, /supportMailtoUrl\(\{\s*topic:\s*"refund"\s*\}\)/,
    "제8조 ③ 환불 신청 주소가 mailto 링크가 아니다");
  assert.match(terms, /환불은 아래 제12조의 문의처/, "환불 신청 경로 조항이 사라졌다");
});

test("문의 진입점이 실제로 배선돼 있다 — producer만 있고 consumer 0이면 실패", () => {
  const consumers = [
    ["푸터(사업자 정보 표)", "../components/Footer.tsx"],
    ["내 책장", "../pages/MyLibrary.tsx"],
    ["결제 확인 지연 화면", "../pages/PaymentSuccess.tsx"],
    ["약관", "../pages/Terms.tsx"],
  ] as const;
  for (const [name, rel] of consumers) {
    assert.match(src(rel), /supportMailtoUrl\(/, `${name}에 문의 진입점이 없다`);
  }
});

test("카카오톡 채팅 진입점: 단일 소스에서 파생되고 푸터에 배선돼 있다", () => {
  assert.equal(KAKAO_CHAT_URL, `${BUSINESS_INFO.kakaoChannelUrl}/chat`, "채널 주소 단일 소스에서 파생돼야 한다");
  assert.ok(KAKAO_CHAT_URL.startsWith("https://pf.kakao.com/"), "카카오 채널 도메인이 아니다");
  assert.match(src("../components/Footer.tsx"), /KAKAO_CHAT_URL/, "푸터에 카카오 문의 진입점이 없다");
});

/**
 * 내 책장은 **의도적으로 푸터가 없다**(빈 책장에서 세로 34%를 먹어 시선을 끌었다).
 * 문의 링크를 넣으면서 그 결정을 되돌리지 않았는지 잠근다 — 링크 한 줄은 되지만
 * 사업자 정보 블록이 돌아오면 안 된다.
 */
test("내 책장에 푸터가 되살아나지 않는다 (링크 한 줄까지만)", () => {
  const lib = src("../pages/MyLibrary.tsx");
  const code = lib.replace(/\{\/\*[\s\S]*?\*\/\}|\/\*[\s\S]*?\*\//g, ""); // 주석 제외
  assert.ok(!code.includes("<Footer"), "내 책장에 Footer가 돌아왔다 — 빈 책장 시선 문제가 재발한다");
});
