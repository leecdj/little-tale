import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/constants.ts";
import { bumpFunnel } from "../_shared/funnelCounter.ts";
import { isInternalRequest } from "../_shared/internalAccounts.ts";
import { guardPaidCall, BOOK_LLM_LIMITS_DEFAULT } from "../_shared/rateLimit.ts";
import type { MainCharacter, WriterLevel } from "../_shared/types.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import { buildWorldBuildingPromptBlock } from "../_shared/worldBuilding.ts";
import { stripCompanionAddress } from "../_shared/companionChat.ts";
import { deriveGameState } from "../_shared/prompts/companionGameState.ts";
import { normalizePreviewSceneSpec } from "../_shared/prompts/previewSceneSpec.ts";
import { deterministicTeaserProse } from "../_shared/prompts/previewTeaserProse.ts";
import { deterministicTeaserScene } from "../_shared/prompts/previewTeaserScene.ts";

type PreviewSingle = {
  summaryStoryText: string;
  sceneDescription: string;
};

function slimStoryBibleForPrompt(raw: unknown): string {
  if (!raw || typeof raw !== "object") return "";
  const b = raw as Record<string, unknown>;
  const va = b.visualAnchor as Record<string, unknown> | undefined;
  let selectedImageUrl: string | undefined;
  if (va && typeof va.selectedImageUrl === "string") {
    const u = va.selectedImageUrl.trim();
    if (!u.startsWith("data:") && u.length > 0) {
      selectedImageUrl = u.length > 2000 ? u.slice(0, 2000) : u;
    }
  }
  const slim = {
    characterName: typeof b.characterName === "string" ? b.characterName.slice(0, 120) : undefined,
    characterType: typeof b.characterType === "string" ? b.characterType.slice(0, 120) : undefined,
    visualAnchor: va && typeof va === "object"
      ? {
        description: typeof va.description === "string" ? va.description.slice(0, 2000) : undefined,
        signatureFeatures: Array.isArray(va.signatureFeatures)
          ? va.signatureFeatures.slice(0, 15).map((x) => String(x).slice(0, 200))
          : undefined,
        artStyle: typeof va.artStyle === "string" ? va.artStyle.slice(0, 800) : undefined,
        selectedImageUrl,
      }
      : undefined,
    signatureItem: typeof b.signatureItem === "string" ? b.signatureItem.slice(0, 200) : undefined,
    behaviorRules: Array.isArray(b.behaviorRules)
      ? b.behaviorRules.slice(0, 12).map((x) => String(x).slice(0, 400))
      : undefined,
    consistencyRules: Array.isArray(b.consistencyRules)
      ? b.consistencyRules.slice(0, 12).map((x) => String(x).slice(0, 400))
      : undefined,
  };
  return JSON.stringify(slim).slice(0, 4500);
}

/** 모델이 ```json ... ``` 로 감싸거나 앞뒤에 잡담을 붙인 경우 */
function extractJsonObject(raw: string): string {
  let s = raw.trim();
  const fenced = /^```(?:json)?\s*\n?([\s\S]*?)\n?```/im.exec(s);
  if (fenced?.[1]) s = fenced[1].trim();
  const start = s.indexOf("{");
  const end = s.lastIndexOf("}");
  if (start >= 0 && end > start) return s.slice(start, end + 1);
  return s;
}

function normalizePreviewSingle(parsed: unknown): PreviewSingle | null {
  if (!parsed || typeof parsed !== "object") return null;
  const o = parsed as Record<string, unknown>;
  const summaryStoryText = typeof o.summaryStoryText === "string" ? o.summaryStoryText.trim() : "";
  const sceneDescription = typeof o.sceneDescription === "string" ? o.sceneDescription.trim() : "";
  if (summaryStoryText.length < 8 || sceneDescription.length < 20) return null;
  return { summaryStoryText, sceneDescription };
}

