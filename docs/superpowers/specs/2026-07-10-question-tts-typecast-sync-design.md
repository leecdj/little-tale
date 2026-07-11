# 질문 읽어주기 Typecast 전환 + 버블 순차 동기화 — 설계

날짜: 2026-07-10 · 브랜치: `feat/question-tts-typecast` · 상태: 승인됨 · 구현 = 본 브랜치 (plan `docs/superpowers/plans/2026-07-10-question-tts-typecast-sync.md`)

## 1. 배경 / As-is

질문 플로우(버블1 → 버블2 → 질문 → 힌트 선택지 2개)의 읽어주기는 현재:

| 항목 | 현재 상태 | 근거 |
|---|---|---|
| 순차 reveal 체인 | ✅ 이미 존재 — 버블 reveal→재생→다음→마지막 완료 시 힌트 pop | `src/hooks/useBubbleSequencer.ts`, StoryStudio `onAllDone→setChoicesReady` |
| 목소리 | ❌ Google TTS `ko-KR-Chirp3-HD-Leda` (2026-07-01 저가 분리 결정) | `supabase/functions/_shared/tts/questionVoice.ts:5` |
| Typecast 아이 목소리 | 설정만 존재, 책 읽어주기(kind=page)에서만 사용 | `_shared/tts/personas.ts:31` (`child` actorId) |
| 동기화 | ❌ "오디오 종료 OR 1.5초 타이머 중 먼저" — 오디오가 1.5초보다 길면 읽는 도중 다음 버블 등장 + 소리 겹침 | `useBubbleSequencer.ts:139`, `src/lib/bubbleScheduler.ts` |
| 읽어주기 기본값 | Sprout ON / Strong OFF — 주 대상은 Sprout | `src/lib/questionReadAloud.ts` |

**검증된 전제 (2026-07-10 정정)**: Sprout companion 턴의 버블·질문·선택지는 **저작 팔레트 결정론 조립 — 챗 턴 LLM 0콜** (`story-questions/index.ts:133-179`, `_shared/prompts/companionTemplates.ts` `renderAuthoredTurn`). 텍스트는 (테마, variationSeed, 직전 선택 상태, 아이/주인공 이름)으로 완전히 결정된다. 단:

- (a) `COMPANION_LLM=on`이면 "양념" LLM 버블 1개가 추가될 수 있음 (운영 env 값 미확인) — 런타임 합성 경로는 어차피 필요
- (b) Strong·companion OFF 경로는 여전히 LLM 생성

따라서 이론상 사전 합성이 가능하지만(§4.4), 본 스펙은 **응답 후 합성 + 인디케이터 숨김**을 기본으로 한다. companion 턴은 LLM 0콜이라 응답이 빠르고, 체감 대기는 짧은 문장 1개(버블1)의 합성 시간뿐이다(~1초대 추정, 실측 필요). 버블2 이후는 버블1 재생 중 프리페치가 끝난다.

## 2. 목표

질문 플로우의 읽어주기를 책 읽어주기와 동일한 **Typecast 아이 목소리**로 통일하고, **모든 버블(첫 버블 포함)이 "텍스트 등장 = 해당 오디오 시작, 오디오 종료 = 다음 등장"** 으로 동기화한다. 마지막(질문) 오디오 종료 후에만 힌트 선택지 2개가 나타난다.

## 3. 성공 기준

