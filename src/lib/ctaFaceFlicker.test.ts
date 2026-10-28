import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { accountHintFromRaw, authStorageKey } from "./storedAccountHint.ts";
import { landingCtaFace } from "./landingCtaFace.ts";
import { FREE_BOOK_OFFERED } from "./freeBookOffered.ts";

/**
 * 랜딩 큰 버튼이 **깜빡이지 않는다** — 자[尺].
 *
 * 왜 생겼나 (2026-10-16 편집장): CTA 가 첫 페인트와 탭 복귀마다 두 얼굴을 오갔다.
 *   「우리 아이 영어 동화 만들기 / 미리보기 무료 · 카드 등록 없이」 ↔
 *   「첫 권 무료로 만들기 / 끝까지 다 열려요 · 카드 등록 없이」
 *
 * 원인은 둘이었고 이 파일은 **둘 다** 쥔다:
 *   ⑴ `priceFace` 는 값이 **넷**인데 CTA 여섯 자리가 전부 **두 갈래 삼항**이라
 *      `pending`(모른다)이 조용히 중립 얼굴로 떨어졌다 → `landingCtaFace` 한 곳으로.
 *   ⑵ 비로그인까지 `pending` 을 거쳤다 → `storedAccountHint` 로 첫 페인트 전에 끊는다.
 *
 * 🔴 ⑴만 고치면 깜빡임은 **그대로다**(얼굴이 바뀌는 사실은 같다). ⑵가 실제 치료다.
 *    그래서 둘 중 하나만 되돌려도 빨개져야 한다.
 */

const read = (rel: string) => readFileSync(new URL(`../${rel}`, import.meta.url), "utf8");
/** 주석 제거 — 내가 주석에 적은 설명이 단정을 만족시키는 함정을 피한다(이 리포의 반복 선례). */
const codeOf = (rel: string) =>
  read(rel).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/\{\/\*[\s\S]*?\*\/\}/g, "");

test("🔴 [판정 · ADR-0072] 무료 한 권 은퇴 — 네 얼굴 **어느 것도** 무료를 말하지 않는다", () => {
  /* 종전엔 `default` 만 "free" 였다(ADR-0068). 스위치(`FREE_BOOK_OFFERED`)가 꺼진 지금은 그것도 중립이다. */
  assert.equal(FREE_BOOK_OFFERED, false, "전제: 무료 한 권 스위치가 꺼져 있다");
  assert.equal(landingCtaFace("default"), "neutral", "처음 온 부모에게 무료를 약속한다 — 은퇴한 약속이다");
  /* `pending` 은 «모른다» 다 — 모르면서 못 지킬 약속을 하지 않는다. 이게 버그의 핵심이었다. */
  assert.equal(landingCtaFace("pending"), "neutral", "모르는 동안 무료를 약속한다 — 되돌아간 상태다");
  assert.equal(landingCtaFace("used"), "neutral");
  assert.equal(landingCtaFace("paid"), "neutral");
});

test("🔴 [호출부] CTA 여섯 자리가 **전부** 판정 함수를 탄다 — 삼항이 하나도 남지 않았다", () => {
  for (const [file, C] of [["pages/QuestHome.tsx", "c"], ["pages/EnglishLanding.tsx", "C"]] as const) {
    const src = codeOf(file);
    /* 🔴 큰 버튼 자리에 **옛 삼항이 다시 생기면** 같은 사고가 반복된다. */
    assert.ok(
      !new RegExp(`priceFace === 'default' \\?\\s*${C}\\.cta`).test(src),
      `${file}: 큰 버튼이 priceFace 를 직접 읽는다 — pending 이 또 중립으로 조용히 떨어진다`,
    );
    assert.ok(
      !new RegExp(`priceFace === 'default' \\?\\s*${C}\\.ctaSub`).test(src),
      `${file}: 버튼 아래 줄이 priceFace 를 직접 읽는다`,
    );
    assert.match(src, /ctaFace === 'free'/, `${file}: 판정 함수를 안 쓴다 — 이 단정이 조용히 0건이 됐다`);
    /* 🔴 문자열만 보면 `const ctaFace = priceFace === 'default' ? 'free' : 'neutral'` 로
       **삼항을 이름만 바꿔** 되돌려도 초록이다(검수 지적). 판정 함수를 실제로 부르는지 본다. */
    assert.match(src, /landingCtaFace\(priceFace\)/, `${file}: 얼굴을 판정 함수로 안 만든다 — 삼항이 이름만 바꿔 돌아왔다`);
  }
  /* 자리 수를 센다 — 새 큰 버튼이 생겼는데 얼굴을 안 태우면 사람이 보고 이 숫자를 고친다. */
  const q = (codeOf("pages/QuestHome.tsx").match(/ctaFace === 'free'/g) ?? []).length;
  const e = (codeOf("pages/EnglishLanding.tsx").match(/ctaFace === 'free'/g) ?? []).length;
  /* [2026-10-21 L15 · G4-A] +1 = 직접 판 히어로 버튼 밑 «첫 권은 끝까지 무료» 한 줄(옛 무료 칸을 합침) — 같은 판정을 탄다. */
  assert.equal(q, 7, `QuestHome 의 얼굴 분기가 ${q}곳이다(라벨 4 + 꼬리 2 + L15 무료 한 줄 1 기대)`);
  assert.equal(e, 4, `EnglishLanding 의 얼굴 분기가 ${e}곳이다(라벨 2 + 꼬리 2 기대)`);
});

