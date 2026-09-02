import { test } from "node:test";
import assert from "node:assert/strict";
import {
  generateShareToken,
  isWellFormedToken,
  assessShareEligibility,
  buildSharedStory,
} from "./shareLink.ts";

test("[F9] 토큰: 256비트 base64url, URL 안전 문자만", () => {
  const t = generateShareToken();
  assert.match(t, /^[A-Za-z0-9_-]+$/, "URL 안전 문자만");
  assert.ok(t.length >= 42 && t.length <= 44, `43자 근방이어야 함(실제 ${t.length})`);
  assert.ok(isWellFormedToken(t));
  // 서로 다른 두 토큰이 같으면 안 된다(엔트로피 소스 배선 확인)
  assert.notEqual(generateShareToken(), generateShareToken());
});

test("[F9] 토큰 형식 검증: 짧은/이상한 입력 거부", () => {
  assert.equal(isWellFormedToken(""), false);
  assert.equal(isWellFormedToken("abc"), false);
  assert.equal(isWellFormedToken(null), false);
  assert.equal(isWellFormedToken(123), false);
  assert.equal(isWellFormedToken("a".repeat(43) + "!"), false, "특수문자 거부");
  assert.equal(isWellFormedToken("../../etc/passwd"), false);
});

test("[F9] 발급 자격: 미결제 책은 402 — 페이월 우회 차단(감사 종료조건 #2)", () => {
  const r = assessShareEligibility({
    paymentStatus: "unpaid",
    status: "completed",
    pages: new Array(20).fill({}),
    expectedPageCount: 20,
  });
  assert.equal(r.ok, false);
  assert.equal((r as { httpStatus: number }).httpStatus, 402);
});

test("[F9] 발급 자격: 미완성·부분 페이지 거부 — 2페이지짜리 책이 영구 공개되는 레이스 차단", () => {
  assert.equal(
    assessShareEligibility({ paymentStatus: "paid", status: "in-progress", pages: [], expectedPageCount: 20 }).ok,
    false,
  );
  // 결제 직후 복구 전 동기화 레이스: paid + completed인데 pages가 무료 4장뿐
  const race = assessShareEligibility({
    paymentStatus: "paid",
    status: "completed",
    pages: new Array(4).fill({}),
    expectedPageCount: 20,
  });
  assert.equal(race.ok, false);
  assert.equal((race as { httpStatus: number }).httpStatus, 409);
});

const illustrated = (n: number, total = 20) =>
  Array.from({ length: total }, (_, i) => ({
    pageNumber: i + 1,
    content: "본문",
    imageUrl: i < n ? `https://cdn/p${i + 1}.webp` : null,
  }));

test("[F9] 발급 자격: 삽화 미완성 거부 — 완성 가드가 텍스트만 보므로 그림 0장도 completed가 된다", () => {
  // 결제 직후: 페이지 20개 전부 있는데 imageUrl은 아직 전부 null (백그라운드 생성 중)
  const noArt = assessShareEligibility({
    paymentStatus: "paid",
    status: "completed",
    pages: illustrated(0),
    expectedPageCount: 20,
  });
  assert.equal(noArt.ok, false, "삽화 0장 책이 공유되면 안 된다");
  assert.equal((noArt as { reason: string }).reason, "book illustrations incomplete");
  // 일부만 그려진 상태도 거부 — 남에게 보여주는 화면에 빈 페이지가 섞이면 자랑이 실패한다
  assert.equal(
    assessShareEligibility({
      paymentStatus: "paid", status: "completed", pages: illustrated(19), expectedPageCount: 20,
    }).ok,
    false,
  );
  // data: URL은 삽화로 치지 않는다(저장 안 된 임시값)
  const dataUrlOnly = illustrated(20).map((p) => ({ ...p, imageUrl: "data:image/png;base64,AAA" }));
  assert.equal(
    assessShareEligibility({
      paymentStatus: "paid", status: "completed", pages: dataUrlOnly, expectedPageCount: 20,
    }).ok,
    false,
  );
});

