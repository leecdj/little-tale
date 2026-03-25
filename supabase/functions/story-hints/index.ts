import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { currentQuestion, previousAnswers, character } = await req.json();
    
    console.log("Generating hints for question", currentQuestion, "for character:", character?.name);
    
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    const conversationContext = previousAnswers.length > 0
      ? `지금까지의 이야기:\n${previousAnswers.map((a: any, i: number) => `질문 ${i + 1}: ${a.question}\n답변: ${a.answer}`).join('\n\n')}`
      : "이제 막 이야기를 시작하려고 해요!";

    const characterContext = character 
      ? `주인공: ${character.name} - ${character.description}
성격: ${character.personality}
꿈: ${character.dream}`
      : "";

    const systemPrompt = `너는 어린이를 위한 창의적인 동화책 작가 도우미야.
현재 질문에 대해 어린이가 답변할 수 있는 3가지 짧은 예시를 반말로 제공해.

${characterContext}

${conversationContext}

현재 질문: ${currentQuestion}

답변 예시 작성 규칙:
- 정확히 3개의 예시를 제공해
- 각 예시는 매우 짧고 간결해야 해 (최대 20자 이내, 한 문장)
- ${character?.name || "주인공"}의 성격과 상황에 맞는 예시를 만들어
- 핵심만 담아서 짧게 작성해
- 다양한 방향성을 제시해
- 반말로 작성해

응답 형식 (반드시 이 형식만 사용):
1. [첫 번째 예시]
2. [두 번째 예시]
3. [세 번째 예시]`;

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: "3가지 짧은 답변 예시를 반말로 만들어줘." }
        ],
        temperature: 0.9,
        max_completion_tokens: 200,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI API error:", response.status, errorText);
      
      // Use fallback hints on error
      console.log("Using fallback hints due to OpenAI error");
      
      const fallbackHints = character 
        ? `1. ${character.name}가 신나게 움직였어\n2. ${character.name}가 새로운 친구를 만났어\n3. ${character.name}가 특별한 걸 발견했어`
        : "1. 주인공이 용감하게 나아갔어\n2. 특별한 일이 일어났어\n3. 새로운 장소로 갔어";
      
      return new Response(
        JSON.stringify({ hints: fallbackHints }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const data = await response.json();
    const hints = data.choices[0].message.content;
    
    console.log("Generated hints:", hints);

    return new Response(
      JSON.stringify({ hints }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error in story-hints function:", error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : "Failed to generate hints" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});