1. 버블·질문 오디오가 Typecast child 보이스로 재생 (네트워크 응답·Storage 경로로 검증)
2. **오디오 겹침 0** — 버블 N 오디오 종료 전에 버블 N+1 텍스트가 나타나지 않음
3. **첫 버블 포함** 각 버블 텍스트는 해당 오디오 시작과 동시 등장 — 준비 대기는 기존 "생각 중" 인디케이터 뒤에 숨기고, 상한(4초) 초과 시 텍스트 우선 진행
4. 마지막 질문 오디오 종료 후에만 힌트 선택지 pop
5. 실패 안전(불변 유지): TTS 실패·읽어주기 OFF·모바일 오디오 미언락 시에도 체인은 타이머 페이스(1.5초/버블)로 반드시 완주
6. companion OFF 경로(단일 질문 읽기, `useQuestionAudio`)도 같은 목소리로 자동 전환 (UI 동작 변경 없음)
7. **캐시 키 버전 분리 + 글로벌 전환** — 기존 Google 음성 캐시가 새 목소리와 섞이지 않고, 동일 저작 텍스트는 유저 간 캐시 공유(`q2/{textHash}`)
8. 기존 rate limit·스토리별 캐시 유지

## 4. 설계

### 4.1 서버 — `generate-tts` question 분기 교체

- `kind:"question"` 분기(`generate-tts/index.ts:48-96`)에서 `synthesizeQuestion`(Google) 호출을 **기존 Typecast 어댑터 재사용**으로 교체: `getTtsAdapter().synthesize(normQ, resolveVoice("child"))`.
  - 목소리는 서버에서 `child` 고정 (프론트 persona 파라미터를 신뢰하지 않음 — 현재도 question 분기는 persona 미검증).
  - `TtsNotConfiguredError` → 501 (page 분기와 동일 패턴).
- **캐시 키: 글로벌 텍스트 해시로 전환**: `questionCacheKey`를 `{storyId}/q-{textHash}.mp3` → **`q2/{textHash}.mp3`** (스토리 무관 전역 폴더)로 변경.
  - 근거: Sprout 텍스트는 저작 결정론이라 같은 (테마, 시드) 유저끼리 동일 → 교차 유저 캐시 히트로 Typecast 합성이 저작 코퍼스당 1회로 수렴. 이름 삽입 버블만 해시가 달라 유저별 합성.
  - `q2` 접두사가 기존 `q-`(Google 음성) 파일과 자연 분리 — 구 음성 혼입 방지 겸용. 구 파일은 참조만 끊김(소량 잔재 허용).
  - 존재 확인은 현행처럼 정확 파일명 매칭(`list(prefix, {search})`) 유지. 검증 포인트: 스토리지 public 정책이 버킷 전역인지(새 폴더에도 적용) 확인.
- rate limit 로직(글로벌/IP/스토리 카운터)은 그대로 유지.
- `questionVoice.ts` + `questionVoice.test.ts`는 참조 0이 되므로 같은 브랜치에서 제거. (`GOOGLE_TTS_API_KEY` env는 코드 사용처가 사라짐 — 운영 env 정리는 별도, 문서로만 플래그.)

### 4.2 프론트 — `useBubbleSequencer` 동기화 개편

버블별 상태 전이 (bubbleScheduler 순수 로직 확장 + node:test):

```
[대기] prefetch 진행, "생각 중" 인디케이터 유지 (revealedCount=0 동안 인디케이터가 유지되는지는 구현 시 StoryStudio에서 확인·보장)
  ├─ 오디오 준비 완료 = play() 시작 성공 (≤ 4초) → [동시 시작] play() 성공 직후 텍스트 reveal
  └─ 상한 4초 초과 / prefetch 실패 / 읽어주기 OFF / 미언락 → [텍스트 모드] reveal + 1.5초 타이머 → 다음
[동시 시작] 1.5초 폴백 타이머 걸지 않음
  ├─ onended → 다음 버블
  ├─ onerror / play() reject → 최소 노출 1.5초 보장 후 다음 (텍스트가 0초 만에 스치는 것 방지)
  └─ 안전망: 재생 시작 후 30초 내 onended 미도착 → 강제 진행 (체인 완주 불변)
```

