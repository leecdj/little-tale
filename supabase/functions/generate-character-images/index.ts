import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

/**
 * Character Image Generation using Lovable AI Gateway (Gemini)
 * Based on the "프롬프트 천재 모드" character anchor system
 */

interface CharacterInput {
  name: string;
  type: string;
  traits: string[];
  ability?: string;
  customTypeDescription?: string;
}

function buildCharacterVisualPrompt(character: CharacterInput): string {
  const typeLabel = character.customTypeDescription || 
    (character.type === 'child' ? '어린이' :
    character.type === 'rabbit' ? '토끼' :
    character.type === 'cat' ? '고양이' :
    character.type === 'dog' ? '강아지' :
    character.type === 'fox' ? '여우' :
    character.type === 'bear' ? '곰' :
    character.type === 'lion' ? '사자' :
    character.type === 'dinosaur' ? '공룡' :
    character.type === 'fairy' ? '요정' : '마법사');

  const traitsText = character.traits.length > 0 
    ? character.traits.join(', ') 
    : '친근한, 사랑스러운';

  const abilityText = character.ability 
    ? `Special ability: ${character.ability}` 
    : '';

  return `
Children's picture book illustration of a main character.

CHARACTER DETAILS:
- Name: ${character.name}
- Type: ${typeLabel}
- Personality: ${traitsText}
${abilityText}

VISUAL ANCHOR (STRICT):
- The character must have a distinctive, memorable appearance
- Soft pastel colors, warm lighting
- Big sparkling eyes, friendly expression
- Simple, clean background (solid pastel or subtle gradient)
- Safe and appropriate for children ages 4-10
- NO text, NO UI elements, NO watermarks
- Square aspect ratio (1:1)
- Cute 3D illustration style, children's storybook art

CONSISTENCY RULES:
- This character will appear in a 20-page storybook
- The design must be simple enough to replicate consistently
- Include one signature item or feature that makes the character unique

Generate a single, centered character portrait with minimal background.
`.trim();
}

