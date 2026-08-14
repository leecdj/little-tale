# 2026-08-14 — 레이트리밋 계정 축 (llm-chat·llm-book) + TTS 게이트 강등 (안정·비용)

PR #1196 머지. BACKLOG NOW `[안정] 레이트리밋 계정 축`의 llm-chat·llm-book 구간 종결.

## 근본 원인은 로그가 아니라 키 모양이었다

백로그는 착수 조건으로 "`/admin` 429 로그의 `second=` 접두사 실측"을 걸어 뒀는데,
더 강한 증거가 코드에 있었다 — `VITE_SUPABASE_PUBLISHABLE_KEY`는 **점 분절이 1개**라
JWT가 아니고, `actorFromAuthHeader`는 3분절이 아니면 즉시 null을 반환한다
(`_shared/rateLimit.ts:142`). 즉 그 키를 Authorization에 실은 호출부는 **전부** IP 축으로
폴백한다 — 로그를 볼 필요 없이 확정이다.

`llm-chat` 10분 창이 IP당 60콜인데 챗 1세션이 15~25콜 → CGNAT(한국 모바일) 뒤에서
**같은 IP 3명째부터 무고한 429**.

## 백로그의 "6곳"은 8파일 13곳이었다

파일 단위로 세면서 `useAppendixAudio`·`teaserNarration`을 놓쳤다. 이번에 옮긴 것 = 9곳 + 덤 1
(q1VoicePrefetch의 `generate-tts`가 같은 `headers`를 공유 — 회로 미사용 확인 후 함께 전환).

## 착수 전에 안전을 먼저 샀다

`buildEdgeHeaders`는 세션이 없으면 Authorization을 생략한다. 대상 5함수가 전부
`verify_jwt = false`라 게이트웨이가 통과시키는지 **프로덕션 curl로 먼저 확인**했다 —
5함수 모두 헤더 유무와 무관하게 동일 응답(400/400 · 200/200 · 500/500).

브라우저 실측으로 마무리: 랜딩 워밍업 `story-questions` → **200**, 요청 헤더에
`authorization` 없음 · `apikey`만 존재.

## 가드를 남겼다 (돌연변이 검증 완료)

`[위험3-b] llm-chat·llm-book 호출부가 publishable 키를 Authorization에 싣지 않는다`.
HomePage에 옛 헤더를 되돌리면 ✖ 실패, 복원하면 ✔ 통과를 확인했다.

## generate-tts 4곳은 남겼고, 그 항목은 강등했다

**남긴 이유(기술)**: `acquireTtsAttempt()`가 "허가 즉시 fetch"를 요구한다(프로브 슬롯 점유).
그 사이에 `await`를 넣으면 자리를 잡아 놓고 대기하는 구간이 생겨 다른 낭독이 막힌다.
헤더를 acquire **앞**으로 빼는 재구조화가 필요하다.

**강등한 이유(판정)**: 편집장 판정 ①(2026-08-14). 옛 항목은 "유료 음성 무단호출 =
페이월 구멍"으로 읽혔는데 **읽을 문장을 호출자가 직접 보낸다**
(`validateRequestBody.ts:167` — `text: z.string().min(1).max(2000)`). 서버가 DB에서
본문을 꺼내오지 않으므로 **책 내용은 이 경로로 새지 않는다**.

반증 실측:

| 시도 | 결과 |
|---|---|
| 가짜 storyId + 임의 문장 + `pageNumber:4` → generate-tts | **200** — 공짜 TTS로 쓰이는 것은 사실 |
| 미결제로 `generate-preview-pages` | `"프리뷰는 Q&A 3개가 필요합니다"` — 본문을 안 준다 |

→ 실제 노출은 콘텐츠가 아니라 **①합성 원가 ②전역 예산 소진 시 그날 낭독 중단**이고,
그 축은 `enforceSynthesisRateLimit`(fail-closed + 전역 예산)이 이미 지킨다. 런칭 게이트 아님.

## 덤 — 확인법이 낡아 있었다

옛 확인법이 "**5장째** 낭독 402"인데 무료가 4장이던 시절 숫자다. 현재
`FREE_PREVIEW_PAGES = 3`이라 **4쪽부터** 막혀야 하고, 옛 기준대로 검사하면
**4쪽이 뚫려 있어도 통과**한다. 4쪽으로 고쳤다.
