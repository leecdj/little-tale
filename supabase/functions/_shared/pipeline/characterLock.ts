/**
 * characterLock.ts
 * ─────────
 * 캐릭터 외모 추출 + lock block 생성
 * re:feel character_prompts.py / gemini_client.py 영감
 *
 * 흐름:
 *   1. portrait 생성됨 (generate-character-images)
 *   2. extractCharacterAppearance(portraitUrl, ...) → PortraitAppearance JSON
 *   3. buildCharacterLockBlock(appearance) → 이미지 prompt 주입용 텍스트
 *   4. 매 페이지 이미지 generate-images에서 lock block 활용
 *   → 드리프트 0
 */

import type { PortraitAppearance } from "../pipelineTypes.ts";
import { GEMINI_SAFETY_SETTINGS, detectSafetyBlock, safetyBlockedError } from "../geminiSafety.ts";

// ─── Vision API 외모 추출 ────────────────

/**
 * 초상에서 외형을 읽어내는 모델.
 *
 * 🔴 **아이가 기다리는 시간의 절반이 여기 있다.** 2026-08-30 실측: 초상 생성 총 15~17초 중
 * 이미지 생성은 ~3초이고 이 Vision 호출이 **7.7~12.1초**였다. 이미지 모델을 3배 빠른 것으로
 * 바꾸고도(PR #1336) 총 대기가 25%밖에 안 줄어든 이유가 이것이었다.
 *
 * `gemini-2.5-flash` → `gemini-3.1-flash-lite`: 8종 표본 평균 **11,949ms → 3,942ms (3.0배)**.
 * 초상 총 대기가 15~17초 → 약 8초가 된다.
 *
 * 품질은 사람이 판정했다(2026-08-30 편집장 통과) — 아이가 자유입력할 법한 8종
 * (토끼·공룡·유니콘·로봇·아기고양이·곰·요정·우주비행사) × 화풍 3종을 섞어 두 모델의 외형 JSON을
 * 필드별로 나란히 놓고 봤다. 7개 필드 전부 채워졌고 JSON 파싱 실패 0건이었다.
 *
 * ⚠️ **왜 사람이 판정해야 했나**: 이 JSON은 `visualAnchor.appearance`가 되어 본문 삽화
 * **전 페이지 프롬프트에 실린다**(절대룰 #8). 나빠져도 에러가 안 난다 — 페이지마다 얼굴이
 * 조금씩 어긋날 뿐이라 실패율·지연 같은 기계 지표로는 안 잡힌다. 다음에 이 모델을 또 바꾼다면
 * 같은 방식으로 사람 게이트를 다시 거칠 것.
 *
 * ## 라이브 실측 (2026-08-30, 배포 직후 · Edge 6종 v신규)
 * 배포본으로 초상 생성 5회: `6.1 · 6.5 · 7.0 · 7.9 · 8.6초` → **중앙값 7.01초.**
 * 교체 전 같은 경로가 15~17초였으므로 **절반 이하**가 됐다.
 * (이 수치는 Vision만이 아니라 Edge 왕복·이미지 생성·업로드를 전부 포함한 **총 대기**다 —
 *  아이가 실제로 기다리는 시간. Vision 단독 실측은 위 8종 표본을 볼 것.)
 *
 * ⚠️ 이 문단이 BACKLOG 항목의 확인법이다. 모델 교체는 상수 한 줄이라 코드 grep은 머지 즉시
 * 통과하지만, 이 항목이 묻는 것은 «아이가 실제로 덜 기다리는가»다 — 그래서 완료 판정을
 * **실측 기록**에 걸었다(검수 지적, 2026-08-30). 다음에 모델을 바꾸면 이 수치도 다시 잰다.
 *
 * 되돌리기: 이 상수 한 줄 + Edge 배포(전이 의존 전부 · 절대룰 #3).
 */
export const APPEARANCE_VISION_MODEL = "gemini-3.1-flash-lite";

/**
 * Portrait 이미지 URL/base64 → 외모 JSON
 * Gemini Vision API 활용
 */
