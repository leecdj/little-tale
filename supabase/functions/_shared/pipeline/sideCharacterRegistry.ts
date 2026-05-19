/**
 * sideCharacterRegistry.ts
 * ─────────
 * 사이드 캐릭터 (사이드 친구, 가족, 동물) 외형 lock + 등장 추적
 *
 * Little Tale 고유 (re:feel은 1 아바타만)
 *
 * 흐름:
 *   1. chat-summary-titles에서 keyCharacters 추출 (LLM이 외형 description 포함)
 *   2. createSideCharacter() — registry에 등록 + ID 할당
 *   3. 매 페이지 outline beat 분석 → 등장하는 사이드 캐릭터 식별
 *   4. buildSideCharacterLockBlocks() — 페이지별 lock 텍스트
 *   5. generate-images prompt에 주입
 *   → 페이지마다 같은 외형
 */

import type { SideCharacterInfo, PortraitAppearance } from "../pipelineTypes.ts";

// ─── ID 생성 ──────────────────────────────

let sideCharacterCounter = 0;

function generateSideCharacterId(): string {
  sideCharacterCounter += 1;
  return `side_${Date.now()}_${sideCharacterCounter}`;
}

// ─── 등록 + 외형 lock ─────────────────────

/**
 * 신규 사이드 캐릭터 등록
 * keyCharacters 추출 후 호출
 */
export function createSideCharacter(input: {
  name: string;
  role: SideCharacterInfo['role'];
  relationship: string;
  appearance?: Partial<PortraitAppearance>;
  personality?: string;
}): SideCharacterInfo {
  // 외형 default (LLM이 일부만 채울 수도 있음)
  const fullAppearance: PortraitAppearance = {
    hair: input.appearance?.hair || '',
    eyes: input.appearance?.eyes || '',
    face: input.appearance?.face || '',
    build: input.appearance?.build || '',
    outfit: input.appearance?.outfit || '',
    accessories: input.appearance?.accessories || '',
    signature: input.appearance?.signature || '',
    fullDescription: input.appearance?.fullDescription || generateFullDescription(input.appearance),
  };

  return {
    characterId: generateSideCharacterId(),
    name: input.name,
    role: input.role,
    relationship: input.relationship,
    appearance: fullAppearance,
    firstAppearancePage: 0,
    appearancePages: [],
    personality: input.personality,
  };
}

/**
 * 외형 description을 fullDescription으로 합성
 */
function generateFullDescription(appearance?: Partial<PortraitAppearance>): string {
  if (!appearance) return '';
  const parts: string[] = [];
  if (appearance.hair) parts.push(appearance.hair);
  if (appearance.eyes) parts.push(appearance.eyes);
  if (appearance.face) parts.push(appearance.face);
  if (appearance.build) parts.push(appearance.build);
  if (appearance.outfit) parts.push(appearance.outfit);
  if (appearance.accessories) parts.push(appearance.accessories);
  return parts.join('. ');
}

// ─── 페이지별 등장 추적 ──────────────────

/**
 * outline의 beat에서 등장 사이드 캐릭터 ID 추출
 * 캐릭터 이름이 beat에 나오면 등장 페이지로 추가
 */
export function updateAppearancePages(
  characters: SideCharacterInfo[],
  outline20: Array<{ page: number; beat: string; emotion?: string }>,
): SideCharacterInfo[] {
  return characters.map(character => {
    const appearancePages: number[] = [];

    for (const page of outline20) {
      // 단순 이름 매칭 (대소문자 무시)
      if (page.beat.toLowerCase().includes(character.name.toLowerCase())) {
        appearancePages.push(page.page);
      }
    }

    return {
      ...character,
      firstAppearancePage: appearancePages[0] || 0,
      appearancePages,
    };
  });
}

/**
 * 특정 페이지에 등장하는 사이드 캐릭터 ID 반환
 */
export function getSideCharactersForPage(
  pageNumber: number,
  characters: SideCharacterInfo[],
): SideCharacterInfo[] {
  return characters.filter(c => c.appearancePages.includes(pageNumber));
}

// ─── Lock Block 생성 ────────────────────

/**
 * 사이드 캐릭터들의 lock block 텍스트 생성
 * 매 페이지 이미지 prompt에 주입
 */
export function buildSideCharacterLockBlocks(
  sideCharacters: SideCharacterInfo[],
): string {
  if (sideCharacters.length === 0) return '';

  const blocks = sideCharacters.map(c => buildSingleSideCharacterBlock(c));

  return [
    '═══════════════════════════════════════════════',
    '## 👥 SIDE CHARACTERS (DO NOT CHANGE)',
    '═══════════════════════════════════════════════',
    'Each side character MUST appear identical across all pages.',
    '',
    ...blocks,
    '',
    '⚠️ Maintain EXACT appearance for each side character.',
    '═══════════════════════════════════════════════',
  ].join('\n');
}

function buildSingleSideCharacterBlock(character: SideCharacterInfo): string {
  const { name, role, relationship, appearance } = character;

  const appearanceParts: string[] = [];
  if (appearance.hair) appearanceParts.push(`Hair: ${appearance.hair}`);
  if (appearance.eyes) appearanceParts.push(`Eyes: ${appearance.eyes}`);
  if (appearance.outfit) appearanceParts.push(`Outfit: ${appearance.outfit}`);
  if (appearance.accessories) appearanceParts.push(`Accessories: ${appearance.accessories}`);

  const appearanceLine = appearanceParts.join(' | ');
  const sigLine = appearance.signature ? ` Signature: ${appearance.signature}` : '';

  return [
    `### ${name} (${role}, ${relationship})`,
    appearanceLine + sigLine,
  ].join('\n');
}

// ─── 안전 검증 ─────────────────────────

export function validateSideCharacter(
  character: unknown,
): character is SideCharacterInfo {
  if (!character || typeof character !== 'object') return false;
  const c = character as Record<string, unknown>;
  return (
    typeof c.characterId === 'string' &&
    typeof c.name === 'string' &&
    typeof c.role === 'string' &&
    typeof c.relationship === 'string' &&
    typeof c.appearance === 'object' &&
    c.appearance !== null
  );
}
