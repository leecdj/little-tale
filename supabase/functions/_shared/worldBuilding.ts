/**
 * 캐릭터 타입 기반 세계관·조연 일관성 (generate-story-pages / generate-images 공통)
 */

import { THEME_CONFIG, type StoryTheme } from "./constants.ts";
import type { CharacterWorldType, MainCharacter } from "./types.ts";

const SPECIES_KO: Record<string, string> = {
  human: "어린이",
  child: "어린이",
  rabbit: "토끼",
  cat: "고양이",
  dog: "강아지",
  fox: "여우",
  bear: "곰",
  lion: "사자",
  dinosaur: "공룡",
  fairy: "요정",
  wizard: "마법사",
};

export function normalizeStoryTheme(raw: string | undefined): StoryTheme {
  if (raw && raw in THEME_CONFIG) return raw as StoryTheme;
  return "adventure";
}

export function resolveWorldBuildingParams(
  c: MainCharacter | undefined | null,
): { characterType: CharacterWorldType; species: string; speciesKo: string } {
  if (!c) {
    return { characterType: "human", species: "human", speciesKo: "어린이" };
  }

  const custom = typeof c.customTypeDescription === "string" ? c.customTypeDescription.trim() : "";
  if (custom) {
    return { characterType: "custom", species: custom, speciesKo: custom };
  }

  const explicit = c.characterType;
  if (explicit === "human" || explicit === "animal" || explicit === "fantasy" || explicit === "custom") {
    const sp = c.species?.trim();
    const ko = c.speciesKo?.trim();
    const legacy = (c.type || "").toLowerCase();
    if (explicit === "human") {
      return {
        characterType: "human",
        species: sp || "human",
        speciesKo: ko || "어린이",
      };
    }
    if (explicit === "custom") {
      const label = sp || ko || legacy || "character";
      return { characterType: "custom", species: label, speciesKo: ko || label };
    }
    return {
      characterType: explicit,
      species: sp || legacy || (explicit === "fantasy" ? "fantasy_creature" : "animal"),
      speciesKo: ko || SPECIES_KO[legacy] || SPECIES_KO[sp || ""] || sp || "캐릭터",
    };
  }

  const t = (c.type || "child").toLowerCase();
  if (t === "child" || t === "human") {
    return { characterType: "human", species: "human", speciesKo: "어린이" };
  }
  const animals = new Set(["rabbit", "cat", "dog", "fox", "bear", "lion"]);
  if (animals.has(t)) {
    return { characterType: "animal", species: t, speciesKo: SPECIES_KO[t] || t };
  }
  if (t === "dinosaur" || t === "fairy" || t === "wizard") {
    return { characterType: "fantasy", species: t, speciesKo: SPECIES_KO[t] || t };
  }
  return { characterType: "custom", species: t, speciesKo: t };
}

function friendRuleAnimal(theme: StoryTheme): string {
  const by: Partial<Record<StoryTheme, string>> = {
    adventure:
      "Friends can be any animal species — meeting different animals is part of the adventure.",
    magic: "Magical animal creatures welcome (fairy animals, dragon cubs). Diverse species allowed.",
    friendship:
      "Friends MUST be different animal species from the main character — friendship across differences is the theme.",
    family: "All family members MUST be the same species as the main character. No exceptions.",
    growth:
      "Mentor may be a wise older animal (same or different species). Peer friends can be mixed species.",
    nature:
      "Animal friends fit the habitat (forest → squirrel/deer/bird; ocean → fish/crab). All anthropomorphic, same art style as the hero.",
    courage:
      "Companions can be varied species; keep everyone anthropomorphic and child-friendly.",
    kindness:
      "Helper characters may be different species; emphasize gentle, non-threatening designs.",
    lesson:
      "Guide figures can be older animals or peers; stay consistent with the animal world rules above.",
  };
  return by[theme] ?? by.adventure!;
}