test("🔴 [치료] 비로그인은 **기다리지 않는다** — `mayHaveAccount` 가 저장된 세션을 본다", () => {
  const src = codeOf("hooks/useFreeBookOffer.ts");
  assert.match(src, /storedAccountHint\(\)/, "동기 힌트를 안 읽는다 — 비로그인이 다시 pending 을 거친다(깜빡임 복귀)");
  /* 🔴 힌트는 **`authLoading` 가지에만** 먹인다 — 세션이 풀린 뒤에도 이기면 마운트 뒤
     로그인한 부모에게 「첫 권은 끝까지 무료」가 뜬다(검수 1차 [심각]). */
  assert.match(src, /authLoading \? storedHint !== false/,
    "힌트가 `authLoading` 가지 밖에서도 이긴다 — 마운트 뒤 로그인한 부모에게 거짓 약속이 돌아온다");
  /* ⚠️ 매 렌더 읽으면 탭 복귀마다 또 흔들린다 — 한 번만 읽어야 한다. */
  assert.match(src, /useState<boolean \| null>\(\(\) => storedAccountHint\(\)\)/, "힌트를 한 번만 읽지 않는다");
});

test("🔴 [힌트] 저장된 값에서 「진짜 계정인가」를 읽는다 — 모르면 null 로 **기다린다**", () => {
  /* 키가 없다 = 로그인한 적이 없다. 비로그인 방문자의 압도적 다수가 여기다. */
  assert.equal(accountHintFromRaw(null), false);
  assert.equal(accountHintFromRaw(""), false);
  /* 익명 세션 = 계정이 아니다 — 돌아온 손님도 기다리지 않는다. */
  assert.equal(accountHintFromRaw(JSON.stringify({ user: { is_anonymous: true } })), false);
  /* 진짜 계정 = 기다린다(서버 답을 받아야 used/paid 를 안다). */
  assert.equal(accountHintFromRaw(JSON.stringify({ user: { is_anonymous: false } })), true);
  /* base64 래핑도 푼다. */
  const b64 = "base64-" + Buffer.from(JSON.stringify({ user: { is_anonymous: false } })).toString("base64");
  assert.equal(accountHintFromRaw(b64), true);
  /* 🔴 모양이 바뀌면 **단정하지 않는다** — null 이면 호출부가 종전대로 기다린다(최악이 지금). */
  assert.equal(accountHintFromRaw("{}"), null, "빈 객체를 계정 유무로 단정한다");
  assert.equal(accountHintFromRaw('{"user":{}}'), null, "is_anonymous 가 없는데 단정한다");
  assert.equal(accountHintFromRaw("not json"), null);
  assert.equal(accountHintFromRaw('{"user":{"is_anonymous":"no"}}'), null, "boolean 이 아닌 값을 믿는다");
});

test("[키] 저장 키는 supabase 기본 규칙을 따른다 — 틀리면 힌트가 영원히 false 가 된다", () => {
  /* 🔴 공식만 재면 **클라이언트가 커스텀 `storageKey` 를 쓰기 시작한 날** 조용히 어긋난다
     (검수 지적). 그때 힌트는 영구 false 가 되고 로그인 부모 전원이 피해를 본다. */
  const client = read("integrations/supabase/client.ts");
  assert.ok(!/storageKey/.test(client),
    "supabase 클라이언트가 `storageKey` 를 지정한다 — 그러면 이 공식이 틀린다. 공식을 같이 고칠 것");
  assert.equal(authStorageKey("https://your-project-ref.supabase.co"), "sb-your-project-ref-auth-token");
  assert.equal(authStorageKey(""), null);
  assert.equal(authStorageKey("not a url"), null);
});
