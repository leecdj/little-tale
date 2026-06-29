# R2 본편 글(20p) 산문 품질 개선 — 설계

> 2026-06-29. 리서치2(`docs/superpowers/research/2026-06-28-wow-immersion-and-picturebook-quality.md`) B파트 + **2권 실측**(새싹·모험, 튼튼·마법, `scratchpad/gen_book.py`) 근거. 접근 1(휴리스틱 detect+prevent+repair) 채택.

## 문제 (실측 확정, systemic)

2권을 curl 파이프라인(chat-summary-titles → generate-story-pages)으로 생성해 R2 관점 평가. 테마·레벨 무관 systemic 3개:

1. **(a) 추상 감정 telling-필러** — "희망이 가득했어요 / 기쁨이 넘쳤어요 / 평온함이 가득" 류가 20p 중 ~10p에 만연. 둘째 문장이 추상 감정 요약으로 채워짐(show-don't-tell 위반).
2. **(c) 튼튼 빈약** — 튼튼(6-8세)이 균일 2문장 ~35자. 명세는 페이지당 3-7문장, 깊은 장면일수록 풍부. 상승·시련 장면이 얇음.
3. **(b) 절정 미절제** — 절정(p15-17)이 오히려 가장 길고 telling 최다. 리서치2 #8(절정엔 글 멈추고 그림이 끌게) 위반.

> 범위 밖(측정 후 판단): (d) score<60 출고 금지 하드바닥, (e) LLM 플롯 발명 통제.

## 근본 원인 (코드 매핑)

| 문제 | 근본 원인 | 위치 |
|---|---|---|
| (a) | `lessonValidator`가 **고정 10구문만** 검출(희망/넘쳤어요 누락) + 감점 약함(-5p) + repair·프롬프트에 금지 명시 없음 | `postProcessors/lessonValidator.ts`, `pageWriter.ts` 감점, `generate-story-pages` repairSystem |
| (c) | 규칙은 3-7문장인데 **few-shot이 3문장 모델링** + 문장수 검증 validator 없음 | `writingRulesBlock.ts` few-shot, `pageWriter.ts` |
| (b) | "짧게/절제" 지시 자체 없음(반전만 있음) + 절정 특화 검증 0 | `structureBlock.ts`, `pageWriter.ts`, repair |

**핵심 교훈**(질문 작업과 동일): 프롬프트 단독은 이미 샘(writingRules에 show-don't-tell 있는데도 leak) → **detection(validator) + prevention(few-shot) + fixing(repair) 삼중 방어**.

## 페이지 구간 기준 (`STORY_ACT_INFO`)

- Act1 도입 p1-4 / Act2 상승 p5-8 / Act3 시련 p9-14 / **Act4 절정 p15-17** / Act5 해결 p18-20
- **깊은 장면(풍부해야)** = 상승·시련 p5-14 / **절정(절제해야)** = p15-17

## 설계 — 4 컴포넌트

### 컴포넌트 1 — `lessonValidator.ts`: telling 검출 정규식화

- 현재 고정 배열 `ABSTRACT_EMOTION_PHRASES`(10개) → **정규식 + 확대**.
- 패턴 A (감정명사 + 정도 강조): `(희망|기쁨|슬픔|행복|사랑|감동|감격|평온|평화|설렘|안도감?|즐거움|두려움|용기|결심|희열|벅참)[이가은는을를에의으로]?\s*(가득|넘쳤|넘실|감돌|솟아|우러|북받쳐)` 류.
- 패턴 B (직접 감정 종결, 기존 보존): `행복했어요|슬펐어요|감동했어요` 등.
- 조사 변형 허용(희망이/희망을/희망에/희망으로).
- 반환 인터페이스 유지(`{ detected: string[] }` 등 현 시그니처) — 호출부 무변경.
- **node:test**: 검출 케이스(희망이 가득/기쁨이 넘쳤어요/평온함이 가득) + 비검출(구체 행동 "발끝이 나아갔어요") + 조사변형.

### 컴포넌트 2 — `pageWriter.ts`: 휴리스틱 2검증 (시그니처 무변경)

`validateSinglePage`(또는 동등 함수)에 pageNumber·level 기반 추가:

- **telling 감점 강화**: `score -= abstract.detected.length * 5` → `* 10`.
- **튼튼 빈약**: `level === 'strong' && 5 <= pageNumber <= 14 && sentenceCount < 3` → `score -= 15`.
- **절정 절제**: `15 <= pageNumber <= 17` 이면 —
  - `sentenceCount > 6` → `score -= 12`
  - `abstract.detected.length > 0` → 추가 `score -= 10` (절정의 telling은 더 무겁게)
- **한국어 문장수 카운트 헬퍼**: 종결("다."/"요."/"어."/"지."/"네."/"까?"/"!"/"?") 경계로 카운트. 따옴표 대사 내부 종결 오판 최소화. 순수함수로 분리 + **node:test**.

> 모순 방지: 빈약(p5-14, 짧으면 벌점) vs 절제(p15-17, 길면 벌점) — 페이지 구간이 겹치지 않아 안전.

### 컴포넌트 3 — `generate-story-pages` repair 프롬프트 강화

`repairSystem`에 명시 추가:
- 추상 감정 금지 + show 대안: `"희망이 가득했어요" 같은 추상 감정 서술 금지 → "발끝이 한 발 앞으로 나아갔어요"처럼 행동·신체·감각으로`.
- 튼튼 깊은 장면 ≥4문장.
- **절정 조건부**: repair 타겟에 15-17 페이지 포함 시 `"절정 페이지(N)는 짧고 강렬하게(≤6문장), 감정은 말로 설명 말고 행동·이미지로"` 주입.

### 컴포넌트 4 — `writingRulesBlock.ts` few-shot 보정

- **깊은 장면 few-shot을 3-4문장 → 5-7문장**으로 교체(빈약 모델링 제거) — Sprout/Strong 양쪽 해당 블록.
- **anti-telling 견본쌍 추가**: ❌"희망이 가득했어요" → ✅ 행동/신체 묘사.
- **절정 절제 견본 1개**: 짧고 시각적(글 멈추고 그림이 끌게).
- byte 수준 회귀 주의(다른 블록 무변경).

## 데이터 흐름

```
생성(few-shot 강화로 실패↓)
  → validatePages(강화된 telling 검출 + 빈약/절제 휴리스틱)
  → 더 정확히 실패페이지 선정(selectRepairTargets, 60미만)
  → 강화된 repair 프롬프트로 재작성
  → mergeByScore(점수 오를 때만 교체)
```

## 테스트 & 검증

- **node:test**(순수로직): lessonValidator 정규식, 문장수 카운트 헬퍼, pageWriter 신규 감점 분기.
- **A/B 실측**(`scratchpad/gen_book.py`): 새싹·모험 + 튼튼·마법 재생성 → 비교.
- **reviewer 게이트**(commit 전).

## 성공 기준 (측정 가능)

- telling-필러 구문/책: 대폭↓ — 목표 **책당 0-2개**(현 ~10).
- 튼튼 평균 문장수/페이지: **↑ 목표 ≥4**(현 ~2).
- 절정 p15-17: 중반(p5-14)보다 **짧거나 비슷**(현 가장 김).
- qualityScore: 60미만 페이지 감소(단 하드바닥은 범위 밖이라 0 보장 X).

## 배포

`generate-story-pages` 1개. (4개 파일 모두 이 함수가 import — 다른 edge function 영향 0.)

## 리스크 & 완화

- 감점 강화 → 실패페이지↑ → repair 호출↑(비용): 실패 시에만 1콜, bounded. 허용.
- 한국어 문장수 오판: 순수함수 분리 + 테스트로 완화.
- few-shot 토큰↑: 미미.
- 하드바닥 없어 repair 실패 시 여전히 출고: 의도된 범위 밖. 측정에서 잔존 심하면 (d) 별도 라운드.

## 절대룰 점검

- 모델 무변경(gpt-4o lock 유지, #2 OK) / 실물책 무관 / `generate-story-pages` 배포 안내(#3) / Sprout·Strong 양쪽 설계(#5) / Free·Paid: 본편은 유료 구간(무료 미리보기 표지+2p는 별도 함수) — 영향 검토.
- `pipeline/`·`storybook/` 보호디렉토리 변경이므로(#7) 진단+영향분석 완료(이 spec) 하에 진행.
