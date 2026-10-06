/**
 * clientFunnelStages.test.ts — 클라 단계 목록 ↔ 서버 화이트리스트 **동기화 가드**.
 *
 * 왜 필요한가 — 실제로 깨졌다(2026-08-01 발견): `src/lib/funnelClient.ts`에 계측 7종이
 * 추가됐는데(`f1b707e8`·`8b4e8be6`) 서버 목록은 그대로라, `track-funnel`이 전부
 * 400 "unknown stage"로 거부했다. `trackFunnel`은 실패를 삼키므로 **계측이 있는 줄 알고
 * 0건이 쌓였다.** 광고 출처 접미사(`landing_view__insta`)도 exact match에 걸려 100% 죽었다.
 *
 * 🔴 지키는 것: **한쪽만 고치면 CI가 막는다.** 계측은 조용히 죽는 게 최악이다 —
 * 대시보드에 0이 찍히면 "그 일이 안 일어났다"로 읽히지, "계측이 죽었다"로는 안 읽힌다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "fs";
import { join, dirname } from "path";
import { fileURLToPath } from "url";
import {
  CLIENT_FUNNEL_STAGES, CLIENT_FUNNEL_MARKETS, CLIENT_FUNNEL_SOURCES, normalizeClientFunnelInput,
  normalizeFunnelHour, normalizeFunnelSource, normalizeFunnelVariant, normalizeFunnelMarket,
} from "./clientFunnelStages.ts";

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** `src/lib/funnelClient.ts`의 union 타입에서 단계 리터럴을 뽑는다. */
function clientDeclaredStages(): string[] {
  const src = readFileSync(join(repoRoot, "src", "lib", "funnelClient.ts"), "utf8");
  const decl = src.slice(src.indexOf("export type ClientFunnelStage"));
  const body = decl.slice(0, decl.indexOf(";"));
  return [...body.matchAll(/'([a-z0-9_]+)'/g)].map((m) => m[1]);
}

test("[퍼널] 클라가 보내는 모든 단계가 서버 화이트리스트에 있다", () => {
  const client = clientDeclaredStages();
  assert.ok(client.length >= 7, `클라 단계 추출 실패(${client.length}건) — 타입 선언 형태가 바뀌었나`);
  const server = new Set<string>(CLIENT_FUNNEL_STAGES);
  const missing = client.filter((s) => !server.has(s));
  assert.deepEqual(
    missing,
    [],
    `서버 화이트리스트에 없는 클라 단계 ${missing.length}건 — track-funnel이 400으로 거부해 조용히 0건이 된다: ${missing.join(", ")}`,
  );
});

// ── 차원 정규화 (2026-08-04) ────────────────────────────────────────────────
// 옛 계약은 `landing_view__insta` **문자열 하나**였다. 파서가 `__`를 하나만 읽어
// 유입경로와 실험군을 동시에 실을 수 없었다(설계 §3). 이제 축을 각자 본다.
//
// 🔴 관통하는 규칙 하나: **거부는 단계에만.** 차원이 이상하다고 카운트를 버리면
//    분모가 사라져 퍼널 전체가 거짓말이 된다. 차원은 언제나 안전값으로 접는다.

test("[퍼널] 등록된 단계는 통과하고 축은 기본값으로 채워진다", () => {
  assert.deepEqual(normalizeClientFunnelInput({ stage: "paywall_shown" }), {
    stage: "paywall_shown", hour: -1, source: "direct", variant: "none", market: "unknown",
  });
});

test("[퍼널] 미등록 단계는 거부 — 임의 문자열이 카운터 키가 되지 않는다", () => {
  assert.equal(normalizeClientFunnelInput({ stage: "bogus_stage" }), null);
  assert.equal(normalizeClientFunnelInput({ stage: 123 }), null);
  assert.equal(normalizeClientFunnelInput(null), null);
  assert.equal(normalizeClientFunnelInput({}), null);
});

test("[퍼널] 축이 전부 실려 오면 그대로 통과한다", () => {
  assert.deepEqual(
    normalizeClientFunnelInput({ stage: "landing_view", hour: 14, source: "insta", variant: "b", market: "ja" }),
    { stage: "landing_view", hour: 14, source: "insta", variant: "b", market: "ja" },
  );
});

test("🔴 [퍼널] 옛 `stage__source` 형태도 받는다 — 배포 시차 동안 구 프런트가 그렇게 보낸다", () => {
  // 이걸 안 받으면 마이그레이션과 프런트 배포 사이에 유입 계측이 통째로 죽는다.
  const r = normalizeClientFunnelInput({ stage: "landing_view__insta" });
  assert.equal(r?.stage, "landing_view");
  assert.equal(r?.source, "insta");
});

test("🔴 [퍼널] 축이 이상해도 카운트는 살린다 — 분모를 잃지 않는다", () => {
  const r = normalizeClientFunnelInput({
    stage: "landing_view", hour: 99, source: "!!!", variant: "A B C", market: 42,
  });
  assert.deepEqual(r, {
    stage: "landing_view", hour: -1, source: "direct", variant: "none", market: "unknown",
  });
});

