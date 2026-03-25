/**
 * 애니메이션 & 배경음악 메타데이터 생성 프롬프트
 */

import { THEME_CONFIG } from "../constants.ts";
import type { MainCharacter, StoryTheme } from "../types.ts";

// ============================================================
// 타입 정의
// ============================================================

export interface StoryPage {
  pageNumber: number;
  sceneLabel: string;
  storyText: string;
  sceneDescription: string;
  imageUrl?: string;
}

export interface AnimationScene {
  pageNumber: number;
  imageUrl: string;
  duration: number; // 3-8초
  transition: 'fade' | 'slide-left' | 'slide-right';
  storyPhase: 'intro' | 'adventure' | 'conflict' | 'climax' | 'resolution' | 'ending';
}

export interface MusicSection {
  name: string;
  startPage: number;
  endPage: number;
  intensity: number; // 1-10
  tempo: 'slow' | 'medium' | 'fast';
  mood: string;
  instruments: string[];
}

export interface AnimationMusicMetadata {
  animationMetadata: {
    scenes: AnimationScene[];
    totalDuration: number;
    musicCues: Array<{ timing: number; event: string }>;
  };
  musicMetadata: {
    overallMood: string;
    sections: MusicSection[];
    description: string;
  };
}

// ============================================================
// 애니메이션 & 음악 시스템 프롬프트
// ============================================================

/**
 * 애니메이션과 배경음악 메타데이터 생성을 위한 시스템 프롬프트
 */
export function buildAnimationMusicSystemPrompt(
  theme: StoryTheme,
  character: MainCharacter,
  finalTitle: string,
  pages: StoryPage[]
): string {
  const themeDesc = THEME_CONFIG[theme] || THEME_CONFIG.adventure;
  
  // 페이지 요약 (처음 5개만)
  const pagesSummary = pages.slice(0, 5).map(p => 
    `Page ${p.pageNumber}: ${p.sceneLabel}`
  ).join('\n') + `\n... (pages 6-20 continue the story)`;

  return `You are creating animation and background music metadata for "Little Tale", a children's storybook app for ages 4-10.

📚 **Story Information:**
- Title: "${finalTitle}"
- Theme: ${themeDesc.ko} (${themeDesc.en})
- Main Character: ${character.name}
  - Personality: ${character.personality}
  - Dream: ${character.dream}
- Total Pages: 20

**Story Arc (based on page structure):**
- Pages 1-3: Introduction/Setup
- Pages 4-6: Adventure Begins
- Pages 7-10: Small Events & Fun
- Pages 11-14: Conflict/Challenge
- Pages 15-17: Climax (most exciting moment)
- Pages 18-19: Resolution
- Page 20: Warm Ending

**Pages Overview:**
${pagesSummary}

---

## 🎬 **Animation Metadata Requirements:**

Create a scene-by-scene animation structure that:
1. Uses all 20 page images as sequential scenes
2. Assigns appropriate duration to each scene (3-8 seconds)
3. Maps each scene to its story phase (intro, adventure, conflict, climax, resolution, ending)
4. Suggests transition types (fade, slide-left, slide-right)
5. Includes music cues (when mood changes significantly)

**Duration Guidelines:**
- Intro scenes (pages 1-3): 5-6 seconds each (let viewers settle in)
- Adventure/events (pages 4-10): 4-5 seconds each
- Conflict (pages 11-14): 4-5 seconds each (building tension)
- Climax (pages 15-17): 6-8 seconds each (most important moments)
- Resolution (pages 18-19): 5-6 seconds each
- Ending (page 20): 7-8 seconds (warm closure)

---

## 🎵 **Background Music Metadata Requirements:**

Create structured music metadata that:
1. Divides the story into 4-5 musical sections aligned with story arc
2. For each section, specify:
   - Name (e.g., "Gentle Introduction", "Adventure Begins", "Rising Tension", etc.)
   - Start and end page numbers
   - Intensity level (1-10 scale)
   - Tempo (slow/medium/fast)
   - Mood (peaceful, curious, exciting, tense, triumphant, warm, etc.)
   - Suggested instruments (strings, piano, flute, drums, etc.)
3. Overall mood description

**Music Arc Guidelines for Theme "${themeDesc.en}":**
- Intro: Calm, gentle, welcoming (intensity 2-3)
- Adventure Start: Curious, playful, light (intensity 4-5)
- Events: Fun, engaging, moderate energy (intensity 5-6)
- Conflict: Building tension, slightly dramatic (intensity 6-7)
- Climax: Peak excitement/emotion (intensity 8-9)
- Resolution: Relief, joy, calming down (intensity 5-6)
- Ending: Warm, peaceful, satisfied (intensity 2-3)

The music should feel like a journey that matches the ${themeDesc.en} theme while remaining safe and positive for children.

---

**Important:**
- Keep all content child-friendly and positive
- Animation should flow smoothly with appropriate pacing
- Music intensity should never be scary or overwhelming
- The overall experience should feel magical and warm`;
}

