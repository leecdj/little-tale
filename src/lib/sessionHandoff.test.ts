import { test } from "node:test";
import assert from "node:assert/strict";
import {
  stripDataUrlPreviews,
  stripVisualAnchorDataUrl,
  writeStoryHandoff,
} from "./sessionHandoff.ts";
import * as handoffExports from "./sessionHandoff.ts";

// [세션 quota 수정] 제목 클릭 핸들러의 sessionStorage 쓰기가 QuotaExceededError로 throw하면
// navigate가 실행되지 않아 미리보기 페이지 이동이 통째로 막힌다(2026-07-08 진단).
// writeStoryHandoff는 어떤 경우에도 throw하지 않고, 용량 초과 시 무거운 필드를
// (표지 폴백 → 시각앵커 dataURL 순으로) 단계적으로 떨어뜨리며 이동을 보장한다.

/** 브라우저 sessionStorage처럼 (key+value) 문자 수 예산을 강제하는 가짜 스토리지 */
class FakeStorage {
  private map = new Map<string, string>();
  private budget: number;
  constructor(budget: number) {
    this.budget = budget;
  }
  get used(): number {
    let sum = 0;
    for (const [k, v] of this.map) sum += k.length + v.length;
    return sum;
  }
  setItem(key: string, value: string): void {
    const existing = this.map.get(key);
    // 리뷰 수정: falsy 체크는 빈 문자열 값에서 해제 공간을 과소계상 — undefined 비교로
    const freed = existing === undefined ? 0 : key.length + existing.length;
    const next = this.used - freed + key.length + value.length;
    if (next > this.budget) throw new Error("QuotaExceededError");
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  has(key: string): boolean {
    return this.map.has(key);
  }
}

const BIG_DATA_URL = `data:image/png;base64,${"A".repeat(2_000)}`;
const HTTPS_URL = "https://example.supabase.co/storage/v1/object/public/story-images/u/s/preview-cover.webp";

const baseFixture = { finalTitle: "루나의 모험", theme: "magic" };
const messagesFixture = [
  { text: "안녕!", isAI: true },
  { text: "티저 완성", isAI: true, previewImageUrl: BIG_DATA_URL },
  { text: "URL 티저", isAI: true, previewImageUrl: HTTPS_URL },
];
const creationFixture = (extra: Record<string, unknown> = {}) => ({
  messages: messagesFixture,
  answers: [{ question: "q", answer: "a" }],
  ...extra,
});

test("stripDataUrlPreviews: dataURL만 제거, https·다른 필드·원본 보존", () => {
  const out = stripDataUrlPreviews(messagesFixture);
  assert.equal(out[0].previewImageUrl, undefined);
  assert.equal(out[1].previewImageUrl, undefined);
  assert.equal(out[2].previewImageUrl, HTTPS_URL);
  assert.equal(out[1].text, "티저 완성");
  // 원본 비변형(불변성)
  assert.equal(messagesFixture[1].previewImageUrl, BIG_DATA_URL);
});

test("stripVisualAnchorDataUrl: visualAnchor.selectedImageUrl이 dataURL일 때만 제거", () => {
  const bible = { visualAnchor: { selectedImageUrl: BIG_DATA_URL, appearance: "red beret" } };
  const out = stripVisualAnchorDataUrl(bible) as typeof bible;
  assert.equal(out.visualAnchor.selectedImageUrl, undefined);
  assert.equal(out.visualAnchor.appearance, "red beret");
  assert.equal(bible.visualAnchor.selectedImageUrl, BIG_DATA_URL); // 원본 보존

  const httpsBible = { visualAnchor: { selectedImageUrl: HTTPS_URL } };
  assert.equal((stripVisualAnchorDataUrl(httpsBible) as typeof httpsBible).visualAnchor.selectedImageUrl, HTTPS_URL);

  // 비객체·anchor 없음도 안전
  assert.equal(stripVisualAnchorDataUrl(null), null);
  assert.deepEqual(stripVisualAnchorDataUrl({ a: 1 }), { a: 1 });
});

test("여유 예산: base+creation 전부 기록, dropped 없음", () => {
  const storage = new FakeStorage(1_000_000);
  const r = writeStoryHandoff(storage, baseFixture, creationFixture());
  assert.equal(r.wroteBase, true);
  assert.equal(r.wroteCreation, true);
  assert.deepEqual(r.dropped, []);
  const stored = JSON.parse(storage.getItem("storyCreationData")!);
  assert.equal(stored.messages[1].previewImageUrl, BIG_DATA_URL); // 여유 있으면 그대로(현행 유지)
});

test("1단계 축소: messages의 dataURL 티저 제거로 기록 성공", () => {
  // 표지 폴백 키가 이미 예산 대부분을 차지 + dataURL 포함 creation은 초과, 제거하면 안착
  const storage = new FakeStorage(3_000);
  storage.setItem("previewCoverImageUrl", BIG_DATA_URL);
  const r = writeStoryHandoff(storage, baseFixture, creationFixture());
  assert.equal(r.wroteCreation, true);
  assert.deepEqual(r.dropped, ["storyCreationData.messages.previewImageUrl(dataURL)"]);
  assert.equal(storage.has("previewCoverImageUrl"), true); // 표지 폴백은 보존
  const stored = JSON.parse(storage.getItem("storyCreationData")!);
  assert.equal(stored.messages[1].previewImageUrl, undefined);
  assert.equal(stored.messages[2].previewImageUrl, HTTPS_URL);
});

test("2단계 축소: 표지 폴백(previewCoverImageUrl) 제거 후 기록 성공", () => {
  const storage = new FakeStorage(2_200);
  storage.setItem("previewCoverImageUrl", BIG_DATA_URL);
  const r = writeStoryHandoff(storage, baseFixture, creationFixture());
  assert.equal(r.wroteCreation, true);
  assert.ok(r.dropped.includes("previewCoverImageUrl"));
  assert.equal(storage.has("previewCoverImageUrl"), false);
});

test("3단계 축소(최후): visualAnchor dataURL 제거 — 캐릭터 일관성 앵커는 끝까지 지킨다", () => {
  const storage = new FakeStorage(1_500);
  const creation = creationFixture({
    visualAnchorBible: { visualAnchor: { selectedImageUrl: BIG_DATA_URL, appearance: "red beret" } },
  });
  const r = writeStoryHandoff(storage, baseFixture, creation);
  assert.equal(r.wroteCreation, true);
  assert.ok(r.dropped.includes("visualAnchorBible.selectedImageUrl(dataURL)"));
  const stored = JSON.parse(storage.getItem("storyCreationData")!);
  assert.equal(stored.visualAnchorBible.visualAnchor.selectedImageUrl, undefined);
  assert.equal(stored.visualAnchorBible.visualAnchor.appearance, "red beret"); // 외모 텍스트는 보존
});

test("전부 실패해도 throw하지 않는다 — base 우선 기록, creation은 drop", () => {
  const storage = new FakeStorage(120);
  const r = writeStoryHandoff(storage, baseFixture, creationFixture());
  assert.equal(r.wroteCreation, false);
  assert.ok(r.dropped.includes("storyCreationData"));
  // base(텍스트 생성 필수 바디)가 예산 내면 기록됐어야 함
  assert.equal(r.wroteBase, storage.has("storyGenRequestBase"));
});

test("base마저 초과: 표지 폴백 비우고 재시도, 그래도 실패면 dropped에 표기 — 여전히 throw 없음", () => {
  const storage = new FakeStorage(2_100);
  storage.setItem("previewCoverImageUrl", BIG_DATA_URL); // 예산 거의 소진
  const bigBase = { ...baseFixture, outline20: "B".repeat(3_000) };
  const r = writeStoryHandoff(storage, bigBase, creationFixture());
  assert.equal(r.wroteBase, false);
  assert.ok(r.dropped.includes("storyGenRequestBase"));
});

test("requestBase=null(레거시 flag OFF 경로): creation만 기록", () => {
  const storage = new FakeStorage(1_000_000);
  const r = writeStoryHandoff(storage, null, creationFixture());
  assert.equal(r.wroteBase, false);
  assert.equal(storage.has("storyGenRequestBase"), false);
  assert.equal(r.wroteCreation, true);
  assert.deepEqual(r.dropped, []);
});

// ── 리뷰 반영 회귀 테스트 (2026-07-08 code-review) ──────────────────────────

test("리뷰: 쓰기 실패한 키는 removeItem — 이전 스토리 stale 값이 남지 않는다", () => {
  // 이전 스토리 A의 값이 자리를 차지한 상태에서 스토리 B의 쓰기가 전부 실패하는 상황
  const storage = new FakeStorage(250);
  // budget 안에서 선점(과거 스토리 A 흔적)
  storage.setItem("storyGenRequestBase", JSON.stringify({ finalTitle: "A책" }));
  storage.setItem("storyCreationData", JSON.stringify({ messages: [{ text: "A" }] }));
  const bigBase = { ...baseFixture, outline20: "B".repeat(3_000) };
  const r = writeStoryHandoff(storage, bigBase, creationFixture());
  assert.equal(r.wroteBase, false);
  assert.equal(r.wroteCreation, false);
  // stale A 값이 제거돼야 PreviewStory가 예전 책을 조용히 재생성하지 않는다
  assert.equal(storage.has("storyGenRequestBase"), false);
  assert.equal(storage.has("storyCreationData"), false);
});

test("리뷰: messages에 dataURL이 없으면 strip 라벨을 찍지 않는다(오진 로그 방지)", () => {
  const storage = new FakeStorage(200);
  const noDataUrlCreation = {
    messages: [{ text: "안녕!", isAI: true }, { text: "URL만", isAI: true, previewImageUrl: HTTPS_URL }],
    answers: [{ question: "q".repeat(300), answer: "a" }],
  };
  const r = writeStoryHandoff(storage, null, noDataUrlCreation);
  assert.equal(r.wroteCreation, false);
  assert.equal(
    r.dropped.includes("storyCreationData.messages.previewImageUrl(dataURL)"),
    false,
  );
  assert.ok(r.dropped.includes("storyCreationData"));
});

test("리뷰: 순환 참조 등 직렬화 실패에도 throw하지 않는다(never-throw 계약)", () => {
  const storage = new FakeStorage(1_000_000);
  const circular: Record<string, unknown> = { finalTitle: "루프" };
  circular.self = circular;
  const r = writeStoryHandoff(storage, circular, circular);
  assert.equal(r.wroteBase, false);
  assert.equal(r.wroteCreation, false);
  assert.ok(r.dropped.includes("storyGenRequestBase"));
  assert.ok(r.dropped.includes("storyCreationData"));
});

test("리뷰: hasDataUrlPreview — dataURL 존재 판별", () => {
  const { hasDataUrlPreview } = handoffExports;
  assert.equal(hasDataUrlPreview(messagesFixture), true);
  assert.equal(hasDataUrlPreview([{ text: "x" }, { previewImageUrl: HTTPS_URL }]), false);
  assert.equal(hasDataUrlPreview(null), false);
  assert.equal(hasDataUrlPreview("not-array"), false);
});
