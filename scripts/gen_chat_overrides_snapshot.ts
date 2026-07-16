/**
 * gen_chat_overrides_snapshot.ts — 챗 전용 오버라이드(*Chat) 스냅샷 생성.
 * 사용: node scripts/gen_chat_overrides_snapshot.ts
 * [ADR-0010] 팔레트가 단일 진실, 스냅샷 = 생성물(복구용 백업). 워크북→팔레트 재생성(codegen)이
 * *Chat 열을 누락하면 가드 테스트(companionChatOverrides.test.ts)가 CI에서 잡고,
 * 이 스냅샷으로 재주입해 복구한다 (챗 카피 ~250건 저작물 보호).
 */
import { writeFileSync } from "node:fs";
import { buildChatOverridesSnapshot } from "../supabase/functions/_shared/prompts/companionChatOverrides.ts";

writeFileSync("docs/content/companion-chat-overrides.json", buildChatOverridesSnapshot());
console.log("docs/content/companion-chat-overrides.json written");