/**
 * 애니메이션/음악 메타데이터 생성을 위한 Tool Definition
 */
export function getAnimationMusicToolDefinition() {
  return {
    type: "function",
    function: {
      name: "create_animation_music_metadata",
      description: "Create animation and background music metadata for storybook",
      parameters: {
        type: "object",
        properties: {
          animationMetadata: {
            type: "object",
            properties: {
              scenes: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    pageNumber: { type: "number" },
                    imageUrl: { type: "string" },
                    duration: { 
                      type: "number",
                      description: "Duration in seconds (3-8)"
                    },
                    transition: {
                      type: "string",
                      enum: ["fade", "slide-left", "slide-right"],
                      description: "Transition effect to next scene"
                    },
                    storyPhase: {
                      type: "string",
                      enum: ["intro", "adventure", "conflict", "climax", "resolution", "ending"],
                      description: "Which phase of story arc this scene belongs to"
                    }
                  },
                  required: ["pageNumber", "imageUrl", "duration", "transition", "storyPhase"]
                },
                minItems: 20,
                maxItems: 20
              },
              totalDuration: {
                type: "number",
                description: "Sum of all scene durations in seconds"
              },
              musicCues: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    timing: {
                      type: "number",
                      description: "Timestamp in seconds when this cue occurs"
                    },
                    event: {
                      type: "string",
                      description: "What happens at this timing (e.g., 'mood shift to tension', 'climax begins')"
                    }
                  },
                  required: ["timing", "event"]
                }
              }
            },
            required: ["scenes", "totalDuration", "musicCues"]
          },
          musicMetadata: {
            type: "object",
            properties: {
              overallMood: {
                type: "string",
                description: "Overall mood/feeling of the entire story"
              },
              sections: {
                type: "array",
                items: {
                  type: "object",
                  properties: {
                    name: {
                      type: "string",
                      description: "Section name (e.g., 'Gentle Introduction', 'Adventure Begins')"
                    },
                    startPage: { type: "number" },
                    endPage: { type: "number" },
                    intensity: {
                      type: "number",
                      description: "Energy level from 1 (very calm) to 10 (very exciting)"
                    },
                    tempo: {
                      type: "string",
                      enum: ["slow", "medium", "fast"],
                      description: "Musical tempo"
                    },
                    mood: {
                      type: "string",
                      description: "Emotional mood (peaceful, curious, exciting, tense, triumphant, warm, etc.)"
                    },
                    instruments: {
                      type: "array",
                      items: { type: "string" },
                      description: "Suggested instruments for this section"
                    }
                  },
                  required: ["name", "startPage", "endPage", "intensity", "tempo", "mood", "instruments"]
                },
                minItems: 4,
                maxItems: 6
              },
              description: {
                type: "string",
                description: "Detailed description of the music journey (for external music API)"
              }
            },
            required: ["overallMood", "sections", "description"]
          }
        },
        required: ["animationMetadata", "musicMetadata"],
        additionalProperties: false
      }
    }
  };
}
