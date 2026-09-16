export type CharacterType = 'child' | 'rabbit' | 'cat' | 'dog' | 'fox' | 'bear' | 'lion' | 'dinosaur' | 'fairy' | 'wizard';

/** Edge `worldBuilding` / 이미지·스토리 일관성용 */
export type CharacterWorldType = 'human' | 'animal' | 'fantasy' | 'custom';

const PRESET_WORLD: Record<CharacterType, { characterType: CharacterWorldType; species: string; speciesKo: string }> = {
  child: { characterType: 'human', species: 'human', speciesKo: '어린이' },
  rabbit: { characterType: 'animal', species: 'rabbit', speciesKo: '토끼' },
  cat: { characterType: 'animal', species: 'cat', speciesKo: '고양이' },
  dog: { characterType: 'animal', species: 'dog', speciesKo: '강아지' },
  fox: { characterType: 'animal', species: 'fox', speciesKo: '여우' },
  bear: { characterType: 'animal', species: 'bear', speciesKo: '곰' },
  lion: { characterType: 'animal', species: 'lion', speciesKo: '사자' },
  dinosaur: { characterType: 'fantasy', species: 'dinosaur', speciesKo: '공룡' },
  fairy: { characterType: 'fantasy', species: 'fairy', speciesKo: '요정' },
  wizard: { characterType: 'fantasy', species: 'wizard', speciesKo: '마법사' },
};

export function worldMetaFromPreset(type: CharacterType): {
  characterType: CharacterWorldType;
  species: string;
  speciesKo: string;
} {
  return PRESET_WORLD[type] ?? PRESET_WORLD.child;
}

/** Supabase Edge Functions용 캐릭터 페이로드 (세계관 필드 포함) */
export function toEdgeCharacterPayload(
  builtIn: {
    id?: unknown;
    name: string;
    description?: string;
    personality?: string;
    dream?: string;
  } | null | undefined,
  custom?: Character | null,
): Record<string, unknown> | null {
  if (!builtIn?.name && !custom?.name) return null;
  const base = builtIn?.name
    ? {
        id: builtIn.id,
        name: builtIn.name,
        description: builtIn.description,
        personality: builtIn.personality,
        dream: builtIn.dream,
      }
    : {
        name: custom!.name,
        description: custom!.customTypeDescription
          ? `${custom!.customTypeDescription} 캐릭터`
          : custom!.name,
        personality: '친절하고 호기심이 많아요',
        dream: '',
      };
  const o: Record<string, unknown> = { ...base };
  if (custom) {
    if (custom.type != null) o.type = custom.type;
    if (custom.customTypeDescription) o.customTypeDescription = custom.customTypeDescription;
    if (custom.characterType) o.characterType = custom.characterType;
    if (custom.species) o.species = custom.species;
    if (custom.speciesKo) o.speciesKo = custom.speciesKo;
    if (custom.signatureItem) o.signatureItem = custom.signatureItem;
    if (custom.accentColor) o.accentColor = custom.accentColor;
    if (custom.traits?.length) o.traits = custom.traits;
    if (custom.ability) o.ability = custom.ability;
  }
  return o;
}

export interface Character {
  type: CharacterType;
  name: string;
  /** 지은이(아이) 이름 — 표지 "지은이: OO"에 사용. 첫 화면 캐릭터 설정에서 입력. */
  authorName?: string;
  signatureItem: string;
  accentColor?: string;
  characterType?: CharacterWorldType;
  species?: string;
  speciesKo?: string;
  /**
   * legacy fields (deprecated)
   * - 과거 성격/능력 선택 플로우 호환용
   */
  traits?: string[];
  ability?: string;
  avatarImageUrl?: string;
  customTypeDescription?: string;
  /** Step2에서 고른 캐릭터 스타일 슬롯(0–2). supabase/functions/_shared/characterImageStyles.ts 와 동일 순서 */
  selectedArtStyleVariantIndex?: number;
}

