/**
 * chatKind.ts — 챗 문자열의 **종류**를 키에서 읽는다.
 *
 * 종류마다 «문장 모양»이 다르고, 모양이 틀리면 프레임에 꽂혔을 때 비문이 된다
 * (`companionChatFramesEn.ts` 머리말의 저작 계약). 번역기와 검수표가 이 하나를 공유한다.
 */
export type ChatKind =
  | "display" | "value" | "qFrag" | "result" | "label"
  | "question" | "summary" | "background" | "greeting" | "bubble";

export function chatKindOf(key: string): ChatKind {
  if (key.endsWith(".display")) return "display";
  if (key.endsWith(".value")) return "value";
  if (key.endsWith(".qFrag")) return "qFrag";
  if (key.endsWith(".result")) return "result";
  if (key.endsWith(".label")) return "label";
  if (/summaries\.\d+$/.test(key)) return "summary";
  if (/\.backgrounds\.\d+$/.test(key)) return "background";
  if (/greetings(Chat)?\.\d+$/.test(key) || key.endsWith(".inviteChat")) return "greeting";
  if (/[Qq]uestion/.test(key)) return "question";
  return "bubble";
}

/** 그 종류가 지켜야 할 «모양». 번역 프롬프트와 검수표가 같은 문장을 쓴다. */
export const KIND_CONTRACT: Record<ChatKind, string> = {
  display:
    "The card face a child taps. Keep the leading emoji exactly. Very short — it must fit a square card. Ends with ! ",
  value:
    "PAST-TENSE verb phrase, no subject. It is substituted into `We ___!` — so `tiptoed past the sofa` is right, `tiptoe` is wrong.",
  qFrag:
    "BASE-FORM verb phrase, no subject. It is substituted into `Should we ___, or ___?` — so `look under the pillow` is right, `looked` is wrong.",
  result:
    "One short sentence the companion says right after the child's choice. Warm, present or past, ends with ! or .",
  label:
    "A NOUN PHRASE naming a character or thing. Common nouns translate (강아지 → the puppy). Proper names transliterate (댕댕이 → Dangdang).",
  question:
    "A question to the child. Must end with ?. Short — one line. Do not repeat what the cards already say.",
  summary:
    "3-4 full sentences a parent reads aloud. Korean drops subjects; English cannot — give every sentence a subject.",
  background:
    "A NOUN PHRASE naming a place. It is substituted into `This is ___.` — so `the living room sofa`, not `Living room sofa is here`.",
  greeting:
    "One or two short sentences the companion says when the story opens. Friendly, spoken aloud.",
  bubble:
    "One or two short sentences of narration the companion says. Picture-book voice, read aloud to a 4-8 year old.",
};
