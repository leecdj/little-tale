/**
 * structureBlock.ts
 * Sprint 2.5 — storybook.ts Option B 분리
 *
 * 원본: storybook.ts L536-585 (## 🎬 5-ACT STRUCTURE + MASTERPIECE ELEMENTS)
 * 7 sub-elements: Opening / Closing / Sound / Sense / Twist / Hook / Lesson
 * 동작 100% 동일 보장
 */

import type { WriterLevel, StoryTheme } from "../../types.ts";
import { STORYBOOK_PAGE_COUNT } from "../../storyPageCount.ts";
import { moodBands, bandLabel, actBands } from "../../pipeline/outlineComposer.ts";
import { tensionFor } from "../../pipeline/tensionCurve.ts";
import { THEME_CONFIG } from "../../constants.ts";

export function buildStructureBlock(input: {
  level: WriterLevel;
  theme: StoryTheme;
  openingPatternsResolved: string[];
  closingPatternsResolved: string[];
  characterNameSubjective: string; // nameJosa.iGa
  v2?: boolean;
}): string {
  const { level, theme, openingPatternsResolved, closingPatternsResolved, characterNameSubjective, v2 } = input;
  const themeInfo = THEME_CONFIG[theme] || THEME_CONFIG.adventure;
  // 🔴 밴드는 **한 출처**에서 온다(`getPageDistribution`). 예전엔 여기·summary·constants.arc5·
  //    companionBook.visualMood 넷에 같은 값이 따로 적혀 있어, 장수를 바꾸면 제각각 낡았다.
  const MOOD = moodBands();
  const ACTS = actBands();
  const TENSION_FOR_PROMPT = tensionFor(STORYBOOK_PAGE_COUNT);

  return `${'═'.repeat(60)}
## 🎬 5-ACT STRUCTURE + MASTERPIECE ELEMENTS [CRITICAL]
${'═'.repeat(60)}

### 5-Act Pixar Story Spine
${themeInfo.arc5.map((act, i) => {
  // pages·tension은 장수에서 파생한다(테마마다 같다 — 6테마 전수 확인). beat만 테마 저작이다.
  const band = ACTS[i];
  const tension = band.pages.map((p) => TENSION_FOR_PROMPT[p - 1]).filter((t) => t !== undefined);
  return `- Act ${act.act} (pp.${bandLabel(band.pages)}): ${act.beat} | tension: ${tension.join(',')}`;
}).join('\n')}

### Visual Mood by Act (이미지 prompt에 반영)
- Setup (Act 1, pp.${bandLabel(MOOD.setup)}): ${themeInfo.visualMood.setup}
- Rising (Act 2-3, pp.${bandLabel(MOOD.rising)}): ${themeInfo.visualMood.rising}
- Climax (Act 4, pp.${bandLabel(MOOD.climax)}): ${themeInfo.visualMood.climax}
- Resolution (Act 5, pp.${bandLabel(MOOD.resolution)}): ${themeInfo.visualMood.resolution}

### 🎭 Masterpiece Picturebook Elements (반드시 본편 글에 반영)

**1. Page 1 시작 — 명작 패턴 (한국어 받침 처리 완료 예시):**
다음 중 하나를 자연스럽게 활용:
${openingPatternsResolved.map(p => `  - "${p}"`).join('\n')}

**2. Page ${STORYBOOK_PAGE_COUNT} 마무리 — 명작 패턴:**
${closingPatternsResolved.map(p => `  - "${p}"`).join('\n')}

**3. 음악적 리듬 (의성어/의태어) — ${level === 'sprout' ? '⭐ Sprout: 적극 활용' : 'Strong: 적당히 활용 + 비유와 조화'}:**
- 움직임: ${themeInfo.soundWords.movement.join(', ')}
- 자연: ${themeInfo.soundWords.nature.join(', ')}
- 감정: ${themeInfo.soundWords.emotion.join(', ')}
- 사물: ${themeInfo.soundWords.objects.join(', ')}

**4. 오감 묘사 (단순 시각 X — 다감각):**
- 시각: ${themeInfo.senseKeywords.sight.join(', ')}
- 청각: ${themeInfo.senseKeywords.sound.join(', ')}
- 후각: ${themeInfo.senseKeywords.smell.join(', ')}
- 촉각: ${themeInfo.senseKeywords.touch.join(', ')}
- 미각: ${themeInfo.senseKeywords.taste.join(', ')}

**5. Climax Twist (Phase D, Act 4, pp.${bandLabel(MOOD.climax)}) — 의외성/반전:**
${themeInfo.twistPatterns.map(p => `  - "${p}"`).join('\n')}
※ {discovery}, {realization}, {unexpected_thing}은 outline20 beat의 구체적 내용으로 LLM이 채워.

**6. 페이지 끝 Hook (짝수 페이지 권장, outline20의 nextPageHook=true 페이지):**
${themeInfo.hookPatterns.map(p => `  - "${p}"`).join('\n')}
※ outline20에서 nextPageHook=true인 페이지는 끝 문장에 다음 페이지 욕망을 유도하는 hook 표현 필수.

**7. 교훈 = 행동으로 (CRITICAL — show, don't tell):**
${themeInfo.lessonByAction}

- ❌ 절대 금지: "용기가 중요하다는 것을 배웠어요" (직접 서술/설교)
- ✅ 권장: "${characterNameSubjective} 떨리는 손으로 한 발 내디뎠어요" (행동으로 보여주기)${v2 ? `

${'─'.repeat(60)}
## 테마 관통 + 결말 여운 (v2 — 반드시)
- **매 페이지가 이 테마(${theme})를 사건·행동으로 드러내야** 한다 (배경으로만 두거나 딴 세계로 새면 실패).
- **결말(pp.${bandLabel(MOOD.resolution)})**: 첫 페이지를 되울리되(circle-back) 의미가 자란 채로. 교훈 진술이 아니라 ${characterNameSubjective} 마지막 행동·장면으로 마무리하고, 조용한 여운을 남겨라.` : ''}`;
}
