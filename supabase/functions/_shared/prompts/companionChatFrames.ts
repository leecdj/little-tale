/**
 * companionChatFrames.ts — **렌더러가 직접 짓는 문장**을 언어별로 가른다.
 *
 * ## 왜 필요한가 (영어 챗 P1, 2026-08-31)
 * 챗 문장의 대부분은 팔레트 저작물이라 «번역 테이블»로 덮을 수 있다. 그런데 열두 자리는
 * 렌더러가 **그 자리에서 조립**한다 — 그중 Q4 조력자 등장은 폴백이 아니라 **상시 경로**다:
 *
 *     `바로 그때, ${josa(A.label, "과/와")} ${josa(B.label, "이/가")} 다가왔어!`
 *
 * 조사가 문장 한가운데 박혀 있어서, 이 자리는 낱말을 바꿔 끼우는 것으로는 영어가 되지 않는다.
 * **문장 모양 자체가 다른 언어**라 조립기를 언어별로 둔다.
 *
 * ## 계약
 * - 한국어 프레임은 **옮겨 온 것**이지 새로 쓴 것이 아니다. 원문 그대로여야 하고,
 *   `koTurnDigest.test.ts`(720턴 지문)가 그것을 강제한다.
 * - 영어 프레임은 `companionChatFramesEn.ts`에 따로 산다. 그 파일은 `koreanJosa.ts`를
 *   **import 하지 않는다** — 못 부르게 하는 가장 확실한 방법은 손이 닿지 않는 것이다.
 *   `companionChatFrames.test.ts`가 그 import 부재를 검사한다.
 */
import { josa, kiToNikka, endingToLkka } from "../koreanJosa.ts";
import { EN_FRAMES } from "./companionChatFramesEn.ts";

export type ChatFrames = {
  /** 이름 토큰 치환. 한국어는 조사 결합, 영어는 이름만 꽂는다. */
  subNames(s: string, childName: string, heroName: string): string;
  /** 직전 선택이 없을 때의 결과 버블(첫 턴·레거시 복원). */
  resultIdle(): string;
  /** 저작 result가 없을 때의 인과 결과 버블. `last` = 아이가 고른 카드의 value. */
  resultCausal(last: string): string;
  /** Q2 탐색 폴백 질문 — 에피소드 미저작 시드. */
  exploreQuestion(aNoun: string, bNoun: string): string;
  /** Q3 목표 폴백 질문. */
  goalQuestion(qFragA: string, qFragB: string): string;
  /** Q4 조력자 등장 — **상시 경로**(폴백 아님). */
  helperArrival(labelA: string, labelB: string, tail: string): string;
  helperTail(): string;
  helperLead(): string;
  /** Q6 목적지 질문 — `dest`는 저작된 목적지 절. */
  midQuestion(dest: string, qFragA: string, qFragB: string): string;
  /** Q6 폴백 질문. */
  advanceQuestion(): string;
  /** Q8 축하 폴백. */
  celebrateLead(): string;
  /** Q9 여운 폴백. */
  restLead(): string;
  restTail(): string;
  /** Q10 작별 폴백. */
  farewellQuestion(): string;
  /** Q10 작별 신호 폴백 — 테마에 farewellSignal이 없을 때. */
  farewellSignal(): string;
  /** 저작 qFrag 없을 때의 질문 조각 — 한국어는 어미 변환, 영어는 value 그대로. */
  qFragFallback(o: { qFrag?: string; value: string; label: string }): string;
  /** Q1 인사 폴백 — 저작 greeting이 없는 시드. */
  greetingFallback(background: string): string;
};

/**
 * 한국어 프레임 — `companionTemplates.ts`에서 **원문 그대로** 옮겨 왔다.
 * 한 글자라도 바꾸면 720턴 지문이 깨진다. 바꿔야 한다면 지문을 함께 갱신하고 이유를 적을 것.
 */
export const KO_FRAMES: ChatFrames = {
  subNames: (s, childName, heroName) =>
    s.replace(/\{이름:호격\}/g, josa(childName, "아/야"))
      .replace(/\{주인공:이야\}/g, josa(heroName, "이야/야"))
      .replace(/\{이름:이가\}/g, josa(childName, "이가/가"))
      .replace(/\{이름:이도\}/g, josa(childName, "이도/도"))
      .replace(/\{주인공:이도\}/g, josa(heroName, "이도/도"))
      .replace(/\{주인공:과와\}/g, josa(heroName, "과/와"))
      .replace(/\{주인공:이가\}/g, josa(heroName, "이가/가"))
      .replace(/\{주인공:이는\}/g, josa(heroName, "이는/는"))
      .replace(/\{주인공:을를\}/g, josa(heroName, "을/를"))
      .replace(/\{이름\}/g, childName)
      .replace(/\{주인공\}/g, heroName),
  resultIdle: () => "우리의 모험이 두근두근 이어지고 있어!",
  resultCausal: (last) => `우리가 ${kiToNikka(last) ?? `${last} 하니까`}, 이야기가 한 걸음 나아갔어!`,
  exploreQuestion: (a, b) => `어, 뭐지? ${josa(a, "이네/네")}! ${b}도 있어! 우리 어디로 먼저 뛰어갈까?`,
  goalQuestion: (qA, qB) => `우리 ${qA}, ${qB}?`,
  helperArrival: (a, b, tail) => `바로 그때, ${josa(a, "과/와")} ${josa(b, "이/가")} 다가왔어! ${tail}`,
  helperTail: () => "둘 다 우리를 돕고 싶대!",
  helperLead: () => "누구랑 같이 갈까?",
  midQuestion: (dest, qA, qB) => `${dest} ${qA}, ${qB}?`,
  advanceQuestion: () => "우리 어떻게 가 볼까?",
  celebrateLead: () => "우리가 해냈어! 네 덕분이야! 이 기쁜 마음, 어떻게 하지?",
  restLead: () => "휴우, 신나게 놀았더니 조금 졸려…",
  restTail: () => "뭐 하면서 쉴까?",
  farewellQuestion: () => "너무 아쉽다! 헤어지기 전에, 마지막으로 우리 뭘 할까?",
  farewellSignal: () => "어느새 하늘이 노을빛으로 물들었어. 이제 집에 갈 시간인가 봐…",
  qFragFallback: (o) => o.qFrag ?? endingToLkka(o.value) ?? `${o.label} 할까`,
  greetingFallback: (bg) => `안녕! 나는 밀리야. 여긴 ${josa(bg, "이야/야")}. 오늘 여기서 신나는 모험을 하자!`,
};

/** 이 턴을 조립할 프레임. 모르는 언어·미지정은 한국어(오늘의 동작). */
export function framesFor(language: string | undefined): ChatFrames {
  return language === "en" ? EN_FRAMES : KO_FRAMES;
}
