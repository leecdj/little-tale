# 이미지 5축 베이스라인 — 측정 결과 (2026-07-10)

> 스펙: `2026-07-10-image-quality-baseline-and-quickwin-design.md` 의 M-A·M-B 실행 결과.
> 하네스: `scripts/measure_scene_drift.ts`(M-A), `scripts/measure_render_baseline.ts`(M-B).
> 판정: 내 1차 육안 + 편집장 육안 동의(2026-07-10).
> ⚠️ 표본 = 2권(M-A) / 1권·1런·1스타일(3D)·8-20p(M-B). **지시적이며 지배적 아님** — 특히 글자누출은 Gemini 비결정적.

## 한 줄 결론 — 우선순위 180도 재정렬

**우려했던 배경·감정·조연은 실제 렌더에서 예상보다 양호. 확정 최우선 문제는 "화풍 마감(finish) 드리프트" 하나.** ("측정 먼저 안 하면 유령 쫓는다" 적중.)

## M-A — 텍스트층(sceneDescription) 드리프트 (2권, ~$0.21)

- **배경**: `keyLocations`(결정론 존재)가 이미지 프롬프트에 **미주입** → gpt-4o가 매 페이지 자유텍스트로 배경 재발명. family(단일장소)는 19/20 유지·p10 증발. adventure(여정)는 비트를 대체로 추종하나 **장소-모호 비트(p8·p10·p19)에서 자유발명/증발**(2/20).
- **구조 발견 🔑**: `keyLocations`는 **출발지 1곳**뿐, 이야기는 **여정**(시냇가→숲→진흙→바위→폭포). 의도 장소는 **결정론 비트/challengeSet에 이미 존재**. → 배경 앵커는 "keyLocations 매 페이지 핀"이 ❌, **비트 유도 per-page 여정 앵커**여야.
- **감정**: 태그 20/20 전파(결정론)나 **맨몸 라벨**. + **두 책 다 p8 감정-비트 불일치**(outlineComposer 긴장곡선 버그, 재현).
- **조연 🔴**: `keyCharacters`가 **주요 반복 인물을 체계적으로 미등록** — adventure 아기토끼(~16p)·family 동생(4p)·할머니(2p) 누락. → Track 3의 진짜 병목 = 참조초상 이전에 **캐스트 탐지**.

## M-B — 이미지층 렌더 5축 (adventure/seed1/3D, 1권 20p, ~$0.9)

진짜 `useBible=true` + populated visualAnchor(3D) 경로(폴백 회피). 초상+외형추출(절대룰 #8) + `buildPageImagePrompt` + 참조초상 첨부 + 동시성 5.

| 축 | 육안 (8p 샘플: p1·4·9·10·12·15·16·20) | 판정 |
|---|---|---|
| **화풍 마감** | 캐릭터는 3D 완벽 일관. **씬 finish 4종 흔들림**: 수채화풍(p1·20)·시네마틱 실사(p4·10·15)·펠트/클레이(p9)·스타일라이즈(p12·16) | 🔴 **확정 #1** |
| 흰 edge | p10만 크림 매트 테두리(비 full-bleed) | 🟡 1/8 |
| 글자 누출 | 0/8 (대사·감탄 p10·p16 포함) | 🟢 이 런 클린(비결정적, 미확정) |
| 조연 일관성 | 아기토끼·파랑새·곰인형 전부 일관(참조초상+단순형태) | 🟢 이 런 좋음(하드락 없음) |
| 감정→표정 | peaceful/surprised/worried/joyful 다 적절 렌더 | 🟢 예상보다 좋음 |
| 배경 | 비트 추종(진흙·바위·폭포+무지개), p10 증발→그럴듯한 가을숲으로 채워짐 | 🟢 이 런 coherent |

산출물(gitignore): `scratchpad/mb-baseline-adventure-s1-style0/index.html`.

## 화풍 마감 드리프트 — 코드 근본 (확정)

**두 개의 스타일 소스가 충돌**:
1. `imageFormatBlock.ts:39` → sceneDescription에 `STYLE_KIT.base`(=`CORE_STYLE`, `constants.ts:441` = "**soft watercolor, hand-drawn quality**...")를 **선택 스타일과 무관하게 항상** 구움.
2. 렌더 시 `buildImageCharacterBlock`(`image.ts:99`)가 `visualAnchor.artStyle`(예: "**3D cute CGI**")을 별도 주입 + styleBlock "Follow ART STYLE exactly".

→ 한 프롬프트에 "soft watercolor hand-drawn" ↔ "3D CGI glossy" 공존 → 페이지마다 어느 쪽이 이기냐로 마감 요동. **3-스타일 선택이 렌더에만 반영되고 텍스트 프롬프트엔 미반영(반쪽 배선).**

## 재정렬된 Phase 2 우선순위

1. 🔴 **화풍 마감 통일** (신규 #1) — STYLE_KIT vs artStyle 충돌 해소. 방향: sceneDescription의 고정 medium("soft watercolor/hand-drawn")을 **제거하거나 선택 artStyle과 일치**시켜 medium 소스를 하나로. ⚠️ `CORE_STYLE`은 폴백·styleKitBlock과 공유 → **호출부 전수 영향도 분석 필수**(writing-plans).
2. 🟡 흰 edge (1/8) — full-bleed 문구 강화 + (후속) 후처리 crop 검토.
3. 🟢 글자 no-text 하드닝 — 저비용 보험(이 런 0이나 비결정적).
4. ⬇️ 배경 per-beat 앵커(AD-2) / 감정 표정 슬롯 / 조연 캐스트탐지+참조초상 — "불"→"개선"으로 강등. 착수는 화풍 이후, 각 별도 스펙. (단 캐스트 미탐지·감정 p8 버그는 기록됨.)

## 다음

화풍 마감 통일을 첫 구현 트랙으로 writing-plans → 별도 브랜치 → after 재측정(같은 하네스, 마감 일관성 before/after).