/**
 * Edge `CHARACTER_IMAGE_STYLE_VARIANT_HINTS` 와 문구 동기화.
 *
 * 🔴 **재질(medium)은 «인물»이 아니라 «그림 전체»에 붙인다** (2026-09-16 진단).
 *
 * 구판은 셋 중 둘이 「3D cute CGI **character**」·「2D anime chibi **character**」였다 —
 * 재질을 인물에 매어 둔 문장이다. 그래서 인물이 화면을 크게 차지하는 쪽에서는 버티지만,
 * **인물이 작아지거나 아예 없어지면 재질을 붙들 말이 사라진다.** 그 빈자리를 프롬프트가
 * 곳곳에서 반복하는 「children's storybook illustration」이 채우고, 그 말의 기본값이
 * **2D 페인팅**이다. 셋 중 크레용판만 「…children's book **illustration**」이라
 * 혼자 버텼다.
 *
 * 실측(2026-09-16):
 *   · 통제 실험 — 같은 장면·같은 프롬프트로 화풍만 바꿔 구운 사물 샷 3장 중
 *     0번(3D)은 3D가 아니었고, 1번은 절반만 맞았고, 2번(크레용)만 제대로 나왔다.
 *   · 라이브 책 `62bb3cdf`(화풍 0번) 10쪽 중 **4쪽이 2D 페인팅으로 이탈**(2·4·6·10),
 *     2쪽이 경계, 버틴 4쪽은 전부 주인공이 화면을 크게 차지한 쪽이었다.
 *
 * ⚠️ **낱말 두 무리를 넘지 말 것** — `helperPortrait.styleIdxFromArtStyle`이
 *    `/anime|chibi|cel/`(→1)·`/crayon|pastel|hand-drawn/`(→2)로 가른다.
 *    0번 문장에 그 낱말이 하나라도 섞이면 조연 초상이 **다른 화풍으로** 그려진다.
 *    (그래서 0번의 부정절이 「never a flat drawing」이지 「not anime cel-shading」이 아니다.)
 *
 * ⚠️ **첫 줄이 곧 식별자다** — `objectShotArt.styleIndexOf`가 첫 줄로 화풍 번호를 가른다.
 *    크레용판 첫 줄을 일부러 그대로 뒀다(이미 옳은 문장이고, 구 책의 매칭도 안 깨진다).
 *    0·1번은 첫 줄이 바뀌므로 그쪽 파일이 구 첫 줄 별칭을 따로 들고 있다.
 */
export const CHARACTER_VISUAL_STYLE_VARIANTS: readonly string[] = [
  `3D rendered CGI picture-book illustration.
Every element in the image is a 3D render — characters, animals, plants, props and background alike: volumetric modeled forms, soft global illumination, gentle depth of field, glossy highlights with white catchlights.
Rounded chubby proportions, smooth skin and fur.
Never a flat drawing, never painted brushwork, never line art.`,
  `2D anime cel-shaded picture-book illustration.
Every element in the image is drawn as 2D anime artwork — characters, animals, plants, props and background alike: clean crisp lineart, flat cel shading with hard-edged shadows, bright saturated colors.
Characters are chibi, super-deformed, with very large sparkly eyes.
Never a 3D render, never soft painterly brushwork, never photographic.`,
  `Crayon pastel children's book illustration.
Every element in the image is drawn in wax crayon — characters, animals, plants, props and background alike: visible soft grain strokes, bold simplified shapes, thick rounded outlines, warm playful palette.
Keep the character design clear and readable, with one dominant accent color.
Never a 3D render, never smooth digital airbrush, never photographic.`,
];

function clampStyleVariantIndex(index: number | undefined): number {
  if (typeof index !== "number" || !Number.isFinite(index)) return 0;
  const i = Math.floor(index);
  return Math.max(0, Math.min(CHARACTER_VISUAL_STYLE_VARIANTS.length - 1, i));
}

/** Vision API로 추출한 캐릭터 외모 (Sprint 1.3) */
export interface PortraitAppearance {
  hair: string;
  eyes: string;
  face: string;
  build: string;
  outfit: string;
  accessories: string;
  signature: string;
  fullDescription: string;
  /**
   * 원형 아바타용 **정규화 얼굴 상자** (0..1). 유일한 소비처는 화면(`AvatarPortrait`)이고,
   * 이미지 프롬프트(`buildCharacterLockBlock`)에는 **절대 들어가지 않는다** — 좌표는 외형이 아니다.
   *
   * 왜 여기 사는가: 초상을 만든 같은 Vision 콜이 이미 이 JSON을 뱉고 있고, 이 JSON은
   * `visualAnchor.appearance`로 **이야기와 함께 저장**된다. 즉 새 콜·새 저장소·새 지연이 0이고,
   * 이어하기에서도 상자가 그대로 돌아온다.
   * 없을 수 있다 — 옛 초상, 모델이 필드를 빠뜨린 경우, 검증 탈락. 그때는 픽셀 폴백(`faceCrop.ts`).
   */
  faceBox?: { x: number; y: number; w: number; h: number };
}

/**
 * Story Bible - 캐릭터 일관성을 위한 앵커 시스템
 * 모든 페이지 이미지 생성 시 동일한 Visual Anchor를 참조
 */
export interface StoryBible {
  // Core Identity
  characterName: string;
  characterType: string;
  