export async function extractCharacterAppearance(
  portraitDataOrUrl: string,
  characterName: string,
  apiKey: string,
): Promise<PortraitAppearance> {
  const extractionPrompt = buildAppearanceExtractionPrompt(characterName);

  // [보안 7단계 P1-12] API 키를 **쿼리스트링이 아니라 헤더**로 보낸다.
  // URL은 네트워크 오류 메시지·중간 프록시·로그에 그대로 남는다. Deno의 fetch 실패 메시지는
  // URL 전문을 포함하고 호출부가 그걸 console.error로 찍어, Edge 로그에 키가 평문으로 남을 수 있었다.
  // 이 저장소의 다른 Gemini 호출부 3곳은 전부 x-goog-api-key 헤더를 쓴다 — 여기만 예외였다.
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${APPEARANCE_VISION_MODEL}:generateContent`;

  // portraitData → inline_data 형식 변환
  let imageData: { mimeType: string; data: string };
  if (portraitDataOrUrl.startsWith('data:image/')) {
    const [header, base64] = portraitDataOrUrl.split(',');
    const mimeMatch = header.match(/data:(image\/[^;]+)/);
    imageData = {
      mimeType: mimeMatch ? mimeMatch[1] : 'image/png',
      data: base64,
    };
  } else if (portraitDataOrUrl.startsWith('http')) {
    const response = await fetch(portraitDataOrUrl);
    const buffer = await response.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    // 큰 버퍼에서도 안전하게 base64 변환 (chunk 단위)
    let binary = '';
    const chunkSize = 8192;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
      binary += String.fromCharCode(...chunk);
    }
    const base64 = btoa(binary);
    const mimeType = response.headers.get('content-type') || 'image/png';
    imageData = { mimeType, data: base64 };
  } else {
    throw new Error('Invalid portrait data format');
  }

  const body = {
    contents: [{
      parts: [
        { inline_data: imageData },
        { text: extractionPrompt },
      ],
    }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
    // [보안 6단계 P0-5] Vision 호출도 Gemini다 — 계획서 성공기준 ②는 "전 Gemini 호출"이다.
    // 이 프롬프트에는 사용자가 지은 characterName이 raw로 들어간다(이 함수 호출부는 무인증).
    safetySettings: GEMINI_SAFETY_SETTINGS,
  };

  // 재시도: 3회 exponential backoff (1s, 2s, 4s)
  const maxRetries = 3;
  let lastError: unknown;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`Vision API error: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      const candidate = result.candidates?.[0];
      if (!candidate?.content?.parts?.[0]?.text) {
        // [보안 6단계 P0-5] 안전 차단을 일반 실패와 구분한다 — 구분이 없으면 부적절 입력 유입을
        // 운영자가 알 수 없고, 모델 장애와 섞여 원인 진단이 불가능하다.
        const safety = detectSafetyBlock(result);
        if (safety.blocked) {
          console.warn(`[characterLock] SAFETY BLOCK stage=${safety.stage} reason=${safety.reason}`);
          throw safetyBlockedError(safety.reason);
        }
        throw new Error('No text in Vision API response');
      }

      const jsonText = candidate.content.parts[0].text;
      const appearance = JSON.parse(jsonText);

      const required = ['hair', 'eyes', 'face', 'build', 'outfit', 'accessories', 'signature'];
      for (const field of required) {
        if (!appearance[field]) {
          throw new Error(`Missing field: ${field}`);
        }
      }

      // [2026-08-22] 말로만 «영어로»라고 하면 가끔 한국어가 온다. 락은 책당 **한 번** 뽑혀
      //   15쪽 전부에 박히므로, 여기서 거르지 않으면 그 책 전체가 그 상태로 나간다.
      //   이름은 예외 — 아이가 지은 한국어 이름이 값 안에 들어가는 것은 정상이다.
      const hangul = /[가-힣]/;
      const korean = required.filter((f) =>
        hangul.test(String(appearance[f]).replace(new RegExp(characterName, 'g'), '')));
      if (korean.length) {
        throw new Error(`Korean in appearance lock: ${korean.join(', ')}`);
      }

      /**
       * 얼굴 상자는 **있으면 좋은 것**이지 필수가 아니다 — 여기서 throw하면 상자 하나 때문에
       * CHARACTER LOCK 전체가 날아가고, 그건 제품 1번 차별점(15쪽 캐릭터 일관성)의 소실이다.
       * 그래서 쓸 수 없는 값은 **조용히 지운다**. 화면은 픽셀 폴백(`faceCrop.ts`)으로 내려간다.
       *
       * ⚠️ 여기 검사는 «좌표계를 이해했는가»만 본다(0..1 범위·유한수). 얼굴이 실제로 그 자리인지는
       *    판정할 수 없다 — 그 몫은 화면 실측(육안 검수)이다.
       */
      appearance.faceBox = sanitizeFaceBoxRaw(appearance.faceBox);
      if (!appearance.faceBox) delete appearance.faceBox;

      if (!appearance.fullDescription) {
        appearance.fullDescription = [
          appearance.hair, appearance.eyes, appearance.face,
          appearance.build, appearance.outfit, appearance.accessories,
        ].filter(Boolean).join('. ');
      }

      return appearance as PortraitAppearance;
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
    : new Error('extractCharacterAppearance failed after retries');
}

