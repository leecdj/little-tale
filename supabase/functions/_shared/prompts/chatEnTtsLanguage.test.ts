import { test } from "node:test";
import assert from "node:assert/strict";
import { renderAuthoredTurn } from "./companionTemplates.ts";
import { deriveGameStateV2, type QaPair } from "./companionGameState.ts";
import { CHAT_TURN_VOICE_EN, chatTurnVoiceFor, turnScript } from "../tts/geminiTurnTts.ts";

/**
 * 영어 턴이 **영어 목소리로 읽히는가** — 저작과 낭독을 잇는 계약.
 *
 * ## 왜 이 검사가 필요한가 (검수 지적 2026-09-01)
 * 챗 낭독의 연기 지시는 **읽을 문장에서** 언어를 판정해 고른다(`chatTurnVoiceFor`).
 * 그런데 영어 챗은 키 단위 **부분 폴백**이다 — 번역이 없는 키는 한국어로 남는다
 * (`companionChatLocalize.ts`). 한 턴 안에 미번역 한글이 한 글자라도 섞이면
 * `ttsLanguageForText`가 한국어로 판정해 그 턴이 **한국어 연기 지시로 낭독된다.**
 *
 * 🔴 그 동작 자체는 **fail-safe라 옳다** — 한글이 섞인 문장을 영어 지시로 읽히면 발음이 깨진다.
 *    문제는 조용하다는 것이다: 영어로 진행한다고 해 놓고 목소리만 한국어 톤이 되며,
 *    아무 에러도 나지 않는다. 그래서 «섞였는가»를 여기서 소리보다 먼저 잡는다.
 *
 * 실측(2026-09-01): 전수 1,453건 중 한글 섞임 **0건**. 이 테스트는 그 0을 고정한다.
 * 깨졌다면 TTS가 아니라 **영어 저작**을 고칠 자리다(`docs/content/chat-i18n/en.json`).
 */
const THEMES = ["adventure", "magic", "friendship", "family", "growth", "nature"];
const A = { childName: "Chega", heroName: "Chena" };

test("영어 턴 전수가 영어 목소리로 읽힌다 — 한글이 한 글자만 섞여도 한국어 지시로 떨어진다", () => {
  const bad: string[] = [];
  let checked = 0;
  for (const theme of THEMES) {
    for (const seed of [0, 1, 2, 3]) {
      let frontier: QaPair[][] = [[]];
      for (let q = 1; q <= 10; q++) {
        const next: QaPair[][] = [];
        const seen = new Set<string>();
        for (const answers of frontier) {
          const state = deriveGameStateV2(answers, theme, seed);
          const key = JSON.stringify(state);
          if (seen.has(key)) continue;
          seen.add(key);
          const t = renderAuthoredTurn({ q, theme, seed, ...A, state, language: "en" });
          // 버블·질문·카드 라벨 — 화면에서 낭독되는 문자열 전부가 대상이다.
          for (const s of [turnScript([...t.say, t.questionBubble]), ...t.choices.map((c) => turnScript([c.display]))]) {
            if (!s) continue;
            checked++;
            if (chatTurnVoiceFor(s) !== CHAT_TURN_VOICE_EN && bad.length < 5) {
              bad.push(`${theme}/seed${seed}/Q${q}: ${s.replace(/\n/g, " ⏎ ").slice(0, 90)}`);
            }
          }
          for (const c of t.choices) {
            next.push([...answers, { question: t.questionBubble, answer: c.value, optionId: c.id }]);
          }
        }
        frontier = next;
      }
    }
  }
  assert.ok(checked > 1000, `열거가 무너졌다 — ${checked}건만 검사했다(1,000건 이상이어야 한다)`);
  assert.deepEqual(bad, [], `영어 턴에 한글이 남아 **한국어 연기 지시로 낭독된다** (en.json을 고칠 것):\n  ${bad.join("\n  ")}`);
});
