/**
 * koreanBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L683-696 (## 🇰🇷 KOREAN GRAMMAR RULES)
 * 동작 100% 동일 보장
 */

import { KOREAN_JOSA_GUIDE } from "../../koreanGrammar.ts";

export interface NameJosa {
  iGa: string;
  eunNeun: string;
  eulReul: string;
  gwaWa: string;
  aYa: string;
}

export function buildKoreanBlock(input: {
  characterName: string;
  nameJosa: NameJosa;
}): string {
  const { characterName, nameJosa } = input;
  return `${'═'.repeat(60)}
## 🇰🇷 KOREAN GRAMMAR RULES (한국어 받침)
${'═'.repeat(60)}

${KOREAN_JOSA_GUIDE}

**이 책의 주인공 "${characterName}"에 대한 정확한 조사 (사전 계산됨):**
- 주격(이/가): ${nameJosa.iGa}
- 보조(은/는): ${nameJosa.eunNeun}
- 목적(을/를): ${nameJosa.eulReul}
- 함께(과/와): ${nameJosa.gwaWa}
- 호격(아/야): ${nameJosa.aYa}

❌ 절대 사용 금지: "${characterName}이가", "${characterName}은는" 같은 잘못된 조사
✅ 위 사전 계산된 형태로만 사용`;
}