// ─── 외모 추출 프롬프트 ──────────────────

/**
 * 모델이 준 얼굴 상자를 서버에서 1차로 거른다.
 *
 * 프런트(`src/lib/faceCrop.ts`의 `sanitizeFaceBox`)가 **최종 판정자**이고 이 함수는 사본이 아니다 —
 * 여기서는 «좌표계를 이해했는가»만 보고(0..1·유한수), 최소 크기 같은 화면 규칙은 프런트가 갖는다.
 * 두 겹인 이유는 이 값이 **모델 출력**이고, 저장소(`visualAnchor.appearance`)에 들어가면
 * 이야기와 함께 영구히 남기 때문이다.
 */
function sanitizeFaceBoxRaw(raw: unknown): { x: number; y: number; w: number; h: number } | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const r = raw as Record<string, unknown>;
  const nums = ['x', 'y', 'w', 'h'].map((k) => r[k]);
  if (!nums.every((v) => typeof v === 'number' && Number.isFinite(v))) return undefined;
  const [x, y, w, h] = nums as number[];
  if (w <= 0 || h <= 0) return undefined;
  if (x < 0 || y < 0 || x + w > 1.0001 || y + h > 1.0001) return undefined;
  return { x, y, w, h };
}

/**
 * re:feel build_appearance_extraction_prompt 동등물
 */
