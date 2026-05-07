// DEPRECATED: 현재 프론트엔드에서 호출하지 않음 (2026-03)
// 삭제 전 다른 클라이언트 호출 여부 확인 필요

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import "https://deno.land/x/xhr@0.1.0/mod.ts";
import { handleCors } from "../_shared/cors.ts";
import { errorResponse, successResponse } from "../_shared/response.ts";
import { fetchWithTimeout } from "../_shared/fetchWithTimeout.ts";

// Narrator voice mapping to OpenAI TTS voices
const NARRATOR_VOICES: Record<string, string> = {
  mom: "nova",      // Warm, gentle female voice
  dad: "onyx",      // Deep, friendly male voice  
  grandma: "shimmer", // Soft, storytelling female voice
  grandpa: "echo",  // Mature, wise male voice
  neutral: "alloy", // Neutral, clear voice
  child: "fable"    // Young, energetic voice
};

serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  try {
    const { 
      text,
      language = 'ko',
      narratorStyle = 'mom'
    } = await req.json();
    
    if (!text) {
      throw new Error("Text is required");
    }

    console.log(`Generating TTS for narrator: ${narratorStyle}, language: ${language}`);
    
    const OPENAI_API_KEY = Deno.env.get("OPENAI_API_KEY");
    if (!OPENAI_API_KEY) {
      throw new Error("OPENAI_API_KEY is not configured");
    }

    // Get voice for narrator style
    const voice = NARRATOR_VOICES[narratorStyle] || NARRATOR_VOICES.mom;

    // Generate speech using OpenAI TTS
    const response = await fetchWithTimeout("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${OPENAI_API_KEY}`,
        "Content-Type": "application/json",
      },
      timeoutMs: 25_000,
      body: JSON.stringify({
        model: "tts-1",  // Use tts-1-hd for higher quality
        input: text,
        voice: voice,
        response_format: "mp3",
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("OpenAI TTS error:", response.status, errorText);
      throw new Error(`TTS generation failed: ${response.status}`);
    }

    // Convert audio buffer to base64
    const arrayBuffer = await response.arrayBuffer();
    const base64Audio = btoa(
      String.fromCharCode(...new Uint8Array(arrayBuffer))
    );

    // Estimate read time based on text length (rough approximation)
    // Average speaking rate: ~150 words per minute
    const wordCount = text.split(/\s+/).length;
    const estimatedSeconds = Math.ceil((wordCount / 150) * 60);

    console.log(`TTS generated successfully. Estimated duration: ${estimatedSeconds}s`);

    return successResponse({
      audioData: `data:audio/mp3;base64,${base64Audio}`,
      estimatedReadTime: estimatedSeconds,
      narratorStyle,
      voice,
    });
  } catch (error) {
    console.error("Error in generate-tts function:", error);
    return errorResponse(
      error instanceof Error ? error.message : "Failed to generate TTS",
      500,
    );
  }
});