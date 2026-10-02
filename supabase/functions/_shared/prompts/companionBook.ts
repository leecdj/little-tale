/**
 * companionBook.ts — [북 연동 spec 2026-07-08] 완주 산출물(요약·제목·아웃라인·factPack) 결정론 조립.
 * 챗과 같은 원칙: 모든 문장 = 팔레트 저작물. LLM 0콜. 미저작 필드는 결정론 기계 폴백(저작 라운드에서 대체).
 *
 * [북 세계 규칙 — 편집장 정정 2026-07-08] 책 = 주인공(캐릭터) 단독의 모험. 아이는 책 내용에 등장하지
 * 않는다 — 표지 작가명(authorName)으로만 존재. 챗의 동행 컨셉("우리"·호명·"네 덕분이야"·작별 인사)은
 * 몰입 장치라 챗 전용이며, 아이의 "선택"만 주인공의 "행동"으로 넘어온다 (공동 저자의 실체).
 */
import {
  paletteV2For, episodeFor, epGoalIdx, epHelperIdx, solutionsForHelper, goalPairForSeed, helperPairForSeed,
  challengeSetV2For, optionById, goalIndexFromId, transitionFor,
  climaxLineFor, farewellSignalFor,
  type SeedEpisode, type AuthoredOption, type AuthoredSolution, type ChallengeSetV2,
} from "./companionPalette.ts";
import { subNameTokens } from "./companionTemplates.ts";
import { nameForBookLanguage } from "../romanizeKorean.ts";
import { bookI18n } from "./companionPaletteI18n.ts";
import { chatI18n } from "./companionChatI18n.ts";
import { resolveChatLanguage } from "../chatLanguage.ts";
import { introProseFor, playProseFor, bookBodyProseFor } from "./companionBookProse.ts";
import {
  introProseFor as introProseEn, playProseFor as playProseEn, bookBodyProseFor as bookBodyProseEn,
} from "./companionBookProse.en.ts";
import { deriveGameStateV2, deriveInjectedMustIncludeV2, type QaPair } from "./companionGameState.ts";
import { deriveCompanionCast } from "./companionCast.ts";
import { assignPageRoles } from "../pipeline/storyStructure.ts";
import { STORYBOOK_PAGE_COUNT } from "../storyPageCount.ts";
import { beatSourcesFor, newPageOfFor, remapPagesFor } from "../pageMap10.ts";
import { getPageDistribution, moodBands } from "../pipeline/outlineComposer.ts";
// 긴장 곡선은 프롬프트 블록도 읽으므로 leaf 모듈에 산다(순환·번들 무게 회피).
import { TENSION_15, TENSION_10 } from "../pipeline/tensionCurve.ts";
import { buildSceneSpecForPage } from "./companionSceneSpec.ts";
import { sceneColumnsFor, critterFor, bookPaletteFor } from "./companionSceneColumns.ts";
import { sceneExtrasFor } from "./companionSceneExtras.ts";
import { josa } from "../koreanJosa.ts";
import type { StoryAnalysis } from "../pipelineTypes.ts";
import type { ChatPhase } from "../types.ts";

export type AuthoredBookInput = {
  theme: string; variationSeed: number; allAnswers: QaPair[];
  /**
   * [번역 2026-08-22] 책 언어. 챗은 언제나 한국어이고 **책만** 이 언어로 나간다.
   * 미지정·'ko'는 현행 그대로(무회귀). 다른 언어는 그 언어 산문 테이블을 쓰고 이름을 음역한다.
   */
  language?: string;
  /** [편집장 정정 2026-07-08] 본문 조립에 미사용 — 아이 이름은 책에 등장하지 않는다(표지 작가명은 프론트 몫). API 안정용으로 유지. */
  childName?: string;
  heroName?: string;
};
export type AuthoredBookOutputs = {
  summary_ko: string;
  titleSuggestions: [string, string, string];
  outline20: Array<Record<string, unknown>>; // LLM tool 출력과 같은 row shape (하단 참조)
  factPack: Record<string, unknown>;
  consistencyChecks: { hasGoal: boolean; hasConflictSeed: boolean; hasMagicalRule: boolean; hasAbilityArc: boolean; allPhaseCovered: boolean };
  storyAnalysis: StoryAnalysis;
};

/** [북 세계 규칙] 챗 전용 장치의 북 유입 차단·변환.
 *  폐기(→호출부 폴백): {이름} 호명·"네 덕분"(공 돌리기)·"네가 ~"(아이 지칭) — 아이는 책에 없다.
 *  변환: 챗의 "우리"(아이+주인공) 주어·목적어 → 주인공 토큰. 소유형 "우리 집"류는 유지
 *  (책에선 주인공+동행의 "우리"로 읽혀 자연 — 시트가 렌더하므로 편집장 검수 면적). */
function bookSafe(s: string | undefined): string {
  const t = (s ?? "").trim();
  if (!t) return "";
  // "네가 " 아이 지칭은 어절 시작에서만 매치 — "그네가"(family s3·friendship s0 무대) 오탐 방지 (2026-07-08 발견).
  if (t.includes("{이름") || t.includes("네 덕분") || /(^|[^가-힣])네가\s/.test(t)) return "";
  return t.replace(/우리가/g, "{주인공:이가}").replace(/우리는/g, "{주인공:이는}")
    .replace(/우리를/g, "{주인공:을를}").replace(/우리한테/g, "{주인공}한테").replace(/우리도/g, "{주인공:이도}")
    .replace(/우리 손/g, "{주인공} 손");
}

/** [아이템 행동 반영 — 2026-07-10] solution.result(챗 반말 결과문)를 북 존댓말 행동절로 변환.
 *  근본: 저작 프로즈가 solution 행동을 박아두고 %ITEM%만 치환 → 아이가 고른 "해결 방법" 미반영.
 *  beat 폴백은 이미 sol.result를 쓰므로 그 소스를 존댓말화해 %SOL_ACT% 슬롯으로 프로즈에 주입.
 *  ① 챗이즘 문장 제거(네 덕분·{이름}·"네가~") ② 우리→주인공 ③ 반말 종결→존댓말(의성어는 어미 아님→미스). */
function bookVoiceResult(raw: string | undefined): string {
  const src = (raw ?? "").trim();
  if (!src) return "";
  // [2026-07-13] 문장 분해는 **공백이 뒤따를 때만** — 안 그러면 대사 안의 느낌표에서 쪼개져
  //   `"까꿍!" 하고` 가 `"까꿍! " 하고`(닫는 따옴표 앞 공백)로 깨진다(magic s1 실측).
  const parts = src.split(/(?<=[!?.…])(?=\s)/).map((x) => x.trim()).filter(Boolean);
  const kept = parts.filter((s) => !(s.includes("{이름") || s.includes("네 덕분") || /(^|[^가-힣])네가\s/.test(s)));
  let t = kept.join(" ")
    .replace(/우리가/g, "{주인공:이가}").replace(/우리는/g, "{주인공:이는}")
    .replace(/우리를/g, "{주인공:을를}").replace(/우리한테/g, "{주인공}한테").replace(/우리도/g, "{주인공:이도}")
    .replace(/우리 손/g, "{주인공} 손");
  t = t
    // [2026-07-13] ㅆ받침 과거형 전반(-왔다·-넜다·-랐다·-았다·-었다…) → 존댓말. 육안 검수에서 "나왔다!"·"건넜다!" 잔재 발견.
    .replace(/([가-힣])다([!.…?])/g, (m, ch: string, punc: string) => {
      const code = ch.charCodeAt(0) - 0xac00;
      const jong = code >= 0 && code < 11172 ? code % 28 : -1;
      return jong === 20 ? `${ch}어요${punc}` : m; // 20 = ㅆ 받침
    })
    .replace(/뭐야([!.…?])/g, "뭐예요$1")
    .replace(/([가-힣])았다([!.…])/g, "$1았어요$2")
    .replace(/([가-힣])었다([!.…])/g, "$1었어요$2")
    .replace(/이야([!.…])/g, "이에요$1")
    .replace(/같아([!.…])/g, "같아요$1")
    .replace(/도망가([!.…])/g, "도망가요$1")
    .replace(/([가-힣])해([!.…])/g, "$1해요$2")
    .replace(/([가-힣])워([!.…])/g, "$1워요$2")
    .replace(/([가-힣])어([!.…])/g, "$1어요$2");
  return t.trim();
}

/** 비트 조각 결합 — 폐기된 조각(빈 문자열)을 건너뛰고 공백 join. */
const joinBits = (...bits: Array<string | undefined>): string =>
  bits.filter(Boolean).join(" ");

/** 요약 — 에피소드 소유(spec §①). 미저작 폴백: 상황+주인공 여정 기계 조립(주인공 단독 프레임). */
export function bookSummaryFor(theme: string, seed: number, bi: 0 | 1): string {
  const ep: SeedEpisode | undefined = episodeFor(theme, seed);
  if (ep?.summaries) return ep.summaries[bi];
  const g = goalPairForSeed(theme, seed)[bi];
  const bg = paletteV2For(theme).backgrounds[((seed % 4) + 4) % 4];
  const situation = bookSafe(ep?.situation) || `${bg}에서 아주 특별한 하루가 시작됐어.`;
  return `${situation} {주인공:이가} ${josa(g.label, "을/를")} 해내러 길을 나섰지. 씩씩하게 위기를 넘고 마침내 해냈어! 반짝이는 하루가 그림책 한 권이 됐어.`;
}

/** 제목 3개 — 경로(시드×branch) 소유. 미저작 폴백: goal label 변형 3종.
 *  ⚠️ 폴백도 titleRules.checkTitleSet을 지켜야 한다 — 옛 폴백은 `{주인공}의 …`라 "제목에 이름 토큰 없음"
 *  계약을 어겼다. 도달 불가라고 넘겼다가 reviewer가 반박했고 근거가 맞았다: 이 리포는 요약과 제목이
 *  **다른 커밋으로 갈라져 며칠 공존한 이력**이 있어(2026-08-05 b6a1a7a9↔28da73c9) 부분 저작 상태가 실재한다.
 *  조사는 붙이지 않는다 — g.label이 "보물 찾기"(무받침)·"아기 토끼 구출"(받침)로 갈려 쉼표로 피한다. */