test("[퍼널] 미등록 출처는 거부가 아니라 other로 접는다", () => {
  // 새 광고를 붙였는데 배포를 안 했다고 계측이 죽으면 목록의 존재 이유가 없다.
  assert.equal(normalizeFunnelSource("zzunknown"), "other");
  // 카디널리티 폭발 차단 — 임의 문자열이 그대로 카운터 키가 되지 않는다.
  assert.equal(normalizeFunnelSource("aaaaaaaaaaaaa"), "direct");
  assert.equal(normalizeFunnelSource("insta"), "insta");
  assert.equal(normalizeFunnelSource(undefined), "direct");
});

test("🔴 [귀속] 'direct'는 접히지 않는다 — 출처 없음과 미등록 출처는 다른 칸이다", () => {
  /**
   * 2026-10-06까지 `direct`가 목록에 없어서 **클라가 보낸 'direct'가 `other`로 접혔다.**
   * 그래서 「출처 표시 없이 들어온 방문」과 「미등록 출처(오타·배포 누락)」가 한 칸에 섞였고,
   * 관리자 화면의 설명(`direct` = 출처 표시 없음)과 실제가 달랐다.
   * 결제 귀속이 그 구멍을 드러냈다 — 직접 유입 결제는 `other`, 옛 주문·mock은 `direct`로
   * **같은 채널이 두 열로 갈렸다.** 이 단언이 그 회귀를 막는다.
   */
  assert.equal(normalizeFunnelSource("direct"), "direct", "'direct'가 other로 접힌다 — 두 칸이 섞인다");
  assert.ok((CLIENT_FUNNEL_SOURCES as readonly string[]).includes("direct"));
  // 미등록은 여전히 other여야 한다 — 그게 이 목록의 존재 이유다.
  assert.equal(normalizeFunnelSource("zzznope"), "other");
  // 클라가 세션 값 없을 때 보내는 문자열과 **같아야** 한다(funnelClient.funnelSource).
  const client = readFileSync(join(repoRoot, "src", "lib", "funnelClient.ts"), "utf8");
  assert.match(client, /getItem\(SRC_KEY\) \?\? 'direct'/,
    "클라 기본값이 'direct'가 아니다 — 서버 목록과 어긋나면 그 값이 다시 접힌다");
});

test("[퍼널] 시장은 지역 접미사를 벗기고 목록 밖은 other로 접는다", () => {
  assert.equal(normalizeFunnelMarket("ko-KR"), "ko");   // 브라우저가 지역을 달고 온다
  assert.equal(normalizeFunnelMarket("en_US"), "en");
  assert.equal(normalizeFunnelMarket("JA"), "ja");
  assert.equal(normalizeFunnelMarket("de"), "other");   // 제품이 제공하지 않는 언어
  assert.equal(normalizeFunnelMarket(""), "unknown");
  assert.equal(normalizeFunnelMarket(null), "unknown");
  // 목록이 제품의 5개 언어 + other와 어긋나면 화면의 시장 축이 조용히 갈린다.
  assert.deepEqual([...CLIENT_FUNNEL_MARKETS], ["ko", "en", "ja", "zh", "es", "other"]);
});

test("[퍼널] 시각은 0~23만, 그 밖은 -1(미기록)", () => {
  assert.equal(normalizeFunnelHour(0), 0);
  assert.equal(normalizeFunnelHour(23), 23);
  for (const bad of [-1, 24, 3.5, NaN, "abc", null, undefined]) {
    assert.equal(normalizeFunnelHour(bad), -1, `${bad}`);
  }
});

test("[퍼널] 실험군은 형식만 본다 — 레지스트리 대조는 선언한 쪽(클라)이 한다", () => {
  assert.equal(normalizeFunnelVariant("control"), "control");
  assert.equal(normalizeFunnelVariant("paywall_b"), "paywall_b");
  assert.equal(normalizeFunnelVariant("A"), "none");        // 대문자 불가
  assert.equal(normalizeFunnelVariant(undefined), "none");
});

