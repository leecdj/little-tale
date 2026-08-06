/**
 * toolDefinition.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L716-787 (getStorybookToolDefinition)
 * 동작 100% 동일 보장
 */

import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";
import { LANGUAGE_CONFIG } from "../../constants.ts";
import type { BookLanguage } from "../../types.ts";

export function getStorybookToolDefinition(
  language: BookLanguage,
  pageRange?: { start: number; end: number },
) {
  const langInfo = LANGUAGE_CONFIG[language] || LANGUAGE_CONFIG.ko;

  // 미리보기 async 2+18 split: pageRange가 있으면 pages 배열 길이를 그 범위 크기로 강제한다.
  // 안 그러면 tool schema의 minItems가 LLM을 전체 장수(범위 밖 첫2장 포함)로 몰아 첫2장 불변이 깨진다.
  const pageCount = pageRange ? pageRange.end - pageRange.start + 1 : STORYBOOK_PAGE_COUNT;
  const description = pageRange
    ? `Create pages ${pageRange.start}-${pageRange.end} of a ${STORYBOOK_PAGE_COUNT}-page storybook following the outline exactly (generate ONLY these pages)`
    : `Create cover metadata and ${STORYBOOK_PAGE_COUNT}-page storybook following outline exactly`;

  return {
    type: "function" as const,
    function: {
      name: "create_storybook",
      description,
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
                  description: `Page number (1-${STORYBOOK_PAGE_COUNT})`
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
            minItems: pageCount,
            maxItems: pageCount
          }
        },
        required: ["coverMetadata", "pages"],
        additionalProperties: false
      }
    }
  };
}
