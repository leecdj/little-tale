/**
 * companionTemplates.ts — 저작 턴 렌더러 (모든 문장 = 사전 저작물의 결정론 조립).
 * spec 2026-07-06 § ③ → [완전저작 spec 2026-07-07 §③] LLM 슬롯·Tier 렌더러 소멸, renderAuthoredTurn이 대체.
 */
// 📢 문구 수정 시: 읽어주기 오디오는 텍스트 해시 캐시(generate-tts q2 글로벌)라 자동 재합성 — 별도 작업 불필요.
import { josa } from "../koreanJosa.ts";
import { framesFor, KO_FRAMES as KO, type ChatFrames } from "./companionChatFrames.ts";
import { localize, localizeText, type ChatLookup } from "./companionChatLocalize.ts";
import { nameForBookLanguage } from "../romanizeKorean.ts";
import type { AuthoredOption, AuthoredSolution, ExploreNoun, SeedApproach, FarewellOption } from "./companionPalette.ts";
import {
  BUBBLE_SPLIT,
  paletteV2For,
  resultOf,
  greetingFor,
  greetingChatFor,
  poolFor,
  explorePairFor,
  crisisIntroFor,
  transitionFor,
  climaxLineFor,
  rotatedPairV2,
  optionById,
  goalPairForSeed,
  helperPairForSeed,
  challengeSetV2For,
  goalIndexFromId,
  goalIntroBubble,
  inviteFor,
  farewellSignalFor,
  episodeFor,
  episodeIndexFor,
  backgroundIndexFor,
  epGoalIdx,
  epHelperIdx,
  solutionsForHelper,
} from "./companionPalette.ts";

export type RenderedChoice = { display: string; value: string; id: string };

/** [북 연동 2026-07-08] {이름}/{주인공} 토큰 치환 — 챗 렌더러와 북 조립이 공유 (치환 규칙 단일 소스). */
export function subNameTokens(s: string, childName: string, heroName: string): string {
  return s.replace(/\{이름:호격\}/g, josa(childName, "아/야"))
    .replace(/\{주인공:이야\}/g, josa(heroName, "이야/야"))
    .replace(/\{이름:이가\}/g, josa(childName, "이가/가"))
    .replace(/\{이름:이도\}/g, josa(childName, "이도/도"))
    .replace(/\{주인공:이도\}/g, josa(heroName, "이도/도"))
    .replace(/\{주인공:과와\}/g, josa(heroName, "과/와"))
    .replace(/\{주인공:이가\}/g, josa(heroName, "이가/가"))
    .replace(/\{주인공:이는\}/g, josa(heroName, "이는/는"))
    .replace(/\{주인공:을를\}/g, josa(heroName, "을/를"))
    .replace(/\{이름\}/g, childName)
    .replace(/\{주인공\}/g, heroName);
}

/** [잔존] 프론트 companionBranchFallback의 최후 안전망 문구 — export는 drift 가드 테스트용(원문 동기 검증). */
export const VERB_FALLBACK: Record<string, [string, string]> = {
  인사놀이: ["신나게 둘러보자", "숨바꼭질하자"],
  전진: ["살금살금 가 보자", "폴짝폴짝 뛰어가자"],
  절정축하: ["신나게 춤추자", "만세 부르자"],
  여운: ["잠깐 앉아서 쉬자", "하늘을 올려다보자"],
  작별: ["또 만나자고 약속하자", "꼭 안아 주자"],
};

// ── [완전저작 spec 2026-07-07 §③] renderAuthoredTurn — 저작 팔레트 결정론 조립 ──
// 계약: spec §② 턴별 버블 소스 맵. 챗 턴의 모든 문장이 여기서 나온다 (LLM 0콜).

