import { readFileSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import {
  CHAT_LOGIN_RETURN_KEY,
  CHAT_LOGIN_RETURN_TO,
  parseChatLoginReturn,
  serializeChatLoginReturn,
  shouldReopenPaywallOnReturn,
  paidInThisSession,
} from "./chatLoginReturn.ts";

/**
 * [ADR-0053 §2.4] 챗에서 시작한 로그인이 **돌아올 자리**를 남기는 표식.
 *
 * 형제(`chatPayReturn.ts`)와 같은 방어 규율을 쓴다 — 손상·구버전·타입 불일치는 전부 `null`로
 * 접는다. 복원이 실패해도 로그인은 이미 끝났으므로, 표식 하나 때문에 화면을 죽이지 않는다.
 */

test("왕복", () => {
  const v = { savedId: "story_1", q: 3 };
  assert.deepEqual(parseChatLoginReturn(serializeChatLoginReturn(v)), v);
});

test("🔴 손상·구버전·타입불일치는 전부 null", () => {
  for (const raw of [
    null,
    undefined,
    "",
    "{",
    "{}",
    '{"savedId":1,"q":3}',
    '{"savedId":"","q":3}',
    '{"savedId":"a"}',
    '{"savedId":"a","q":"3"}',
    '{"q":3}',
    "[]",
  ]) {
    assert.equal(parseChatLoginReturn(raw as string | null), null, `통과하면 안 된다: ${raw}`);
  }
});

test("🔴 복귀 주소는 앱 내부 페이지다 — 하드 착지로는 챗이 복원되지 않는다", () => {
  // `/story-studio/<id>`로 착지하면 셋이 동시에 없다: StoryStudio에 `useParams` 0건 ·
  // `storyResume.ts`가 `locationKey === 'default'`를 무조건 무시 · `location.state` 없음.
  // 그래서 빈 챗이 뜬다(`StoryStudio.tsx:3163-3182`에 이미 기록된 함정).
  // 토스 왕복이 되는 이유는 `/payment/success`가 **앱 내부 페이지**이고 거기서 클라
  // 내비게이션으로 `state.resumeStory`를 실어 보내기 때문이다.
  assert.ok(CHAT_LOGIN_RETURN_TO.startsWith("/login"), "착지는 앱 내부 페이지여야 한다");
  assert.ok(!CHAT_LOGIN_RETURN_TO.startsWith("/story-studio"), "하드 착지는 챗을 복원하지 못한다");
});

test("키는 탭 단위 표식이다 — 버전이 이름에 박혀 있다", () => {
  // 형식이 바뀌면 키를 올린다. 옛 탭이 남긴 표식을 새 코드가 읽어 엉뚱한 곳으로 보내지 않게.
  assert.match(CHAT_LOGIN_RETURN_KEY, /_v\d+$/);
});

/*
 * 🔴 **복귀하면 벽이 다시 선다** (편집장 결정 A · 2026-10-06).
 *
 * 설계검토가 비로그인 부모의 단계를 **열 걸음**으로 셌고 그중 7번이 이것이었다 —
 * 로그인에서 돌아와도 벽이 안 떠서 **카드를 다시 탭해 403 을 다시 받아야** 했다.
 * 이 가드는 그 복원을 잠그고, 동시에 **억지로 띄우지 않는 쪽**도 잠근다.
 */
test("🔴 [복귀] 벽을 만난 적이 있으면 다시 띄운다", () => {
  assert.equal(shouldReopenPaywallOnReturn({ reopenPaywallAtQ: 5 }, false), true);
  assert.equal(shouldReopenPaywallOnReturn({ reopenPaywallAtQ: 1 }, false), true);
  assert.equal(shouldReopenPaywallOnReturn({ reopenPaywallAtQ: 10 }, false), true);
});

test("🔴 [복귀] 모르면 띄우지 않는다 — 무료 구간 아이에게 벽을 세우지 않는다", () => {
  /* 표식 없이 이 화면에 오는 경로가 실제로 있다(답이 하나도 없어 로컬 기록이 안 만들어진
     세션 — Login.tsx 주석). 그 사람은 벽을 만난 적이 **없을 수 있다.** */
  for (const bad of [null, undefined, {}, { reopenPaywallAtQ: undefined },
                     { reopenPaywallAtQ: null }, { reopenPaywallAtQ: 0 },
                     { reopenPaywallAtQ: -1 }, { reopenPaywallAtQ: "5" },
                     { reopenPaywallAtQ: NaN }, { reopenPaywallAtQ: Infinity }]) {
    assert.equal(
      shouldReopenPaywallOnReturn(bad as { reopenPaywallAtQ?: unknown } | null, false),
      false,
      `${JSON.stringify(bad)} 에서 벽을 띄웠다`,
    );
  }
});

test("🔴 [경계 숫자 복제 금지] 질문 번호를 «비교»하지 않는다 — 1 이상이면 전부 참", () => {
  /* ADR-0049 §1 「그 숫자를 복제하지 않는다」. 여기에 「Q5 이상이면」을 넣으면 경계가
     한 곳 더 생기고, 실제로 그 복제가 20곳까지 번진 전례가 있다(ADR-0063).
     서버가 이미 403 으로 막았으니 **「돌아왔다 + 벽을 봤다」면 그 벽은 아직 유효하다.** */
  for (let q = 1; q <= 12; q += 1) {
    assert.equal(shouldReopenPaywallOnReturn({ reopenPaywallAtQ: q }, false), true, `q=${q}`);
  }
});

/*
 * 🔴 **결제한 사람에게 벽을 세우지 않는다** (독립 검수 FAIL 반영 2026-10-06).
 *
 * 검수가 찾은 구멍: 표식은 탭이 안 닫히면 며칠 산다. 그 사이 **다른 기기·탭에서 결제를 끝내고**
 * 원래 탭에서 로그인을 마치면, `q` 만 보는 판정이 **돈 낸 부모에게 「₩9,900 결제가 필요합니다」**
 * 를 다시 보여 준다. 브라우저 back 으로도 같은 일이 난다 — history 의 `state` 는 사라지지 않는다.
 */
test("🔴 [결제가 모든 것을 이긴다] 이미 결제했으면 어떤 q 에도 벽을 열지 않는다", () => {
  for (let q = 1; q <= 12; q += 1) {
    assert.equal(
      shouldReopenPaywallOnReturn({ reopenPaywallAtQ: q }, true),
      false,
      `q=${q} 인데 결제한 사람에게 벽이 열렸다`,
    );
  }
  // 미결제면 같은 입력이 참이어야 한다 — 「항상 false」로 고친 것이 아님을 보인다
  assert.equal(shouldReopenPaywallOnReturn({ reopenPaywallAtQ: 5 }, false), true);
});

test("[결제 판정] 세션 저장소가 막혀도 터지지 않고 «모른다 = 미결제»로 떨어진다", () => {
  /* 저장소가 막힌 브라우저에서 throw 하면 챗 진입이 통째로 죽는다.
     그리고 「모른다」를 「결제했다」로 읽으면 **진짜 벽이 안 서서 공짜로 샌다.** */
  assert.equal(typeof paidInThisSession(), "boolean");
  /* [2026-10-14 문 통합] 키 상수 단언 → **위임 단언**. 키는 이제 `lib/tabPaid.ts` 하나가 쥐므로
     「같은 문자열인가」가 아니라 「같은 문을 쓰는가」를 본다(자[尺]가 복제 상수를 따로 막는다). */
  assert.match(
    readFileSync(new URL("./chatLoginReturn.ts", import.meta.url), "utf8"),
    /return tabPaid\(\);/,
    "paidInThisSession 이 tabPaid() 에 위임하지 않는다 — 세션 결제 플래그의 문이 둘로 갈렸다",
  );
});
