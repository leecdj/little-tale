/**
 * latencyWiring.test.ts — 지연 SLI 배선 가드.
 *
 * 왜 소스 문자열 검사인가: React 페이지는 node 유닛테스트 그물 밖이라
 * `clientFunnelWiring.test.ts`와 같은 방식으로 배선·계약을 지킨다.
 *
 * 지키는 계약 5개:
 * 1. **세 파일이 같은 단계를 안다** — `perfTrackCore`(생성) · `funnelClient`(타입) ·
 *    `clientFunnelStages`(서버 화이트리스트). 하나만 고치면 400 "unknown stage"로
 *    조용히 버려진다(2026-08-01 실사고와 같은 모양).
 * 2. **두 구간이 실제로 배선돼 있다** — 정의만 있고 호출이 0이면 producer만 있고
 *    consumer가 없는 orphan이다. 지표는 영원히 0인 채로 "계측했다"고 믿게 된다.
 * 3. **중복 제거 키가 다리 단위로 넘어간다** — `trackFunnel`의 2번째 인자가 빠지면
 *    버킷마다 잠겨 한 세션이 fast·slow 둘 다에 들어가고 비율의 분모가 깨진다.
 * 4. **보이는 탭 기준으로 잰다** — 책장 측정이 `allSettled`(두 조회 완료)로 옮겨가면
 *    사용자가 겪지 않는 지연을 지표로 삼게 된다.
 * 5. **PII 0** — 지연 경로에 storyId·userId·email이 실리지 않는다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const repoRoot = join(fnRoot, "..", "..");
const read = (rel: string) => readFileSync(join(repoRoot, rel), "utf8");

/** 다리 × 버킷 — `perfTrackCore.ts`의 `ALL_LATENCY_STAGES`와 같은 산출물이어야 한다. */
const LEGS = ["library", "preview"] as const;
const BUCKETS = ["fast", "slow", "vslow"] as const;
const STAGES = LEGS.flatMap((leg) => BUCKETS.map((b) => `lat_${leg}_${b}`));

test("서버 화이트리스트에 지연 단계가 전부 있다", () => {
  const src = readFileSync(join(fnRoot, "_shared/clientFunnelStages.ts"), "utf8");
  for (const s of STAGES) {
    assert.ok(src.includes(`"${s}"`), `clientFunnelStages.ts에 ${s} 누락 — 서버가 400으로 버린다`);
  }
});

test("클라 타입이 서버 화이트리스트와 같은 단계를 쓴다", () => {
  const src = read("src/lib/funnelClient.ts");
  for (const s of STAGES) {
    assert.ok(src.includes(`'${s}'`), `funnelClient.ts에 ${s} 누락`);
  }
});

test("core가 그 단계 이름을 실제로 만든다", () => {
  const src = read("src/lib/perfTrackCore.ts");
  // 이름을 조립하는 규칙이 바뀌면(접두사·구분자) 위 두 목록과 어긋난다.
  assert.ok(src.includes("`lat_${leg}_${bucket}`"), "단계 조립 규칙이 바뀌었다");
  for (const leg of LEGS) {
    assert.ok(new RegExp(`'${leg}'`).test(src), `perfTrackCore에 ${leg} 다리 누락`);
  }
});

test("두 구간이 실제로 배선돼 있다 (orphan 방지)", () => {
  const library = read("src/pages/MyLibrary.tsx");
  assert.ok(/trackLatency\(\s*'library'/.test(library), "MyLibrary에 library 측정 배선 없음");
  assert.ok(library.includes("perfNow()"), "MyLibrary에 t0 없음");

  const preview = read("src/pages/PreviewStory.tsx");
  assert.ok(/trackLatency\(\s*"preview"/.test(preview), "PreviewStory에 preview 측정 배선 없음");
  assert.ok(preview.includes("screenEnteredAtRef"), "PreviewStory에 t0 ref 없음");
});

test("중복 제거 키가 다리 단위로 넘어간다", () => {
  const wiring = read("src/lib/perfTrack.ts");
  // trackFunnel(stage, dedupKey) — 2번째 인자가 없으면 버킷마다 잠겨 분모가 깨진다.
  assert.ok(
    /trackFunnel\([^)]*latencyDedupKey\(leg\)/.test(wiring),
    "trackFunnel에 다리 단위 중복제거 키를 넘기지 않는다",
  );
  const client = read("src/lib/funnelClient.ts");
  assert.ok(
    /trackFunnel\(stage: ClientFunnelStage,\s*dedupKey\?: string\)/.test(client),
    "trackFunnel이 dedupKey를 받지 않는다",
  );
  assert.ok(
    client.includes("SENT_KEY_PREFIX + (dedupKey ?? stage)"),
    "dedupKey가 세션 가드 키로 쓰이지 않는다",
  );
});

test("책장 측정은 보이는 탭(진행 중) 기준이다", () => {
  const src = read("src/pages/MyLibrary.tsx");
  // 측정이 두 조회를 모두 기다리는 자리로 옮겨가면 사용자가 겪지 않는 지연을 세게 된다.
  const afterAllSettled = src.slice(src.indexOf("Promise.allSettled"));
  assert.ok(
    !afterAllSettled.includes("trackLatency"),
    "measurement가 allSettled 뒤로 옮겨졌다 — 겪지 않는 지연을 센다",
  );
});

test("지연 경로에 PII가 실리지 않는다", () => {
  const src = read("src/lib/perfTrack.ts") + read("src/lib/perfTrackCore.ts");
  for (const bad of ["storyId", "userId", "email", "childName", "story_id", "user_id"]) {
    assert.ok(!src.includes(bad), `지연 경로에 ${bad}가 있다 — PII 0 계약 위반`);
  }
});
