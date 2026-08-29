/**
 * imageMetering.test.ts — 이미지 원가 계측이 **조용히 빠지는 것**을 막는 가드.
 *
 * 배경: 2026-08-30까지 `generate-character-images`는 성공을 한 번도 세지 않았다
 * (`bumpFunnel`이 `err_safety_blocked` 둘뿐). 새 설계에서 무료 구간(챗 Q3까지)에 아이가
 * 보는 그림은 초상 1장이므로, **무료 구간 원가 전체가 계기판에 0으로 보였다.**
 * 그리고 `image_generated`는 모델을 구분하지 않아 «장당 50원»이 폴백 0% 가정 위에만 섰다
 * (폴백은 97원).
 *
 * 왜 소스 문자열 검사인가: Edge 함수 본체는 node 유닛테스트 그물 밖이라(securitySurface.test.ts와
 * 같은 사정) 행위 테스트로는 안 잡힌다. 여기서 검사하는 것은 "이 계측이 코드에 있는가"이고,
 * 그것이 곧 목표다 — 프록시가 아니라 계약이다.
 *
 * ⚠️ 스테이지 이름은 **역할**이지 모델명이 아니다. 모델명을 박으면 다음 교체 때 또 샌다
 * (2026-08-30 하드코딩 12곳 · DEV-LESSONS W29). 그 규율도 여기서 지킨다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const fnRoot = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel: string) => readFileSync(join(fnRoot, rel), "utf8");

/** 주석 제외 — 근거 주석에 스테이지 이름이 인용돼 있어도 통과하면 안 된다. */
function codeOnly(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((l) => !l.trim().startsWith("//"))
    .join("\n");
}

const portraits = codeOnly(read("generate-character-images/index.ts"));
const pages = codeOnly(read("generate-images/index.ts"));

test("초상 성공을 센다 — 이게 없으면 무료 구간 원가가 계기판에서 0이다", () => {
  assert.match(
    portraits,
    /bumpFunnel\("img_ok_portrait"\)/,
    "generate-character-images에 초상 성공 계측이 없다 — 무료 구간 원가를 셀 수 없다",
  );
});

test("초상은 **모든** 성공 경로에서 총계가 세어진다", () => {
  // 숫자를 박지 않는다. 단이 하나 늘 때마다 이 테스트를 «2→3»으로 고치는 식이면,
  // 고치는 김에 계측을 빠뜨려도 통과한다(2026-08-30 3단 추가 때 실제로 2에 걸렸다).
  // 대신 **불변식**을 잰다: 성공 반환 하나당 총계 계측 하나.
  const returns = portraits.split("return img;").length - 1;
  const hits = portraits.split('bumpFunnel("img_ok_portrait")').length - 1;
  assert.ok(returns >= 2, `성공 반환이 ${returns}개다 — 폴백 경로가 사라졌나`);
  assert.equal(
    hits,
    returns,
    `성공 반환 ${returns}개에 총계 계측은 ${hits}개다 — 어느 단이 성공하든 총계에 들어가야 한다`,
  );
  assert.match(
    portraits,
    /bumpFunnel\("img_ok_portrait_fb"\)/,
    "폴백 분자가 없다 — 단가가 2배 다른데 비율을 모르면 실단가를 못 낸다",
  );
  assert.match(
    portraits,
    /bumpFunnel\("img_ok_portrait_xp"\)/,
    "교차 제공자 분자가 없다 — 이 값이 0이 아니면 Gemini 지갑이 죽은 것이라 장애 신호로 쓴다",
  );
});

test("본편 이미지의 폴백 건수를 센다", () => {
  assert.match(pages, /bumpFunnel\("img_ok_fallback"\)/, "generate-images에 폴백 계측이 없다");
  // 총계는 기존 이름을 유지한다 — rateLimit.test.ts·coverHelpeeWiring.test.ts가 계약으로 고정.
  assert.match(pages, /bumpFunnel\("image_generated"\)/, "총계 스테이지 이름이 바뀌었다");
  assert.match(
    pages,
    /bumpFunnel\("img_ok_xprov"\)/,
    "교차 제공자 계측이 없다 — 3단이 도는데 계기판엔 1단 단가로 보인다",
  );
});

test("스테이지 이름에 모델명을 박지 않는다 — 역할 이름만 쓴다", () => {
  // gemini/gpt/lite/flash 같은 제공자·모델 어휘가 스테이지 문자열에 들어가면
  // 모델을 바꾸는 순간 지표가 끊기거나 이름이 거짓이 된다.
  const stages = [...portraits.matchAll(/bumpFunnel\("([a-z0-9_]+)"/g)].map((m) => m[1])
    .concat([...pages.matchAll(/bumpFunnel\("([a-z0-9_]+)"/g)].map((m) => m[1]));
  for (const st of stages) {
    assert.ok(
      !/(gemini|gpt|openai|lite|flash|banana|imagen)/.test(st),
      `스테이지 "${st}"에 모델·제공자 이름이 들어 있다 — 역할 이름으로 바꿀 것`,
    );
  }
});

test("퍼널 스테이지 이름 규칙(^[a-z0-9_]{1,40}$)을 지킨다", () => {
  // funnelCounter.ts의 VALID_STAGE와 DB RPC가 이중으로 검증한다 —
  // 어기면 카운터가 **조용히 버려진다**(본 흐름 불가침 계약).
  const stages = [...portraits.matchAll(/bumpFunnel\("([^"]+)"/g)].map((m) => m[1])
    .concat([...pages.matchAll(/bumpFunnel\("([^"]+)"/g)].map((m) => m[1]));
  for (const st of stages) {
    assert.match(st, /^[a-z0-9_]{1,40}$/, `스테이지 "${st}"가 규칙 밖이라 조용히 버려진다`);
  }
});