- 상수: `REVEAL_AUDIO_WAIT_CAP_MS = 4000`, `BUBBLE_FALLBACK_TIMER_MS = 1500`(기존), `BUBBLE_SAFETY_CAP_MS = 30000`.
- 버블 2..N은 앞 버블 재생 중 프리페치가 완료되므로 실질 대기 0.
- 마지막 버블(질문) 완료 → `onAllDone()` → 힌트 선택지 pop (기존 배선 유지).
- `useQuestionAudio`(companion OFF 단일 질문)는 코드 변경 없음 — 서버 교체로 목소리만 바뀜.

### 4.3 비범위 (하지 않음)

- 힌트 선택지 텍스트 읽어주기 (선택지는 나타나기만)
- 사전 합성 (§4.4 — 실측 후 후속 레버)
- 버블 오디오 배치 API (효과 대비 변경 범위 큼, YAGNI)
- companion OFF 경로의 UI/동기화 변경
- 책 읽어주기(kind=page) 경로 — 무변경

### 4.4 후속 레버 — 사전 합성 (이번엔 안 함, 실측 후 검토)

Sprout 텍스트가 결정론이므로 가능해진 옵션. **A(본 스펙: 응답 후 합성 + 인디케이터 숨김) 배포 후 첫 버블 대기 실측이 거슬릴 때만** 진행:

- **B. 다음 턴 선합성 (추천 후보)**: 아이가 질문 N을 듣고 고르는 동안(수 초) 두 선택지 각각의 다음 턴 텍스트를 서버에서 미리 렌더(`renderAuthoredTurn`은 순수 함수)해 오디오까지 합성 → 체감 대기 0초. 비용: 안 고른 분기 폐기로 합성 ~2× — 단 글로벌 캐시(§4.1) 덕에 같은 (테마,시드) 후속 유저부터는 어차피 히트라 실효 비용은 이름 버블 위주.
- **C. 스토리 시작 시 전체 트리 합성**: 분기 조합 전체를 몰아서 합성 — 시작 지연·불청취 클립 비용 커서 비추천.

## 5. 영향 분석 (호출부)

`generate-tts` 호출부 전수: `useBubbleSequencer.ts`(kind=question), `useQuestionAudio.ts`(kind=question), `ReadAloudPlayer.tsx`(kind=page — 무영향). 서버 question 분기 교체는 앞 2개에 목소리 변경으로만 작용. 프론트 시퀀서 개편은 companion ON + sayBubbles 턴에만 작용 (StoryStudio의 소비부는 `revealedCount`/`choicesReady` — 인터페이스 유지).

## 6. 리스크 / 검증 못한 것

- **비용**: Typecast 단가는 현재 플랜 기준 미확인. 글로벌 캐시(§4.1)로 저작 텍스트는 코퍼스당 1회 합성으로 수렴 — 유저별 반복 비용은 이름 삽입 버블 위주. 초기(캐시 웜업 전)엔 세션당 최대 ~30콜. 완충: rate limit 유지. → **배포 후 Typecast 대시보드에서 실측 확인 필요.**
- **`COMPANION_LLM` 운영 값 미확인**: on이면 양념 LLM 버블 1개는 매번 신규 텍스트 → 항상 런타임 합성(글로벌 캐시 미스). 설계는 이를 자연 수용(런타임 경로가 기본).
- **Typecast 레이턴시**: 짧은 문장 합성 시간 실측 없음(책 페이지보다 짧을 것으로 추정). 4초 상한이 UX 가드. 실측 후 §4.4 B 검토.
- **모바일 자동재생**: `isAudioUnlocked` 게이트 기존 유지 — 실기기 검증 필요.

## 7. 테스트 / 검증

- bubbleScheduler 확장 로직 node:test (신호 조합: ended/errored/timer/cap, 최소노출, 안전망)
- `npm run typecheck` + `npm test`
- 실검증: 로컬에서 Sprout 플로우 1턴 — (a) 네트워크 탭에서 `q2/` 경로 확인, (b) 버블 겹침 없음, (c) 질문 종료 후 선택지 pop, (d) 읽어주기 OFF 시 타이머 완주
- 배포: main 머지 후 `supabase functions deploy generate-tts`
