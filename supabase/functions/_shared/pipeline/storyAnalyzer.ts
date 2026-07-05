/**
 * storyAnalyzer.ts
 * ─────────
 * 사용자 답변 → 구조화 StoryAnalysis 추출
 *
 * 영감:
 *   - re:feel analysis_prompts.py: 감정 + 메타데이터 분석
 *   - re:feel diary_prompts.py: visual metaphors 추출
 *
 * 흐름:
 *   1. allAnswers (15 Q&A) 입력
 *   2. LLM(gpt-4o)으로 키 요소 추출
 *   3. 4-quadrant 감정 분류
 *   4. visual metaphors 추출
 *   5. StoryAnalysis 객체 반환
 *
 * 호출처:
 *   - chat-summary-titles 내부 또는 직전
 *   - 결과는 storyBible / outline20 / 본편 글 생성에 활용
 */

import type { StoryAnalysis, Emotion } from "../pipelineTypes.ts";
import type { WriterLevel, StoryTheme } from "../types.ts";
import { stripCompanionAddress } from "../companionChat.ts";

// ─── 분석 프롬프트 빌더 ─────────────────

/**
 * LLM에게 답변 분석을 요청하는 system prompt
 * re:feel combined_analysis 영감
 */
function buildAnalysisSystemPrompt(
  level: WriterLevel,
  theme: StoryTheme,
  characterName: string,
): string {
  return `당신은 아동 동화 작가를 돕는 분석가입니다.
사용자(${level === 'sprout' ? '4-6세' : '6-8세'} 아이)가 답한 ${level === 'sprout' ? '10' : '15'}개 질문/답변을 분석하여,
동화의 핵심 요소를 구조화된 데이터로 추출해야 합니다.

테마: ${theme}
주인공: ${characterName}

## 추출할 요소

1. **locations** (장소 배열): 답변에 나온 모든 장소
   예: ["공원", "숲", "동굴", "집"]

2. **protagonists** (주인공 배열): 주인공 이름들
   예: ["${characterName}"]

3. **sideCharacters** (사이드 캐릭터 배열): 등장하는 다른 캐릭터들
   예: ["엄마", "아빠", "친구 릴리", "할머니", "여우 친구"]

4. **objects** (사물 배열): 답변에 나온 중요 사물
   예: ["보석", "나비", "꽃", "마법 지팡이"]

5. **actions** (행동 배열): 주요 행동들
   예: ["숨바꼭질", "산책", "선물 주기", "노래"]

6. **emotions** (감정 배열): 답변에 나타난 감정들
   사용 가능: 'curious' | 'happy' | 'excited' | 'calm' | 'sad' | 'angry' | 'fearful' | 'surprised' | 'determined' | 'hopeful' | 'thoughtful' | 'relieved'

7. **primaryArousal** ('high' | 'low'): 답변 전체의 감정 강도
   - high: 흥분, 활동적, 큰 감정 (예: 모험, 발견, 신남)
   - low: 평온, 차분, 작은 감정 (예: 휴식, 관찰, 생각)

8. **primaryEnergyDirection** ('inward' | 'outward'): 감정 방향
   - outward: 외부로 향함 (예: 신남, 분노, 발견)
   - inward: 내부로 향함 (예: 슬픔, 그리움, 평온)

9. **visualMetaphors** (시각 metaphor 배열): 답변에서 visual로 변환 가능한 metaphor
   형식: "CATEGORY:description"
   카테고리 예: LIGHT, WARMTH, COLOR, SHAPE, TEXTURE, MOVEMENT
   예: ["LIGHT:반짝이는 보석", "WARMTH:따뜻한 손바닥", "COLOR:파란 꽃밭", "MOVEMENT:나비의 살랑살랑"]

10. **mustInclude** (반드시 포함 5개 핵심 디테일): 답변에서 가장 중요한 5개 디테일
    아이의 답변에서 가장 인상적이거나 자주 언급된 요소
    예: ["파란 꽃", "나비 친구", "무지개 빛 보석", "가족과 산책", "별빛 아래"]

11. **dream** (주인공의 dream/wish): 답변에서 추론한 주인공의 욕망
    예: "친구와 모험하기" / "보석을 가족에게 보여주기"

12. **conflictSeed** (갈등의 씨앗): 주인공이 극복할 것
    예: "혼자라는 외로움" / "용기 부족" / "친구와의 오해"

## JSON 응답 형식

JSON object만 출력 (다른 텍스트 0):
{
  "locations": [...],
  "protagonists": [...],
  "sideCharacters": [...],
  "objects": [...],
  "actions": [...],
  "emotions": [...],
  "primaryArousal": "high" | "low",
  "primaryEnergyDirection": "inward" | "outward",
  "visualMetaphors": [...],
  "mustInclude": [...],
  "dream": "...",
  "conflictSeed": "..."
}

## 중요
- 답변 그대로 복붙 X — 추출 + 재구성
- 4-6세 답변은 단순할 수 있음, 합리적 자동 추론 OK
- mustInclude는 정확히 5개
- 대화 상대(아이)의 이름·2인칭 호칭은 등장인물이 아니다. 모든 행동은 주인공에게 귀속하라.`;
}

// ─── User Message 빌더 ───────────────────

/**
 * 답변 배열을 LLM 입력 형식으로 변환. childName 있으면 질문·답변에서 아이 호칭 strip(누수 방지).
 */
