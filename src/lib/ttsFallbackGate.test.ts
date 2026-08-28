import { test } from "node:test";
import assert from "node:assert/strict";
import { fallbackSpeechText, lastSpeechCandidate } from "./ttsFallbackGate.ts";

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

// ── 티저 오퍼 = 낭독 재개 (편집장 재확정 2026-08-07 — 연출 6.5초 연장과 한 쌍) ──
// 이력: S16이 켬 → 2026-08-04 철회(그림 등장과 겹침) → 2026-08-07 재개(겹칠 시간이
// 사라졌고, 남는 꼬리는 finishPreviewCard의 questionAudio.stop()이 자른다).

test("(오퍼-1) 오퍼 카피를 낭독한다 — 직전 턴 버블이 남아 있는 실제 삽입 상태에서도", () => {
  const copy = "용기있는 다람쥐랑 함께 떠나기 전에, 지금까지 만든 이야기를 그림 한 장에 그렸어. 편지로 보낼게!";
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: true,
    sayBubblesActive: true, // 티저 삽입 직후 — 직전 턴 버블 배열이 남아 있다(낭독은 끝난 상태)
    lastMessage: { text: copy, block: "character-reveal" },
    lastSpoken: "",
  });
  // sayBubblesActive 게이트에 걸리면 안 된다 — 폴백 effect는 messages 변경 시에만 돌아
  // 여기서 null이면 배열이 비워져도 재시도가 없어 오퍼가 영영 무음이 된다.
  assert.equal(out, copy);
});

test("(오퍼-2) 오퍼는 sayBubbles 잔존 여부와 무관하게 낭독 → text", () => {
  for (const sayBubblesActive of [true, false]) {
    const out = fallbackSpeechText({
      readAloud: true,
      companionOn: true,
      sayBubblesActive,
      lastMessage: { text: "편지로 보낼게!", block: "character-reveal" },
      lastSpoken: "",
    });
    assert.equal(out, "편지로 보낼게!", String(sayBubblesActive));
  }
});

// 회귀 벽: 오퍼가 마지막일 때 **그 앞 질문**이 다시 낭독되면 안 된다(2026-07-12 버그 경로).
// 오퍼를 lastSpeechCandidate 순회에서 빼는 방식으로 바꾸면 이 테스트가 깨진다.
test("(오퍼-3) 오퍼가 마지막이면 발화는 오퍼 자신뿐 — 앞 질문은 재낭독되지 않는다(벽 유지)", () => {
  const msgs = [
    { isAI: true, text: "Q4 질문" },
    { isAI: false, text: "아이 답" },
    { isAI: true, text: "오퍼", block: "character-reveal" },
  ];
  const candidate = lastSpeechCandidate(msgs);
  assert.equal(candidate?.text, "오퍼"); // 앞 질문(Q4)이 아니라 오퍼에서 멈춘다
  assert.equal(
    fallbackSpeechText({
      readAloud: true,
      companionOn: true,
      sayBubblesActive: false,
      lastMessage: candidate,
      lastSpoken: "", // 새로고침 재진입 = dedup 무력 상태
    }),
    "오퍼", // Q4가 아니라 오퍼가 나온다 — 벽은 유지되고 소리만 붙었다
  );
});

test("(오퍼-4) dedupe: 진행률 패치가 messages를 다시 바꿔도 같은 카피는 재발화하지 않는다", () => {
  // generating 동안 patchMessageById가 진행률을 갱신할 때마다 폴백 effect가 다시 돈다 —
  // lastSpoken 대조가 없으면 카피가 몇 초마다 처음부터 다시 나온다.
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: true,
    sayBubblesActive: false,
    lastMessage: { text: "편지로 보낼게!", block: "character-reveal" },
    lastSpoken: "편지로 보낼게!",
  });
  assert.equal(out, null);
});

test("(S16-c) 불변식 유지: 오퍼라도 sayBubbles 보유면 재발화 금지(방어)", () => {
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: true,
    sayBubblesActive: false,
    lastMessage: { text: "오퍼", block: "character-reveal", sayBubbles: ["b1"] },
    lastSpoken: "",
  });
  assert.equal(out, null);
});

test("(S16-d) 다른 block(재시도 안내 등)은 여전히 발화 대상 아님 → null", () => {
  for (const block of ["retry-notice", "portrait-reveal"]) {
    const out = fallbackSpeechText({
      readAloud: true,
      companionOn: true,
      sayBubblesActive: false,
      lastMessage: { text: "안내", block },
      lastSpoken: "",
    });
    assert.equal(out, null, block);
  }
});

test("(S16-e) readAloud OFF면 오퍼도 무음", () => {
  const out = fallbackSpeechText({
    readAloud: false,
    companionOn: true,
    sayBubblesActive: false,
    lastMessage: { text: "오퍼", block: "character-reveal" },
    lastSpoken: "",
  });
  assert.equal(out, null);
});

// ── lastSpeechCandidate — 발화 후보 선택자 ──────────────────────────────────

test("(S16-f) 후보: 마지막이 오퍼면 오퍼 반환(발화용이 아니라 순회 종료용)", () => {
  const msgs = [
    { isAI: true, text: "Q4" },
    { isAI: false, text: "답" },
    { isAI: true, text: "오퍼", block: "character-reveal" },
  ];
  assert.equal(lastSpeechCandidate(msgs)?.text, "오퍼");
});

test("(S16-g) 후보: 다른 block은 건너뛰고 이전 비-block 질문으로 (기존 순회 규칙 유지)", () => {
  const msgs = [
    { isAI: true, text: "Q4" },
    { isAI: true, text: "재시도 안내", block: "retry-notice" },
  ];
  assert.equal(lastSpeechCandidate(msgs)?.text, "Q4");
});

test("(S16-h) 후보: 사용자 메시지는 무시, AI 없으면 null", () => {
  assert.equal(lastSpeechCandidate([{ isAI: false, text: "답" }]), null);
  assert.equal(lastSpeechCandidate([]), null);
});

test("(S16-i) OFF(비companion) 경로에서도 오퍼 낭독 — companion 게이트 무관", () => {
  const out = fallbackSpeechText({
    readAloud: true,
    companionOn: false,
    sayBubblesActive: false,
    lastMessage: { text: "편지로 보낼게!", block: "character-reveal" },
    lastSpoken: "",
  });
  assert.equal(out, "편지로 보낼게!");
});
