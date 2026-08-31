/**
 * companionChatLocalize.ts — 팔레트 조각을 **그 언어의 문구로 바꿔** 렌더러에 건넨다.
 *
 * ## 왜 «읽는 자리마다»가 아니라 «한 번에»인가
 * 렌더러는 에피소드 필드를 스무 곳 넘게 읽는다. 자리마다 조회를 넣으면 한 곳을 빠뜨리기
 * 쉽고, 빠뜨리면 조용하다 — 그 버블만 한국어로 나간다. 그래서 **덩어리째 한 번** 바꾸고,
 * 렌더러는 평소처럼 읽기만 한다.
 *
 * ## 한국어는 손도 안 댄다
 * `language`가 없거나 "ko"면 **원래 객체를 그대로 돌려준다**(새 객체를 만들지 않는다).
 * 그래서 한국어 경로는 이 파일이 없는 것과 완전히 같다 — `koTurnDigest.test.ts` 720턴이 증인.
 *
 * ## 없는 키는 한국어로 남는다
 * 절반만 옮긴 상태에서도 화면이 안 깨지게 하려는 것이다. «영어인데 한 버블만 한국어»가
 * 보기 싫다면 그건 **저작을 마저 하라는 신호**이지 폴백을 끄라는 신호가 아니다 —
 * 폴백을 끄면 빈 버블이 나간다. 전수 판정은 P6의 한글 누출 가드가 한다.
 */
import { mapChatStrings } from "./chatI18nKeys.ts";
import { chatI18n } from "./companionChatI18n.ts";

/** 키 → 그 언어 문구. 없으면 undefined(=한국어 폴백). */
export type ChatLookup = (key: string, language: string) => string | undefined;

/**
 * 팔레트 조각을 그 언어로. `path`는 키 앞머리(`"family.episodes.0"` 등) —
 * `id`를 가진 카드는 path와 무관하게 자기 id로 조회되므로 `""`를 줘도 된다.
 *
 * `lookup`은 테스트가 갈아 끼운다. **모든 읽는 자리가 배선됐는가**를 재려면
 * «모든 키에 라틴 문자를 돌려주는» 가짜 표를 넣고 렌더해 한글이 남는지 보면 된다
 * (`chatI18nWiring.test.ts`). 빈 표로는 «안 배선됨»과 «안 번역됨»을 구분할 수 없다.
 */
export function localize<T>(
  node: T,
  path: string,
  language: string | undefined,
  lookup: ChatLookup = chatI18n,
): T {
  if (!language || language === "ko") return node;
  return mapChatStrings(node, path, (key, ko) => lookup(key, language) ?? ko);
}

/**
 * 문자열 **하나**를 그 언어로. `localize`는 «객체의 필드»만 바꾸므로, 팔레트 헬퍼가
 * 문자열을 통째로 돌려주는 자리(인사·초대·작별 신호)는 이쪽을 쓴다.
 * ⚠️ 이 구분을 놓쳐서 인사·초대·작별이 조용히 한국어로 남았었다(2026-08-31).
 */
export function localizeText(
  text: string | undefined,
  key: string,
  language: string | undefined,
  lookup: ChatLookup = chatI18n,
): string | undefined {
  if (text === undefined || !language || language === "ko") return text;
  return lookup(key, language) ?? text;
}