function friendRuleHuman(theme: StoryTheme): string {
  const by: Partial<Record<StoryTheme, string>> = {
    adventure:
      "Friends and passersby are humans (children/adults) in everyday or story settings; keep designs consistent.",
    magic:
      "Human children with light fantasy costumes OK; magical effects allowed. Avoid random unrelated creature crowds unless FactPack implies them.",
    friendship:
      "Friends are other children (humans) with distinct looks. Animals only as pets or neutral background wildlife — not anthropomorphic speaking sidekicks unless FactPack explicitly requires it.",
    family: "Family members are humans; same general world as the protagonist.",
    growth:
      "Mentors (teachers, parents, coaches) are humans. Peer friends are human children.",
    nature:
      "Humans in outdoor settings; animals as wildlife or pets — not upright dressed animal people.",
    courage: "Supporting kids or caring adults are human; keep cast coherent.",
    kindness: "Helper characters are human; warm, approachable designs.",
    lesson: "Guide figures are human adults or older kids; consistent realistic storybook humans.",
  };
  return by[theme] ?? by.adventure!;
}

export function getWorldBuildingPrompt(
  characterType: CharacterWorldType,
  species: string,
  speciesKo: string,
  theme: StoryTheme,
): string {
  const friendAnimal = friendRuleAnimal(theme);
  const friendHuman = friendRuleHuman(theme);

  switch (characterType) {
    case "human":
      return `
WORLD TYPE: Human world.
- Main character and core family are human.
- Background characters are human (unless FactPack / Story Bible explicitly names a non-human being).
- Animals appear only as pets or ordinary background animals (NOT anthropomorphic, NOT dressed, NOT talking).
- Environments: realistic human settings for a children's storybook.
- Friends / crowd rule (${theme}): ${friendHuman}
`.trim();

    case "animal":
      return `
WORLD TYPE: Anthropomorphic animal world.
- Main character species: ${speciesKo} (${species})
- Family members MUST be the same species: ${speciesKo}
- Friends / crowd rule (${theme}): ${friendAnimal}
- ALL named or prominent characters are cute anthropomorphic animals in the SAME art style as the main character (from reference portrait).
- STRICTLY NO human figures in any scene (no human faces, hands, or silhouettes).
- Background crowds are animal community members matching the same style.
`.trim();

    case "fantasy":
      return `
WORLD TYPE: Fantasy / storybook-magic world.
- Main character: ${speciesKo} (${species})
- Fantasy and gentle magical creatures are welcome; environments feel magical or whimsical.
- Avoid ordinary real-world human crowds; human-like beings must match the same fantasy storybook style as the hero (not photorealistic humans).
- All secondary characters must visually belong to the same fantasy world and art style as the main character.
`.trim();

    case "custom":
    default:
      return `
WORLD TYPE: Infer from the protagonist (custom).
- Main character label (user intent): "${speciesKo}"
- Analyze the description and KEEP ONE coherent world across all pages:
  * Ghost/spirit → soft haunted or magical spirit world; companions are spirits or gentle magical beings (child-safe).
  * Robot/machine → futuristic or toy-like world; other robots/machines as peers; same material/style language as the hero.
  * Alien → space or alien planet; other aliens share design lineage with the hero.
  * Food/object → whimsical living-object world (toy-story-like); side characters are also objects or fitting fantasy beings.
  * Mythical creature → mythological or fairy-tale setting; peers match that mythology tier.
  * Otherwise → build one logical world that fits "${speciesKo}"; no random style mixing.
- Family or caregivers should be the same "kind" of being as the hero unless FactPack says otherwise.
- ALL secondary characters must look like they belong in the SAME world and SAME illustration style as the main character.
`.trim();
  }
}

/** 이미지/스토리 프롬프트에 붙이는 단일 블록 */
export function buildWorldBuildingPromptBlock(
  character: MainCharacter | undefined | null,
  themeRaw: string | undefined,
): string {
  const theme = normalizeStoryTheme(themeRaw);
  const { characterType, species, speciesKo } = resolveWorldBuildingParams(character);
  const body = getWorldBuildingPrompt(characterType, species, speciesKo, theme);
  return `
================================
WORLD & CAST CONSISTENCY (CRITICAL)
================================
${body}

Priority: Story Bible, FactPack, and mustInclude override generic rules when they explicitly require a specific figure or relationship.
================================
`.trim();
}