export function bookTitlesFor(theme: string, seed: number, bi: 0 | 1): [string, string, string] {
  const ep = episodeFor(theme, seed);
  if (ep?.titles) return ep.titles[bi];
  const g = goalPairForSeed(theme, seed)[bi];
  return [`${g.label}, 해낼 수 있을까?`, `오늘의 ${g.label}`, `${g.label} 대작전`];
}

const ACT_BY_PHASE: Record<string, 1 | 2 | 3 | 4 | 5> = { A: 1, B: 2, C: 3, D: 4, E: 5, F: 5 };
/** 긴장 곡선 — [골든템플릿 v2 재보정 2026-07-17] 위기도입 p11·위기외침 p12·절정 p16(v2Beats 맵)과 정렬. 옛 rawBeats(위기 p9/p13·절정 p15) 기준이던 것을 교정. */
/**
 * 15장 감정·긴장 곡선 (2026-08-04 전환).
 *
 * 옛 20칸을 접지 않고 **다시 저작했다** — 매핑으로 접으면 새 p10(착지=안도)에 옛 p14의
 * "excited"가 얹히는 식으로 곡선이 어긋난다. 쪽 역할에 직접 맞춘다:
 *   1 무대 · 2 놀이 · 3 발견 · 4 곤경 · 5 결심 · 6 이동 · 7 걸림돌 · 8 본무대
 *   9 위기 · 10 착지 · 11 절정 · 12 축하 · 13 회수 · 14 되짚기 · 15 작별
 * 계약: 절정(p11)이 **단독 최고점**, 착지(p10) < 절정, 위기(p9) > 본무대(p8).
 * p7 걸림돌은 까르르 웃는 장면이라 부정 감정을 쓰지 않는다.
 */



const EMOTIONS: string[] = [
  "peaceful", "joyful", "curious", "worried", "determined",
  "excited", "joyful", "brave", "surprised", "relieved",
  "triumphant", "joyful", "content", "proud", "peaceful",
];

/**
 * [R1 2026-08-22] 주인공 얼굴 지시 — 위 EMOTIONS와 **같은 순서, 다른 용도**다.
 *
 * ## 왜 낱말로는 안 되나 (편집장 판정 "표정도 다 너무 비슷하네")
 * 감정 표는 15쪽에 12종으로 이미 다양하다. 그런데 값이 `brave`·`content`·`proud` 같은 **낱말**이라
 * 얼굴 근육을 하나도 지시하지 않는다 — 모델은 그 낱말들을 전부 «웃는 얼굴»로 수렴시킨다.
 * 실측: 첫 판 15장에서 주인공 표정이 사실상 두세 가지였다. 조연은 지난 배치(A)에서 구(句)로 바꿨고,
 * 주인공만 낱말로 남아 있었다.
 *
 * ## 무엇을 적나
 * 시중 그림책 작법이 말하는 세 부위 — **눈썹 · 눈 · 입** — 에 몸을 더한다. 유아용은 과장이 필수라
 * "살짝"이 아니라 어느 방향으로 얼마나인지 적는다. 감정 낱말은 그대로 두고(PAGE MOOD·TTS·아웃라인
 * 표가 그 낱말을 쓴다) **캐스트 줄만** 이 지시로 바꾼다 — 그래서 배열이 둘이다.
 *
 * 🔴 주인공은 사람일 수도 동물일 수도 있다(동물 세계관) — 손가락·주먹 같은 사람 전용 부위 금지.
 */
const HERO_FACE: string[] = [
  "eyes wide and easy, taking the whole place in — mouth softly open, shoulders loose",
  "eyes squeezed into happy crescents, mouth wide open mid-laugh, the whole body still in motion",
  "eyebrows lifted high, eyes locked on one spot, mouth a small open O, head pushed forward to see",
  "eyebrows pulled together and up in the middle, mouth pressed into a small tight line, eyes down on the trouble",
  "eyebrows straight and low, chin lifted, mouth closed firm, eyes steady on what comes next",
  "eyebrows up, eyes bright and fixed ahead, a wide open smile, body leaning into the going",
  "eyes shut tight with the fun of it, mouth wide in a laugh, body braced against what is in the way",
  "chin up, eyes fixed on the new place, mouth set — standing tall and squared to it",
  "eyebrows shot up, eyes round and wide, mouth open in a gasp, the whole body pulled back a beat",
  "eyebrows released, eyes softening, breath going out through a half-open mouth, shoulders dropping",
  "eyes blazing wide, mouth open in a shout, the whole body stretched into the effort",
  "eyes crinkled shut, mouth wide open cheering, the whole body thrown upward",
  "eyelids low and soft, a small closed smile, gaze resting on the thing just recovered",
  "chin slightly raised, eyes warm and level on the other character, a wide closed-mouth smile",
  "eyes half-closed and calm, a small quiet smile, body settled and still",
];

/** 10장 벌 — 위 EMOTIONS와 같은 규칙. 역할이 같은 쪽은 낱말도 같다. */
const EMOTIONS_10: string[] = [
  "joyful",      // p1  무대+놀이   — 놀이가 이 쪽의 사건이다(무대 peaceful은 배경으로 남는다)
  "curious",     // p2  발견
  "worried",     // p3  문제
  "determined",  // p4  결심+조력자
  "joyful",      // p5  이동+걸림돌 — 부정 감정 금지 계약이 걸린 쪽
  "brave",       // p6  고비
  "surprised",   // p7  위기        — 「그런데 그때!」 깜짝 멈춤
  "relieved",    // p8  해법        — 절정보다 먼저 터지면 안 된다(triumphant 금지)
  "triumphant",  // p9  절정
  "content",     // p10 보상+마무리 — 15장 회수(p13)의 낱말을 그대로 쓴다. 축하(joyful)는 들뜸이
                 //     남고 작별(peaceful)은 보상을 지운다 — 셋 중 이 쪽이 «해내고 앉은» 얼굴이다
];

/** 10장 벌 — 위 HERO_FACE와 같은 규칙(눈썹·눈·입 + 몸). 병합된 세 쪽만 새로 적었다. */
const HERO_FACE_10: string[] = [
  // p1 무대+놀이 — 옛 1(둘러보기)과 2(웃음)를 한 얼굴에. 둘러보다가 웃음이 터진 순간으로 적는다.
  "eyes wide and taking the whole place in, then squeezed into happy crescents — mouth open mid-laugh, the whole body already in motion",
  "eyebrows lifted high, eyes locked on one spot, mouth a small open O, head pushed forward to see",       // p2 발견
  "eyebrows pulled together and up in the middle, mouth pressed into a small tight line, eyes down on the trouble", // p3 문제
  "eyebrows straight and low, chin lifted, mouth closed firm, eyes steady on what comes next",             // p4 결심+조력자
  // p5 이동+걸림돌 — 옛 6(나아가는 몸)과 7(웃어넘김)을 한 얼굴에. 가던 몸이 막힌 채로 웃는다.
  "eyes shut tight with the fun of it, mouth wide in a laugh, body still leaning into the going but braced against what is in the way",
  "chin up, eyes fixed on the new place, mouth set — standing tall and squared to it",                     // p6 고비
  "eyebrows shot up, eyes round and wide, mouth open in a gasp, the whole body pulled back a beat",        // p7 위기
  "eyebrows released, eyes softening, breath going out through a half-open mouth, shoulders dropping",     // p8 해법
  "eyes blazing wide, mouth open in a shout, the whole body stretched into the effort",                    // p9 절정
  // p10 보상+마무리 — 옛 12~15(환호·되찾음·마주봄·고요)를 한 얼굴에. 환호가 잦아든 뒤의 얼굴로 적는다.
  "eyes crinkled from cheering and now half-closed and calm, a small closed smile resting on what was won, body settled and still",
];

/**
 * ── 장수별 곡선 선택기 (두 벌 병존) ──────────────────────────────────────
 * 상수가 고른다. 15인 동안은 15장 벌이 그대로 나오고(라이브 무변경), 컷오버 한 줄로 10장 벌이
 * 깨어난다. **테스트가 두 벌 모두를 소비한다** — 10장 벌이 잠든 동안 검증하는 유일한 길이다.
 * 표에 없는 장수는 15장 벌로 떨어지지 않고 **비어 있게 두지 않는다** — 앵커표와 달리 여기서
 * throw하면 라이브가 죽으므로, 정합은 `curves10.test.ts`가 «표에 없는 장수 0건»으로 지킨다.
 */
/**
 * 쪽별 «왜 이 일이 일어났나» — 아웃라인 표(outlineBlock)가 그대로 프롬프트에 싣는다.
 *
 * 🔴 **길이가 남아돌면 틀린 값이 조용히 실린다.** 이 표는 이미 한 번 그 사고를 냈다: 구 20장
 *    시절 20칸이 남아 앞 15칸만 소비됐는데 그 15칸이 **20장 아크의 비트**였다 — 새 p12(축하)가
 *    "두 번째 위기가 터졌기 때문"을 받았다(Phase 1-③). `undefined`조차 안 나므로 무신호였다.
 *    이제 15칸인데, 10장에서 앞 10칸을 쓰면 **새 절정(p9) 자리에 15장 «위기» 문장**이 온다.
 *    그래서 접지 않고 **장수마다 직접 저작**한다(ADR-0047 — 곡선·수열에 접기 금지).
 */