  // Visual Anchor (CRITICAL for consistency)
  visualAnchor: {
    description: string;           // 상세한 외형 설명
    selectedImageUrl: string;      // Step 2에서 선택한 이미지 URL
    signatureFeatures: string[];   // 매 페이지 반드시 포함될 특징
    artStyle: string;              // 일관된 화풍 설명
    /** Vision API로 추출한 외모 JSON (Sprint 1.3) */
    appearance?: PortraitAppearance;
  };
  
  // Behavioral Rules
  behaviorRules: string[];         // 캐릭터가 절대 벗어나지 않는 규칙
  
  // Personality
  signatureItem: string;
  accentColor?: string;
  
  // Consistency Rules (STRICT)
  consistencyRules: string[];
}

/**
 * Visual Anchor 생성 헬퍼
 */
export function createVisualAnchor(
  character: Character,
  selectedImageUrl: string,
  styleVariantIndex?: number
): StoryBible['visualAnchor'] {
  const typeLabel = character.customTypeDescription || 
    (character.type === 'child' ? '어린이' :
    character.type === 'rabbit' ? '토끼' :
    character.type === 'cat' ? '고양이' :
    character.type === 'dog' ? '강아지' :
    character.type === 'fox' ? '여우' :
    character.type === 'bear' ? '곰' :
    character.type === 'lion' ? '사자' :
    character.type === 'dinosaur' ? '공룡' :
    character.type === 'fairy' ? '요정' : '마법사');

  const idx = clampStyleVariantIndex(
    styleVariantIndex ?? character.selectedArtStyleVariantIndex
  );
  const artStyle = CHARACTER_VISUAL_STYLE_VARIANTS[idx] ?? CHARACTER_VISUAL_STYLE_VARIANTS[0];

  return {
    description: `${character.name}은(는) ${typeLabel}입니다. 시그니처 아이템: ${character.signatureItem}.${character.accentColor ? ` 좋아하는 색: ${character.accentColor}.` : ''}`,
    selectedImageUrl,
    signatureFeatures: [
      `${typeLabel} 캐릭터`,
      `시그니처 아이템: ${character.signatureItem}`,
      character.accentColor ? `메인 컬러: ${character.accentColor}` : '',
    ].filter(Boolean),
    artStyle,
  };
}

/**
 * Story Bible 생성
 */
export function createStoryBible(
  character: Character,
  selectedImageUrl: string,
  styleVariantIndex?: number
): StoryBible {
  const visualAnchor = createVisualAnchor(character, selectedImageUrl, styleVariantIndex);
  
  return {
    characterName: character.name,
    characterType: character.customTypeDescription || character.type,
    visualAnchor,
    behaviorRules: [
      `${character.name}은(는) 항상 친절하게 행동합니다`,
      `${character.name}은(는) 어려운 상황에서도 포기하지 않습니다`,
    ].filter(Boolean),
    signatureItem: character.signatureItem,
    accentColor: character.accentColor,
    consistencyRules: [
      '캐릭터의 외형은 모든 페이지에서 동일해야 합니다',
      '옷, 색상, 특징적인 아이템은 변하지 않습니다',
      '표정과 포즈만 상황에 맞게 변합니다',
      '화풍과 색감은 전체 책에서 일관성을 유지합니다',
      '폭력적이거나 무서운 장면은 절대 포함하지 않습니다',
    ]
  };
}

export interface StoryChapter {
  chapterNumber: number;
  title: string;
  text: string;
  imageUrl: string;
}

/**
 * 책을 **실제로 그 언어로 만들 수 있는** 언어만. 늘리는 절차 = `docs/content/theme-pipeline.md`.
 *
 * 🔴 **이 타입은 강제 지점이 아니다 — 안전의 근거로 쓰지 말 것**(검수 지적 2026-08-24).
 * 좁혔을 때 typecheck가 통과한 것은 안전해서가 아니라 **실제 언어 값이 이 타입을 안 거치기
 * 때문**이다: `HomePage`의 `useState('ko')`도 `StoryStudio`의 `location.state?.language`도
 * 전부 `string`이고, 이 타입을 쓰는 곳은 아래 `StoryConfig.language` 하나뿐이다.
 * 런타임 강제는 둘뿐 — 고르는 자리(`StoryDetailsCard.LANGUAGES`)와 Edge(`LANGUAGE_CONFIG` 키).
 * 그래서 옛 세션이 `localStorage`에 들고 있던 `language:'ja'`는 선택기를 안 거치고 Edge까지
 * 흘러가 **조용히 ko로 폴백**한다(기존 동작이라 새 위험은 아니지만, 「타입이 막아 준다」는 아니다).
 */
export type StoryLanguage = 'ko' | 'en';

