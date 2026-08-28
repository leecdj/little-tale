# 결정 기록 (Architecture Decision Records)

> **성격:** 이 프로젝트의 되돌리기 어려운(one-way) 결정들의 **불변 기록**. 결정은 여기서만 권위를 가진다(PRINCIPLES P2·P5).
> **작성법:** `_template.md` 복사 → 다음 번호 부여. **한번 쓰면 수정하지 않는다.** 결정이 바뀌면 *새 ADR*이 옛 것을 `superseded-by`로 대체한다.

## 규칙
- ADR은 **진짜 one-way 결정만** 기록한다. **대부분의 기능은 ADR이 0개다** — 프롬프트 미세조정·UI 변경·버그 수정·되돌리기 쉬운 것은 ADR이 아니다.
- **going-forward만** — 과거 결정을 소급해 ADR로 만들지 않는다.
- 번호는 **순차**(0001, 0002, …). 날짜가 아니라 번호로 — supersede 참조를 깔끔하게 유지하려고.
- 살아있는 결정(accepted, 대체 안 됨)은 아래 "살아있는 결정"에, 대체된 것은 "대체된 결정"으로 내린다.

## 살아있는 결정 (accepted · 주제별)

### dialogue
- [ADR-0002](0002-companion-choice-based-pixar.md) — 선택-기반 Pixar 전환
- [ADR-0003](0003-companion-variation-seed-q1-derivation.md) — 변주 시드 + Q1 역파생 배경
- [ADR-0004](0004-companion-companion-tone.md) — 동료(단짝) 관계 모델
- [ADR-0006](0006-companion-full-authored.md) — 완전 사전저작 전환
- [ADR-0007](0007-growth-per-background-goal-pairs.md) — growth 배경별 전용 목표쌍(회전 폐지)
- [ADR-0010](0010-companion-chat-only-override.md) — 챗 전용 텍스트 오버라이드(`*Chat` 필드, 챗≠북 이원 렌더 · 북 불변)
- [ADR-0038](0038-book-tells-only-the-chosen-goal.md) — **동화책은 아이가 고른 목표의 이야기만 담는다**(교차 회수 폐기). p4가 안 고른 목표의 씨앗을 심고 p13이 거두던 `보상+반대목표 회수` 규격을 버리고, 코퍼스에 이미 있던 **자기 회수**("아침엔 ~하던 그 자리를 다시")로 통일. **챗은 안 고친다**(편집장 확정, 재론 금지) — 챗 Q9의 교차 회수는 남고 책만 갈린다. 부수 계약 둘: ①책에 이름이 나오는 인물은 반드시 cast에 있고 그 역도 성립(유령·uncast 양방향 검사) ②`selectAppendixWords`는 **풀 크기로 보폭을 정하므로** 사전을 건드리면 뽑히는 낱말이 통째로 바뀐다 — 부록 그림 규모가 따라 움직인다(래칫 137→140, 그림 22장)
- [ADR-0020](0020-db-resume-seed-recovery.md) — DB 이어하기 시드 복원: 1차 goal 역복원(유일 매칭만)·2차 row.id 해시 폴백(Act1 씬 변경 감수), 시드 컬럼 추가는 기각

### images
- [ADR-0005](0005-square-image-1x1.md) — 페이지·표지·미리보기 1:1 정사각 이미지
- [ADR-0032](0032-gemini-safety-thresholds-and-prompt-hierarchy.md) — Gemini 안전 임계값은 성적 콘텐츠만 강화(위기 비트 오차단 회피), 전 호출 예외 없이 명시, 프롬프트는 안전 규칙이 사용자 입력보다 상위. ⚠️ **원래 0018로 발행됐다가 번호 중복이 발견돼 0032로 재발행**(2026-08-02) — 내용 무변경. "ADR-0018"이라 적힌 레포 내 참조는 전부 strong 폐기 결정을 가리킨다

### stage-ui
- [ADR-0008](0008-scene-backdrop-mood-evolution.md) — 무대 배경 씬별 분위기 진화 (테마당 1장 재오픈)
- [ADR-0009](0009-scene-backdrop-responsive-scene-first.md) — 무대 배경 반응형(화면별) 서빙 + 씬-우선 (ADR-0008 구현 정제; §4 검증-후-승격→씬-우선)
- [ADR-0014](0014-goal-reflected-backdrop.md) — 선택 반영 배경(아이가 고른 목표를 배경에; 프런트 GOAL_PAIR 미러+드리프트가드·자산게이트·seed×goal×act 4축) (ADR-0008·0009 확장)

