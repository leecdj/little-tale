import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { corsHeaders } from "../_shared/constants.ts";
import type { MainCharacter, WriterLevel } from "../_shared/types.ts";
import { fetchWithRetry } from "../_shared/fetchWithRetry.ts";
import { buildWorldBuildingPromptBlock } from "../_shared/worldBuilding.ts";
import { stripCompanionAddress } from "../_shared/companionChat.ts";
import { deriveGameState } from "../_shared/prompts/companionGameState.ts";
import { normalizePreviewSceneSpec } from "../_shared/prompts/previewSceneSpec.ts";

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
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const {
      theme = "adventure",
      bookLanguage = "ko",
      storyLevel = "sprout",
      character,
      storyBible,
      allAnswers,
      childName,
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
  · Show, don't tell. NEVER use abstract emotion summaries ("행복해졌어요", "따뜻한 마음이 가득", "희망이 넘쳤어요"). Use action / senses / body instead ("두 눈이 동그래졌어요", "발끝을 콩 굴렀어요").
  · Add vividness beyond the child's literal answers: one concrete sensory detail, OR one short line of the hero's dialogue ("우와!", "이게 뭐지?"), OR a scene-FITTING onomatopoeia (a song → 딩동·라라라, sparkle → 반짝, wind → 살랑 — do not force a mismatched sound).
  · Vary the rhythm: mix one very short punchy line with a longer one. Do NOT end every sentence the same way (avoid all "~했어요/~했지요").
  · Concrete, specific imagery over generic adjectives (avoid repeating 신비로운/따뜻한). Re-create the answers as picture-book prose, never copy them verbatim.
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
      console.warn("generate-preview-pages: JSON parse failed", e1, raw.slice(0, 240));
      try {
        const m = raw.match(/\{[\s\S]*\}/);
        if (m?.[0]) parsed = JSON.parse(m[0]);
      } catch (e2) {
        console.error("generate-preview-pages: JSON salvage failed", e2);
      }
    }

    const single = normalizePreviewSingle(parsed);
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

    // 결정론 세팅: Q1 역파생된 background (companion 완전저작과 동일 소스). 이미지 앵커용.
    const setting = deriveGameState(
      qas as Array<{ question: string; answer: string }>,
      String(theme),
    ).background;

    return new Response(
      JSON.stringify({ ...single, ...(sceneSpec ? { sceneSpec } : {}), setting }),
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