serve(async (req) => {
  /* 운영자 본인 계정 요청은 퍼널 카운터에 올리지 않는다(2026-10-09 편집장 — `_shared/internalAccounts.ts`). */
  const skipFunnel = isInternalRequest(req);
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // 익명 퍼널 카운터(F4) — Q4 티저 프리페치 도달 지표. PII 없음(단계명만).
    skipFunnel || bumpFunnel("teaser_text_requested");
    const {
      theme = "adventure",
      bookLanguage = "ko",
      storyLevel = "sprout",
      character,
      storyBible,
      allAnswers,
      childName,
      variationSeed = 0,
      goalOptionId,
      /**
       * [표지=목표 반영] 프런트가 **조연 참조 초상을 이미 확보했을 때만** true로 보낸다.
       * 참조 없이 조연을 그리면 시그니처가 통째로 사라져(실측: 하늘색 스카프 소실) 표지와
       * 본편 20p의 조연이 달라진다. 그래서 결정권을 서버가 아니라 **초상을 가진 쪽**에 둔다.
       * 미전달/false면 조연 목표도 hero 단독으로 그려진다(현행과 동일 — 무회귀).
       */
      allowHelpee,
    } = await req.json();

    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) throw new Error("OPENAI_API_KEY is not configured");

    const qas = Array.isArray(allAnswers) ? allAnswers.slice(0, 3) : [];
    if (qas.length < 3) {
      return new Response(
        JSON.stringify({ error: "프리뷰는 Q&A 3개가 필요합니다." }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const c = character as MainCharacter | undefined;
    const characterName = typeof c?.name === "string" && c.name ? c.name : "주인공";

    // 결정론 세팅: Q1 역파생된 background (companion 완전저작과 동일 소스). 이미지 앵커용.
    const setting = deriveGameState(
      qas as Array<{ question: string; answer: string }>,
      String(theme),
    ).background;

    // [결정론 티저] 아이가 읽는 글자(summaryStoryText)는 저작 테이블 우선 — 있으면 LLM 산문을
    //  대체(편차 0). 미저작 테마/레거시(optionId 없음)면 detProse=null → LLM 산문 폴백.
    const detProse = deterministicTeaserProse({
      theme: String(theme),
      variationSeed: Number(variationSeed) || 0,
      goalOptionId: typeof goalOptionId === "string" ? goalOptionId : undefined,
      heroName: characterName,
    });

    // [결정론 티저 그림 2026-07-30] 글에 이어 **그림 지시서까지** 결정론이면 LLM 호출 자체를 건너뛴다 —
    //  책 1권당 유일하게 남아 있던 텍스트 LLM 콜 제거(비용) + gpt-4o 왕복(체감 3~8s) 제거로
    //  티저 카드가 더 빨리 뜬다(전환 후크 타이밍) + 무인증 엔드포인트 뒤 유료 호출 소멸(보안).
    //  ⚠️ 레이트리밋 가드(guardPaidCall)보다 **앞**에 둔다 — 유료 작업을 안 하는 경로가
    //  llm-book 예산을 소비하면 폴백이 필요한 세션의 예산을 잠식한다.
    const detScene = detProse
      ? deterministicTeaserScene({
          theme: String(theme),
          variationSeed: Number(variationSeed) || 0,
          goalOptionId: typeof goalOptionId === "string" ? goalOptionId : undefined,
          heroName: characterName,
          background: setting,
          allowHelpee: allowHelpee === true,
        })
      : null;
    if (detProse && detScene) {
      console.info("generate-preview-pages: 결정론 티저(글+그림) — LLM 미호출", { theme, variationSeed, goalOptionId });
      return new Response(
        JSON.stringify({
          summaryStoryText: detProse,
          sceneDescription: detScene.sceneDescription,
          sceneSpec: detScene.sceneSpec,
          setting,
          // [표지=목표 반영] 목표가 생물인 경우에만 실린다. 프런트는 이 이름으로 조연 초상을
          //   찾아 **참조로 첨부**해야 한다 — 첨부 없이 그리면 시그니처가 사라져(실측) 표지와
          //   본편 20p의 조연이 달라진다. 초상이 아직 없으면 프런트가 hero 단독으로 폴백한다.
          ...(detScene.helpeeName ? { helpeeName: detScene.helpeeName } : {}),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // ── 비용 가드 [P0-1] — 형식 검사 통과 직후, 유료 LLM 호출 **전**.
    //    이 함수는 zod 스키마가 없어(감사 P1-7) 입력 상한이 가장 헐겁다 —
    //    Q&A를 쌍당 12,000자씩 실어 3쌍이면 72,000자가 사용자 통제로 gpt-4o에 들어간다.
    //    입력 상한 조이기는 별건이고, 우선 **호출 횟수**부터 막는다.
    const rlBlocked = await guardPaidCall(req, "llm-book", BOOK_LLM_LIMITS_DEFAULT, "BOOK_RL");
    if (rlBlocked) return rlBlocked;

    const worldBlock = buildWorldBuildingPromptBlock(c, String(theme));

    const bibleText = slimStoryBibleForPrompt(storyBible);
    const langLabel = bookLanguage === "ko" ? "한국어" : String(bookLanguage);
    const levelLabel = (storyLevel as WriterLevel) === "sprout"
      ? "아주 쉬운 단어, 짧은 문장"
      : "쉬운 단어, 조금 더 풍부하게";

    const system = `You are a children's picture-book scene writer (ages 4–8). Output JSON only.

Goal:
- Read exactly 3 Q&A pairs between the child and the AI storyteller.
- Produce ONE storybook-page summary and ONE image prompt for a **single illustration** that represents **the whole preview arc** (not three separate panels, not three moments side-by-side).

Hard rules (non-negotiable):
- **Exactly ONE protagonist** in the scene: the Story Bible / main character only. Do NOT draw the same hero three times, do NOT show triple split panels, do NOT show "three versions" of the hero, do NOT duplicate the main character in the frame.
- Merge Q1→Q2→Q3 into **one coherent moment** (one time, one place or one continuous beat). If multiple ideas appear in answers, blend them into a single composed scene (e.g. hero interacting with combined props/setting from all answers).
- Do NOT introduce a new main hero. Background friends/NPCs: at most one simple companion if clearly implied; keep crowd minimal.
- Safety: no violence, horror, weapons, blood, scary faces.

Fields:
- summaryStoryText: ${langLabel}, ${levelLabel}, 2–5 short sentences, read-aloud friendly (this is the on-page story text).
  PROSE QUALITY — this is the paid-conversion first impression, so it must read like a published picture book, NOT an AI draft that just restates the answers:
  · OPEN WITH ACTION (사용자 확정 2026-07-22): the FIRST sentence must show the hero DOING something or entering the scene — NEVER open with a bodily reaction (starting on "가슴이 쿵쿵/두근" is forbidden). Weave body & sense beats (두근두근, 발끝이 저절로, 귀가 쫑긋) into the MIDDLE of the paragraph, not the opening. Show, don't tell. NEVER use abstract emotion summaries ("행복해졌어요", "따뜻한 마음이 가득", "희망이 넘쳤어요").
  · CAUSAL FLOW (critical, 사용자 확정 2026-07-22): the sentences must connect as ONE continuous chain, each beat leading into the next by cause/sequence (그러다 · 그때 · 그래서 · ~하자 · ~하고는). Do NOT list separate events side by side. Above all, the hero's goal or next move must GROW OUT of the beat right before it — never drop in a goal line ("좋아, ○○를 찾아가자!") that the preceding sentence didn't set up. If an answer names a goal, lead into it (e.g. spot a clue/light/path first, THEN the hero decides to head there).
  · MUST include exactly ONE short line of the hero's spoken dialogue in quotation marks (≤7 words, in-character — "좋아, 가 보자!"), and it must fit what just happened. Dialogue makes the hero feel alive; never more than one quote.
  · Add vividness beyond the child's literal answers: one concrete sensory detail, OR a scene-FITTING onomatopoeia (a song → 딩동·라라라, sparkle → 반짝, wind → 살랑 — do not force a mismatched sound).
  · ENDING = FORWARD MOTION (사용자 확정 2026-07-22): the LAST sentence sends the hero INTO what comes next (목표를 향해 걸음을 옮겼어요 / 빛을 따라 걸어갔어요 / 문을 살며시 열었어요). Leave it open so the story clearly keeps going — but NEVER ask the child reader a question (no "~할까요?"), and NEVER resolve or summarize ("즐겁게 놀았어요" ✗). Gently exciting, NEVER scary (ages 4–8).
  · Vary the rhythm: mix one very short punchy line with a longer one. Do NOT end every sentence the same way (avoid all "~했어요/~했지요").
  · Concrete, specific imagery over generic adjectives (avoid repeating 신비로운/따뜻한). Re-create the answers as picture-book prose, never copy them verbatim.
  · STYLE EXAMPLE — structure/tone reference ONLY. NEVER copy its name, props, or setting; always use THIS story's protagonist name and Q&A content. (Example is Korean; write in the target language above.)
    「코코는 반짝이는 연못가에서 물수제비를 통통 띄우며 놀았어요. 그러다 저 멀리 동굴 속에서 반짝, 빛이 새어 나오는 걸 봤지요. "저 안에 수정 방이 있을 거야!" 코코는 두근거리는 마음으로 빛을 따라 동굴 쪽으로 살금살금 걸어갔어요.」
- sceneDescription: English, 2–4 sentences, highly visual, for an image model. Start by stating there is exactly one protagonist matching the Story Bible. Include setting, lighting, pose, expression, key props from the merged Q&A, and Story Bible signature item/colors. The scene must be a full-bleed 1:1 square storybook illustration — environmental background fills the entire frame edge-to-edge (no vignette, no white margins, no portrait-on-white). No text, letters, watermarks in the image.
- sceneSpec: the SAME single moment as sceneDescription, restructured for the renderer. English. Shape:
  {"cast":[{"ref":"hero","name":"<protagonist name>","expression":"<one vivid emotion word>","action":"<what the hero is doing, one short sentence>"}],
   "action":"<the whole scene in 1-2 visual sentences — setting, key props, lighting>",
   "place":"<where, a few words>",
   "crowd":"none",
   "emotion":"<scene mood, one word>"}
  · cast MUST contain exactly ONE entry with ref "hero" — never add companions, helpers, animals, or people here.
  · crowd MUST be "none" unless the answers explicitly demand faraway background figures, then "distant-few".
  · Keep sceneSpec and sceneDescription consistent — one time, one place, one beat.
- Apply WORLD & CAST CONSISTENCY below: secondary figures must match the same world (human / anthropomorphic animal / fantasy / custom) as the hero; no random style mixing.
- 대화 상대(아이)의 이름·2인칭 호칭은 등장인물이 아니다 — 모든 행동은 주인공에게 귀속하라.

Output shape (exact keys):
{"summaryStoryText":"...","sceneDescription":"...","sceneSpec":{...}}`;

    const user = `Theme: ${theme}
Level: ${storyLevel}
Language code: ${bookLanguage}
Protagonist name: ${characterName}

${worldBlock}

Story Bible (JSON summary):
${bibleText}

Q&A (3 pairs):
${(() => {
  const clean = (t: string) => childName ? stripCompanionAddress(String(t ?? ""), childName) : String(t ?? "");
  return qas.map((qa: any, i: number) =>
    `Q${i + 1}: ${clean(qa?.question).slice(0, 12000)}\nA${i + 1}: ${clean(qa?.answer).slice(0, 12000)}`
  ).join("\n\n");
})()}

Return only the JSON object.`;

    const response = await fetchWithRetry("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeoutMs: 45_000,
      body: JSON.stringify({
        model: "gpt-4o",
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        temperature: 0.55,
        max_completion_tokens: 1800,
        response_format: { type: "json_object" },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error (generate-preview-pages):", response.status, errorText);
      throw new Error(`OpenAI API error: ${response.status}`);
    }

    const data = await response.json();
    const raw = data.choices?.[0]?.message?.content?.trim() || "";
    let parsed: unknown = null;
    const tryParse = (text: string): unknown => {
      const slice = extractJsonObject(text);
      return JSON.parse(slice);
    };
    try {
      parsed = tryParse(raw);
    } catch (e1) {
      // [보안 7단계 P1-13] raw는 아이 답변 기반 LLM 산출물이다 — 길이만 남긴다.
      console.warn("generate-preview-pages: JSON parse failed", e1, `raw=${raw.length}chars`);
      try {
        const m = raw.match(/\{[\s\S]*\}/);
        if (m?.[0]) parsed = JSON.parse(m[0]);
      } catch (e2) {
        console.error("generate-preview-pages: JSON salvage failed", e2);
      }
    }

    const single = normalizePreviewSingle(parsed);
    // [few-shot 누수 관찰] STYLE EXAMPLE의 주인공 이름("코코")이 산문에 새면 로그로 잡는다.
    // 기계 기각은 안 한다 — 산문엔 폴백이 없어 오기각이 티저 전체를 죽인다(§3-⑤ 육안과 병행).
    // "수정 방"은 adventure 실제 goal(adventure.goal.5)이라 정상 산출일 수 있어 감시 대상에서 제외.
    if (single && characterName !== "코코" && single.summaryStoryText.includes("코코")) {
      // [보안 7단계 P1-13] 이름 누수를 **감시하는 로그가 정작 산문을 흘리고 있었다.**
      // 탐지 사실만 남기고 본문은 남기지 않는다 — 재현은 로컬에서 가능하다.
      console.warn(
        "generate-preview-pages: STYLE EXAMPLE 이름 누수 의심(코코)",
        `len=${single.summaryStoryText.length}`,
      );
    }
    // [SceneSpec] hero 단독 cast만 통과하는 티저 전용 게이트 — 기각(null)이면 sceneSpec 없이
    // 응답하고, 프런트→generate-images는 현행 산문(sceneDescription) 경로로 폴백한다.
    const sceneSpec = normalizePreviewSceneSpec(
      parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>).sceneSpec : null,
    );
    if (!sceneSpec) {
      console.warn(
        "generate-preview-pages: sceneSpec 기각 → 산문 폴백",
        JSON.stringify((parsed as Record<string, unknown> | null)?.sceneSpec ?? null)?.slice(0, 300),
      );
    }
    if (!single) {
      return new Response(
        JSON.stringify({
          error: "미리보기 생성 형식이 올바르지 않습니다.",
          rawSnippet: typeof raw === "string" ? raw.slice(0, 500) : "",
        }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    // 여기까지 왔다 = 결정론 조합이 아니다(미저작 테마/레거시 세션). 글만 저작본이 있으면
    // 그것만 덮고 그림은 LLM 산출을 쓴다 — 기존 폴백 계약 그대로.
    if (detProse) console.info("generate-preview-pages: 결정론 티저 산문만 사용(그림은 LLM)", { theme, variationSeed, goalOptionId });

    return new Response(
      JSON.stringify({
        ...single,
        summaryStoryText: detProse ?? single.summaryStoryText,
        ...(sceneSpec ? { sceneSpec } : {}),
        setting,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (error) {
    console.error("Error in generate-preview-pages function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate preview pages" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
