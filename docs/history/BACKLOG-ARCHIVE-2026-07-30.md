# BACKLOG 아카이브 — 2026-07-30 전수 판정분

> **성격**: 백로그 감사(`docs/audits/2026-07-30-backlog.md`)로 닫힌 항목의 이관분. **검색으로만 접근** — 브라우징 대상 아님. 닫힌 항목의 전체 원문은 `git show 705acfd9:docs/BACKLOG.md`.

## 닫힌 항목 (DONE 14)

| 항목 | 근거 |
|---|---|
| 랜딩 신뢰 P0 — 깨진 샘플 표지·가짜 후기 | PR#535 (후속: 실사용자 기명 후기 확보 시 섹션 재구축 — LATER 아님, 마케팅 문서 소관) |
| Storage 객체 열거 노출 해소 | PR#268 + 대시보드 적용 + S1·S2 실측 (부수 발견 → 하단 지식) |
| 법정 페이지 + Footer 전역 배선 | `feat/legal-pages-footer` + 마이그레이션 적용·S5 실측 + 법정 문구 정적 가드 14 테스트 |
| 팝업 7종 시각 검수 (결함 6건 수정) | PR#508·#509 — 실기기 확인만 NOW 사람 게이트로 이관 |
| 무료 미리보기 2장→4장 | `feat/free-preview-4-pages` (⚖️ 결정 기록 → 하단 지식) |
| 죽은 실물상품 결제 경로 제거 | PR#282 (🚫 checkoutProduct 경고 → 하단 지식) |
| `VITE_PREVIEW_ASYNC_FLOW` 영구화 + OFF 분기 제거 | `refactor/remove-preview-async-flag` ("async 품질 미검증"은 유령 항목으로 판명·삭제 — 전제 소멸) |
| spark 스킬 | PR#403 |
| 마이그레이션 배포 알림 부재 | **이미 구현** — `deploy-reminder.yml:3-11,80-94` 마이그레이션 감시 + 적용 절차 출력 (구 확인법이 `paths:` 필터 전제라 오탐) |
| 콘텐츠 교체×에셋 로드맵 Phase A·B·C | 카드 823장·씬 66종 실측 배치 완료. 로드맵 문서 종결 마커는 patches |
| 선택 반영 배경 (ADR-0014) | 6테마 192파일 실측 — 본문 자체가 "이니셔티브 종료" |
| 게임 P0·P1·P2·R3·R4·P4 + 셸 ADR-0016 Phase1~3 | PR#358·#363·#436·#444 외 — 상세는 로스터 spec |
| 게임 P3 24조합 (코드분) | 24/24 슬롯 배선 실측(`gameSlots.ts`). 아이 판정·실기기 = NOW 사람 게이트 |
| Experience S6·S8 | S8=PR#563, S6(결제 스피너·402 카피)=07-30 QA 완주 라이브 실측 |
| 스토리 파이프라인 정합 감사 F1~F9 (F4 제외) | F5 Q6 저작 48/48=#548 · F7 요약 강등 차단=#544 · F8 repair merge 계약=#552 · F9 플래그 이원화=실측 해소 · F1 죽은배선·F2 StoryBible orphan·F3 죽은토큰·F6 fail-open=#558. **F4만 DEFER로 존속**(제품 결정 보류) |

## 삭제 (DROP 4) — 사유

- **로딩 속도(3~4분 단축)**: 유령 항목(실행 정의 0). 실병목은 미리보기 지연 이니셔티브가 해소(18.06s 실측), 로딩바 정직화는 NEXT에 존속.
- **STORY_GEN_V2 잔여 병목**: sprout 저작 결정론이 유일 경로("GPT-4o 0콜" CI 게이트)가 되어 수혜 경로 소멸. spec은 `docs/superpowers/plans/2026-07-03-*` 잔존 — 복원 가능.
- **Strong 자유입력 복원 결정**: ADR-0018(sprout 단일 확정)이 이미 대답.
- **Q1 시드 9/24** (중복): F4와 동일 쟁점 — DEFER `F4`로 병합.

## 지식 (재발 방지 — 항목이 아니라 교훈)

### SceneSpec 실측 인과 4건 (이미지 프롬프트 저작 시 참조)
ⓐ **무생물에 붙은 의성어는 글자로 그려진다**("끼익끼익"→"kii-eek"). 얼굴로 표현되는 소리("훌쩍훌쩍")는 안 됨 → `sceneSafe()`는 순수 의성어만 스트립, 의태어(시각 정보)는 유지. ⓑ **참조 초상은 정체 참조지 무드 참조가 아니다** — helpee 이름에 감정이 있으면("속상한 친구") 초상이 그 표정으로 굳는다. 초상 프롬프트에 표정 중립 명시가 정답(`src/lib/helperPortrait.ts`). ⓒ **금지만 강화하면 과잉 적용된다** — 배제 범위를 "목록 밖"으로 한정 + "목록 인물은 반드시 그려라" 양성 지시를 쌍으로. ⓓ **주객전도** — action 산문의 주체가 문법으로만 표시되면 참조 앵커 센 주인공에게 사건이 옮겨감 → `SceneCastMember.action`에 SUBJECT LOCK. 설계 = `docs/superpowers/specs/2026-07-17-scene-spec-image-pipeline-design.md`. 렌더 하네스 = `scripts/pilot_scene_spec_render.ts`(출력 경로가 회차마다 같아 재렌더 전 백업 필수).