function buildAppearanceExtractionPrompt(characterName: string): string {
  return `이 캐릭터 portrait을 자세히 보고 외형을 정확히 설명해줘.
이 정보는 다음 페이지 이미지 생성 시 캐릭터 일관성 유지에 사용됩니다.
따라서 매우 구체적이어야 합니다.

🔴 **Write every value in ENGLISH.** This description is injected verbatim into an English image
prompt; Korean text there is read as part of the scene and the outfit comes out wrong.
(실측 2026-08-22: 같은 초상에서 한국어 락이 나온 판이 있었고, 락은 책 한 권에 **한 번만** 뽑혀
15쪽 전부에 박히므로 그 책은 통째로 그 상태로 나간다.)

다음 7가지 카테고리로 정확하게 묘사하세요:

1. HAIR: 정확한 색상, 길이, 스타일, 모든 액세서리 (핀, 리본, 모자)
2. EYES: 정확한 색상, 모양, 크기, 표정
3. FACE: 형태 (둥근/타원형/하트형), 피부색, 특징적인 부분
4. BUILD: 체형·키 인상만.
   🔴 **자세·동작·표정은 절대 쓰지 마세요.** 초상은 **인사하는 한 장면**일 뿐인데, 이 설명은
   visualAnchor.appearance 가 되어 **본문 삽화 전 페이지 프롬프트에 박힙니다**(절대룰 #8).
   "waving"·"raised arm"·"smiling" 같은 말이 한 번 들어가면 그 책은 **열 쪽 내내 같은 동작**을
   하게 되고, 락은 책 한 권에 **한 번만** 뽑히므로 통째로 그 상태로 나갑니다.
   실측(2026-10-05): 인사 자세 초상에서 이 금지문이 없으면 build 가
   "standing upright with a friendly, waving posture" 로 나왔다. 넣으니 3/3 깨끗했다.
   몸(체형·크기·비율)은 쓰되 **그 몸이 지금 하고 있는 일**은 빼세요.

5. OUTFIT: 정확한 색상, 패턴, 옷 종류, 어떤 브랜드 영감 디테일
6. ACCESSORIES: 안경, 가방, 스카프, 모든 테마 아이템 + 그것들의 정확한 모습
7. SIGNATURE: 이 캐릭터를 한눈에 알아볼 수 있게 만드는 1-2 문장

색상은 매우 구체적으로 ("dark chestnut brown" 같은, 단순 "brown"이 아닌).

캐릭터 이름: ${characterName}

또 하나, **원형 프로필 아바타에 쓸 얼굴 상자**를 함께 주세요 ("faceBox").
이 값만은 묘사가 아니라 **좌표**입니다 — 이미지 프롬프트에 안 들어가고 화면 크롭에만 쓰입니다.

FACE BOX RULES (coordinates, normalized 0-1 of the image width/height):
- This is the region a designer would crop for a **round profile picture**.
- CENTER it on the FACE — eyes, nose, mouth, cheeks.
- INCLUDE the top of the head so the crown is not cut: hair, hat, cap, hood, crown, bow.
- The TOP edge of the box is the top of the SKULL (the round head shape) — or of a hat/hood
  sitting on it. It is **NOT** the tips of ears, horns, or antennae. A rabbit's ear tips must
  end up ABOVE the box, outside it.
- EXCLUDE tails, capes, wings, arms, held objects, and everything below the shoulders.
- A big face matters more than whole ears. When in doubt, make the box SMALLER.
- The face itself should fill most of the box (roughly 60-80% of the box height).
- x,y = top-left corner. All four values are fractions between 0 and 1, and x+w ≤ 1, y+h ≤ 1.

JSON 응답만 출력:
{
    "hair": "...",
    "eyes": "...",
    "face": "...",
    "build": "...",
    "outfit": "...",
    "accessories": "...",
    "signature": "...",
    "fullDescription": "single paragraph combining all elements into one cohesive character description",
    "faceBox": { "x": 0.31, "y": 0.06, "w": 0.38, "h": 0.30 }
}`;
}

// ─── Lock Block 생성 ────────────────────

/**
 * 추출된 외모 → 이미지 prompt에 주입할 텍스트 블록
 * re:feel build_character_lock_block 동등물
 */
export function buildCharacterLockBlock(
  appearance: PortraitAppearance,
  characterName: string,
): string {
  const parts: string[] = [];

  if (appearance.hair) parts.push(`Hair: ${appearance.hair}`);
  if (appearance.eyes) parts.push(`Eyes: ${appearance.eyes}`);
  if (appearance.face) parts.push(`Face: ${appearance.face}`);
  if (appearance.build) parts.push(`Build: ${appearance.build}`);
  if (appearance.outfit) parts.push(`Outfit: ${appearance.outfit}`);
  if (appearance.accessories) parts.push(`Accessories: ${appearance.accessories}`);

  const lockLine = parts.join(' | ');
  const sigLine = appearance.signature ? ` Signature: ${appearance.signature}` : '';

  return [
    '═══════════════════════════════════════════════',
    `## ⚡ CHARACTER LOCK (DO NOT CHANGE)`,
    '═══════════════════════════════════════════════',
    `Character: ${characterName}`,
    `MUST-PRESERVE — every detail below must match exactly:`,
    lockLine + (sigLine ? `. ${sigLine}` : ''),
    '',
    '⚠️ If any element of this character differs from the lock above,',
    '   the image fails consistency check. Maintain EXACT appearance.',
    '═══════════════════════════════════════════════',
  ].join('\n');
}

// ─── 안전 검증 ─────────────────────────

/**
 * 외모 JSON 형식 검증
 */
export function validateCharacterAppearance(
  appearance: unknown,
): appearance is PortraitAppearance {
  if (!appearance || typeof appearance !== 'object') return false;
  const a = appearance as Record<string, unknown>;
  const required = ['hair', 'eyes', 'face', 'build', 'outfit', 'accessories', 'signature'];
  for (const field of required) {
    if (typeof a[field] !== 'string' || (a[field] as string).length === 0) {
      return false;
    }
  }
  return true;
}
