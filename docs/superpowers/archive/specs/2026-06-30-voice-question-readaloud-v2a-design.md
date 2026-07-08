# Voice V2-A: 질문 읽어주기(TTS) — 설계

> 2026-06-30. 전환 우선([[conversion-priority-decision]]) 기반. **무료 Q&A 구간의 질문을 음성으로 읽어줘 완주율↑**(전환 funnel 앞단). Voice V1(책 읽어주기, `feat/voice-readaloud-v1`, 라이브)의 후속. CLAUDE.md상 V2 = "질문 음성읽기 + STT"였으나, 이 라운드는 **TTS(질문 읽어주기)만** — STT(음성 답변)는 유아 발음 인식 검증 후 별도 라운드.

## 목표
글을 못 읽는 4-6세(Sprout)가 질문을 **듣고** 이해해 대화를 끝까지 진행하도록. 부모의 "읽어주기 노동"을 덜고, AI 친구가 말을 거는 **몰입감**을 더한다.

## ⚠️ 기대치 (정직)
질문-TTS **단독으로는 "4-6세 혼자 완주"를 만들지 못한다.** 4-6세는 글을 못 읽을 뿐 아니라 타이핑도 못 하므로 **답변은 여전히 부모가 입력**한다. 따라서 이 기능의 실제 가치는:
- (a) 부모의 **읽어주기 노동 offload**
- (b) AI 친구가 살아있는 **몰입감**(아이가 듣고 → 말하면 → 부모가 받아 적는 공동저자 의식)

"혼자 완주"는 STT 라운드까지 가야 완성된다. 완주율 상승 기대폭도 이 선에서 잡는다.

## 범위
**IN (V2-A):**
- 질문 음성 읽어주기 — Sprout/Strong 둘 다 지원(분기는 기본값만 다름)
- "읽어주기" 토글(부모 설정) + Sprout 자동재생 / Strong 탭재생
- 질문 전용 음성 제공자 라우팅(저가) — 기존 `_shared/tts/` 어댑터 추상화 재사용

**OUT (다음 라운드):**
- 음성 답변(STT) — 유아 발음 인식률 검증 후. 타이핑 fallback 유지.
- 힌트·선택지 음성 읽기 (이 라운드는 질문 본문만)
- 연결음("음~ 그럼") 브릿지 — 1차는 없이 가고 **실측 레이턴시 보고 필요 시 후속**

**OUT (v3):** 실시간 대화형(스트리밍) 음성.

## 핵심 경험
1. 대화 시작 시 **"읽어주기" 토글** 1개(부모가 켬/끔). **Sprout 기본 ON / Strong 기본 OFF.** localStorage 보존(재방문 유지).
2. **질문 텍스트는 항상 즉시 표시** — 음성을 절대 기다리지 않음(텍스트 흐름 무지연이 최우선 제약).
3. **토글 ON**: 텍스트 직후 음성 자동 재생. 연결음 없음(합성되는 대로 재생). 모바일 자동재생은 Q1 전 사용자 제스처로 오디오 컨텍스트 언락.
4. **토글 OFF**: 질문 버블에 🔊 버튼 → 탭하면 듣기/정지.
5. 읽는 목소리 = **고정 "아이 친구" 페르소나**(공동 저자 또래 컨셉). 저가 제공자의 ko-KR 음성. *voiceConfig 한 줄이라 추후 A/B 쉬움.*
6. 읽는 범위 = **질문 본문만**(힌트·선택지 제외). → 비독자 아이는 힌트를 여전히 못 씀(부모 의존 잔존, MVP로 수용, 확장 가능).

## 아키텍처 (백엔드 — 사용자에 안 보임)

**기존 `generate-tts` 확장**(신규 엣지 X — YAGNI):
- 스키마(`generateTtsBodySchema`)에 `kind?: "page" | "question"` 추가(기본 `"page"`, 하위호환). `text` max 2000 유지.
- **제공자 라우팅**: `kind: "question"` → 저가 ko-KR 어댑터(Google Cloud TTS 또는 Azure — 아래 §제공자) + 고정 child voiceId. `kind: "page"`(기존) → Typecast 어댑터(현행 유지). 어댑터 인터페이스 `synthesize(text, voiceId)`는 그대로, `kind`로 어댑터·voiceId 선택.
- **캐시 경로 분기**: question은 `${storyId}/q-${textHash}.mp3`. 질문은 대화마다 고유라 스토리 간 재사용 0이지만, **재렌더·재생탭 중복 합성 방지**. 텍스트 해시 키 → 질문 재생성/순서변경에도 안전(index 키의 충돌 회피). `story-tts` 버킷 재사용(신규 버킷 불필요).
- 신규 순수 헬퍼: `hashTextForCache(text)`(작은 결정론 해시, node:test). `normalizeTextForTts`·201/501 흐름 재사용.