export function buildAnalysisUserMessage(
  allAnswers: Array<{ question: string; answer: string }>,
  childName?: string,
): string {
  const clean = (t: string) => (childName ? stripCompanionAddress(t, childName) : t);
  const formatted = allAnswers
    .map((qa, idx) => `Q${idx + 1}: ${clean(qa.question)}\nA${idx + 1}: ${clean(qa.answer)}`)
    .join('\n\n');

  return `다음 ${allAnswers.length}개 Q&A를 분석해 JSON으로 추출:\n\n${formatted}`;
}

// ─── mustInclude 병합 헬퍼 ────────────────

/**
 * D10 — companion 팔레트 주입 vs LLM 추출 merge 결정.
 *
 * override 있으면(비어있지 않은 배열): override를 그대로 반환(5개 계약: slice(0,5)).
 * override 없거나 빈 배열: llmMustInclude를 그대로 반환(byte-동일).
 *
 * 이 함수는 순수(OpenAI 호출 없음) — node:test 가능.
 */
export function resolveMustInclude(
  llmMustInclude: string[],
  override?: string[],
): string[] {
  if (override && override.length > 0) {
    // override 주입: 최대 5개 (D10 계약 준수)
    return override.slice(0, 5);
  }
  // override 없음: LLM 추출 byte-동일
  return llmMustInclude;
}

// ─── LLM 호출 ──────────────────────────

/**
 * OpenAI gpt-4o로 분석 실행
 */
export async function analyzeStoryAnswers(input: {
  allAnswers: Array<{ question: string; answer: string }>;
  level: WriterLevel;
  theme: StoryTheme;
  characterName: string;
  openaiApiKey: string;
  childName?: string;
  /** D10: companion 팔레트 nouns. 있으면 LLM 추출 대신 factPack.mustInclude에 주입. */
  mustIncludeOverride?: string[];
}): Promise<StoryAnalysis> {
  const { allAnswers, level, theme, characterName, openaiApiKey, childName, mustIncludeOverride } = input;

  const systemPrompt = buildAnalysisSystemPrompt(level, theme, characterName);
  const userMessage = buildAnalysisUserMessage(allAnswers, childName);

  const endpoint = 'https://api.openai.com/v1/chat/completions';
  const body = {
    model: 'gpt-4o',
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userMessage },
    ],
    response_format: { type: 'json_object' },
    temperature: 0.3,
    max_tokens: 1500,
  };

  const maxRetries = 3;
  let lastError: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${openaiApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`OpenAI API error: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      const content = result.choices?.[0]?.message?.content;

      if (!content) {
        throw new Error('No content in OpenAI response');
      }

      const parsed = JSON.parse(content);

      const normalized = normalizeAnalysis(parsed);
      // D10: override 있으면 LLM 추출 대신 팔레트 명사 주입 (resolveMustInclude 계약).
      normalized.mustInclude = resolveMustInclude(normalized.mustInclude, mustIncludeOverride);
      return normalized;
    } catch (error) {
      lastError = error;
      if (attempt < maxRetries - 1) {
        const waitMs = 1000 * Math.pow(2, attempt);
        await new Promise(resolve => setTimeout(resolve, waitMs));
        continue;
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('analyzeStoryAnswers failed after retries');
}

// ─── 분석 결과 정규화 ────────────────

/**
 * LLM 응답을 StoryAnalysis 형식으로 정규화
 * 빠진 필드 default 채움
 */
function normalizeAnalysis(parsed: unknown): StoryAnalysis {
  const p = (parsed && typeof parsed === 'object') ? parsed as Record<string, unknown> : {};

  return {
    locations: Array.isArray(p.locations) ? p.locations as string[] : [],
    protagonists: Array.isArray(p.protagonists) ? p.protagonists as string[] : [],
    sideCharacters: Array.isArray(p.sideCharacters) ? p.sideCharacters as string[] : [],
    objects: Array.isArray(p.objects) ? p.objects as string[] : [],
    actions: Array.isArray(p.actions) ? p.actions as string[] : [],
    emotions: Array.isArray(p.emotions) ? (p.emotions as unknown[]).filter(isValidEmotion) : [],
    primaryArousal: p.primaryArousal === 'low' ? 'low' : 'high',
    primaryEnergyDirection: p.primaryEnergyDirection === 'inward' ? 'inward' : 'outward',
    visualMetaphors: Array.isArray(p.visualMetaphors) ? p.visualMetaphors as string[] : [],
    mustInclude: Array.isArray(p.mustInclude) ? (p.mustInclude as string[]).slice(0, 5) : [],
    dream: typeof p.dream === 'string' ? p.dream : '',
    conflictSeed: typeof p.conflictSeed === 'string' ? p.conflictSeed : '',
  };
}

// ─── 유효성 검증 ─────────────────────

const VALID_EMOTIONS: Emotion[] = [
  'curious', 'happy', 'excited', 'calm',
  'sad', 'angry', 'fearful', 'surprised',
  'determined', 'hopeful', 'thoughtful', 'relieved',
];

function isValidEmotion(value: unknown): value is Emotion {
  return typeof value === 'string' && VALID_EMOTIONS.includes(value as Emotion);
}

export function validateStoryAnalysis(
  analysis: unknown,
): analysis is StoryAnalysis {
  if (!analysis || typeof analysis !== 'object') return false;
  const a = analysis as Record<string, unknown>;
  return (
    Array.isArray(a.locations) &&
    Array.isArray(a.mustInclude) &&
    (a.mustInclude as unknown[]).length === 5 &&
    typeof a.dream === 'string'
  );
}