export interface StoryConfig {
  character: Character;
  title: string;
  theme?: string;
  emotion?: 'joy' | 'worry' | 'anger' | 'excitement';
  language?: StoryLanguage;
  storyBible?: StoryBible;  // Story Bible 추가
}

export interface StoryState {
  storyId?: string;
  config: StoryConfig;
  chapters: StoryChapter[];
  currentPage: number;
  generatedText?: string;
}

export interface UIState {
  showStoryStudio: boolean;
}

export type EmotionType = 'joy' | 'worry' | 'anger' | 'excitement';

export type VoiceStyle = 'mother' | 'father' | 'teacher' | 'grandma' | 'animal';

export type GoodsType = 'sticker' | 'card' | 'keychain' | 'poster' | 'logo';

export interface GoodsPreview {
  type: GoodsType;
  imageUrl: string;
  title: string;
}

// ====================================================================
// 📦 STORY GENERATION TYPES (Edge Function 응답 형식과 동기화)
// ====================================================================

export interface FactPack {
  protagonistGoal: string;
  dream: string;
  keyLocations: string[];
  keyCharacters: {
    name: string;
    role: string;
    trait: string;
    /** [traitByWorld 2026-07-18] 세계관 조건부 정체(스펙 D1) — 주인공이 동물이면 animal, 사람이면 human 벌. trait는 폴백. */
    traitByWorld?: { animal: string; human: string };
    /** [helper 세계관 2026-07-18] 사람 형상 전제 조력자 — kin=주인공과 같은 종(가족), peer=같은 세계면 됨. 팔레트 `humanForm` 통과값. */
    humanForm?: "kin" | "peer";
    relationship?: string;
    appearance?: {
      hair?: string;
      eyes?: string;
      face?: string;
      build?: string;
      outfit?: string;
      accessories?: string;
      signature?: string;
      fullDescription?: string;
    };
  }[];
  magicalRule?: string;
  conflictSeed: string;
  childPreferences: { likes: string[]; dislikes: string[] };
  mustInclude: string[];
  // ── STORY_GEN_V2 (프론트→generate-story-pages 재전송 시 유실 방지). ──
  storySpine?: StorySpine;
  protagonistPersonality?: string;
  childElements?: string[];
}

/** STORY_GEN_V2 — edge `_shared/types.ts`와 미러. */
export interface StorySpine {
  goal: string;
  setup: string;
  incitingIncident: string;
  conflict: string;
  attempts: string[];
  climax: string;
  payoff: string;
  coda: string;
}

export type PageRole =
  | 'exposition' | 'inciting' | 'rising' | 'attempt' | 'setback'
  | 'darkest' | 'climax' | 'falling' | 'resolution' | 'coda';

export interface PageOutline {
  page: number;
  phase: string;
  beat: string;
  emotion: string;
  abilityMoment?: string;
  storyAct?: 1 | 2 | 3 | 4 | 5;
  tensionLevel?: number;
  visualMood?: 'setup' | 'rising' | 'climax' | 'resolution';
  nextPageHook?: boolean;
  pageRole?: PageRole;
  causalLink?: string;
  foreshadowing?: { hint: string; payoffPage: number };
  thematicElement?: string;
}

export interface ConsistencyChecks {
  hasGoal: boolean;
  hasConflictSeed: boolean;
  hasMagicalRule: boolean;
  hasAbilityArc: boolean;
  allPhaseCovered: boolean;
}

export interface StoryCreationData {
  theme?: string;
  language?: string;
  /** API로 전달되는 캐릭터 페이로드 (BuiltInCharacter 또는 커스텀 캐릭터) */
  character?: { id?: unknown; name: string; description?: string; personality?: string; dream?: string; [key: string]: unknown };
  customCharacter?: Character | null;
  /** 챗 로그 스냅샷 — hintCard(카드 선택 답변 마킹)·block은 조각 극장(pieceTheater)이 읽는다.
   *  [ADR-0045] `previewImageUrl`(티저 표지)은 사라졌다 — 표지는 이제 본문 1쪽 그림이고,
   *  챗이 만든 그림은 주인공 초상(`portraitUrl`, https만 — dataURL은 sessionHandoff가 strip)뿐이다. */
  messages?: Array<{
    text: string;
    isAI: boolean;
    hintCard?: { id?: string };
    block?: string;
    portraitUrl?: string;
  }>;
  answers?: Array<{ question: string; answer: string }>;
  currentQuestion?: number;
  factPack?: FactPack;
  outline20?: PageOutline[];
  storyBible?: StoryBible;
  visualAnchorBible?: StoryBible;
  consistencyChecks?: ConsistencyChecks;
  [key: string]: unknown;
}
