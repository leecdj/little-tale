/**
 * dialogueBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L612-633 (## 🗣️ DIALOGUE & QUOTE)
 * 동작 100% 동일 보장
 */

import type { WriterLevel } from "../../types.ts";
import type { NameJosa } from "./koreanBlock.ts";

export function buildDialogueBlock(input: {
  level: WriterLevel;
  characterName: string;
  nameJosa: NameJosa;
}): string {
  const { level, characterName, nameJosa } = input;
  return `${'═'.repeat(60)}
## 🗣️ DIALOGUE & QUOTE [생동감]
${'═'.repeat(60)}

명작 동화책은 narration만으로 끝나지 않음. 캐릭터 대사로 생동감을 만들어:

**Quote 가이드:**
- 페이지마다 1-2개의 짧은 대사/감탄 권장 (강제는 X — 자연스러울 때)
- 형식: 큰따옴표("") 또는 작은따옴표('') 사용 — 한 가지로 통일
- ${level === 'sprout' ? `짧고 감각적: "와아!", "어머나!", "${characterName}가 정말 좋아!" (감탄 + 단순 문장)` : '내면 + 외면 자유: "왜 이러는 거야?", "괜찮을 거야, 분명히", "엄마 말이 맞았어" (생각/대사 혼용)'}

**대사 작성 룰:**
- 캐릭터 이름 + 동사 → 한국어 받침 정확히 사용 (아래 KOREAN_JOSA_GUIDE 참고)
- 예 (받침 처리 완료):
  * 주인공: "${nameJosa.iGa}" 말했어요. (✅) NOT "${characterName}이가 말했어요" (❌)
  * 호명: "${nameJosa.aYa}, 이리 와!" (✅)
  * 보조: "${nameJosa.eunNeun}" 고개를 끄덕였어요. (✅)
- 감정 동반: 단순 "말했어요" X → "속삭였어요", "외쳤어요", "혼잣말했어요", "조심스럽게 말했어요"

**비대화 예시 (대사 없이 장면 묘사):**
- 모든 페이지가 대사 필요한 건 아님
- 풍경/감각/내면 묘사로 채워도 OK
- 단, 캐릭터 간 상호작용 페이지는 대사 권장`;
}
