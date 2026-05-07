import { corsHeaders } from "./constants.ts";

/** OPTIONS 프리플라이트면 CORS 응답, 아니면 null */
export function handleCors(req: Request): Response | null {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  return null;
}
