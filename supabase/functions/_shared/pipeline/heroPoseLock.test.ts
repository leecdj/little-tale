/**
 * 「주인공이 인사한다」와 「락은 자세를 안 적는다」는 **한 쌍이다** — 편집장 판정 ⓑ(2026-10-05).
 *
 * 🔴 왜 한 쌍인가. 초상에 인사 자세를 넣는 것 자체는 안전하다. 위험한 것은 그 다음이다:
 *    초상 → `extractCharacterAppearance` → `visualAnchor.appearance` → **본문 삽화 전 페이지**.
 *    추출 프롬프트 4번이 원래 「BUILD: 체형, 키 인상, **자세**」였고, 그대로 두고 자세만 바꾸면
 *    락에 「waving posture」가 적혀 **책 열 쪽 내내 손을 흔든다.** 락은 책 한 권에 한 번만
 *    뽑히므로 그 책은 통째로 그 상태로 나간다(절대룰 #8).
 *
 *    실측(2026-10-05, 라이브와 같은 모델 `gemini-3.1-flash-lite`):
 *      금지문 없음 → build = "standing upright with a friendly, **waving posture**"   🔴
 *      금지문 있음 → build = "Small, slender, bipedal rabbit physique; …"  (3/3 깨끗)  ✅
 *
 * 🔴 그래서 이 테스트는 **둘을 같이** 센다. 한쪽만 되돌리면 빨개진다.
 *    (초상만 되돌리면 「인사 안 함」이고, 락만 되돌리면 「열 쪽 내내 인사」다 — 후자가 조용해서 더 나쁘다.)
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");

const portrait = read("../../generate-character-images/index.ts");
const lock = read("./characterLock.ts");

test("🔴 초상은 **인사 자세**로 굽는다 — 편집장 판정 ⓑ(2026-10-05)", () => {
  const block = portrait.slice(portrait.indexOf("1) CANVAS & POSE"));
  const pose = block.slice(0, block.indexOf("2)"));
  assert.match(pose, /cheerful wave/, "인사(손 흔들기) 지시가 없다");
  assert.match(pose, /open, happy mouth/, "입을 벌린 웃음 지시가 없다");

  /**
   * 🔴 **부위를 세지 않는다.** 처음엔 베이크오프 문구 그대로
   * "ONE arm raised beside the head … EXACTLY TWO arms total" 을 넣었다가
   * `bodyPartsGuard.test.ts` 의 「금지형으로만 쓴다」 계약에 걸렸다 — **정당한 반려였다.**
   * 요구형 부위 문구는 **팔 없는 개념**(유령·구름·로봇)에 없던 팔을 만든다(2026-08-01 사고).
   * 팔이 셋 나오는 것은 이미 "No duplicated or extra body parts" 가 **두 분기 모두**에서
   * 금지형으로 막고 있다 — 내 줄은 중복이자 위반이었다. 그래서 **자세만** 남겼다.
   */
  assert.doesNotMatch(
    pose,
    /exactly (one|two) (pair of )?(ears|eyes|arms|legs)/i,
    "요구형 부위 문구가 다시 들어왔다 — 금지형 계약 위반(bodyPartsGuard)",
  );
});

test("🔴 락은 **자세를 안 적는다** — 적으면 열 쪽 내내 같은 동작이 된다", () => {
  const i = lock.indexOf("4. BUILD:");
  assert.ok(i > 0, "추출 프롬프트 4번 항목을 못 찾았다");
  const item = lock.slice(i, lock.indexOf("5. OUTFIT:", i));

  assert.doesNotMatch(
    item,
    /체형,\s*키 인상,\s*자세/,
    "4번이 아직 **자세**를 달라고 한다 — 그러면 인사 자세가 락에 박혀 책 전체에 실린다",
  );
  assert.match(item, /자세·동작·표정은 절대 쓰지 마세요/, "자세 금지문이 없다");
  /* 금지만으로는 약하다(「금지문이 소환문이 된다」 — DEV-LESSONS). **대신 쓸 것**을 함께 준다. */
  assert.match(item, /체형·키 인상만/, "대신 무엇을 쓰라는 지시가 없다 — 금지만 있으면 약하다");
});

test("🔴 **둘은 한 쌍이다** — 초상에 자세를 넣었으면 락은 반드시 자세를 막아야 한다", () => {
  /**
   * 이 테스트가 이 파일의 핵심이다. 위 둘은 각자만 보지만, 진짜 사고는 **짝이 어긋날 때** 난다.
   * 특히 「락만 되돌리는」 방향은 **에러가 안 난다** — 책이 조용히 이상해질 뿐이라
   * 실패율·지연 같은 기계 지표로는 영영 안 잡힌다.
   */
  const portraitWaves = /cheerful wave/.test(portrait);
  const lockBansPose = /자세·동작·표정은 절대 쓰지 마세요/.test(lock);
  assert.equal(
    portraitWaves,
    lockBansPose,
    portraitWaves
      ? "초상은 인사하는데 락이 자세를 안 막는다 — 책 열 쪽이 전부 손 흔드는 그림이 된다"
      : "락이 자세를 막는데 초상은 안 인사한다 — 한쪽만 되돌렸다",
  );
});

test("🔴 이 변경은 **Edge 배포가 필요하다** — 코드만 고치면 운영 미반영(절대룰 #3)", () => {
  /* 두 파일 다 Edge 함수다. `_shared/pipeline/characterLock.ts` 는 **전이 의존**이라
     `generate-character-images` 하나만 올리면 안 된다 — `node scripts/edge_deps.ts` 가 목록을 센다. */
  assert.ok(
    portrait.length > 0 && lock.length > 0,
    "두 파일이 다 Edge 아래에 있어야 한다 — 프런트 번들로는 안 나간다",
  );
  assert.match(
    new URL("./characterLock.ts", import.meta.url).pathname,
    /supabase\/functions\/_shared\//,
    "락이 `_shared` 밖으로 옮겨졌다 — 그러면 전이 의존 계산이 달라진다",
  );
});