export type AuthoredTurnInput = {
  q: number; theme: string; seed: number;
  childName: string; heroName: string;
  // helperId = [동료 커플링 fix 2026-07-13] Q7 카드쌍을 고른 동료의 방법으로 좁히는 데 필요.
  state: { goalId?: string; helperId?: string; lastChoice?: string; lastOptionId?: string };
  /**
   * [영어 챗 P0] 이 턴을 어느 말로 조립할까. 서버가 `resolveChatLanguage`로 확정해 넘긴다
   * (flag OFF면 언제나 "ko"). 없으면 "ko" — 구 호출부·테스트가 그대로 돈다.
   *
   * ⚠️ **P0에서는 아직 아무도 읽지 않는다.** 읽는 쪽은 P1(영어 조립 경로)·P2(chatI18n 조회)다.
   *    같은 브랜치에서 이어 붙으므로 main에 죽은 필드로 도착하지 않는다.
   */
  language?: string;
  /**
   * [테스트 seam] 번역 조회를 갈아 끼운다. **운영은 절대 넘기지 않는다** — 기본값이 생성 테이블이다.
   * 왜 필요한가: 빈 테이블로는 «안 배선됨»과 «안 번역됨»을 구분할 수 없다.
   * 모든 키에 라틴 문자를 돌려주는 가짜 표를 넣고 렌더하면, 한글이 남는 자리가
   * 곧 **배선이 빠진 자리**다(`chatI18nWiring.test.ts`).
   */
  i18nLookup?: ChatLookup;
};
export type AuthoredTurn = { say: string[]; questionBubble: string; choices: [RenderedChoice, RenderedChoice] };

/** 직전 선택의 저작 결과문 — optionId 조회 실패(레거시)면 -기→-니까 결정론 변환. */
function resultBubble(
  state: AuthoredTurnInput["state"],
  F: ChatFrames,
  loc: <T>(o: T) => T,
): string {
  if (state.lastOptionId) {
    const raw = optionById(state.lastOptionId) as { value: string; result?: string } | undefined;
    // [영어 챗 P2] 카드 id로 그 언어의 result/value를 먼저 찾는다.
    const opt = raw ? loc(raw) : undefined;
    // [영어 챗 P1] 저작 result가 있으면 그것이 곧 그 언어의 문장이다.
    //   없을 때만 프레임이 인과문을 짓는다 — 여기가 언어별로 갈리는 자리.
    if (opt) return opt.result ?? F.resultCausal(opt.value);
  }
  const last = (state.lastChoice ?? "").trim();
  if (!last) return F.resultIdle();
  return F.resultCausal(last);
}

/** [폴백 · 테스트 가능] Q9 여운 질문 — ep.closing 미저작 시드의 안전망.
 *  restLead는 "…" 비의문 종결이라 꼬리로 의문 종결(/\?$/ 불변식)을 보장한다. */
export function framesRestQuestion(
  theme: string,
  F: ChatFrames = KO,
  frames = paletteV2For(theme).frames,
): string {
  const lead = frames?.restLead ?? F.restLead();
  return `${lead} ${frames?.restTail ?? F.restTail()}`;
}

/** [폴백 · 테스트 가능] Q10 작별 질문 — ep.closing 미저작 시드의 안전망. */
export function framesFarewellQuestion(
  theme: string,
  F: ChatFrames = KO,
  frames = paletteV2For(theme).frames,
): string {
  return frames?.farewellQuestion ?? F.farewellQuestion();
}

type AnyOption = AuthoredOption | AuthoredSolution | ExploreNoun | SeedApproach | FarewellOption;
/** 카드 → 렌더 결과. **id는 원본 그대로** — 저장된 답·책 조립이 이 id로 대조한다(번역해선 안 된다). */
const toChoiceWith = (o: AnyOption, loc: <T>(x: T) => T): RenderedChoice => {
  const l = loc(o);
  return { display: l.display, value: l.value, id: o.id };
};

