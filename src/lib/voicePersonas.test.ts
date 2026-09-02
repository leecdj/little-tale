import { test } from "node:test";
import assert from "node:assert/strict";
import { personaLabel } from "./bookShellCopy.ts";
import { PERSONA_UI, DEFAULT_PERSONA } from "./voicePersonas.ts";
import { PERSONAS } from "../../supabase/functions/_shared/tts/personas.ts";

// 왜 테스트인가: 이 배열 하나가 피커 그리드 순서·캐러셀 순환 순서·기본 목소리를 동시에
// 정한다. 순서를 무심코 바꾸면 **처음 들리는 목소리가 바뀌는데** 화면 어디에도 경고가 없다.

/* 🔴 앵커가 **이름 → 키**로 옮겨졌다(2026-09-03 · ADR-0052). 이름은 이제 언어를 따르므로
   (`bookShellCopy.personaLabel`) 한국어 문자열로 순서를 재면 영어 책에서 뜻을 잃는다.
   재는 것(**순서**)은 그대로다 — 그게 이 파일이 지키는 계약이다. */
test("노출 순서 = 엄마·아빠·할머니·할아버지·아이 (2026-08-05 편집장 결정)", () => {
  assert.deepEqual(
    PERSONA_UI.map((p) => p.key),
    ["mom", "dad", "grandma", "grandpa", "child"],
  );
});

test("이름은 두 언어가 같은 자리를 덮는다 — 한쪽만 늘면 그 칸이 비어 보인다", () => {
  for (const { key } of PERSONA_UI) {
    for (const lang of ["ko", "en"]) {
      const label = personaLabel(key, lang);
      assert.ok(label && label.trim().length > 0, `${key}/${lang} 이름이 비었다`);
    }
    assert.notEqual(personaLabel(key, "ko"), personaLabel(key, "en"), `${key}가 번역이 안 됐다`);
  }
});

test("기본 목소리는 목록 첫 칸과 같다 (하드코딩으로 갈리지 않게)", () => {
  assert.equal(DEFAULT_PERSONA, PERSONA_UI[0].key);
});

test("프런트 5종 = Edge PERSONAS 5종 (순서는 무관, 집합은 같아야 한다)", () => {
  // Edge PERSONAS는 검증용 집합이라 순서가 다르다 — 집합으로만 대조한다.
  assert.deepEqual(
    [...PERSONA_UI.map((p) => p.key)].sort(),
    [...PERSONAS].sort(),
    "프런트 페르소나가 Edge enum과 어긋났다 — 한쪽만 고치면 TTS 요청이 400으로 떨어진다",
  );
});