test("🔴 [런칭] 인스타·스레드 계열 출처가 목록에 있다 — 빠지면 런칭 주 유입을 못 센다", () => {
  // 2026-10-06 실측: 이 일곱이 없어서 `?src=igbio`로 들어온 방문이 전부 `other`로 접혔다.
  // 런칭 주의 질문이 "인스타가 몇 명을 데려왔나"인데, 그 답이 구조적으로 나오지 않는 상태였다.
  // 🔴 이 목록은 마케팅 레포 `ops/link.py`의 `SOURCES`와 한 쌍이다(소스 파일 주석 참조).
  for (const src of ["igbio", "igstory", "igreel", "igdm", "cardnews", "threads", "igad",
                     "metaa", "metab", "metac", "metad"]) {
    assert.equal(normalizeFunnelSource(src), src, `${src}가 other로 접힌다 — 그 채널이 조용히 사라진다`);
    assert.ok((CLIENT_FUNNEL_SOURCES as readonly string[]).includes(src), `${src} 미등록`);
  }
  // 🔴 밑줄이 든 요청값은 **영원히 매칭되지 않는다**(아래 형식 계약). 그래서 `ad_meta`가 아니라
  // `admeta`로 등록했다 — 이 단언이 그 실수가 되살아나는 것을 막는다.
  // 🔴 밑줄이 든 값은 **영원히 매칭되지 않는다**(아래 형식 계약) — 그래서 메타 광고 꼬리표를
  // `ad_meta`가 아니라 `metaa`~`metad`로 등록했다. 이 단언이 그 실수가 되살아나는 것을 막는다.
  assert.equal(normalizeFunnelSource("ad_meta"), "direct", "밑줄 값은 형식에서 걸러진다(등록해도 소용없다)");
  // 소재 넷이 **각자** 서야 한다 — 뭉치면 「어느 소재가 데려왔나」를 못 본다(광고의 목적).
  assert.equal(new Set(["metaa", "metab", "metac", "metad"].map(normalizeFunnelSource)).size, 4);
  // 꼬리표 형식 계약 — 클라가 `[a-z0-9]{1,12}`로 정제해 보내므로(funnelClient.captureFunnelSource)
  // 12자를 넘거나 대문자·기호가 섞인 값을 목록에 적으면 **영원히 매칭되지 않는다.**
  for (const src of CLIENT_FUNNEL_SOURCES) {
    assert.match(src, /^[a-z0-9]{1,12}$/, `${src}: 클라 정제 규칙과 어긋나 절대 매칭되지 않는다`);
  }
});

test("🔴 [P5] 공유 유입이 유입경로 목록에 있다 — 바이럴 계수의 분자다", () => {
  // 이게 빠지면 공유 링크를 타고 온 방문이 'other'로 접혀 K가 항상 0으로 보인다.
  // 광고가 목표의 2.4%뿐이라(설계 §2) K는 이 제품의 주력 지표다 — 조용히 죽으면 안 된다.
  assert.equal(normalizeFunnelSource("share"), "share");
  assert.ok((CLIENT_FUNNEL_SOURCES as readonly string[]).includes("share"));
});

test("🔴 [P5] 공유 뷰어 CTA가 출처를 달고 홈으로 보낸다 — 끊기면 K가 0이 된다", () => {
  const viewer = readFileSync(join(repoRoot, "src", "pages", "SharedStory.tsx"), "utf8");
  assert.match(viewer, /navigate\(`\/\?src=share/,
    "공유 뷰어의 '만들기' CTA가 출처 없이 홈으로 보낸다 — 그 방문이 어디서 왔는지 알 수 없다");
  // [귀속 2026-08-04] 출처만으로는 "어느 링크였나"를 모른다 — K가 근사치에 머문다.
  assert.match(viewer, /&ref=\$\{encodeURIComponent\(token\)\}/,
    "CTA가 공유 토큰을 넘기지 않는다 — 결제 귀속이 끊겨 K가 기간 비율로 되돌아간다");
});

test("🔴 [P5] shared-story가 열람을 퍼널에도 올린다 — 링크별 카운터로는 비율을 못 낸다", () => {
  const edge = readFileSync(
    join(repoRoot, "supabase", "functions", "shared-story", "index.ts"), "utf8");
  assert.match(edge, /bumpFunnel\("share_viewed"\)/, "share_viewed 계측이 없다");
  // PII 0 — 토큰·스토리ID가 계측으로 새면 공유 링크가 개인 추적 수단이 된다.
  assert.ok(!/bumpFunnel\([^)]*token/.test(edge), "계측에 토큰이 실린다 — PII 0 위반");
  assert.ok(!/bumpFunnel\([^)]*story/i.test(edge), "계측에 스토리 식별자가 실린다 — PII 0 위반");
});

test("🔴 [귀속] 서버는 공유 **토큰이 아니라 id**를 저장한다 — 토큰은 책을 여는 비밀이다", () => {
  const edge = readFileSync(
    join(repoRoot, "supabase", "functions", "create-payment-order", "index.ts"), "utf8");
  assert.match(edge, /isWellFormedToken\(body\.referredByShare\)/, "토큰 형식 검증이 없다");
  assert.match(edge, /\.select\("id"\)[\s\S]{0,120}\.eq\("token", body\.referredByShare\)/,
    "토큰 → share id 변환이 없다");
  assert.ok(
    !/referred_by_share:\s*body\./.test(edge),
    "토큰을 원장에 그대로 넣는다 — 비밀이 두 테이블에 복제되어 유출면이 두 배가 된다",
  );
  // 귀속은 결제의 조건이 아니다 — 잘못된 ref 하나가 결제를 막으면 안 된다.
  assert.ok(!/referredByShare[\s\S]{0,160}errorResponse/.test(edge),
    "잘못된 ref가 결제를 막는다 — 귀속은 있으면 좋은 정보이지 결제의 조건이 아니다");
});
