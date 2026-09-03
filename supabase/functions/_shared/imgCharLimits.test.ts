import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHARACTER_IMAGE_LIMITS_DEFAULT } from "./rateLimit.ts";

/**
 * [ADR-0053 §2.9] **`img-char` 한도는 이제 IP 축으로 걸린다** — 그 사실에 맞춰 다시 정한 값을 잠근다.
 *
 * ## 왜 값이 바뀌었나
 * 현재 상수 `{1200, 30, 60}`은 **계정 축을 전제로 재산정된 값**이다. 같은 파일 `:34-36`:
 *   *"이제 채팅 진입 로그인(ADR-0026)이 라이브고 … **실사용 요청에는 항상 계정 JWT가 있다.**
 *     그래서 축을 계정으로 옮긴다."*
 * **ADR-0053이 그 전제를 지운다** — 무료 구간이 무세션이 되므로 축이 IP로 되돌아간다
 * (`enforceRateLimit`: 축2 = `actor ? actorWindowKey : ipWindowKey`,
 *  축3 = `subject > actorDayKey > ipDayKey`).
 *
 * ## 왜 이것이 비용이 아니라 **가용성** 문제인가
 * 같은 파일 `:30-33`이 **실제로 일어난 사고**를 기록한다:
 *   *"실측(2026-07-30): `ipday:img-char:<한 사용자 IP>` 카운트 32 → 한도 20 초과로 429.
 *     **캐릭터 생성·미리보기 이미지가 그 IP에서 전부 죽었다.**"*
 * 한국 통신 3사는 CGNAT라 수백~수천 명이 공인 IP 하나를 공유하고 우리 주 사용자는 부모 폰이다.
 * 그리고 무료 구간의 **유일한 시각 자산**이 주인공 초상 하나뿐이므로(ADR-0049), 여기서 429가
 * 나면 퍼널이 **조용히** 죽는다 — 제품이 하는 첫 일에서.
 *
 * ## 실패의 비대칭
 * 너무 낮으면 → 정직한 가족이 첫 초상에서 막힌다(무증상 · 복구 불가 · 이탈).
 * 너무 높으면 → 비용이 는다(측정 가능 · `IMG_CHAR_RL_*` 시크릿으로 **배포 없이** 즉시 조인다).
 * 그래서 IP 축은 넉넉히 잡고 **적대적 방어선은 global 축**에 맡긴다(같은 파일 상단 규율).
 */

test("🔴 [전제] img-char는 subject를 넘기지 않는다 — 그래서 축3이 IP 일일이다", () => {
  // 이 전제가 깨지면(누군가 subject를 넘기면) 축3이 subject 버킷으로 바뀌어
  // 아래 값들의 근거가 통째로 무효가 된다. 값보다 전제를 먼저 잠근다.
  const src = readFileSync("supabase/functions/generate-character-images/index.ts", "utf8");
  assert.match(
    src,
    /guardPaidCall\(\s*req,\s*"img-char",\s*CHARACTER_IMAGE_LIMITS_DEFAULT,\s*"IMG_CHAR_RL"\s*\)/,
    "img-char 호출부가 바뀌었다 — subject 인자가 생겼다면 이 파일의 근거를 다시 써야 한다",
  );
});

test("🔴 일일 축은 CGNAT 뒤 여러 가족을 견딘다 (구 IP축 값 20에서 실사고 32)", () => {
  // 권당 요청 3~10건(rateLimit.ts:496-497). 설계 목표 = 한 통신사 IP 뒤 하루 30가족.
  // 30 × 10(최악) = 300. 실사고 지점(32)의 9배.
  assert.ok(
    CHARACTER_IMAGE_LIMITS_DEFAULT.story >= 300,
    `일일 한도 ${CHARACTER_IMAGE_LIMITS_DEFAULT.story}는 CGNAT 하나를 감당하지 못한다`,
  );
});

test("🔴 10분 창도 동시 사용을 견딘다", () => {
  // 같은 10분 안에 동시 6가족 × 10건 + 다시 그리기 여유 = 90. 구 IP축 값 12의 7.5배.
  assert.ok(
    CHARACTER_IMAGE_LIMITS_DEFAULT.ip >= 90,
    `10분 창 ${CHARACTER_IMAGE_LIMITS_DEFAULT.ip}는 CGNAT 동시 사용을 감당하지 못한다`,
  );
});

test("🔴 global은 올리지 않는다 — 비용 천장은 별개 결정이다", () => {
  // IP 축을 여는 대가로 global이 유일한 적대적 방어선이 된다. 1200 × 50원 = 6만원/일.
  // 여기를 올리는 것은 이 브랜치의 결정이 아니고, 필요하면 시크릿으로 배포 없이 올린다.
  assert.equal(CHARACTER_IMAGE_LIMITS_DEFAULT.global, 1200);
});

test("🔴 한 IP가 global을 혼자 소진하지 못한다", () => {
  // 일일 IP 한도가 global에 너무 가까우면 한 IP가 전체를 태우고 **모두가** 막힌다 —
  // IP 429보다 나쁜 실패다. 최소 4배 여유를 계약으로 둔다.
  assert.ok(
    CHARACTER_IMAGE_LIMITS_DEFAULT.global >= CHARACTER_IMAGE_LIMITS_DEFAULT.story * 4,
    "일일 IP 한도가 global에 너무 가깝다 — 한 IP가 전체 예산을 태울 수 있다",
  );
});