### voice
- [ADR-0011](0011-tts-synthesis-policy-v2-smart-hybrid.md) — 질문 TTS 합성정책 v2 (smart 문맥 하이브리드 · (prev,text,next) 튜플 캐시 계약 · 씨딩 단위=버블 통짜)
- [ADR-0025](0025-tts-content-addressed-audio.md) — 페이지 낭독 캐시 키에 **합성 텍스트 해시**를 넣어(내용 주소화) 빈 페이지 선점 오염을 구조로 차단. 인증이 아니라 주소 구조라 무료 퍼널 무영향 · `preview` 센티넬 전유저 공유도 해소

### privacy
- [ADR-0012](0012-story-deletion-scope-and-truthfulness.md) — 스토리 삭제 범위·정직성 계약 (q9 전역캐시 영구 금지 · fail-closed 대상계산 · RLS 0행을 성공으로 읽지 않기 · story-tts는 server 보류)
- [ADR-0021](0021-survey-free-comment-anonymity.md) — 서베이 자유서술: 글+날짜만 저장(작성자 컬럼 없음·date 단위·RLS 전면차단·서버 연락처 제거). user_id+RLS안 기각. 저용량 구간 날짜 역추적 위험은 인정·기록
- [ADR-0022](0022-portrait-reveal-by-tap.md) — 초상 공개는 시스템이 알리지 않는다: 아바타 링 펄스 어포던스 + 아이 탭으로 전체화면 공개(챗 메시지 0). 챗 카드 방식은 중복·뜬금없음으로 2회 반려·재론 금지. 아이 인지 여부는 실기기 게이트
- [ADR-0023](0023-deterministic-teaser-scene.md) — 티저 그림 지시서도 결정론(T7 컬럼 p2 + 저작 산문 첫 문장): 책 1권당 마지막 텍스트 LLM 콜 제거. 얻음=원가 0·티저 3~8초 단축·무인증 뒤 유료호출 소멸·책 p2와 무대 락 공유, 잃음=목표 등장 전 장면(전환 영향은 퍼널 실측으로 판정)
- [ADR-0033](0033-cover-crisis-moment.md) — 미리보기 표지를 놀이 장면 → **곤경/계기의 순간**으로 전환(48조합 결정론 저작): 글-그림 정합·수위=곤경 정면(눈물 허용·공포 금지)·화자 제거·팔레트 밖 곤경 대상은 표지 전용 조연(본편 무영향)·갇힘은 상태 아닌 행동으로 저작. 비용=6테마 재저작 커플링 +1(수용)
- [ADR-0034](0034-server-owns-paid-book-illustrations.md) — 결제한 책의 삽화 완성 책임을 **브라우저 → 서버**로(탭을 닫아도 20장이 채워진다): 선행=조연 초상 story_bible.cast 영속(없으면 얼굴이 바뀐다·절대룰 #8), 본체=complete-book-images Edge가 3장씩 체인·멱등, 트리거 3곳. 클라 루프는 실측 후 별도 정리. 대가=이탈자 몫 이미지 비용 + 프롬프트 조립 이중화(부채로 명시). **status: proposed — 편집장 승인 대기**
- [ADR-0036](0036-the-letter-comes-uninvited.md) — 편지는 **부르지 않아도 온다**(ADR-0035의 탭-개봉 1-E·스킵 링크 4-B 폐기): 탭이 가르는 건 생성이 아니라 **노출**이고 그림은 Q3부터 이미 구워지므로 탭이 아끼는 원가는 0 — 안 누른 아이만 제품을 못 본다 · 실패는 자동 재시도 1회 후 **에러 없이 조용히** 통과 · 도착 비행→봉인 숨쉼→금빛 개봉을 한 사물이 잇고 **최소 체류 1.1초**(없던 지연을 의도적으로 만든다) · 봉투에 글자 0(못 읽는 아이도 같은 것을 본다). 계측의 뜻이 바뀜: `offered−opened`는 침묵이 아니라 **생성 실패** → `teaser_failed` 신설
- [ADR-0037](0037-the-card-knows-when-it-is-over.md) — **카드는 자기가 언제 끝났는지 안다**(ADR-0036의 마지막 한 걸음): 편지를 열라고는 안 시키면서 **닫으라고는 시키고 있었다** — "계속 이야기하기" 버튼 폐기 · 다음 질문은 **티저 낭독이 끝나는 시점**에 자동 배달 · 2026-07-11의 "감상 시간 0초"는 자동이라서가 아니라 **즉시라서** 생긴 결함이었다(그 구분이 이 결정의 전부) · 소리 없는 아이는 `teaserReadMs`(낭독 길이를 닮게, 4~11초)로 대역 · 세 신호가 멱등 게이트 하나로(`createBubbleGate` 재사용, **체인은 반드시 완주한다**) · `done`+미소비 카드 복원도 되살린다(새 막다른 지점) — "소비됨"의 진실은 저장 플래그가 아니라 메시지 배열(`previewContinued` 삭제)

- [ADR-0042](0042-the-chat-asks-the-button-opens.md) — **챗이 묻고, 버튼이 연다 — 게임 진입에서 포털을 걷어낸다**(편집장 결정 2026-08-28: 1-A 공통 1줄 "좋아! 그럼 지금 진짜로 같이 해 볼까?" · 2-B UI어 [게임하기][건너뛰기] · 3-B 낭독 뒤 버튼 · 중앙 아이리스 450ms). 0016이 기각했던 안을 되살린 근거 = 기각 3개 중 2개(타이밍 계약·로컬 버블)는 편지 보류 패턴이 선례로 해소, 1개는 제품 판정. 0016 결정 2·3만 대체(원칙 1·4·5 유지). 편지·게임이 같은 `flushHeldQuestion` 한 벌. 계측 `game_offered/declined` 신설 — **사전 거절을 처음으로 센다**
- [ADR-0041](0041-chat-tts-gemini-onetake.md) — **챗 낭독을 Typecast 버블별 → Gemini 원테이크로**(목소리 `Leda`, 편집장 청음 확정). 축이 셋이고 서로 독립이다 — ①목소리(챗만 Typecast `child` 고정, 책은 `grandma`라 무사) ②쪼갬(버블 1개=합성 1콜이라 문장마다 피치 리셋·문말 하강) ③신축(`CHAT_PLAYBACK_RATE=0.9`와 Typecast `audio_tempo`가 **같은 종류의 사후 시간축 신축**임을 실측 — 길이가 정확히 1/tempo로 스케일되고 F0는 불변. 「감속을 서버로 옮기면 아티팩트 0」은 반증됐다). 🔴 **음향 지표로 목소리를 고르려다 네 번 실패**(HNR→보정HNR→jitter→유성끊김) — 넷 다 편집장 판정과 어긋났고, 결정타는 Gemini 렌더가 지표상 더 나쁜데 귀로는 깨끗했던 것. 지표는 지각을 대신하지 못한다. 답은 옆 리포에 이미 있었다 — `little-tale-marketing`이 2026-08-20에 3-way 청음으로 Typecast를 떨어뜨리고 Gemini 원테이크로 운용 중(같은 편집장·같은 결론이 챗에만 안 넘어왔다). **턴이 합성의 최소 단위**인 건 취향이 아니라 제공사 강제 — Gemini는 호출마다 리롤해서 버블별로 구우면 「버블마다 다른 아이」가 된다. 책 낭독은 Typecast 유지(제공사 이원화 감수). 대가 = 콜드 지연 8.6s(종전 첫버블 ~5s) · **TTS가 이미지와 같은 Gemini 선불 지갑**을 쓴다 · 전 코퍼스 재씨딩
- [ADR-0040](0040-english-vocabulary-ceiling.md) — **영어 본문의 어휘 상한 = 교육부 초등 권장 어휘 85% + 삽화 사물 예외**. 자를 새로 만들지 않고 공식 기준(교육부 고시 2022-33호 [별표 3], `*`표 800개, 명세 권장 90%)을 쓴다. 90%가 아니라 85%인 이유 = 목록 밖 상위가 `teddy·sofa·ladybug·flour`처럼 **삽화에 그려진 사물**이라 바꾸면 이야기가 부서진다 — 그림이 뜻을 알려 주는 사물만 `STORY_OBJECTS`에 등재하고 뺀다(«어려워서»가 아니라 «그림이 대신 말해 줘서»가 기준, 테스트가 강제). 명세 5항의 제외(감탄사·수사·고유명) 덕에 `Whoosh!`는 공짜. 게이트 = `npm run en-level`, 래칫(내리지 않는다). 실측 73.5% → 85.6%. **밟은 함정 셋을 함께 기록** — ①쉽게 만들다 그림을 죽임 ②숫자를 맞추다 문법이 깨짐 ③합성어를 부분문자열로 판정해 `person=per+son`을 크레딧(그 규칙 없으면 83.6% 미달이었다 — 헌장 판례 #4와 같은 실수). ja·zh는 승계하지 않는다.
- [ADR-0039](0039-report-link-off-the-reading-screen.md) — **신고 경로는 읽기 화면에서 내려온다**(TRU-P0-001 · CS-P0-006의 "그림 보는 화면에서 1클릭" 요건을 명시적으로 되돌림). 남는 진입점 = 내 책장 · 랜딩 FAQ · 푸터 문의. 메일 규격(책·장 프리필, 아이 이름 0)은 그대로. 근거 = 그 링크가 아무 것에도 안 붙은 채 공백 한가운데 떠 있었고(모바일 실측: 위 24 아래 96px), 편집장이 고지된 결과("뷰어 신고 경로 0건")를 보고 삭제 재확인. 수용한 위험 = **무료+모바일**과 **공유 링크 익명 수신자**는 그 화면에서 경로 0 · 스토어 요건은 **네이티브 앱 패키징 시점에 되살아난다**(웹 only인 지금은 유예 — parent-trust 감사가 이미 그렇게 범위를 좁혔다). 되살리면 떠 있는 줄이 아니라 완독 카드 **안**

### product
- [ADR-0013](0013-single-sprout-level-for-all-ages.md) — 4~8세 전원 sprout 단일 레벨(sprout/strong 구분 폐지; strong 처분은 ADR-0018이 갱신)
- [ADR-0018](0018-strong-retired-sprout-unified.md) — strong 영구 폐기·sprout 통합 확정(park 종료, 재개 계획 없음 — 잔존 코드는 flag-OFF 롤백과 공유라 삭제는 별도 cleanup)
- [ADR-0027](0027-child-absent-from-book-body.md) — **책 본문에 아이는 등장하지 않는다**(아이는 등장인물이 아니라 저자). `{이름}` 호명·"네 덕분" 공 돌리기·"네가~" 지칭 금지 — `bookSafe`가 런타임 강제. 저자성은 표지·공유·책장·상품명에서만. 대가로 창작 지분 가시화(NS-P0-002)가 필수 짝
- [ADR-0030](0030-book-lifecycle-single-card-partition.md) — **책 생애주기는 단일 판정으로 분할, 한 책 = 정확히 한 카드**(`libraryCardKind` if-체인). preview-ready 판정은 answers 완주가 아니라 **pages ≥ 1**(빈 책+결제 버튼 구조적 불가) · 무료 N장+제목은 생성 즉시 DB 영속(삽화와 분리, title·final_title 동시) · CI 불변식은 판정 함수 분기 전수 테스트(소스 문자열 검사 기각)

### payments
- [ADR-0017](0017-payment-unlock-before-recovery.md) — 결제 confirm=즉시 해금, 복구·영속은 백그라운드(완성표시는 전체 텍스트 확보 또는 확정 실패 후에만 — 영속 effect 가드)
- [ADR-0019](0019-text-paywall-server-authority.md) — 본문 텍스트는 **서버 보관 + 결제 후 배달**(C안). 결제 전 선생성은 유지해 대기 0, 클라이언트엔 안 준다. 무료 4장은 불변
- [ADR-0024](0024-ownership-continuity-before-payment-wall.md) — 가입 벽 위치는 측정 후(flag+A/B), **소유권 연속성은 그 전에** 수정. 게스트 체크아웃은 4종 세트(결제후 계정완성·복구수단·승계RPC·ParentalGate) 없이 금지 — 코드는 롤백되지만 이메일 없는 유료 계정은 one-way. 삭제 순서 storage→DB 고정. 익명 우선 진입 유지(수집 최소성 근거)
- [ADR-0028](0028-consent-at-signup-not-at-payment.md) — **약관 동의는 결제가 아니라 가입 시점**(ADR-0026이 만든 시차를 닫는다). 소셜 버튼 **위** 체크박스 + 리다이렉트 표식(sessionStorage·TTL 15분) → 앱 루트가 정식 세션 확인 후 기록. 소급 기록 금지(위조), 기존 소셜 가입자는 결제 시점에 계속 묻는다. 결제창 `requiresConsent`는 유지 — 새 가입자에겐 자동으로 사라진다
- [ADR-0026](0026-login-before-chat-entry.md) — **채팅 진입에 로그인 요구·익명 우선 폐지**(ADR-0024 §4만 대체 — §1·§3은 유효, §2는 더 강해짐). 카카오 1탭+이메일 폴백, 카카오 이메일은 선택 동의·없으면 결제 시 1필드. 어른 확인 면제 없음. 단계적 flag → 마지막에 `signInAnonymously` 제거. 전환 영향은 미검증 가정
- [ADR-0029](0029-social-login-flow-by-judgment.md) — **소셜 로그인은 `linkIdentity` 고정이 아니라 판정**(ADR-0026이 건 금지를 로그인 화면에서만 푼다). 잃을 것 0=`signin`(신규·재로그인 둘 다 동작)·있으면 `link`·판정불가는 보존 쪽. `redirectTo` 항상 지정, 복귀 실패는 앱 루트가 수신. 결제 화면은 `link` 고정 유지(표식으로 복귀만 보장). 근거=프로덕션 `identity_already_exists` 실측 — 소셜 가입자 전원 로그인 불가였다
- [ADR-0031](0031-anonymous-removed-db-single-source.md) — **익명 세션 제거 + 책의 진실은 DB 하나**(ADR-0026 §4의 마지막 단계를 실행 확정). ③을 A(토대: 익명 제거·`signUp` 전환·DB 단일소스·데이터 폐기)/B(purge cron·문서)로 분할. 근거=pre-launch 실고객 0 + 게이트 ON에서 소셜은 이미 `signInWithOAuth`(sprint-log의 "가입 전부 죽는다"는 하루 만에 낡음). 선행 = **`track-funnel` 세션 없이 받기**(안 하면 랜딩 지표 3개가 0 — 고쳤던 버그 재생산) · **row 재사용 폐기**(지금 DB엔 프로필당 진행 중 row가 1개뿐이라 DB 단일화 불가). 인증 실측 = `mailer_autoconfirm: true`(`signUp` 안전) · `anonymous_users: true`(코드 배포 **후** 대시보드에서 꺼야 우회 차단). 이메일 도달 확인은 **결제에서도 강제하지 않는다**(§이메일 검증 — 결제 직전 마찰 금지, 주소 표시로 오타만 잡는다). 게이트 OFF 롤백 포기 수용

### games
- [ADR-0015](0015-game-stake-not-punishment.md) — 미니게임 실수 정책 "스테이크≠벌"(칸 -1·바닥 0 허용, 게임오버·초기화 금지 — 운영 규칙 원본은 game-design 스킬 v2.1)
- [ADR-0016](0016-game-shell-silent-portal-ritual.md) — 게임 셸은 서사를 말하지 않는다(챗 단일 화자 — intro/outro 화면·카피 소멸, 카드 탭=시작, 포털 의식 1.3s, BGM 페이드 브리지, 피날레 가시+자동 복귀) · **결정 2·3(카드탭=시작·포털)은 ADR-0042가 대체**

## 대체된 결정 (superseded)

- [ADR-0035](0035-preview-offer-is-an-object-not-a-bubble.md) — 미리보기 오퍼를 말풍선 → 열어보는 봉투로(탭이 곧 개봉·스킵은 약한 링크) → **ADR-0036이 대체**(탭·스킵 폐기, 편지는 부르지 않아도 온다). 살아남은 조항: 챗 크롬 제거(1-E 형태)·빛으로 진행률(3-A)·코랄 금지·티저 낭독 합성 시점(2-B)
- [ADR-0001](0001-companion-single-structured-call.md) — 단일 structured 콜 → ADR-0002가 대체
