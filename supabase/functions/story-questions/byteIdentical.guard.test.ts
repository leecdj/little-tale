/**
 * byteIdentical.guard.test.ts — Task 13: OFF/Strong 프롬프트 경로 byte-동일 가드.
 *
 * feat/companion-scene-script 브랜치는 companion-native(Sprout) 경로만 재설계했고
 * OFF(companion flag 꺼짐)·Strong(비-companion) 경로는 건드리지 않았다는 게 전제다.
 * `git diff main -- supabase/functions/_shared/prompts/questions.ts
 *   supabase/functions/_shared/companionChat.ts`가 빈 출력임을 확인한 뒤(2026-07-07),
 * 이 브랜치의 현재 파일 = main 파일이므로 아래 스냅샷 값은 **main에서 캡처한 값과 동일**하다.
 *
 * 목적: 이후 커밋에서 이 두 파일(특히 story-questions가 OFF/Strong에 쓰는
 * buildStaticQuestionSystemBase·buildCompanionGuide)이 실수로 바뀌면 이 테스트가 실패해
 * 드리프트를 즉시 잡는다 — companion-native(V2) 리팩터는 이 파일들을 건드릴 이유가 없다.
 *
 * ⚠️ 스냅샷 갱신 이력 — 값을 고칠 때는 **의도한 변경**임을 여기에 적는다.
 *   - 2026-08-13 `5125 → 5741`(sprout) · `5080 → 5696`(strong):
 *     `core.ts`의 `FOUR_AXIS_RULES`(위험행동 4축 금칙 616자)를 `buildSafetyRules()` 양쪽 갈래에
 *     넣었다. 이 가드가 지키려는 것은 "실수로 바뀌지 않는 것"이지 "영원히 같은 것"이 아니므로,
 *     안전 금칙 추가는 갱신 사유가 된다. 라이브 sprout는 이 경로를 타지 않는다(companion 저작
 *     결정론) — 이 두 값이 지키는 것은 **비상 롤백 경로의 프롬프트**다.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildStaticQuestionSystemBase } from "../_shared/prompts/questions.ts";
import { buildCompanionGuide } from "../_shared/companionChat.ts";

// ── buildStaticQuestionSystemBase (OFF/Strong 공통 정적 system base) ───────────

test("byte-guard: buildStaticQuestionSystemBase('sprout') 길이 + 특징 부분문자열 (main 캡처값)", () => {
  const s = buildStaticQuestionSystemBase("sprout");
  assert.equal(s.length, 5741, `길이 드리프트 감지 (현재 ${s.length}자, main=5741자)`);
  assert.ok(
    s.startsWith('너는 4~10살 어린이와 한국어 반말로 대화하는 스토리 가이드 "Little Tale"이야.'),
    "도입 문장 드리프트",
  );
  assert.ok(
    s.endsWith("위 정적 베이스를 기반으로, 다음 user 메시지에서 받은 캐릭터·맥락·현재 phase 정보에 맞춰 응답을 만들어."),
    "종결 문장 드리프트",
  );
});

test("byte-guard: buildStaticQuestionSystemBase('strong') 길이 (main 캡처값)", () => {
  const s = buildStaticQuestionSystemBase("strong");
  assert.equal(s.length, 5696, `길이 드리프트 감지 (현재 ${s.length}자, main=5696자)`);
});

// ── buildCompanionGuide (Strong+flag ON 경로 — companionChat.ts) ───────────────

test("byte-guard: buildCompanionGuide(strong/D/0) 길이 + 전문 (main 캡처값)", () => {
  const guide = buildCompanionGuide({
    level: "strong",
    phase: "D",
    index: 0,
    childName: "지은",
    isLastQuestion: false,
  });
  assert.equal(guide.length, 431, `길이 드리프트 감지 (현재 ${guide.length}자, main=431자)`);
  assert.equal(
    guide,
    "[선택형 스토리 게임 — 너는 '루비'다]\n- 너(루비)는 관찰자·사회자가 아니라 **이야기 속 등장인물**이다. 지은에게 **직접 말을 걸고 상황을 던져라**. (\"지은야, 앞에 ~가 있어! 어떻게 할까?\")\n- ❌ 취조·관찰자 질문 금지: \"다음에 뭐 했어?\"·\"어떤 기분이야?\"·\"뭘 배웠어?\" 절대 금지.\n- ① [즉각반영·상시] 지은의 직전 답 핵심어를 **다음 문장 첫머리에 물성·감각으로** 되돌려라. \"그 말이 통했다\"는 전능감을 줘라. (직전 답 없어도 똑같을 대사면 실패)\n- 지은는 루비 곁의 **보이지 않는 단짝**이다. 루비가 겪는 모험이 이야기가 된다.\n· [역할역전] 루비가 아이에게 **의지**하라. 약한 모습을 보이고(무섭다·못하겠다) '네가 앞장서주면 나도 갈 수 있어' 식으로 아이를 영웅으로 세워라. 징징대지 말고 딱 한 번 진심으로.",
    "전문 드리프트",
  );
});

test("byte-guard: buildCompanionGuide(sprout/F/0/isLastQuestion) 길이 + 전문 (main 캡처값)", () => {
  const guide = buildCompanionGuide({
    level: "sprout",
    phase: "F",
    index: 0,
    childName: "지은",
    isLastQuestion: true,
  });
  assert.equal(guide.length, 358, `길이 드리프트 감지 (현재 ${guide.length}자, main=358자)`);
  assert.ok(guide.endsWith("· 지금은 마지막이야. 새 각도 없이 따뜻하게 마무리 행동만."), "마지막 질문 closing 문구 드리프트");
});