async function generateImageWithGemini(
  prompt: string,
  styleHint: string,
  apiKey: string
): Promise<string> {
  const fullPrompt = `${prompt}\n\nStyle variation: ${styleHint}`;
  
  console.log("Generating image with Gemini...");
  console.log("Prompt preview:", fullPrompt.substring(0, 200));
  
  const response = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "google/gemini-2.5-flash-image",
      messages: [
        {
          role: "user",
          content: fullPrompt
        }
      ],
      modalities: ["image", "text"]
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error("Gemini API error:", response.status, errorText);
    
    if (response.status === 429) {
      throw new Error("Rate limit exceeded");
    }
    if (response.status === 402) {
      throw new Error("Payment required");
    }
    
    throw new Error(`Failed to generate image: ${response.status}`);
  }

  const data = await response.json();
  console.log("Gemini response structure:", JSON.stringify(data).substring(0, 500));
  
  // Gemini image model returns base64 image in different formats
  const message = data.choices?.[0]?.message;
  const content = message?.content;
  let imageUrl: string | null = null;
  
  // Format 1: Content is an array of parts (standard Gemini format)
  if (Array.isArray(content)) {
    for (const part of content) {
      if (part.type === 'image' && part.image_url?.url) {
        imageUrl = part.image_url.url;
        break;
      }
      // Gemini native format: inlineData
      if (part.inline_data?.data) {
        const mimeType = part.inline_data.mime_type || 'image/png';
        imageUrl = `data:${mimeType};base64,${part.inline_data.data}`;
        break;
      }
      // Alternative: inlineData with different casing
      if (part.inlineData?.data) {
        const mimeType = part.inlineData.mimeType || 'image/png';
        imageUrl = `data:${mimeType};base64,${part.inlineData.data}`;
        break;
      }
    }
  }
  
  // Format 2: Images array at message level
  if (!imageUrl) {
    const images = message?.images;
    if (Array.isArray(images) && images.length > 0) {
      const firstImage = images[0];
      imageUrl = firstImage?.image_url?.url || firstImage?.url;
      if (imageUrl) {
        console.log("Found image in message.images array");
      }
    }
  }
  
  // Format 3: Direct candidates format from Gemini API
  if (!imageUrl && data.candidates?.[0]?.content?.parts) {
    for (const part of data.candidates[0].content.parts) {
      if (part.inlineData?.data) {
        const mimeType = part.inlineData.mimeType || 'image/png';
        imageUrl = `data:${mimeType};base64,${part.inlineData.data}`;
        break;
      }
    }
  }
  
  // Format 4: OpenAI-compatible format with b64_json
  if (!imageUrl && data.data?.[0]?.b64_json) {
    imageUrl = `data:image/png;base64,${data.data[0].b64_json}`;
  }
  
  // Format 5: OpenAI-compatible format with url
  if (!imageUrl && data.data?.[0]?.url) {
    imageUrl = data.data[0].url;
  }

  if (!imageUrl) {
    console.error("No image found in response:", JSON.stringify(data));
    throw new Error("No image generated");
  }

  console.log("Image generated successfully, URL preview:", imageUrl.substring(0, 100));
  return imageUrl;
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { characterDescription, character } = await req.json();
    
    console.log("=== generate-character-images called ===");
    console.log("Has character data:", !!character);
    console.log("Has characterDescription:", !!characterDescription);
    
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    if (!LOVABLE_API_KEY) {
      throw new Error("LOVABLE_API_KEY is not configured");
    }

    // Build the visual anchor prompt
    let visualPrompt: string;
    
    if (character) {
      // New format with structured character data
      visualPrompt = buildCharacterVisualPrompt(character);
    } else if (characterDescription) {
      // Legacy format with description string
      visualPrompt = `
Children's picture book illustration.
${characterDescription}

Style: Cute 3D illustration, children's storybook art style
- Soft pastel colors with warm lighting
- Big sparkling eyes, friendly expression
- Simple clean background
- Safe for children ages 4-10
- NO text, NO watermarks
- Square aspect ratio
      `.trim();
    } else {
      throw new Error("Character data is required");
    }

    // Generate 3 MECE style variations (mutually exclusive, collectively exhaustive)
    const styleVariations = [
      // 1. 3D Pixar/Disney 렌더링 스타일
      "3D Pixar/Disney animation style: soft volumetric lighting, glossy reflective eyes with catchlights, smooth rounded forms with subtle subsurface scattering on skin, ambient occlusion shadows, soft depth of field background blur",
      
      // 2. 2D 플랫 일러스트 스타일  
      "2D flat vector illustration style: clean geometric shapes, bold outline strokes, minimal shading with flat color fills, graphic design aesthetic, modern children's book illustration like Charley Harper or Mary Blair",
      
      // 3. 수채화 손그림 스타일
      "Traditional watercolor hand-painted style: visible brush textures and paper grain, soft color bleeding at edges, organic imperfect lines, warm natural pigments, gentle wet-on-wet blending effects"
    ];

    const imagePromises = styleVariations.map((style) =>
      generateImageWithGemini(visualPrompt, style, LOVABLE_API_KEY)
    );

    // Generate one at a time to avoid rate limits
    const images: string[] = [];
    for (const style of styleVariations) {
      try {
        const image = await generateImageWithGemini(visualPrompt, style, LOVABLE_API_KEY);
        images.push(image);
      } catch (err) {
        console.error(`Failed to generate ${style}:`, err);
        // If we have at least one image, continue
        if (images.length === 0) {
          throw err;
        }
      }
    }
    
    // Fill missing images if any failed
    while (images.length < 3) {
      images.push(images[0]);
    }
    
    console.log(`Successfully generated ${images.length} images`);

    return new Response(
      JSON.stringify({ images }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error generating character images:", error);
    
    // Fallback to mock images for development
    const mockImages = [
      "https://images.unsplash.com/photo-1578662996442-48f60103fc96?w=400&h=400&fit=crop",
      "https://images.unsplash.com/photo-1579187707643-35646d22b596?w=400&h=400&fit=crop",
      "https://images.unsplash.com/photo-1580927752452-89d86da3fa0a?w=400&h=400&fit=crop",
    ];

    return new Response(
      JSON.stringify({ 
        images: mockImages,
        fallback: true,
        error: error instanceof Error ? error.message : "Unknown error"
      }),
      {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      }
    );
  }
});