export function renderAuthoredTurn(input: AuthoredTurnInput): AuthoredTurn {
  const { q, theme, seed, childName, heroName, state } = input;
  // [영어 챗 P1] 이 턴을 조립할 언어. 서버가 이미 강등 판정을 마친 값이 온다(`resolveChatLanguage`).
  const F = framesFor(input.language);
  /** 질문 조각 — 저작 qFrag가 있으면 그대로, 없으면 **그 언어의** 폴백.
   *  한국어는 `-기 → -ㄹ까` 어미 변환, 영어는 어미 변환이 없어 `qFrag`가 필수다.
   *  🔴 **이 함수에 새 카드 출처를 먹이면 `chatI18nKeys.ts`의 `questionSlotCardIds()`도
   *     함께 고친다** — 영어 저작 게이트가 그 목록으로 «qFrag 필수»를 강제한다. */
  /**
   * [영어 챗 P2] 팔레트 조각을 그 언어 문구로 바꾼다. 한국어면 **원래 객체 그대로**라
   * 한국어 경로는 이 줄이 없는 것과 완전히 같다(720턴 지문이 증인).
   * `path`는 키 앞머리 — id를 가진 카드는 path와 무관하게 자기 id로 조회된다.
   */
  const L = <T,>(node: T, path: string): T => localize(node, path, input.language, input.i18nLookup);
  /** 카드 하나 — id 키로 조회되므로 path가 필요 없다. */
  const LO = <T,>(o: T): T => L(o, "");
  /** 문자열 하나 — 팔레트 헬퍼가 통째로 돌려주는 자리(인사·초대·작별 신호). */
  const LS = (s: string | undefined, key: string) => localizeText(s, key, input.language, input.i18nLookup);
  /** 위기 세트 — 팔레트 배열에서 제 인덱스를 찾아 키를 만든다(인덱스 계산을 두 번 하지 않는다). */
  const LCS = <T,>(set: T): T => {
    const i = paletteV2For(theme).challengeSets.indexOf(set as never);
    return i >= 0 ? L(set, `${theme}.challengeSets.${i}`) : set;
  };
  /** 이 턴의 카드 변환 — 지역화를 물린 `toChoiceWith`. */
  const toChoice = (o: AnyOption): RenderedChoice => toChoiceWith(o, LO);
  const qf = (o: AuthoredOption) => F.qFragFallback(LO(o));
  const gi = state.goalId ? goalIndexFromId(state.goalId) ?? 0 : 0;
  const epIdx = episodeIndexFor(theme, seed);
  const bgIdx = backgroundIndexFor(theme, seed);   // 인사는 배경 축(에피소드 축과 다르다)
  /** 테마 프레임(여운·작별·축하·조력자 문구) — 그 언어 판. */
  const FR = L(paletteV2For(theme).frames, `${theme}.frames`);
  const ep = L(episodeFor(theme, seed), `${theme}.episodes.${epIdx}`); // [스토리 우선] 시드 = 한 편의 이야기
  const bi = epGoalIdx(theme, seed, state.goalId); // 에피소드 A/B 분기
  /**
   * [ADR-0048] Q1 인사는 **버블 하나**다. 화자가 밀리로 고정되며 인사에서 토큰이 사라져
   * 통짜 한 문장이 그대로 전역 씨딩되므로, ADR-0046의 «접두부 | 장소» 분할을 은퇴시켰다.
   * 그래서 Q1은 `[인사 · 초대 · 질문]` 3버블이고 **간결 계약의 Q1 예외가 없다**.
   * 되살릴 일이 생기면(= 인사에 다시 변수를 넣으면) ADR-0046을 먼저 읽을 것 — 변수 하나로 Q1 무음이 재발한다.
   */
  const say: string[] = [q !== 1 ? resultBubble(state, F, LO) : (LS(greetingChatFor(theme, seed), `${theme}.greetingsChat.${bgIdx}`)
        ?? LS(greetingFor(theme, seed, F), `${theme}.greetings.${bgIdx}`) as string)];
  let questionBubble = "";
  let pair: [RenderedChoice, RenderedChoice];

  // [간결 계약 2026-07-15] 질문 버블은 카드(qFrag) 내용을 반복하지 않는다 — 카드가 답을 담당
  //   (중복 낭독 = 아이 과부하. companionAuthoredRun.test.ts 간결 가드가 강제).
  const verbTurn = (kind: "play" | "advance" | "celebrate" | "rest", question: string) => {
    const [A, B] = rotatedPairV2(poolFor(theme, kind), seed);
    questionBubble = question;
    pair = [toChoice(A), toChoice(B)];
  };

  switch (q) {
    case 1: {
      // [안1 — 초대] 인사 → 초대 버블 → 짧은 출발 질문(경량 — 카드가 답을 담당). 레지스터 단어는 테마 저작.
      const inv = L(inviteFor(theme), `${theme}.invite`);
      say.push(LS(paletteV2For(theme).inviteChat, `${theme}.inviteChat`) ?? inv.bubble);
      const [A, B] = rotatedPairV2(poolFor(theme, "play"), seed);
      questionBubble = inv.question;
      pair = [toChoice(A), toChoice(B)];
      break;
    }
    case 2: {
      if (ep) { // 낌새 → 접근 방식 선택 (정체 공개는 Q3에서)
        /**
         * [버블 분할 · 편집장 결정 2026-09-05, 2안] 낌새는 카드 두 장이 **서로 다른 대상**을
         * 가리키는 유일한 턴이라, 한 버블에 대상 둘이 들어가 있으면 아이가 뒤엣것을 흘린다.
         * `⏎`가 있는 저작만 두 버블로 갈라진다 — 없는 저작은 지금 그대로 한 버블이다.
         * 🔴 가르는 자리는 **여기 하나뿐**이다. 다른 턴 필드에 `⏎`를 쓰면 그 글자가 그대로
         *    아이 화면에 뜬다 — `companionAuthoredRun.test.ts`의 이음매 시험이 막는다.
         */
        say.push(...(ep.senseChat ?? ep.sense).split(BUBBLE_SPLIT).map((b) => b.trim()).filter(Boolean));
        questionBubble = ep.senseQuestion;
        pair = [toChoice(ep.approaches[0]), toChoice(ep.approaches[1])];
        break;
      }
      const { a, b } = explorePairFor(theme, seed);
      questionBubble = F.exploreQuestion(a.noun, b.noun);
      pair = [toChoice(a), toChoice(b)];
      break;
    }
    case 3: {
      const [A, B] = goalPairForSeed(theme, seed);
      if (ep) { // 상황 공개 — 두 목표는 한 사건을 돕는 두 방식 (챗은 *Chat 오버라이드 우선 — 간결 계약)
        // [분기별 Q3 버블2 2026-07-20] 버블1이 이미 말한 쪽을 되풀이하지 않도록 탐색 선택으로 가른다.
        const ei = /\.explore\.\d\.b$/.test(state.lastOptionId ?? "") ? 1 : 0;
        say.push(ep.situationChatByExplore?.[ei] ?? ep.situationChat ?? ep.situation);
        questionBubble = ep.goalQuestion;
      } else {
        say.push(goalIntroBubble(theme, seed)); // [브릿지] 질문 대상 선등장
        questionBubble = F.goalQuestion(qf(A), qf(B));
      }
      pair = [toChoice(A), toChoice(B)];
      break;
    }
    case 4: {
      if (ep) say[0] = ep.goalResultsChat?.[bi] ?? ep.goalResults[bi]; // 목표 선택 결과 = 상황 문맥 포함 (부품 result 대체)
      // [간결 계약 2026-07-15] 후보 상세(introFrag·qFrag)는 카드 몫 — 단 동료★체호프의 총 셋업(둘 다
      //   나를 원한다)은 1문장 압축으로 유지 (완전 삭제 = 관계적 지분 손실, immersion judge 판정).
      const [A, B] = helperPairForSeed(theme, seed);
      const tail = FR?.helperTail ?? F.helperTail();
      say.push(F.helperArrival(LO(A).label, LO(B).label, tail));
      questionBubble = FR?.helperLead ?? F.helperLead();
      pair = [toChoice(A), toChoice(B)];
      break;
    }
    case 5:
    case 7: {
      // [골든템플릿 v2] obstaclePlay 존재 = 새 템플릿. Q5=걸림돌·놀이(도구 없음), Q7=단일 큰 위기(동료활약).
      if (ep?.obstaclePlay && q === 5) {
        say.push(ep.obstaclePlay.bubbleChat ?? ep.obstaclePlay.bubble);
        questionBubble = ep.obstaclePlay.question;
        pair = [toChoice(ep.obstaclePlay.options[0]), toChoice(ep.obstaclePlay.options[1])];
        break;
      }
      if (ep?.obstaclePlay && q === 7) {
        // 위기 = 분기별 단일 세트(crisisSingle). 도입은 세트 자체가 소유.
        // [동료 커플링 fix 2026-07-13] 카드쌍 = **Q4에서 고른 동료의 방법 2개**(solutionsForHelper).
        //   예전엔 solutions[0]/[1] = 동료A/동료B라 안 고른 동료가 위기 해결에 끼어들었다.
        const set = LCS(paletteV2For(theme).challengeSets[ep.crisisSingle?.[bi] ?? 0]
          ?? challengeSetV2For(theme, gi, 1));
        const hi = epHelperIdx(theme, seed, state.helperId);
        const [solA, solB] = solutionsForHelper(set, hi);
        say.push(set.crisisIntroChat ?? crisisIntroFor(set) ?? transitionFor(theme, "S4"));
        questionBubble = set.crisisQuestion;
        pair = [toChoice(solA), toChoice(solB)];
        break;
      }
      // [옛 2위기] Q5=위기1 / Q7=위기2 — 에피소드 crisisPick 우선, 없으면 목표 인덱스 페어링.
      const which = q === 5 ? 0 : 1;
      const set = LCS(ep
        ? paletteV2For(theme).challengeSets[ep.crisisPick[bi][which]] ?? challengeSetV2For(theme, gi, which)
        : challengeSetV2For(theme, gi, which));
      // [연결어 최우선] 원인 포함 분기별 도입 > 세트 도입 > 범용 이음새
      const intro = ep?.crisisIntros?.[bi]?.[which] ?? crisisIntroFor(set);
      if (intro) say.push(intro);
      else say.push(transitionFor(theme, which === 0 ? "S3" : "S4"));
      questionBubble = set.crisisQuestion;
      pair = [toChoice(set.solutions[0]), toChoice(set.solutions[1])];
      break;
    }
    case 6:
      // [골든템플릿 v2] 공유 놀이(Q5) 뒤 에코가 목표 분기별로 다를 때 — say[0](resultBubble 기본)을 경로별로 교체.
      //   직전 답(state.lastOptionId) = obstaclePlay 카드 → card 인덱스 판정. 없으면 카드A(0) 안전 폴백.
      if (ep?.obstaclePlay?.echoes) {
        const cardIdx = state.lastOptionId === ep.obstaclePlay.options[1].id ? 1 : 0;
        say[0] = ep.obstaclePlay.echoes[bi][cardIdx];
      }
      if (ep) say.push(ep.glimpseChat?.[bi] ?? ep.glimpses[bi]); // 다음 할 일이 눈에 들어오는 신호
      if (ep?.mids) { // [판정#6] Q6도 이야기 소유 — 여정 없는 이야기에 "가 볼까" 금지
        questionBubble = ep.mids[bi].question;
        pair = [toChoice(ep.mids[bi].options[0]), toChoice(ep.mids[bi].options[1])];
      } else if (ep?.midQuestions) { // [연결어] 목적지 명시 질문 + 이동 풀 카드
        const [A, B] = rotatedPairV2(poolFor(theme, "advance"), seed);
        questionBubble = F.midQuestion(ep.midQuestions[bi], qf(A), qf(B));
        pair = [toChoice(A), toChoice(B)];
      } else {
        verbTurn("advance", F.advanceQuestion());
      }
      break;
    case 8: {
      say.push(ep?.climaxes ? (ep.climaxChat?.[bi] ?? ep.climaxes[bi]) : climaxLineFor(theme, gi));
      // celebrateLead는 전 테마 "어떻게 하지?" 의문 종결 — 단독으로 질문 버블 성립.
      const lead = FR?.celebrateLead ?? F.celebrateLead();
      verbTurn("celebrate", lead);
      break;
    }
    case 9: {
      say.push(ep ? (ep.echoChat?.[bi] ?? ep.echoes[bi]) : transitionFor(theme, "S5")); // 상황 전체가 닫히는 여운
      // [에필로그 소유 2026-07-18] 질문·카드가 방금 버블에 나온 보상 사물을 받는다 — 죽은 명사(J2) 해소.
      //   미저작 시드는 아래 프레임 폴백(현행 문구 그대로)이라 부분 저작 상태에서도 안 깨진다.
      if (ep?.closing) {
        questionBubble = ep.closing.rest[bi].question;
        pair = [toChoice(ep.closing.rest[bi].options[0]), toChoice(ep.closing.rest[bi].options[1])];
        break;
      }
      verbTurn("rest", framesRestQuestion(theme, F, FR));
      break;
    }
    default: { // Q10 작별 — 작별 신호(세계의 저녁) → 질문
      // [사용자 검수 2026-07-16] 되짚기·다음-테마 훅 버블(farewells)은 챗에서 삭제 — 짧아도
      //   이야기에 필요 없는 예고로 판정(전 테마 일괄). 팔레트 farewells 원문은 보존(되돌리기 용이).
      // [시드별 작별 2026-07-20] 시드마다 시각이 달라 테마 공통이 시간을 거꾸로 돌릴 수 있다 → 시드 우선.
      say.push(ep?.farewellSignalChat
        ?? LS(paletteV2For(theme).farewellSignalChat, `${theme}.farewellSignalChat`)
        ?? LS(paletteV2For(theme).farewellSignal, `${theme}.farewellSignal`)
        ?? F.farewellSignal());
      // [에필로그 소유 2026-07-18] 작별 = 이야기의 그 엔티티와 하는 인사(J2) — 범용 몸동작 2장 폴백을 대체.
      if (ep?.closing) {
        questionBubble = ep.closing.farewell[bi].question;
        pair = [toChoice(ep.closing.farewell[bi].options[0]), toChoice(ep.closing.farewell[bi].options[1])];
        break;
      }
      questionBubble = framesFarewellQuestion(theme, F, FR);
      const pool = poolFor(theme, "farewell");
      pair = [toChoice(pool[0]), toChoice(pool[1])];
    }
  }

  // {이름:호격}·{주인공:이야}는 받침 판정이 필요해 치환 시점에 josa 적용 (토큰에 josa 선적용 금지).
  /**
   * [영어 챗 P1·T6] 이름은 **음역**한다 — 책이 이미 쓰는 계약과 같다(`romanizeKorean.ts`).
   * 왜: ①영어 문장 한가운데 한글이 박히면 부모가 소리 내어 읽다 끊긴다 ②**영어 TTS가
   * 그 자리에서 못 읽는다**(그게 그 파일이 생긴 이유다). 뜻이 아니라 소리를 옮기므로
   * 아이가 지은 이름이 다른 이름이 되지 않는다(별이 → Byeoli).
   * 한국어면 `nameForBookLanguage`가 원본을 그대로 돌려준다.
   */
  const nm = (n: string) => nameForBookLanguage(n, input.language);
  const sub = (s: string) => F.subNames(s, nm(childName), nm(heroName));
  return {
    say: say.map(sub),
    questionBubble: sub(questionBubble),
    choices: [
      { ...pair![0], display: sub(pair![0].display), value: sub(pair![0].value) },
      { ...pair![1], display: sub(pair![1].display), value: sub(pair![1].value) },
    ],
  };
}