test("[F9] 발급 자격: 결제+완성+전체 페이지+전체 삽화면 통과", () => {
  assert.deepEqual(
    assessShareEligibility({
      paymentStatus: "paid",
      status: "completed",
      pages: illustrated(20),
      expectedPageCount: 20,
    }),
    { ok: true },
  );
});

const FULL_ROW = {
  id: "story-uuid",
  child_profile_id: "profile-uuid",
  payment_status: "paid",
  status: "completed",
  title: "임시 제목",
  final_title: "루비와 숲속 친구들",
  theme: "adventure",
  language: "ko",
  cover_image_url: "https://cdn.example.com/cover.webp",
  character_data: { name: "루비", authorName: "지우", description: "작은 여우" },
  messages: [{ role: "child", text: "아이가 말한 원문" }],
  answers: ["아이 답변"],
  story_bible: { visualAnchor: { description: "비밀" } },
  fact_pack: { secret: true },
  outline_20: [{ phase: "setup" }],
  pages: [
    { pageNumber: 2, content: "둘째 장", imagePrompt: "프롬프트 IP", imageUrl: "https://cdn/p2.webp" },
    { pageNumber: 1, content: "첫째 장", imagePrompt: "프롬프트 IP", imageUrl: "data:image/png;base64,AAA" },
  ],
};

/**
 * 🔴 **키를 하나 더할 때마다 이 목록을 손으로 고쳐야 한다** — 그게 이 테스트의 존재 이유다.
 *    화이트리스트가 «조용히» 넓어지는 것을 막는다.
 *
 * `language` 추가(2026-09-03 · ADR-0052): 공유 화면도 **책의 지면**을 그대로 그리는데
 * 그 값이 없어서 **영어 책을 공유하면 한국어 편지가 펼쳐졌다**(검수가 잡았다).
 * 나가도 되는가를 먼저 봤다 — 값은 `"ko"`/`"en"` 둘뿐이고 아이도 부모도 식별하지 않는다.
 */
test("[F9] 화이트리스트: 응답 최상위 키가 정확히 6개 — PII·영업기밀 0", () => {
  const out = buildSharedStory(FULL_ROW);
  assert.deepEqual(Object.keys(out).sort(), [
    "authorName",
    "coverImageUrl",
    "language",
    "pages",
    "theme",
    "title",
  ]);
  const json = JSON.stringify(out);
  for (const leak of ["아이가 말한 원문", "아이 답변", "비밀", "프롬프트 IP", "story-uuid", "profile-uuid"]) {
    assert.ok(!json.includes(leak), `응답에 "${leak}"가 샜다`);
  }
});

test("[F9] 화이트리스트: pages 원소 키가 정확히 3개 — imagePrompt 유출 차단", () => {
  const out = buildSharedStory(FULL_ROW);
  for (const p of out.pages) {
    assert.deepEqual(Object.keys(p).sort(), ["content", "imageUrl", "number"]);
  }
});

test("[F9] pages: 번호순 정렬 + data: URL은 null로", () => {
  const out = buildSharedStory(FULL_ROW);
  assert.deepEqual(out.pages.map((p) => p.number), [1, 2]);
  assert.equal(out.pages[0].imageUrl, null, "data: URL은 내보내지 않는다");
  assert.equal(out.pages[1].imageUrl, "https://cdn/p2.webp");
});

test("[F9] 제목: final_title 우선 (title만 쓰면 임시 제목이 공유된다)", () => {
  assert.equal(buildSharedStory(FULL_ROW).title, "루비와 숲속 친구들");
  assert.equal(buildSharedStory({ ...FULL_ROW, final_title: "" }).title, "임시 제목");
  assert.equal(buildSharedStory({ ...FULL_ROW, final_title: "", title: "" }).title, "나만의 동화책");
});

test("[F9] authorName은 의도적 포함(편집장 결정) — 없으면 null", () => {
  assert.equal(buildSharedStory(FULL_ROW).authorName, "지우");
  assert.equal(buildSharedStory({ ...FULL_ROW, character_data: {} }).authorName, null);
});