const CAUSAL_BY_COUNT: Record<number, readonly string[]> = {
  15: [
    "이야기의 시작",                                  // p1  무대 도착
    "무대에 도착했기 때문",                            // p2  놀이
    "놀던 중 낯선 낌새를 느꼈기 때문",                  // p3  발견
    "낌새를 따라가 상황을 마주했기 때문",               // p4  곤경
    "상황을 보고 돕기로 마음먹었기 때문",               // p5  결심·조력자
    "혼자보다 함께가 든든하기 때문",                    // p6  이동
    "길을 나섰기 때문",                                // p7  걸림돌
    "걸림돌을 웃어넘기고 계속 나아갔기 때문",           // p8  본무대
    "본무대에 닿자 긴장이 현실이 됐기 때문",            // p9  위기
    "포기하지 않고 도구를 꺼내 맞섰기 때문",            // p10 착지
    "도구가 위기를 해결해 줬기 때문",                   // p11 절정
    "주인공의 행동이 목표를 닫았기 때문",               // p12 축하
    "기쁨이 처음 그 자리를 다시 떠올리게 했기 때문",     // p13 회수
    "신나게 논 뒤의 여운 때문",                        // p14 되짚기
    "오늘 하루를 되짚었기 때문",                        // p15 작별
  ],
  // 10장 골격(PAGE_10_ROLES): 무대+놀이 · 발견 · 문제 · 결심+조력자 · 이동+걸림돌 ·
  // 고비 · 위기 · 해법 · 절정 · 보상+마무리. 옛 회수·되짚기·작별은 이 골격에 없다.
  10: [
    "이야기의 시작",                                  // p1  무대+놀이
    "무대에서 놀다 낯선 낌새를 느꼈기 때문",            // p2  발견
    "낌새를 따라가 상황을 마주했기 때문",               // p3  문제
    "상황을 보고 돕기로 마음먹었기 때문",               // p4  결심+조력자
    "혼자보다 함께가 든든해 길을 나섰기 때문",          // p5  이동+걸림돌
    "걸림돌을 웃어넘기고 계속 나아갔기 때문",           // p6  고비
    "본무대에 닿자 긴장이 현실이 됐기 때문",            // p7  위기
    "포기하지 않고 도구를 꺼내 맞섰기 때문",            // p8  해법
    "도구가 위기를 해결해 줬기 때문",                   // p9  절정
    "주인공의 행동이 목표를 닫았기 때문",               // p10 보상+마무리
  ],
};

/** 그 장수의 인과표. **없으면 던진다** — 길이가 남아도는 표를 잘라 쓰는 것이 이 파일의 사고 이력이다. */
function causalFor(count: number): readonly string[] {
  const c = CAUSAL_BY_COUNT[count];
  if (!c) throw new Error(`causalFor: ${count}장 인과표가 CAUSAL_BY_COUNT에 없다 — 접지 말고 직접 저작해 등록하라(ADR-0047).`);
  if (c.length !== count) throw new Error(`causalFor: ${count}장 인과표가 ${c.length}칸이다 — 길이가 곧 계약이다.`);
  return c;
}
/** 테스트가 소비한다 — 10장 벌은 상수가 15인 동안 런타임에서 안 읽히므로. */
export function causalForTest(count: number) { return causalFor(count); }

export const CURVES_BY_COUNT: Record<number, { tension: number[]; emotions: string[]; heroFace: string[] }> = {
  15: { tension: TENSION_15, emotions: EMOTIONS, heroFace: HERO_FACE },
  10: { tension: TENSION_10, emotions: EMOTIONS_10, heroFace: HERO_FACE_10 },
};

/** 이 빌드가 쓰는 곡선. 조립부는 이것만 읽는다. */
const CURVES = CURVES_BY_COUNT[STORYBOOK_PAGE_COUNT] ?? CURVES_BY_COUNT[15];

/** Q2 탐색 카드 ↔ Q3 목표 짝 — **책 주입 전용**(챗·카드 그림 불변).
 *
 *  [왜 필요한가 — 편집장 반려 2026-08-08]
 *  Q2(탐색)는 **Q3(목표)보다 먼저** 뽑힌다. 그래서 아이가 고른 탐색이 최종 목표와 무관할 수 있다:
 *  가족 s0 기본 경로가 실제로 "곰인형을 살짝 당겨 보았어요" + "강아지 생일파티" 조합이었다.
 *  편집장 판정 — "목적이 생일파티인데 저 카드를 골랐다 하더라도 동화책에 나올 필요가 없다."
 *  실측: 24시드 중 16시드에서 어긋난 조합이 발생 가능(실제 놀이에서 약 절반).
 *
 *  값 = 그 탐색 카드가 봉사하는 **목표 인덱스**. 고른 목표와 다르면 p3의 그 줄을 통째로 뺀다.
 *  null = 목표 무관(대상 없는 접근 동사 "살금살금 다가갔어요" 등) → 항상 유지.
 *  ⚠️ 카드 문구를 바꾸면 이 표도 함께 본다 — 표가 낡으면 맞는 선택이 조용히 사라진다.
 */
/** 편집장이 "이 책엔 이 카드가 불필요하다"고 판정한 자리 — 렌더에서 그 줄만 뺀다.
 *  JSON에는 토큰을 남긴다(슬롯 누락 게이트는 그대로 살아 있어야 다른 책의 누락을 잡는다).
 *  키 = `테마:시드:분기:토큰`. 근거는 편집장 검수 회신(2026-08-14).
 */
const DROP_SLOT = new Set<string>([
  "magic:0:0:%MID_ACT%",   // 마법 s0A — "후다닥 서둘러 걸음을 재촉" 이 이야기에 불필요
  "growth:0:1:%MID_ACT%",  // 성장 s0B — 사서에게 묻기가 "이야기 만들기"와 무관
]);

const APPROACH_GOAL: Record<string, ReadonlyArray<0 | 1 | null>> = {
  "family:0": [1, 0], "family:1": [1, 0], "family:2": [0, 1], "family:3": [1, 0],
  // [전수 감사 2026-08-30 · 편집장 «목표와 무관한 Q2 탐색 카드를 책에서 뺀다»를 전 테마로 실시]
  //   미등재 7곳(adventure:0·1·3 · friendship:0 · growth:1 · magic:0·1)을 산문과 대조한 결과
  //   **진짜 목표 연동은 둘뿐**이었다. 나머지 다섯은 두 카드가 두 목표 모두에 성립한다 —
  //   넣으면 «맞는 선택이 조용히 사라진다»(이 표의 원래 경고).
  //   · adventure:0 카드b «"안녕?" 하고 조심조심» → 조약돌(사물)에 인사는 안 맞고 아기 토끼에만 맞다
  //   · adventure:1 카드b «"여기야, 여기!" 하고 크게 외치며» → 물은 안 듣는다, 아기 토끼에만 맞다
  //   · 무관으로 판정한 다섯: magic:0 아기 별이 «웅크리고·깜빡깜빡»이라 인사가 성립 ·
  //     magic:1 봉오리도 «훌쩍이고» 있어 «왜 울어?»가 성립 · friendship:0 두 권 다 놀이터에
  //     그네가 있고 두 권 다 우는 친구가 나온다 · adventure:3 둘 다 사물 찾기에 대상 없는 접근 ·
  //     growth:1 «무대 위/아래»는 목표가 아니라 위치 선택
  "adventure:0": [null, 1], "adventure:1": [null, 0], "adventure:2": [0, 1],
    // [2026-08-31 편집장] friendship:2 카드b «먼저 손을 흔들어» → 목표0(팀에 껴 주기)으로 등재.
  //   s2B(간식 나누기)에 «친구에게 손을 흔들었어요»가 그대로 실려 목표와 어긋났다. 이제 두 탐색
  //   카드 모두 목표0이라 s2B에서는 탐색 줄이 늘 빠진다 — 둘 다 «친구»를 향한 카드라 설계대로다.
  "friendship:1": [1, null], "friendship:2": [0, 0], "friendship:3": [0, 1],
  // [2026-08-30] growth:3 등재 — 카드a=«두발자전거 앞으로 다가가»(목표0 두발자전거 타기) ·
  //   카드b=«언덕 위를 가만히 올려다보았어요»(목표1 언덕 오르기)로 **명백히 목표 연동**인데
  //   표에 없어서, 어긋난 탐색 줄이 드롭 없이 들어왔다(s3A: 언덕을 올려다본 직후 자전거 종·
  //   보조 바퀴로 건너뛰는 다리가 없다). 편집장 판단 — 런칭 전이라 라이브 15쪽 영향 감수.
  //   ⚠️ growth:1은 **일부러 안 넣는다**: 카드a «무대 위로 올라가» / b «무대 아래에서 올려다봐»는
  //   둘 다 노래·춤 어느 목표에도 맞는 «위치» 선택이라 목표 무관이다(넣으면 맞는 선택이 사라진다).
  // [2026-09-23 · 편집장 발견] magic:1 등재 — 위 감사가 「봉오리도 «훌쩍이고» 있어 «왜 울어?»가
  //   성립」이라며 무관으로 판정했으나 **오판정이었다**: s1B(소원 꽃 피우기) 산문은 구판·재저작본
  //   모두 꽃이 «쿨쿨 자고» 있고, 훌쩍임은 어느 쪽에도 없다. 카드b=«"왜 울어?" 하고 다정하게
  //   물었어요»가 자는 꽃에 꽂혀 「꽃이 잠들어 있는 건데 왜 울어?」로 반려됐다.
  //   카드a(«창턱 옆에 살며시 다가가 앉았어요»)는 두 목표 모두 성립하므로 null.
  "growth:0": [0, 1], "growth:2": [0, 1], "growth:3": [0, 1],
  "magic:1": [null, 0], "magic:2": [0, 1], "magic:3": [0, 1],
  "nature:0": [0, 1], "nature:1": [0, 1], "nature:2": [1, 0], "nature:3": [0, 1],
};

