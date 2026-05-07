import { corsHeaders } from "./constants.ts";

const jsonCorsHeaders: HeadersInit = {
  ...corsHeaders,
  "Content-Type": "application/json",
};

export function errorResponse(message: string, status = 500): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: jsonCorsHeaders,
  });
}

export function successResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: jsonCorsHeaders,
  });
}