### 제공자 (질문용 저가)
- 후보: **Google Cloud TTS ko-KR**(Neural2/Wavenet, 글자 단위 과금, 저가, 한국어 양호, 아이톤 음성 후보) vs **Azure ko-KR**. 책(Typecast)과 분리.
- ⚠️ 채택 전 **샘플 비교**(V1 §부록 A 체크리스트 동일 규율): "아이 친구" 톤 자연스러움·아동 친화·속도. 기본 후보 = Google Cloud TTS.
- 신규 어댑터 `_shared/tts/<provider>Adapter.ts` + `PERSONA_VOICE`에 질문용 voiceId. API 키 = Supabase secret.

## 프론트 (StoryStudio)
- **`useQuestionAudio` 훅**(신규): `storyId` + 토글 상태로 현재 질문 텍스트 → `generate-tts(kind:"question")` → 재생. seq 토큰으로 stale 재생 취소(`ReadAloudPlayer` 패턴 차용).
- **자동재생 언락**: Q1 전 사용자 제스처(캐릭터/테마 선택 탭)에서 무음 버퍼 1회 재생 → 이후 auto-play 허용. 언락 실패 시 자동→🔊 버튼으로 graceful degrade.
- **토글 UI**: 채팅 헤더 스피커 토글. 기본값 = storyLevel 분기(Sprout ON / Strong OFF). localStorage 보존.
- **질문 버블 🔊 버튼**: 토글 OFF일 때 노출, 탭 재생/정지.
- 답변 입력창([StoryStudio.tsx:1712](../../../src/pages/StoryStudio.tsx#L1712))·`handleSendMessage` 흐름 **무수정**(음성은 순수 부가 레이어).

## 에러·접근성
- 합성 실패: 조용히 무시(텍스트가 본질). 토글 ON 중 연속 실패 시 1회 토스트만("잠깐만요" — 글은 그대로 보임).
- 자동재생 차단: 🔊 버튼 노출로 degrade.
- 텍스트는 항상 화면에 있음(음성은 보조 채널).

## 비용·리스크 (⚠️ 트랙1 하드닝 = blocking 의존성)
- **질문-TTS는 무료 구간 전체 트래픽**: 모든 사용자 × 대화당 10-15 질문 × 거의 항상 캐시 miss. → 책-TTS(결제자만, 선택 페이지)와 **호출량·비용 구조가 정반대**.
- 그래서 **저가 제공자로 질문 라우팅**(위 §) + **트랙1 하드닝(verify_jwt + 익명 JWT 검증 + per-story rate cap)은 이 기능의 *전제조건***. 안 하면 첫 악용/트래픽에 제공자 크레딧/요금 폭증. **하드닝 미완 시 본 기능 라이브 금지.**
- 텍스트 해시 캐싱으로 세션 내 중복은 0.

## 절대룰 점검
- 모델캐싱(#2, gpt-4o): 무관(TTS는 별도 제공자). **story-questions/story-hints 프롬프트 무수정.**
- 실물책: 무관. 브랜치 격리: `feat/voice-question-readaloud`.
- **Sprout/Strong 양쪽**: 토글 기본값만 분기, 로직 공유 — 한쪽 수정 시 양쪽 검증.
- **Free/Paid**: 질문-TTS = 무료 구간(저가 제공자). 책 읽어주기 = 유료(Typecast). 분기 명확.
- Edge Function 수정 후 배포(#3): `supabase functions deploy generate-tts`.

## 테스트
- node:test(순수): `hashTextForCache`, 캐시 키 빌더(question 분기), 제공자 라우팅(kind→adapter) 선택 로직.
- 엣지: 배포 후 curl로 `kind:"question"` 오디오 반환 + 캐시 hit 재호출 확인.
- 수동: Sprout 자동재생(언락 후)·Strong 탭·토글 보존·실패 graceful.
- **실측 레이턴시**: 질문 등장→음성 재생 체감 침묵. 거슬리면 연결음 브릿지 후속 검토("수정 전 재현" 규율).
- 전환 검증(라이브 후): 토글 ON 비율 + Q&A 완주율 A/B.

## 배포
- `supabase functions deploy generate-tts`(확장) + 프론트 Vercel push. 신규 Storage 버킷 불필요. 신규 시크릿 = 질문용 제공자 API 키.
- **선행**: 트랙1 TTS 하드닝(verify_jwt + rate cap) — 비용 가드.

## 기각한 대안 (근거)
- **STT 먼저**: 유아 발음 인식 리스크 + TTS의 독립 가치(몰입·부모 offload) → TTS-first.
- **전부 Typecast**: 무료 구간 대량 호출로 비용↑ → 질문은 저가 제공자 분리.
- **질문+오디오 서버 묶음 반환**: 텍스트 등장이 합성만큼 늦어짐(핵심 제약 위반) → 텍스트 즉시 + 음성 따라붙기.
- **연결음 브릿지 선구현**: 실측 전 헛 구현 위험 → 침묵 체감 시 후속.
- **실시간 대화형 음성**: 빌드 과대 = 범위 밖.

---

관련: [[conversion-priority-decision]] · Voice V1 spec `2026-06-29-voice-readaloud-v1-design.md` · [[judge-from-user-perspective]]
