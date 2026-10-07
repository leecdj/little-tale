/**
 * ttsCacheLookup.test.ts — 음성 캐시 확인을 **느린 조회로 되돌리지 못하게** 막는 가드.
 *
 * ## 왜 (2026-10-07 실측 — `pg_stat_statements` 4개월 누적)
 * 캐시 확인이 `storage.list(dir, { search })`였다. `search`는 **부분 문자열** 매칭이라
 * 색인을 못 쓴다. 그 조회 하나가 DB 실행시간의 90%(4,760초)였고 **한 번에 평균 1.8초**였다.
 * 비용 얘기가 아니다 — 아이가 소리를 누르면 이미 만들어 둔 파일인데도 그만큼 기다린다.
 *
 * ## 왜 소스 문자열 검사인가
 * Edge 함수 본체는 node 유닛테스트 그물 밖이다(`securitySurface.test.ts` 머리 주석과 같은 이유).
 * 되돌리는 건 한 줄이면 되고, 되돌아가도 **화면은 멀쩡해 보인다** — 느려질 뿐이다.
 * 그래서 기계가 본다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const HERE = dirname(fileURLToPath(import.meta.url));
const TTS = readFileSync(join(HERE, "..", "generate-tts", "index.ts"), "utf8");

test("🔴 음성 캐시 확인에 목록 조회(`list`)를 쓰지 않는다 — 색인을 못 쓰는 조회다", () => {
  /* 🔴 `search` 유무로 보면 **우회가 쉽다**(검수 2026-10-07): `{ search }` 단축 표기나 옵션을
     변수로 빼면 빠져나간다. 그래서 이 함수에서는 `list` **자체**를 금지한다 — 여기선 쓸 일이
     없다(목록이 필요한 `purge-storage`는 다른 함수라 영향 없다). */
  const listing = TTS.match(/\.list\(/g) ?? [];
  assert.equal(listing.length, 0,
    `목록 조회가 ${listing.length}건 남았다 — 정확한 키 하나로 묻는다(objectExists)`);
});

test("🔴 캐시 확인은 정확 키 조회(`exists`)로 한다 — 세 경로(턴·질문·페이지) 전부", () => {
  assert.match(TTS, /async function objectExists\(/,
    "objectExists 헬퍼가 없다 — 경로마다 제각각 묻기 시작하면 다시 느려진다");
  assert.match(TTS, /\.exists\(/, "exists() 정확 조회를 쓰지 않는다");
  const labels = (TTS.match(/objectExists\(supabase,[^)]*\)/g) ?? []).length;
  assert.ok(labels >= 3,
    `objectExists 호출이 ${labels}건 — 턴·질문·페이지 세 경로 전부를 지나야 한다`);
});

test("🔴 세 경로가 **올바른 키**를 묻는다 — 이번 변경의 핵심은 횟수가 아니라 키다", () => {
  /* 종전은 `list(dir,{search:file})` 뒤 정확 이름 매칭이었다. 새 코드가 **같은 전체 경로**를
     묻지 않으면 캐시가 영원히 미스가 되고, 겉보기엔 멀쩡한 채 합성비만 오른다(검수 2026-10-07).
     디렉터리 조각(`dir`·`qDir`·`fileName`)으로 묻기 시작하면 여기서 걸린다. */
  assert.match(TTS, /objectExists\(supabase,\s*`\$\{keyBase\}\.\$\{ext\}`/,
    "턴 경로가 `${keyBase}.${ext}` 전체 경로로 묻지 않는다");
  assert.match(TTS, /objectExists\(supabase,\s*qKey\s*,/,
    "질문 경로가 qKey 전체 경로로 묻지 않는다");
  assert.match(TTS, /objectExists\(supabase,\s*key\s*,/,
    "페이지 경로가 key 전체 경로로 묻지 않는다");
});

test("🔴 조회 실패는 **미스로 흘린다** — 캐시 확인이 사용자 오류가 되면 안 된다", () => {
  const fn = TTS.slice(TTS.indexOf("async function objectExists("));
  const body = fn.slice(0, fn.indexOf("\n}"));
  assert.ok(body.length > 100, "objectExists 본문을 못 잘랐다 — 이 가드가 빈 검사가 됐다");
  assert.match(body, /catch/, "실패를 삼키지 않는다 — 조회가 터지면 음성이 안 나간다");
  assert.match(body, /return false/, "실패를 미스로 흘리지 않는다");
  assert.match(body, /console\.error/,
    "실패가 조용하다 — 그러면 「원인 모를 합성비 증가」로만 보인다(종전 주석의 걱정)");
});

test("오프셋 읽기는 있는지 따로 묻지 않는다 — 받아 보고 없으면 null이다", () => {
  const fn = TTS.slice(TTS.indexOf("async function readTurnOffsets("));
  const sig = fn.slice(0, fn.indexOf("): Promise<number[] | null>"));
  assert.ok(!/listed/.test(sig),
    "readTurnOffsets가 아직 목록을 받는다 — 그 목록을 만드느라 느린 조회가 되살아난다");
});