### 🟣 이미지 일관성 — 재추적 금지(결론 난 것)
주인공 텍스트 LOCK 관통 완료 · 참조 다운스케일 non-issue(초상 max 1.24MB) · 사이드 B+ 배선 라이브(#122·#124/#126) · helper 세계관 불일치 해소(`4caa9fa`) · helpee `traitByWorld` 확산은 대상 실측 0건으로 폐기(`5c37aac`).

### 💰 재열람 원가는 이미 ~0 — 고정비 손대지 말 것
TTS `storyId/page` 캐시·질문 글로벌 해시·이미지 `imageUrl` 스킵 + WebP 재인코딩(`imageEncode.ts`) + immutable 경로·CDN 장기캐시(`uploadStoryImage.ts:80,92`). 고정비 ~6만/월은 바닥.

### Typecast 운영 (원가·인시던트)
- **원가 확정(2026-07-18 실측)**: smart의 previous/next_text도 과금. 유저 완주 1회 ≈ 474크레딧 상한(30버블 중 24건 씨딩 캐시 0원) → 월 200k 플랜 ≈ 420회 완주. 월 400권+ 판매 시 플랜 상향, 권당 ~45원.
- **인시던트**: ⓐ 무료 계정 `UNUSUAL_ACTIVITY_DETECTED` 403 = 행동 기반 계정 차단(해제=유료 플랜, 무료는 commercial license 없음) → 순차 합성+`ttsCircuit`. ⓑ `"anon"` 공유 rate 버킷 누적 → 전 유저 429 → 세션별 UUID 버킷+한도 200. spec = `2026-07-10-question-tts-typecast-sync-design.md`.

### Storage 감사 부수 발견 (2026-07-18)
- `Anyone can view story tts` 정책이 프로덕션에 처음부터 없었음(동작은 service_role 쓰기+공개 URL 읽기라 무영향) — **리포↔프로덕션 스키마 신뢰도 100% 아님의 증거.**
- 대시보드 직접 실행분은 `supabase_migrations` 이력 미기록 — 이후 `db push`가 재실행 시 CREATE POLICY 중복 에러 가능. CLI 인증 복구 시 정리.

### 검증 설계 교훈 (2회 실증)
"그 경로가 실제로 무엇을 하는가"를 먼저 보고 검증을 설계하면 비싼 검증이 대개 불필요해진다 — Storage(책 1권 생성 → curl 1회로 대체) · 법정 페이지(실결제 2회 → PostgREST curl 1회 + 정적 가드 14건으로 대체).

### 진입점 교훈 (checkout 오진)
어떤 페이지를 고치거나 배선하기 전에 **"여기 어떻게 들어오는가"(진입점 grep)를 먼저 묻는다.** `/checkout`은 "동의 게이트를 추가할 경로"로 오진됐다가 도달 불가 죽은 체인으로 판명 — 처방이 통째로 뒤집혔다. 리뷰 지적도 이 질문을 통과한 뒤에 수용한다.

### 🚫 삭제 금지 2건 (cleanup 시 함정)
- **`src/lib/checkoutProduct.ts`** — 이름이 checkout이라 죽은 경로와 함께 지우기 쉬우나 `PaywallGate`·`PreviewStory`가 쓰는 실사용 가격 소스.
- **`story-tts/q9/` 전역 캐시** — 전 유저 공유 씨딩 코퍼스 1372건. story-tts GC 엣지 작업 시 절대 삭제 금지.

### ⚖️ 무료 미리보기 4장 결정 (2026-07-19 — 원가 항목의 전제)
"무료이탈 원가 270→150원"과 정면 충돌 → **4장 선택, 원가 항목을 4장 전제로 재정의.** 근거: 프리런칭 A/B 불가·이탈자 절대수 적음·우선순위 ②(전환 시그널)>원가·전상법 17조 6항 요건 2 강화. 재검토 트리거 = 실전환 데이터. 🔒 약관·스펙에 페이지 수를 숫자로 박지 않는다(상수 변경이 약관 개정을 유발).

### UI 전면 개편 — 세부 잔여 목록 (DEFER 항목 참조용, 개편 착수 시 일괄 처리)
PreviewStory 모바일 스프레드 1장 개편 · 아이콘/raw button(HomePage SVG·MyLibrary 탭·Login 카카오) · IllustrationPlaceholder 라디얼 · ImageGenLoader halftone · StoryStudio preview-offer ChatBubble 미통일·로딩 UI·stageBackgrounds orange 잔존(2026-07-05 기준 — 재확인 필요) · PreviewStory 쪽수/공유 CTA/작가귀속 · 아동 가독성 잔여 = 가로폭<768 소형 폰 가로 스프레드 미최적(비차단). 완료 기록: 가독성 ①②③(#237·`computeSquareFlipDims`·`RotateHintOverlay`) · 모바일 가로 오버플로 스윕(힌트카드 1.25→1.1 + Dialog clamp, 재발 방지 룰 = DESIGN.md §10) — 잔여 낮음 의심 2 = `ChatSoundNotice` pill(360px 여유 ≈6px)·`PersonaPicker` Popover `w-80`(재현 시에만 착수).

### 실플레이 QA — 2026-07-30 AI 완주 1회 기록 (프로덕션 `141a631e`)
✅① freeze 0·21장 렌더·결제후 전달·페이월 4장 뒤(문구의 "3장째"는 옛 상수) ✅④ 페이월 라이브 육안 🟡② 저작 팔레트 형태(원문 대조 미실시) ❌③⑤⑥⑦ 사람만 가능. ⚠️ 부작용: 테스트 계정 `qa-playthrough-20260730@littletale-test.invalid`+결제완료 스토리 1권 프로덕션 잔존(→ NOW 정리 항목). 같은 완주에서 이번 스프린트 반영분(티저 연출·BGM 브리지·책 착지·컨페티·탭-스킵·뮤트 존중) 라이브 확인.
