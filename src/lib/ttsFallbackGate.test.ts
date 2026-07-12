import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackSpeechText } from "./ttsFallbackGate.ts";

// (a) 버그 재현: companion ON · 버블 시퀀서 대기 아님 · 마지막 메시지가 버블로 이미 낭독된 이전 질문(Q3)
//     → 폴백이 재발화하면 안 됨(null). 티저 삽입 시 sayBubbles가 비워지며 가드가 해제되던 버그.
test("(a) companion: 버블 낭독분(sayBubbles 보유) 메시지는 폴백 재발화 금지 → null", () => {
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: true,
    sayBubblesActive: false,
    lastMessage: { text: "Q3", sayBubbles: ["b1", "b2"] },
    lastSpoken: "",
  });
  assert.equal(out, null);
});

// (b) 마무리 멘트(sayBubbles 없는 일반 메시지)는 companion에서도 폴백이 낭독한다.
test("(b) companion: sayBubbles 없는 일반 메시지는 낭독 → text 반환", () => {
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: true,
    sayBubblesActive: false,
    lastMessage: { text: "멘트" },
    lastSpoken: "",
  });
  assert.equal(out, "멘트");
});

// (c) dedupe: 이미 발화한 텍스트면 재발화 금지.
test("(c) dedupe: text === lastSpoken → null", () => {
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: true,
    sayBubblesActive: false,
    lastMessage: { text: "멘트" },
    lastSpoken: "멘트",
  });
  assert.equal(out, null);
});

// (d) readAloud OFF → 절대 낭독 안 함.
test("(d) readAloud=false → null", () => {
  const out = fallbackSpeechText({
    readAloud: false,
    companionOn: true,
    sayBubblesActive: false,
    lastMessage: { text: "멘트" },
    lastSpoken: "",
  });
  assert.equal(out, null);
});

// (e) 버블 시퀀서 진행/대기 중이면 시퀀서가 담당 → 폴백 스킵.
test("(e) companion + sayBubblesActive → null", () => {
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: true,
    sayBubblesActive: true,
    lastMessage: { text: "Q4" },
    lastSpoken: "",
  });
  assert.equal(out, null);
});

// (f) 비-companion(OFF) 경로 보존: sayBubbles가 있어도 companionOn=false면 sayBubbles 가드 미적용 → text 반환.
test("(f) 비-companion: sayBubbles 있어도 text 반환(기존 OFF 경로 보존)", () => {
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: false,
    sayBubblesActive: false,
    lastMessage: { text: "Q3", sayBubbles: ["b1", "b2"] },
    lastSpoken: "",
  });
  assert.equal(out, "Q3");
});

// 경계: 메시지 없음 / 빈 텍스트 → null.
test("(g) lastMessage null → null", () => {
  assert.equal(
    fallbackSpeechText({
      readAloud: true,
      companionOn: true,
      sayBubblesActive: false,
      lastMessage: null,
      lastSpoken: "",
    }),
    null,
  );
});

test("(h) 공백만 있는 text → null", () => {
  assert.equal(
    fallbackSpeechText({
      readAloud: true,
      companionOn: true,
      sayBubblesActive: false,
      lastMessage: { text: "   " },
      lastSpoken: "",
    }),
    null,
  );
});

// trim 후 반환: 앞뒤 공백은 제거된 텍스트로 발화/비교.
test("(i) text는 trim되어 반환", () => {
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: false,
    sayBubblesActive: false,
    lastMessage: { text: "  안녕  " },
    lastSpoken: "",
  });
  assert.equal(out, "안녕");
});