export function buildAuthoredBookOutputs(input: AuthoredBookInput): AuthoredBookOutputs {
  const theme = input.theme || "adventure";
  const state = deriveGameStateV2(input.allAnswers, theme, input.variationSeed);
  const palette = paletteV2For(theme);

  // 시드: 1차 = Q1 역파생된 background의 인덱스(대화가 진실), 2차 = 클라이언트 시드 (기존 관례).
  const bgIdx = palette.backgrounds.indexOf(state.background);
  const seed = bgIdx >= 0 ? bgIdx : ((Math.trunc(input.variationSeed) % 4) + 4) % 4;
  const ep: SeedEpisode | undefined = episodeFor(theme, seed);
  const bi = epGoalIdx(theme, seed, state.goalId);
  const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;

  const goalOpt: AuthoredOption =
    (state.goalId ? (optionById(state.goalId) as AuthoredOption | undefined) : undefined) ??
    goalPairForSeed(theme, seed)[bi];
  const helperOpt: AuthoredOption =
    (state.helperId ? (optionById(state.helperId) as AuthoredOption | undefined) : undefined) ??
    helperPairForSeed(theme, seed)[0];

  // 위기 세트: 에피소드 crisisPick 우선 (renderAuthoredTurn Q5/Q7과 동일 규칙 — 챗과 책이 같은 위기).
  // [골든템플릿 v2] obstaclePlay 존재 = 새 템플릿 = 위기 1개(crisisSingle). set2/sol2 = set1/sol1(하위 참조 안전).
  const isV2 = !!ep?.obstaclePlay;
  const setFor = (which: 0 | 1): ChallengeSetV2 =>
    (ep ? palette.challengeSets[ep.crisisPick[bi][which]] : undefined) ?? challengeSetV2For(theme, gi, which);
  const set1 = isV2
    ? (palette.challengeSets[ep!.crisisSingle?.[bi] ?? 0] ?? challengeSetV2For(theme, gi, 1))
    : setFor(0);
  const set2 = isV2 ? set1 : setFor(1);
  // [동료 커플링 fix 2026-07-13] 폴백도 동료-정합이어야 한다 — 답이 없으면 **고른 동료의 첫 방법**으로.
  //   (예전엔 무조건 solutions[0] = 동료A의 방법 → 동료B를 고른 부분 게임에서 안 고른 동료가 튀어나왔다.)
  const hi = epHelperIdx(theme, seed, state.helperId);
  const solOf = (set: ChallengeSetV2, nth: number): AuthoredSolution => {
    const id = state.solutionIds[nth];
    return (id ? set.solutions.find((s) => s.id === id) : undefined) ?? solutionsForHelper(set, hi)[0];
  };
  const sol1 = solOf(set1, 0);
  const sol2 = isV2 ? sol1 : solOf(set2, 1);

  // 턴 i(0-based) 선택의 value/result — optionId 조회, 레거시(무id)는 답 텍스트.
  const pickedValue = (i: number): string => {
    const a = input.allAnswers[i];
    if (!a) return "";
    const opt = a.optionId ? (optionById(a.optionId) as { value?: string } | undefined) : undefined;
    return (opt?.value ?? a.answer ?? "").trim();
  };
  const pickedResult = (i: number): string => {
    const a = input.allAnswers[i];
    const opt = a?.optionId ? (optionById(a.optionId) as { result?: string } | undefined) : undefined;
    return (opt?.result ?? "").trim();
  };

  const en = input.language === "en";
  /**
   * 🔴 **언어 폴백은 권 단위로 전부거나 전무여야 한다** (2026-09-01 · 파이프라인 게이트가 잡음).
   * 산문은 폴백해 한국어인데 카드 조각(`bookI18n`)만 영어면 **한 쪽에 두 언어가 섞인다** —
   * 「별이는 밭에서 놀았어요 / The puppy piled up a little hill of dirt」. 팔레트 i18n을 세 테마에
   * 먼저 넣자마자 이 상태가 실재했다(그 테마 산문은 아직 그 언어가 없다).
   * 그래서 «그 언어 산문이 실제로 있는가»를 먼저 보고, 없으면 조각도 한국어를 쓴다.
   */
  const langBody = en ? bookBodyProseEn(theme, seed, bi) : null;
  const langIntro = en ? introProseEn(theme, state.background, bi) : null;
  /** 이 권을 그 언어로 낼 수 있는가 — 본문이 있어야 한다. 조각만 옮겨진 상태는 «반쪽»이라 안 쓴다. */
  const bookLang = langBody ? input.language : undefined;
  /**
   * [번역 2026-08-22] 이름은 **음역**한다 — 아이가 지은 이름을 뜻으로 옮기면 다른 캐릭터가 되고,
   *   한글을 그대로 두면 영어 TTS가 그 자리에서 못 읽는다. 한국어 책은 쓴 글자 그대로.
   * 🔴 **`bookLang`을 본다**(2026-09-01) — 산문이 한국어로 폴백한 권에서 이름만 음역하면
   *   「Byeoli이가」처럼 로마자 이름에 한국어 조사가 붙는다. 그 권은 이름도 한국어다.
   */
  const hero = nameForBookLanguage((input.heroName ?? "").trim() || "우리 친구", bookLang);

  const mustInclude = deriveInjectedMustIncludeV2(input.allAnswers, theme, input.variationSeed);
  const goalLabel = state.goal ?? goalOpt.label;
  // [번역] 조력자·구조 대상 이름도 책에 인쇄된다. 보통명사는 번역, 고유명은 음역해 둔 표를 쓴다.
  //   `state.helper`(아이 선택 라벨)보다 언어판이 우선 — 그 값이 곧 한국어 라벨이기 때문이다.
  const helperLabel = bookI18n(helperOpt.id, bookLang)?.label ?? state.helper ?? helperOpt.label;

  // ── 아웃라인 비트 20행 — 스펙 §② 턴→페이지 맵 (getPageDistribution 정렬) ──
  // beat는 LLM 장면 지시서(아이 비노출) — 저작 문장 + 팔레트 명사 조립. 대시 허용.
  // [북 세계 규칙] 주어 = 주인공. 챗 재료는 전부 bookSafe를 거친다 (금지 유입 폐기 + "우리"→주인공).
  //   아이의 선택(pickedValue "-기")은 주인공의 행동으로 넘어온다. 챗 작별 카드(pickedValue(9))는 아이와의
  //   인사라 북 미사용. farewells/farewellByGoal(호명·감사)도 북 금지 — p19는 주인공 여운으로 조립.
  // mustInclude 커버리지 계약(옛 20장 쪽 번호): background(p1)·goal(p5)·helper(p7)·item(p13)를 원문 그대로 포함.
  //   ⚠️ 「item1(p10)·item2(p13)」은 낡은 표기였다(검수 2026-08-30) — 라이브는 `isV2`가 항상 참이라
  //   `deriveInjectedMustIncludeV2`의 **4축**(item 단일)이 진실이고, item1/item2 분리는 비-v2 죽은 경로다.
  //   이 넷이 두 장수 모두에서 살아남는지는 `pageMap10.test.ts`가 `BEAT_SOURCES_BY_COUNT`로 지킨다.
  // [산문 검수 루프 2026-07-08] 연출 지시어("— 긴장 예고"류)는 본문으로 받아써지는 유출 확인 → 비트에서 제거
  //   (무드는 emotion·tensionLevel 필드가 전달). 대사 부족(-15p 주범) → 위기 비명·결심 외침을 따옴표 대사로 명시.
  //   조력자 죽은 명사[J2] → p8 동행·p12 반응·p17 함께 축하로 재등장. p16↔p17 중복 → 폭발/나눔으로 분리.
  // [3차 — 편집장 판정] Q1 놀이 카드는 챗 워밍업이라 책 미반영("아무 일도 모르는데 출발" 모순의 근원).
  //   괄호 접합("논다(…하기)")은 조립 티 → 의태어 추출·"-기로" 결합 등 자연문으로. 도입·절정은 3~4문장 힌트.
  const crisisIntro1 = bookSafe(ep?.crisisIntros?.[bi]?.[0] ?? set1.crisisIntro) || set1.crisis;
  const crisisIntro2 = bookSafe(ep?.crisisIntros?.[bi]?.[1] ?? set2.crisisIntro) || set2.crisis;
  const cq1 = bookSafe(set1.crisisQuestion);
  const cq2 = bookSafe(set2.crisisQuestion);
  // [D9 북 적용] 여정형 어휘(길·나아간다·돌아가는 길)는 테마 중립 표현으로 — 집 안 이야기(family)에 이동 프레임 금지.
  const rawBeats: string[] = [
    /* p1  */ `${bookSafe(ep?.bookIntro?.[bi]) || `${state.background}. {주인공:이가} 설레는 마음으로 들어선다`} (도입 — 무대와 주인공 소개 중심으로 3~4문장. 주인공 수식은 밝고 신나는 성격만 — 슬픔이나 아쉬움이 담긴 과거 수식 절대 금지, 이야기의 문제는 아직 모른다. 놀이 장면은 다음 페이지 몫)`,
    /* p2  */ `{주인공:이는} 즐겁게 논다. (p1과 겹치는 문장 없이 — 구체적인 놀이 행동 하나를 새로 그릴 것, 다음 페이지의 발견과 대비되는 밝은 장면)`,
    /* p3  */ joinBits("한창 놀던 그때.", bookSafe(ep?.sense) || "저 앞에서 낯선 낌새가 느껴진다", `{주인공:이가} 놀이를 멈추고 다가가 살펴본다.`, pickedValue(1) && `(다가가는 방식: ${pickedValue(1)} — 자연스러운 문장으로)`),
    /* p4  */ `${bookSafe(ep?.situation) || `${josa(goalLabel, "이/가")} 눈앞에 나타난다`} {주인공:이는} 깜짝 놀란다 (인물의 대사는 자르지 말고 끝까지 살릴 것)`,
    /* p5  */ joinBits(bookSafe(goalOpt.introFrag) && `${bookSafe(goalOpt.introFrag)}.`, `그 모습을 본 {주인공:이는} ${goalOpt.value}로 마음먹는다.`, "(슬퍼하는 인물이 있다면 결심 전에 눈물을 닦아 주는 위로 교감을 먼저 — 위로의 약속은 반드시 이 결심 내용과 한 호흡으로 이어지게, 결심과 다른 것을 약속하지 말 것. 인물이 없으면 왜 이 결심이 도움이 되는지 한 문장. 큰 외침 대사는 다음 페이지 몫)"),
    /* p6  */ joinBits(`{주인공:이가} 큰 소리로 외친다.`, bookSafe(ep?.goalResults?.[bi]) || bookSafe(pickedResult(2)) || "마음을 정하고 씩씩하게 나선다.", "(외침은 따옴표 대사로)"),
    /* p7  */ joinBits(`막 나서려는데 ${bookSafe(helperOpt.introFrag) || `${josa(helperLabel, "이/가")} 다가온다`}.`, `함께 가자며 ${bookSafe(helperOpt.result) || `${josa(helperLabel, "이/가")} 앞장선다.`}`),
    /* p8  */ joinBits(`${josa(helperLabel, "과/와")} 도란도란 이야기꽃을 피우며 신이 난다.`, bookSafe(transitionFor(theme, "S3")) || "그렇게 즐거운 시간이 이어진다. 바로 그때!"),
    /* p9  */ joinBits(crisisIntro1, cq1 && `"${cq1}" 하고 {주인공:이가} 놀라 외친다(따옴표 대사로).`, `첫 번째 위기: ${set1.crisis}`),
    /* p10 */ joinBits(`{주인공:이가} ${josa(sol1.item, "을/를")} 꺼냈다!`, bookSafe(sol1.result) || bookSafe(pickedResult(4)) || `${sol1.value}로 위기를 넘는다.`, `(위기를 넘긴 뒤 ${josa(helperLabel, "과/와")} "휴, 다행이야" 하고 마음을 쓸어내리는 짧은 대사 교감 한 줄 — "안도" 같은 어른 단어는 쓰지 말 것)`),
    /* p11 */ joinBits("위기를 넘고 나니,", bookSafe(ep?.glimpses?.[bi]) || "다음 할 일이 눈에 들어온다", pickedValue(5) && `${pickedValue(5)}로 한다.`, "(감탄 문장은 주인공이 외치는 따옴표 대사로, 나머지는 서술로)"),
    /* p12 */ joinBits(crisisIntro2, `"조심해!" ${josa(helperLabel, "이/가")} 깜짝 놀라 외치며 멈춘다.`, `두 번째 위기: ${set2.crisis}`, `(앞 장의 신나는 전진에서 "그런데 그때!" 하고 꺾이도록 이어 쓸 것)`),
    /* p13 */ joinBits(cq2 && `"${cq2}" 하고 {주인공:이가} 소리친다(따옴표 대사로).`, `{주인공:이가} 침착하게 ${josa(sol2.item, "을/를")} 꺼내 든다!`),
    /* p14 */ `${bookSafe(sol2.result) || bookSafe(pickedResult(6)) || `${josa(sol2.item, "이/가")} 위기를 해결한다!`} ${josa(goalLabel, "이/가")} 코앞이다!`,
    /* p15 */ `${bookSafe(ep?.climaxes?.[bi]) || bookSafe(climaxLineFor(theme, gi)) || `{주인공:이가} 마지막 힘을 내자 ${josa(goalLabel, "이/가")} 이루어진다`} (절정 장면 — 3~4문장으로 풍성하게)`,
    /* p16 */ joinBits(`"해냈다!" 하고 {주인공:이가} 외친다.`, bookSafe(pickedResult(7)) || "폴짝폴짝 뛰며 만세를 부른다."),
    /* p17 */ `${josa(helperLabel, "과/와")} 함께 축하 놀이(${pickedValue(7) || "신나게 축하하기"})를 한다. 모두가 어울려 웃는다`,
    /* p18 */ joinBits("실컷 기뻐한 뒤,", bookSafe(ep?.echoes?.[bi]) || bookSafe(transitionFor(theme, "S5")) || "마음이 차분해진다.", pickedValue(8) && `${pickedValue(8)}로 했다`, `(도움받은 인물이 있다면 "고마워!" 인사를 대사로)`),
    /* p19 */ `하루를 마무리하며, {주인공:이는} 오늘 있었던 일을 하나씩 떠올린다. 마음이 뿌듯하게 차오른다`,
    /* p20 */ joinBits(bookSafe(ep?.bookEnding?.[bi]) || joinBits(bookSafe(farewellSignalFor(theme)) || "어느새 하늘이 저녁빛으로 물든다.", "{주인공:이는} 오늘을 가슴에 안고 포근하게 하루를 닫는다"), `("잘 자" 같은 짧은 잘 자 인사 한마디는 대사로 허용 — 그 외는 조용한 서술로)`),
  ];
  // [골든템플릿 v2] 1위기 20p 맵 (놀이→복선→위기→착지→절정→회수). 마무리 압축(결심+외침·해냈다+축하 병합, 절정 p16).
  const v2Beats: string[] = [
    /* p1  도입 */ `${bookSafe(ep?.bookIntro?.[bi]) || `${state.background}. {주인공:이가} 설레는 마음으로 들어선다`} (도입 — 무대와 주인공 소개 3~4문장. 밝고 신나는 성격만, 이야기의 문제는 아직 모른다. 놀이는 다음 페이지)`,
    /* p2  놀이 */ `{주인공:이는} 즐겁게 논다. (구체적인 놀이 행동 하나, 다음 페이지의 발견과 대비되는 밝은 장면)`,
    /* p3  낌새 */ joinBits("한창 놀던 그때.", bookSafe(ep?.sense) || "저 앞에서 낯선 낌새가 느껴진다", "{주인공:이가} 놀이를 멈추고 다가가 살펴본다.", pickedValue(1) && `(다가가는 방식: ${pickedValue(1)})`),
    /* p4  상황공개 */ `${bookSafe(ep?.situation) || `${josa(goalLabel, "이/가")} 눈앞에 나타난다`} {주인공:이는} 깜짝 놀란다 (인물의 대사는 끝까지 살릴 것)`,
    /* p5  결심+외침 */ joinBits(bookSafe(goalOpt.introFrag) && `${bookSafe(goalOpt.introFrag)}.`, `그 모습을 본 {주인공:이는} ${goalOpt.value}로 마음먹고 큰 소리로 외친다.`, bookSafe(ep?.goalResults?.[bi]) || `"내가 꼭 도와줄게!"`, "(결심의 외침은 따옴표 대사로)"),
    /* p6  조력자등장 */ joinBits(`막 나서려는데 ${bookSafe(helperOpt.introFrag) || `${josa(helperLabel, "이/가")} 다가온다`}.`, `함께 가자며 ${bookSafe(helperOpt.result) || `${josa(helperLabel, "이/가")} 앞장선다.`}`),
    /* p7  동행출발 */ joinBits(`${josa(helperLabel, "과/와")} 도란도란 이야기하며 신이 나 길을 나선다.`, bookSafe(transitionFor(theme, "S3")) || "즐거운 발걸음이 이어진다."),
    /* p8  걸림돌·놀이 */ joinBits(bookSafe(ep?.obstaclePlay?.bubble) || "가는 길에 작은 장난이 벌어진다", pickedValue(4) && `${pickedValue(4)}로 까르르 웃는다.`, "(도구 없이 웃음 한 박자 — 다음 위기와 밝게 대비)"),
    /* p9  전진 */ joinBits("웃음을 뒤로하고 {주인공:이는} 다시 씩씩하게 나아간다.", pickedValue(5) && `${pickedValue(5)}.`),
    /* p10 복선 */ `${bookSafe(ep?.glimpses?.[bi]) || "그런데 저 앞에 뭔가 심상치 않다"} (다음 위기를 예고하는 신호 — 긴장이 살짝 올라간다)`,
    /* p11 위기도입 */ joinBits("그런데 그때!", crisisIntro1, `${josa(helperLabel, "이/가")} 깜짝 놀라 멈춘다.`),
    /* p12 위기외침 */ joinBits(cq1 && `"${cq1}" 하고 {주인공:이가} 놀라 외친다(따옴표 대사로).`, `가슴이 쿵쾅쿵쾅! 하지만 {주인공:이는} 포기하지 않는다.`),
    /* p13 착지(동료활약) */ joinBits(`{주인공:이가} ${josa(helperLabel, "과/와")} 힘을 합쳤다!`, bookVoiceResult(sol1.result) || `${josa(sol1.item, "으로/로")} 위기를 넘겼어요!`, `(위기를 넘긴 뒤 "휴, 다행이야" 하고 마음을 쓸어내리는 짧은 대사 한 줄 — "안도" 같은 어른 단어 금지)`),
    /* p14 위기넘김 */ `위기를 넘기고 나니 ${josa(goalLabel, "이/가")} 코앞이다! {주인공:이는} 두 눈이 반짝인다`,
    /* p15 절정직전 */ `{주인공:이가} 마지막 힘을 그러모은다. (절정 직전 — 숨을 한 번 고르고 크게 도약하는 한 박자)`,
    /* p16 절정 */ `${bookSafe(ep?.climaxes?.[bi]) || bookSafe(climaxLineFor(theme, gi)) || `{주인공:이가} 해내자 ${josa(goalLabel, "이/가")} 이루어진다`} (절정 — 3~4문장으로 풍성하게)`,
    /* p17 해냈다+축하 */ joinBits(`"해냈다!" 하고 {주인공:이가} 외친다.`, bookSafe(pickedResult(7)) || "폴짝폴짝 뛰며 만세를 부른다.", `${josa(helperLabel, "과/와")} 얼싸안고 함께 기뻐한다.`),
    /* p18 회수 */ joinBits("기쁨이 가라앉을 즈음,", bookSafe(ep?.echoes?.[bi]) || "미처 챙기지 못한 다른 일도 뜻밖에 잘 풀린다", "(반대 목표가 뜻밖에 되갚아지는 따뜻한 장면)"),
    /* p19 되짚기+고마움 */ joinBits("하루를 마무리하며 {주인공:이는} 오늘 있었던 일을 하나씩 떠올린다.", `${helperLabel}에게 "정말 고마워!" 하고 인사한다.`, "마음이 뿌듯하게 차오른다"),
    /* p20 작별+훅 */ joinBits(bookSafe(ep?.bookEnding?.[bi]) || joinBits(bookSafe(farewellSignalFor(theme)) || "어느새 하늘이 저녁빛으로 물든다.", "{주인공:이는} 오늘을 가슴에 안고 포근하게 하루를 닫는다"), `("잘 자" 같은 짧은 인사 한마디는 대사로 허용)`),
  ];
  /**
   * 옛 20비트 → 15장 (2026-08-04 전환).
   *
   * 비트는 **역할**로 맞췄다. 새 15장 규격은
   *   도입·놀이·발견·곤경·결심조력자·이동·걸림돌·본무대·위기·착지·절정·축하·회수·되짚기·작별
   * 이고, 옛 20비트에서 같은 역할을 하던 쪽을 골랐다. 버려지는 비트(조력자등장·전진·위기외침·
   * 위기넘김·절정직전)는 새 규격이 이웃 쪽에 합쳐 놓은 것들이다.
   * beatOverrides도 **옛 페이지 번호**로 저작돼 있어 같은 표를 통과시킨다.
   */
  const legacyBeats = isV2 ? v2Beats : rawBeats;
  /**
   * mustInclude 커버리지 계약이 옛 두 쪽에 나뉘어 있다 —
   *   옛 13(착지) = 아이가 고른 **도구**(sol1.item) · 옛 14(위기넘김) = **목표**(goalLabel) "코앞이다"
   * 새 p10(착지)은 그 둘을 한 쪽에 담으므로 비트도 **이어 붙인다.** 하나만 고르면 아이가
   * 고른 것 중 하나가 책에서 사라진다(2026-08-04 실측: 13만 쓰면 목표, 14만 쓰면 도구가 빠졌다).
   */
  // 🔴 예전엔 여기 `PAGE_15_FROM_20` + `MERGED_INTO_P10 = 14` 한 줄이 박혀 있어 **장수를 안
  //    따라갔다** — 컷오버해도 본문이 15장 비트로 조립되던 자리다(2026-08-30 N=10 예행에서 발견).
  //    출처표는 `pageMap10.ts`의 `BEAT_SOURCES_BY_COUNT`가 진실이고, 병합 규칙(한 쪽이 옛 여러
  //    쪽의 비트를 이어 받는 것)도 거기 산다. 15장 결과는 옛 코드와 byte-동일이다(테스트가 강제).
  const beats = beatSourcesFor(STORYBOOK_PAGE_COUNT).map((sources) =>
    sources
      .map((legacyPage) => ep?.beatOverrides?.[legacyPage]?.[bi] ?? legacyBeats[legacyPage - 1])
      .filter(Boolean)
      .join(" "),
  );

  // ── 결정론 최종 산문(storyText) — rawBeats 병렬. null=미저작(→소비자 LLM 폴백). ──
  // 존댓말 저작, 팔레트 슬롯 유지, 연출지시/메타라벨 없음. Phase B에서 페이지·테마별로 채운다.
  // 인덱스 = page-1. sub()로 {주인공}·이름 치환은 방출 시 일괄 적용.
  const rawProse: Array<string | null> = new Array(beats.length).fill(null);
  // [선택 반영 2026-07-13] 아이가 고른 카드의 행동을 책 본문에 주입. bookFrag(저작) > result 존댓말변환 > value.
  //   턴(0-based): Q1 출발=0 · Q2 접근=1 · Q5 걸림돌=4 · Q6 전진=5 · Q8 축하=7.
  /**
   * [번역 2026-08-22] 카드를 못 잡은 자리의 폴백. 실측: 라이브 영어 책에서 «Byeoli 신나게 놀았어요»가
   * 나왔다 — 아이가 자유입력했거나 답이 밀려 카드 id가 안 맞으면 이 문자열이 그대로 들어간다.
   * 폴백은 **degraded 경로**라 아이템 같은 구체를 담지 않는다(그 낱말도 한국어라 또 샌다).
   */
  const FALLBACK_EN: Record<string, string> = {
    "신나게 놀았어요": "played and played",
    "살금살금 다가가 보았어요": "crept closer for a look",
    "씩씩하게 지나갔어요": "made it past, brave as anything",
    "차근차근 나아갔어요": "kept going, step by step",
    "폴짝폴짝 뛰며 기뻐했어요": "hopped up and down with joy",
  };
  /** 🔴 폴백도 **권 단위 언어**를 따른다 — `input.language`를 직접 보면 미번역 권에 영어가 샌다(2026-09-01). */
  const langFallback = (ko: string): string =>
    (bookLang === "en" ? FALLBACK_EN[ko] : undefined) ?? ko;

  const actOf = (turn: number, kind: RegExp, fallbackKo: string): string => {
    const fallback = langFallback(fallbackKo);
    const a = input.allAnswers[turn];
    // [가드 2026-07-13] 턴 위치만 믿지 않는다 — 부분 answers·재개로 답이 밀리면 엉뚱한 풀의 카드가
    //   슬롯에 박힌다(테스트가 goal 카드를 Q1 자리에서 잡아냄). id가 기대한 풀이 아니면 폴백.
    const id = a?.optionId ?? "";
    if (!kind.test(id)) return fallback;
    const opt = optionById(id) as AuthoredOption | undefined;
    // [번역] 그 언어의 책 조각이 있으면 그것을 쓴다 — 없으면 한국어 저작으로 폴백(무회귀).
    const i18n = bookI18n(id, bookLang)?.bookFrag;
    if (i18n) return i18n;
    // 언어판이 없으면 **한국어 저작으로 내려가지 않는다** — 그 쪽만 한국어가 되느니 폴백이 낫다.
    if (bookLang && bookLang !== "ko") return fallback;
    if (opt?.bookFrag) return opt.bookFrag;
    // [폴백 안전화 2026-07-13] 챗 result는 다음 턴을 끄는 훅("어? 그런데 어디서 소리가 들려")을 달고 있다.
    //   그대로 책에 넣으면 챗이즘이 샌다(파일럿에서 실측) → 훅 문장을 떨어내고 남은 절만 쓴다.
    const raw = bookVoiceResult(opt?.result);
    const kept = raw.split(/(?<=[!?.…])\s*/).filter((x) => !/^어[?!]|무슨 소리|소리가 들려|소리가 나/.test(x));
    return (kept.join(" ").trim() || fallback).replace(/\.$/, "");
  };
  const fillChoiceSlots = (s: string): string => s
    .replaceAll("%PLAY_ACT%", actOf(0, /\.play\.\d$/, "신나게 놀았어요"))
    .replaceAll("%APPROACH_ACT%", actOf(1, /\.explore\./, "살금살금 다가가 보았어요"))
    .replaceAll("%OBSTACLE_ACT%", actOf(4, /\.obstacle\.[ab]$/, "씩씩하게 지나갔어요"))
    .replaceAll("%MID_ACT%", actOf(5, /\.mid\d\.[ab]$/, "차근차근 나아갔어요"))
    .replaceAll("%CELEBRATE_ACT%", actOf(7, /\.celebrate\.\d$/, "폴짝폴짝 뛰며 기뻐했어요"));

  // p1(도입)·p2(놀이) 저작 — (theme, background)별 테이블. 미저작이면 null 유지(→ 소비자 LLM 폴백).
  // p1은 분기마다 마지막 줄이 다르고(아이가 고른 목표를 가리킨다), 가족 s1·s2는 p2까지 갈린다.
  /**
   * [번역 2026-08-22] 책 언어별 산문 테이블. **없으면 한국어로 폴백한다** — 아직 안 옮긴 책이
   * 빈 책으로 나가는 것보다 낫고, 폴백했다는 사실은 `gen_book_prose --lang`이 미번역 목록으로 알린다.
   * 챗은 언제나 한국어라 이 분기는 책 조립에만 걸린다.
   */
  const introP = langIntro ?? introProseFor(theme, state.background, bi);
  const playP = (en ? playProseEn(theme, state.background, bi) : null) ?? playProseFor(theme, state.background, bi);
  // p1·p2 주입은 아래 `fillSlots` 정의 뒤로 옮겼다 — 10장 계약이 %PLAY_ACT%(p1)·%APPROACH_ACT%(p2)를
  // 이 두 쪽으로 당겼는데, 여기서는 치환도 드롭도 안 걸려 **원시 토큰이 책에 그대로 인쇄된다**.
  // p3-15(본문) 저작 — (theme, seed, branch) 테이블. 조력자·도구 슬롯은 josa 정확히 주입(이미지-텍스트 정합).
  //   미저작 (seed,branch)=null → 해당 범위 폴백.
  // [2026-07-30 감사 F3] %ITEM1%/%ITEM1_을%/%ITEM2%/%ITEM2_을%/%SOL2_ACT% 치환 삭제 —
  //   골든템플릿 v2 전면 적용 후 48개 저작 배열 어디에도 없는 죽은 토큰(센서스 0건).
  //   토큰 어휘는 choiceSlotCoverage.test.ts의 화이트리스트 가드가 강제한다 — 새 토큰을 저작에
  //   쓰려면 여기 치환과 그 화이트리스트를 함께 갱신할 것(안 하면 원시 %TOKEN%이 책에 샌다).
  const body = langBody ?? bookBodyProseFor(theme, seed, bi);
  {
    // [탐색 정합 2026-08-08] 목표와 무관한 Q2 탐색을 **줄째로** 뺀다(APPROACH_GOAL 주석 참조).
    //   토큰만 비우면 "{주인공:이는} ." 이 남는다 → 줄 단위로 거른다. 마지막 한 줄이면 남긴다(빈 쪽 방지).
    //
    // 🔴 **이 블록은 `if (body)` 안에 있었다**(=p3 이후만). 15장에서는 `%APPROACH_ACT%`가 p3이라
    //    안 터졌지만, 10장 계약은 그 토큰을 **p2**로 당긴다 — 그러면 등재해 둔 드롭이 **한 건도
    //    발동하지 않는다.** 반대 목표 사물을 정면으로 가리키는 문장이 그대로 실린다
    //    (슬롯 렌즈 2026-08-30). 그래서 p1·p2도 같은 필터를 타게 밖으로 끌어올렸다.
    const dropApproach = ((): boolean => {
      const m = /\.explore\.\d+\.([ab])$/.exec(input.allAnswers[1]?.optionId ?? "");
      if (!m) return false; // 폴백 문구는 목표 무관 → 유지
      const target = APPROACH_GOAL[`${theme}:${seed}`]?.[m[1] === "a" ? 0 : 1];
      return target != null && target !== bi;
    })();
    const dropTokens = [
      ...(dropApproach ? ["%APPROACH_ACT%"] : []),
      ...["%MID_ACT%", "%OBSTACLE_ACT%", "%CELEBRATE_ACT%"].filter((t) => DROP_SLOT.has(`${theme}:${seed}:${bi}:${t}`)),
    ];
    const cutApproach = (s: string): string => {
      if (!dropTokens.length || !dropTokens.some((t) => s.includes(t))) return s;
      const kept = s.split("\n").filter((l) => !dropTokens.some((t) => l.includes(t)));
      return kept.length ? kept.join("\n") : s;   // 마지막 한 줄이면 남긴다(빈 쪽 방지)
    };
    const fillSlots = (s: string): string => fillChoiceSlots(cutApproach(s))
      .replaceAll("%HELPER_가%", josa(helperLabel, "이/가"))
      .replaceAll("%HELPER_와%", josa(helperLabel, "과/와"))
      // [번역] 조사가 없는 언어의 산문은 %HELPER% 하나만 쓴다. 한국어 산문엔 이 토큰이 없어
      //   이 줄은 무해하다(치환 대상 0건) — 그래서 언어 분기 없이 그냥 둔다.
      .replaceAll("%HELPER%", helperLabel)
      // %SOL1_ACT% = 아이가 고른 solution의 행동절(존댓말). bookFrag(책 전용 저작) > result 존댓말화 > item 폴백.
      // [v4.1 2026-08-07] 챗 result가 구판 책 장면을 전제해 신판과 충돌(렌즈 감사 8/8권) → 책 전용 필드 우선.
      // [번역] 해법 조각도 책에 인쇄된다 — 언어판 > 한국어 저작 > 결과문 존댓말화 > 아이템 폴백.
      .replaceAll("%SOL1_ACT%", bookI18n(sol1.id, bookLang)?.bookFrag
        || (bookLang && bookLang !== "ko"
          ? "found a way through together!"   // degraded 경로 — 아이템 낱말도 한국어라 담지 않는다
          : sol1.bookFrag || bookVoiceResult(sol1.result) || `${josa(sol1.item, "으로/로")} 위기를 넘겼어요!`));
    // 🔴 p1·p2도 **같은 필터**를 탄다. 옛 코드는 p1을 치환 없이(`rawProse[0] = introP`),
    //    p2를 `fillChoiceSlots`만(드롭 없이) 넣었다. 15장에선 그 두 쪽에 아이 선택 토큰이
    //    없어서 무해했지만, 10장은 %PLAY_ACT%를 p1로 %APPROACH_ACT%를 p2로 당긴다 —
    //    그대로 두면 p1에 원시 «%PLAY_ACT%»가 인쇄되고 탐색 드롭이 죽는다(ADR-0047).
    // [번역 2026-08-31] 조사 없는 언어는 조력자 라벨이 «the puppy»처럼 관사째 들어와 줄 첫머리에
    //   소문자로 설 수 있다(「%HELPER% tiptoed over」 → 「the puppy tiptoed over」). 한국어는 대소문자가
    //   없어 무해하므로 언어판에서만 줄 첫 글자를 세운다. 토큰·따옴표로 시작하는 줄은 그대로.
    const finish = (s: string): string => (bookLang && bookLang !== "ko")
      ? s.split("\n").map((l) => l.replace(/^([a-z])/, (c) => c.toUpperCase())).join("\n")
      : s;
    if (introP) rawProse[0] = finish(fillSlots(introP));
    if (playP) rawProse[1] = finish(fillSlots(playP));
    if (body) {
      for (let i = 0; i < body.length && 2 + i < rawProse.length; i++) {
        rawProse[2 + i] = finish(fillSlots(body[i]));
      }
    }
  }

  /** `causalLink` — 「앞 쪽의 결과로 이 쪽이 벌어진다」. 표와 사고 이력은 `CAUSAL_BY_COUNT` 주석. */
  const CAUSAL = causalFor(STORYBOOK_PAGE_COUNT);

  const dist = getPageDistribution("strong", STORYBOOK_PAGE_COUNT);
  const phaseOf = (page: number): ChatPhase =>
    (Object.entries(dist).find(([, pages]) => pages.includes(page))?.[0] ?? "F") as ChatPhase;
  const roles = assignPageRoles(STORYBOOK_PAGE_COUNT);
  const MOOD = moodBands(STORYBOOK_PAGE_COUNT);
  const moodOf = (page: number): "setup" | "rising" | "climax" | "resolution" =>
    MOOD.setup.includes(page) ? "setup"
      : MOOD.rising.includes(page) ? "rising"
        : MOOD.climax.includes(page) ? "climax"
          : "resolution";
  // [북 세계 규칙] childName 미사용 — 잔존 {이름} 토큰은 방어적으로 주인공으로 치환 (가드가 아이 이름 유출 0을 강제).
  const sub = (s: string) => subNameTokens(s, hero, hero);
  /* 🔴 [2026-09-01] 조사 토큰은 **한국어 산문에서만** 조사다. `{주인공:이는}`이 영어 쪽에 남아 있으면
     josa()가 음역 이름 뒤에 한글을 붙여 «Byeoli이는 looked at the nest quietly.»가 된다 — 아래
     summary_ko 주석이 요약에서 이미 겪은 바로 그 사고인데, 번역본이 생기면서 **본문에도** 생겼다.
     실측(2026-09-01 렌더 전수): nature-s0B 4줄 · friendship-s0B 1줄 × 두 선택 = 10줄.
     후보 JSON을 고치는 것만으로는 다음 번역이 또 넣는다 — 그래서 «언어»에서도 끊는다.
     (검사기 쪽 방어는 check_book_prose.ts의 「조사 토큰」 게이트가 한 쌍으로 맡는다.)

     🔴 **적용 범위 = 저작 산문뿐이다.** 한 번 `sub()` 전체에 걸었다가 회귀를 냈다(검수 FAIL):
     맨 토큰 뒤 한글까지 지우려고 `/\{주인공\} ?[가-힣]+/`를 붙였더니 `[가-힣]+`가 조사와 어절을
     구별 못 해 **beat의 첫 어절을 통째로 삼켰다** — 「별이가 외친다」→「Byeoli.」 동사 소실 포함
     360개 중 155개(43%). beat는 한국어 무대지시이고 이미지 프롬프트로 들어간다(절대룰 #8의 그 경로).
     교훈: 조사를 «떼는» 일은 그 줄이 실제로 그 언어일 때만 뜻이 있다. 산문만이 그렇다. */
  const subProse = (s: string) =>
    subNameTokens(bookLang && bookLang !== "ko" ? s.replace(/\{주인공:[^}]*\}/g, "{주인공}") : s, hero, hero);
  /* 요약 전용 — **한국어 이름 그대로**. 요약은 책에 안 실리고 «제목 고르기» 팝업(진입 전)에만 뜨는데,
     그 화면은 한국어라 음역 이름을 넣으면 «Byeoli이는»이 된다(조사가 한글이니까). 아래 summary_ko 참조. */
  const heroKo = (input.heroName ?? "").trim() || "우리 친구";
  const subKo = (s: string) => subNameTokens(s, heroKo, heroKo);
  // 조연 정체 — story-questions(초상 선생성)와 **같은 함수**로 파생한다. companionCast.ts 주석 참조.
  const cast = deriveCompanionCast(theme, input.allAnswers, input.variationSeed, input.heroName);

  // [T7 이미지 결정론] 페이지별 고정 배경·소품 컬럼 — 미저작 에피소드는 null(sceneSpec 현행 유지)
  const sceneCols = isV2 ? sceneColumnsFor(theme, seed, bi, STORYBOOK_PAGE_COUNT) : null;
  // [R3] 산문이 부르는 조역(참조 초상 없음) — 미저작 에피소드는 undefined = 프롬프트 무변경.
  const sceneExtras = isV2 ? sceneExtrasFor(theme, seed, bi) : undefined;

  const outline20 = beats.map((beat, i) => {
    const page = i + 1;
    const phase = phaseOf(page);
    return {
      page, phase, beat: sub(beat), emotion: CURVES.emotions[i],
      storyAct: ACT_BY_PHASE[phase], tensionLevel: CURVES.tension[i],
      // 🔴 두 번 낡았던 자리다. 구 20장 밴드(3/13/17)일 때는 "resolution"이 한 번도 안 나왔고,
      //    15장으로 고친 리터럴(3/10/12)을 10장에 대면 **climax·resolution이 둘 다 0쪽**이 된다
      //    (p11-12·p13-15가 없으므로 p4 이후가 전부 rising). 그래서 리터럴을 버리고
      //    5막 분포에서 파생한다 — 프롬프트(structureBlock)가 싣는 그 밴드와 **같은 한 출처**다.
      visualMood: moodOf(page),
      nextPageHook: page % 2 === 0 && page < STORYBOOK_PAGE_COUNT,
      pageRole: roles[i], causalLink: CAUSAL[i],
      ...(rawProse[i] ? { storyText: subProse(rawProse[i]!) } : {}),
      // [SceneSpec 2026-07-17] 이미지 경로 전용 구조화 장면 — beat(산문·검수용)와 병렬. v2만.
      ...(isV2
        ? {
            sceneSpec: buildSceneSpecForPage(page, {
              beat: sub(beat),
              // [D19] 결정론 산문이 있으면 그림도 그것을 본다(없으면 beat 폴백).
              storyText: rawProse[i] ? subProse(rawProse[i]!) : undefined,
              // [R2] 앞 쪽 본문 — «이 쪽의 새 것»을 프롬프트가 알아보게 하는 비교 대상(p1은 없다).
              prevAction: i > 0 && rawProse[i - 1] ? subProse(rawProse[i - 1]!) : undefined,
              // [R3] 그 쪽 산문이 부르는 조역 — 캐스트 밖이지만 그려야 하는 인물.
              extras: sceneExtras?.[page],
              emotion: CURVES.emotions[i],
              // [R1] 캐스트 줄에 실릴 주인공 얼굴 지시. 감정 낱말은 PAGE MOOD로 그대로 간다.
              heroFace: CURVES.heroFace[i],
              background: state.background,
              heroName: hero,
              helperName: helperLabel,
              helpeeName: bookI18n(goalOpt.id, bookLang)?.helpeeName ?? goalOpt.helpee?.name,
              // [V1] 곁가지 생물 — 사건과 무관하게 배경에 사는 작은 존재(시드당 1종).
              critter: critterFor(theme, seed) ?? undefined,
              // [W1·G1] 저작된 군중 쪽·내면 외화 조회에 쓴다.
              theme,
              seed,
              branch: bi,
              // 팔레트의 helpee.pages는 **옛 20장 번호**로 저작돼 있다(2026-08-04 전환).
              // 버려진 쪽은 remapPages가 가장 가까운 남은 쪽에 붙인다 — 안 그러면 조연이 책에서 증발한다.
              // [상태 아크 p5 2026-09-16] pagesByBook["s{시드}{분기}"]가 있으면 그 권에서 우선.
              helpeePages: (() => {
                const pg = goalOpt.helpee?.pagesByBook?.[`s${seed}${bi === 1 ? "B" : "A"}`] ?? goalOpt.helpee?.pages;
                return pg ? remapPagesFor(pg, STORYBOOK_PAGE_COUNT) : undefined;
              })(),
              // 팔레트 expressions도 **옛 20장 키**다(helpee.pages와 같은 사정). 키를 새 쪽으로 옮긴다.
              // [상태 아크 2026-09-16] goal 공유 권은 expressionsByBook["s{시드}{분기}"]가 있으면 통째 대체.
              helpeeExpressions: (() => {
                const ex = goalOpt.helpee?.expressionsByBook?.[`s${seed}${bi === 1 ? "B" : "A"}`] ?? goalOpt.helpee?.expressions;
                return ex
                  ? Object.fromEntries(Object.entries(ex).map(([k, v]) => [newPageOfFor(Number(k), STORYBOOK_PAGE_COUNT), v]))
                  : undefined;
              })(),
              scenery: sceneCols?.[page]?.scenery,
              props: sceneCols?.[page]?.props,
              /* [샷 배치 2026-09-02] 사물 샷이 담는 것 — 그 쪽이 `shot: "object"`일 때만 쓰인다. */
              focus: sceneCols?.[page]?.focus,
              /* [책 팔레트] 열 장이 같은 계절·색온도를 쓰게 하는 권 단위 앵커. */
              palette: bookPaletteFor(theme, seed) ?? undefined,
            }),
          }
        : {}),
    };
  });

  // ── factPack — LLM 스키마(summary.ts)와 같은 키 구성. V2 필드 항상 채움. ──
  const factPack: Record<string, unknown> = {
    protagonistGoal: sub(goalOpt.value),
    dream: sub(goalOpt.value),
    keyLocations: [state.background],
    // [단일 소스 2026-07-20] helper·helpee 파생은 companionCast.ts에만 둔다 —
    //   story-questions가 초상 선생성용으로 같은 값을 필요로 하는데, 두 곳이 각자
    //   계산하면 미리 그린 조연이 책의 조연과 달라진다(절대룰 #8).
    //   humanForm/traitByWorld는 프론트 초상 생성이 주인공 종·세계관을 싣는 데 쓴다.
    keyCharacters: [
      { name: hero, role: "other", trait: sub("용감하고 호기심 많은 주인공") },
      ...(cast.helper ? [cast.helper] : []),
      ...(cast.helpee ? [cast.helpee] : []),
    ],
    conflictSeed: sub(set1.crisis),
    childPreferences: { likes: [pickedValue(0), pickedValue(7)].filter(Boolean).map(sub), dislikes: [] },
    // ⚠️ sub() 금지 — 테스트 계약이 factPack.mustInclude를 deriveInjectedMustIncludeV2 원본 출력과 deepEqual 비교함
    mustInclude,
    ...(theme === "magic" ? { magicalRule: sub(`${josa(sol1.item, "과/와")} ${sol2.item}의 마법은 {주인공}의 용기로 완성된다`) } : {}),
    storySpine: {
      goal: sub(goalOpt.value),
      setup: sub(bookSafe(ep?.situation) || `${state.background}에서 모험이 시작된다`),
      incitingIncident: sub(bookSafe(ep?.sense) || set1.crisis),
      conflict: sub(isV2 ? set1.crisis : `${set1.crisis}. 그리고 ${set2.crisis}`),
      attempts: (isV2 ? [pickedValue(4), pickedValue(6)] : [sol1.value, sol2.value]).map((v) => sub(bookSafe(v) || v)),
      climax: sub(bookSafe(ep?.climaxes?.[bi]) || bookSafe(climaxLineFor(theme, gi)) || `${josa(goalLabel, "이/가")} 이루어지는 순간`),
      payoff: sub(bookSafe(ep?.echoes?.[bi]) || `${goalLabel} 목표가 이루어진다`),
      coda: sub(bookSafe(ep?.bookEnding?.[bi]) || "하루가 포근하게 닫힌다"),
    },
    protagonistPersonality: "용감하고 다정하다 — 말보다 행동으로 보여준다",
    // ⚠️ sub() 금지 — 위 mustInclude와 동일 계약(factPack.childElements도 원본 유지)
    childElements: mustInclude,
  };

  const storyAnalysis: StoryAnalysis = {
    locations: [state.background],
    protagonists: [hero],
    sideCharacters: [helperLabel].map(sub),
    objects: [sol1.item, sol2.item].map(sub),
    actions: [pickedValue(0), goalOpt.value, pickedValue(5), pickedValue(7)].filter(Boolean).map(sub),
    emotions: ["excited", "joyful"] as StoryAnalysis["emotions"],
    primaryArousal: "high",
    primaryEnergyDirection: "outward",
    visualMetaphors: [],
    mustInclude,
    dream: sub(goalOpt.value),
    conflictSeed: sub(set1.crisis),
  };

  return {
    /*
     * [언어 경계 2026-08-24 · 편집장 확정] **동화책 진입이 경계다.**
     *   진입 전(챗·미리보기·요약) = 한국어  ·  진입 후(본문·부록) = 그 책의 언어
     *   예외 하나 = **제목 추천** — 영어 책이면 영어로 준다(아이가 고른 제목이 그 책 표지가 되니까).
     *
     * 🔴 **[영어 챗 P5 · 2026-08-31 편집장 «요약=A»로 뒤집혔다]** 위 경계는 옛 결정이다.
     *
     * 경계가 «동화책 진입»이었던 것은 챗이 한국어였기 때문이다. 챗·카드가 영어로 진행되는데
     * 그 대화의 요약만 한국어로 뜨면 **아이가 방금 나눈 이야기를 못 알아본다** — 경계가
     * 화면 한가운데를 지나가 버린다. 그래서 요약도 그 책의 언어를 따른다.
     *
     * 조회는 `bookI18n`이 아니라 **`chatI18n`**이다 — 요약 원문은 팔레트 에피소드의
     * `summaries`이고 그건 챗 저작 표에 산다(`{theme}.episodes.{seed}.summaries.{bi}`, 48건).
     * 없으면 한국어 원문으로 떨어진다(폴백 계약은 책과 같다).
     *
     * 이름은 언어를 따라 갈린다: 한국어면 `subKo`(한글 원본 — `sub`를 쓰면 «Byeoli이는»이 된다),
     * 영어면 `sub`(음역 — 영어 문장에 한글이 섞이면 영어 TTS가 그 자리에서 못 읽는다).
     * 조사 문제가 «영어로도 한글 이름을 쓸 이유»였는데, **영어 문장에는 조사가 없다.**
     *
     * 소비처는 여전히 «제목 고르기» 팝업 하나다(`StoryStudio.tsx`) — 책에는 안 실린다.
     *
     * 🔴 **`bookLang`을 그대로 쓰면 안 된다** — 플래그가 OFF인데도 요약만 영어로 바뀐다.
     *    오늘도 «챗은 한국어 · 책은 영어»인 아이가 있고, 그 아이의 요약은 지금 한국어다.
     *    `resolveChatLanguage`(강등 판정 단일 지점)를 통과시켜 **플래그 OFF면 `ko`로 떨어뜨린다** —
     *    그래야 이 변경이 플래그 뒤에 머문다. 자가 검토에서 잡았다(2026-09-01).
     */
    summary_ko: ((): string => {
      const lang = resolveChatLanguage(bookLang);
      const text = chatI18n(`${theme}.episodes.${seed}.summaries.${bi}`, lang)
        ?? bookSummaryFor(theme, seed, bi);
      return (lang === "ko" ? subKo : sub)(text);
    })(),
    /* 제목은 **그 책의 언어**다(위 경계의 예외) — 아이가 여기서 고른 것이 책 표지가 된다.
       이름은 `sub`(음역)가 맞다: 영어 제목에 한글이 섞이면 영어 TTS가 그 자리에서 못 읽는다. */
    titleSuggestions: bookTitlesFor(theme, seed, bi)
      .map((t, i) => bookI18n(`${theme}.ep${seed}.title.${bi}.${i}`, bookLang)?.bookFrag ?? t)
      .map(sub) as [string, string, string],
    outline20,
    factPack,
    consistencyChecks: {
      hasGoal: true, hasConflictSeed: true,
      hasMagicalRule: theme === "magic", hasAbilityArc: false, allPhaseCovered: true,
    },
    storyAnalysis,
  };
}
