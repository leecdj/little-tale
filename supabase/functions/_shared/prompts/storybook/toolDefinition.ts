/**
 * toolDefinition.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L716-787 (getStorybookToolDefinition)
 * 동작 100% 동일 보장
 */

import { LANGUAGE_CONFIG } from "../../constants.ts";
import type { BookLanguage } from "../../types.ts";

export function getStorybookToolDefinition(language: BookLanguage) {
  const langInfo = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.ko;

  return {
    type: "function" as const,
    function: {
      name: "create_storybook",
      description: "Create cover metadata and 20-page storybook following outline exactly",
      parameters: {
        type: "object",
        properties: {
          coverMetadata: {
            type: "object",
            properties: {
              sceneDescription: {
                type: "string",
                description: "English cover illustration scene with full character anchor + style kit"
              },
              styleNotes: {
                type: "string",
                description: "Style notes (copy from Style Kit)"
              }
            },
            required: ["sceneDescription", "styleNotes"]
          },
          pages: {
            type: "array",
            items: {
              type: "object",
              properties: {
                pageNumber: {
                  type: "number",
                  description: "Page number (1-20)"
                },
                phase: {
                  type: "string",
                  description: "Story phase from outline (A-F)"
                },
                sceneLabel: {
                  type: "string",
                  description: "Korean scene label from outline beat"
                },
                storyText: {
                  type: "string",
                  description: `Story text in ${langInfo.name}, following level rules`
                },
                sceneDescription: {
                  type: "string",
                  description: "English image prompt: Character Anchor + Emotion + Scene + Background + Style Kit + Negative"
                },
                consistencyTags: {
                  type: "array",
                  items: { type: "string" },
                  description: "Tags for which mustInclude items appear on this page"
                }
              },
              required: ["pageNumber", "phase", "sceneLabel", "storyText", "sceneDescription"]
            },
            minItems: 20,
            maxItems: 20
          }
        },
        required: ["coverMetadata", "pages"],
        additionalProperties: false
      }
    }
  };
}
