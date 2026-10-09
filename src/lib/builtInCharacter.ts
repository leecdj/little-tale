/**
 * builtInCharacter — 아이가 만든 주인공(Character)을 책 화면이 읽는 BuiltInCharacter 꼴로.
 * [2026-10-09] StoryStudio 안에 있던 것을 옮겼다 — 부모 1분 모드(`QuickBook`)가 **같은 변환**으로 책 화면에 넘겨야
 * 두 길의 책이 같은 주인공 정보를 갖는다(사본을 두면 한쪽만 고쳐진다).
 */
import type { Character } from "@/lib/bookTypes";
import { worldMetaFromPreset } from "@/lib/bookTypes";
import type { BuiltInCharacter } from "@/lib/characterModels";

// Convert custom Character to BuiltInCharacter format
export const convertToBuiltInCharacter = (
  character: Character,
  title: string,
  theme: string,
  /** 초상 URL — 이어하기 저장분은 `avatarImageUrl`이 비어 있어 storyBible에서 온다(`resolveCharacterPortraitUrl`) */
  portraitUrl?: string,
  /** 그 초상의 Vision 얼굴 상자 — 챗 원형 아바타 크롭용. `portraitUrl`과 한 쌍이다. */
  portraitFaceBox?: { x: number; y: number; w: number; h: number },
): BuiltInCharacter => {
  /**
   * 🔴 [2026-08-30] 여기 **6종짜리 사전 사본**이 있었고, 그게 `undefined 친구`의 원인이었다.
   *
   * 사본의 키는 `child·animal·dinosaur·fairy·robot·wizard`였는데 실제 `character.type`은
   * **종 이름**(`cat`·`dog`·`rabbit`·`fox`·`bear`·`lion`)이 온다. 사전에 없으니
   * `typeDescriptions[type]`이 `undefined`가 되고 `` `${undefined} 친구` ``가 그대로 저장됐다.
   * 프로덕션 표본 28건 중 **14건(50%)**이 `description: "undefined 친구"`였다.
   *
   * 조용한 실패였다 — 타입도 안 깨지고(`Record<string, string>`이라 인덱싱이 통과한다)
   * 화면에 안 보인다(`description`·`intro`는 UI 소비부가 0건). 그런데 이 값은
   * `toEdgeCharacterPayload` → `character_data`로 **저장되고 Edge로 간다**.
   * 이미지 프롬프트가 StoryBible 폴백 경로에서 `${character.description}`을 그대로 싣는다
   * (`_shared/prompts/image.ts` MAIN CHARACTER 블록).
   *
   * 고침은 사본을 지우고 **정본을 쓰는 것**이다 — `worldMetaFromPreset`(`bookTypes.ts`)이
   * 10종 전부와 안전한 폴백을 이미 갖고 있었다. 사본을 두면 종을 늘릴 때마다 또 갈린다.
   */
  const kindKo =
    character.customTypeDescription?.trim() ||
    character.speciesKo?.trim() ||
    worldMetaFromPreset(character.type).speciesKo;

  return {
    // 프리셋 삭제(2026-07-31) 후 `BuiltInCharacterId`는 'custom' 하나뿐 — 캐스트가 필요 없다.
    id: 'custom',
    name: character.name,
    authorName: character.authorName,
    description: `${kindKo} 친구`,
    color: 'from-primary to-secondary',
    imageUrl: portraitUrl ?? character.avatarImageUrl,
    portraitFaceBox,
    /* 이름 뒤 조사를 쓰지 않는다 — 프런트엔 josa 헬퍼가 없어 "민준는"처럼 틀린다(원래 그랬다).
       조사 자리를 없애면 어떤 이름이 와도 안 깨진다. */
    intro: character.signatureItem ? `${kindKo} 친구예요. 시그니처 아이템은 ${character.signatureItem}이에요!` : `${kindKo} 친구예요.`,
    personality: '따뜻하고 상냥해요',
    dream: `${theme} 이야기 속에서 멋진 모험을 하고 싶어요!`,
    likes: '새로운 모험, 친구들과 놀기, 재미있는 이야기',
  };
};
