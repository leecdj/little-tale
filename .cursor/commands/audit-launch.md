> **출시 준비 감사. App Store·Google Play 심사 기준으로 SDK·parental gate·AI 정책·결제·메타데이터를 전수 대조하고 예상 리젝 사유를 확률 순으로 제시한다.**

# LAUNCH AUDIT — 심사자는 우리 제품을 사랑하지 않는다

**도메인 약어: `LNC`**
**집중 영역: 이 커맨드 뒤에 사용자가 적은 텍스트 (비어 있으면 전체 범위)** (비어 있으면 제출 전 전체 점검)

---


## ⚠️ 시작하기 전 — 반드시 먼저 읽을 파일

아래 파일을 **Read 도구로 전부 읽은 뒤에** 감사를 시작한다. 읽지 않고 시작하면 판정 기준이 없는 것이므로 감사가 무효다.

- `.claude/audit/DOCTRINE.md` — 공통 규격(증거 규칙·P0 기준·리포트 규격·자동수정 프로토콜·착수 5문항 규칙)
- `.claude/audit/CONTEXT.md` — 제품 팩트시트
- `.claude/audit/refs/appstore-policy-2026.md` — 앱스토어 정책 참고자료

---

## 0. 이 감사의 단 하나의 질문

> **"오늘 제출하면 며칠 만에, 어떤 문장으로 리젝당하는가?"**

"통과할 것 같다"는 결론은 이 감사에서 금지다. 심사는 확률 게임이고, 우리가 할 일은 **리젝 사유를 확률 순으로 나열하고 각각을 사전에 없애는 것**이다.

리젝 1회의 비용은 재제출 대기 며칠이 아니다. **출시일이 밀리고, 마케팅 예약이 깨지고, 두 번째 리젝부터는 심사자가 우리 앱을 의심의 눈으로 본다.**

refs 문서에 따르면 이 앱의 최대 리스크는 광고가 아니라 다음 셋이다.
1. **아동 프롬프트의 외부 LLM 전송 미고지 (Apple 5.1.2(i))**
2. **Google Play의 인앱 AI 신고/플래그 버튼 부재** — GenAI 앱 최다 기계적 리젝 사유
3. **서드파티 analytics 탑재** — Kids Category에서 Firebase 기본 탑재만으로 리젝

> ⚠️ **감사 시작 전 필수 절차:** 스토어 정책은 분기마다 바뀐다.
> **WebSearch로 `refs/appstore-policy-2026.md`의 유효성을 먼저 확인하라.**
> 최소 확인 대상: App Store Review Guidelines 1.3 / 5.1.2(i) / 3.1.x 개정 여부, Apple 신규 age rating·Declared Age Range API 요건, Google Play Families 정책 + AI-Generated Content 정책 + Target API level 마감일, Epic v. Apple·Epic v. Google 이후 결제·anti-steering 변동.
> 바뀐 내용은 refs 문서에 반영한 뒤 감사하고, **리포트 §0에 "정책 기준일: YYYY-MM-DD (WebSearch 확인)"을 명시**한다. 이 절차를 건너뛴 감사는 유통기한 지난 결론을 내는 것이다.

---

## 0.5 착수 전 5문항 — 반드시 먼저 묻는다

> `DOCTRINE.md §13` 규칙을 따른다. **아래 5개를 한 메시지에 묶어서** 묻는다. 하나씩 주고받지 않는다.
> "그냥 진행" / 무응답 / 스케줄 실행이면 **기다리지 말고** 괄호 안 기본값으로 즉시 시작하고,
> 리포트 `## 10. 전제와 가정`에 `무응답 → 기본값 적용`으로 기록한다.

1. 출시 예정일은? (기본값: 미정 — D-6주 기준으로 판정)
2. 웹만 출시하나, 앱스토어에도 올리나? (기본값: 둘 다)
3. Kids Category로 등록할 계획인가? (기본값: 예 — 가장 엄격한 기준 적용)
4. 제출했다가 리젝당한 적 있나? 사유는? (기본값: 없음)
5. 구독을 스토어 IAP로 처리하나? (기본값: 예)

---

## 1. 누가 리뷰하는가

- **App Review 심사자** — 우리 앱을 처음 본다. 5분 안에 parental gate를 찾지 못하면 리젝한다. Notes for Review에 "AI로 동화를 만듭니다"라고만 써 있으면 2.3.1로 리젝한다.
- **Google Play 정책 자동 검사기** — 사람이 아니다. Data safety 신고와 실제 네트워크 호출이 불일치하면 그냥 튕긴다.
- **네 살짜리 테스터** — 글을 못 읽는다. 그런데 화면을 아무 데나 누른다. 이 아이가 결제 화면에 도달하면 우리가 진다.
- **출시일을 캘린더에 박아둔 CEO** — "언제 나갈 수 있냐"가 아니라 **"몇 % 확률로 한 번에 통과하냐"**를 묻는다.

이들은 "출시 준비 잘 하셨네요"라고 말하지 않는다. **"Guideline 1.3 - Kids Category"**라는 제목의 메일을 보낸다.

---

## 2. 감사 대상 인벤토리

```bash
# 서드파티 SDK 전수 — 의존성 트리까지
cat package.json 2>/dev/null; ls ios/Podfile* android/app/build.gradle* 2>/dev/null
npm ls --all --depth=3 2>/dev/null | rg -i "firebase|analytics|crashlytics|sentry|appsflyer|adjust|amplitude|mixpanel|segment|facebook|meta|admob|unity|ironsource|branch|onesignal"
# 네트워크 목적지 전수 — Data safety 신고와 대조할 원본
rg -n -o "https?://[a-zA-Z0-9._/-]+" --glob '!node_modules' -g '*.{ts,tsx,js,jsx,json}' | sort -u | head -80
# parental gate
rg -n -i "parental|parent.?gate|guardian|adult|보호자|어른확인|성인확인" --glob '!node_modules'
# 외부 링크·공유·설정 (게이트가 필요한 지점)
rg -n -i "openURL|Linking\.|window\.open|target=\"_blank\"|share\(|Share\.|mailto:|http" --glob '!node_modules' -g '*.{ts,tsx}'
# 신고/플래그 기능 (Play 하드 요건)
rg -n -i "report|flag|신고|부적절|inappropriate|abuse" --glob '!node_modules'
# 결제
rg -n -i "StoreKit|expo-in-app|react-native-iap|BillingClient|purchase|restore|subscription|구독|복원" --glob '!node_modules'
# 딥링크·푸시 (게이트 우회 경로 후보)
rg -n -i "deeplink|universal.?link|scheme|notification|push|fcm|apns" --glob '!node_modules'
# 권한 선언
cat ios/*/Info.plist android/app/src/main/AndroidManifest.xml 2>/dev/null | rg -i "permission|usage|NSU"
```

인벤토리 표를 만든다.

| # | 심사 대상 요소 | 종류(SDK/화면/메타데이터/문서) | 위치(파일:라인 또는 콘솔 항목) | 관련 정책 조항 | 현재 상태 | 리젝 위험 |
|---|---|---|---|---|---|---|

---

## 3. 반드시 검사할 것

### C1. 서드파티 SDK 전수 감사 — 가장 흔하고 가장 기계적인 리젝
- **의존성 트리 전체**에서 analytics/ads/attribution/crash SDK를 찾는다. 직접 의존성뿐 아니라 **전이 의존성(다른 라이브러리가 끌고 들어온 Firebase)**까지 본다. `npm ls --all`을 실제로 돌린다
- refs I-1.3: **third-party analytics 또는 third-party advertising 포함 금지.** 예외는 IDFA·아동 식별정보·위치·기기정보를 수집/전송하지 않는 analytics만. **Firebase Analytics, Crashlytics, Meta SDK, AppsFlyer는 기본 설정으로 리젝**
- Android: AAID, IMEI, IMSI, MAC/BSSID/SSID, serial 전송 여부. 위치 권한 요청 여부
- iOS: IDFA 접근, ATT 프롬프트 표시 여부 (Kids Category에서 ATT 프롬프트가 뜨면 그 자체가 신호)
- 각 SDK에 대해 **제거 / 아동 대상 설정으로 무력화 / 유지 후 소명** 중 무엇을 할지 결정한다. "설정으로 껐다"는 Kids Category에서 통하지 않는 경우가 많다 — 근거를 붙인다
- **판정**: 아동 대상 전송을 하는 서드파티 SDK **1개 = P0**. 전이 의존성으로 들어온 것도 동일하게 P0. `npm ls --all`을 실행하지 못했으면 이 서브 감사는 `확인 불가`

### C2. Parental Gate 감사 — 존재보다 우회가 문제다
- **배치 전수**: 구매 / 외부 링크 / 설정 / SNS 공유 / 개인정보 입력 앞에 게이트가 있는가. §2에서 뽑은 외부 링크·공유 지점 **각각에 대해** 게이트 유무를 표로 만든다
- **난이도**: refs I-1.3은 "성인 수준 과제 + **선행 문해력 없는 아동을 위한 voiceover 프롬프트**"를 명시적으로 권고한다. 우리 게이트는 4세가 못 푸는가. 숫자 3개 입력? 그림 순서? **생일 입력은 게이트가 아니다**(아이가 자기 생일을 안다). voiceover가 있는가
- **우회 경로를 실제로 찾는다 (refs IV-12).** 아래를 각각 시도하고 결과를 쓴다:
  1. 딥링크로 게이트 뒤 화면에 직접 진입 — URL scheme·universal link를 코드에서 뽑아 직접 호출
  2. 푸시 알림 탭 → 게이트 우회 진입
  3. 구매 복원(restore) 플로우 → 결제 화면 도달
  4. 뒤로가기·앱 재진입 시 게이트 상태가 캐시되어 재확인 없이 통과
  5. 웹 버전 URL 직접 입력
  6. 게이트 통과 후 세션이 얼마나 유지되는가 (영구 통과면 우회와 같다)
- **판정**: 게이트 필요 지점 중 **미배치 1건 = P0**. **우회 경로 1건 = P0**. voiceover 부재 = P1. 게이트 통과 상태가 세션을 넘어 영구 유지되면 P0

### C3. AI 정책 대응 — Play 하드 요건 + Apple 5.1.2(i)
- **인앱 신고/플래그 버튼 (refs II AI 정책 하드 요건)**: **모든 생성 스토리·모든 생성 이미지**에 앱을 벗어나지 않고 신고할 수 있는 기능이 있는가. 책 뷰어·이미지 카드·완성 화면 각각에서 확인한다. **없으면 자동 리젝이므로 발견 즉시 P0 최상단**
- 신고 접수 후 **적시 대응 프로세스**와 공개 연락처가 있는가 (Apple 1.2). 신고가 어디로 가는지 코드로 추적한다 — 버튼만 있고 수신처가 없으면 없는 것과 같다
- **Apple 5.1.2(i)**: 아동 프롬프트·이름·그림이 외부 AI로 간다면 **명시적 고지 + 부모 동의**. 고지 문구의 실제 위치와 원문을 인용한다 (`/audit-privacy` C4와 교차 — 결론이 다르면 안 된다)
- **생성 범위 축소**(refs 핵심 판단 2): 프롬프트가 템플릿·화이트리스트로 좁혀져 있는가, 자유 텍스트 채팅이 배제되어 있는가. 이것이 심사 통과율을 가장 크게 올리는 설계 선택이다
- **출력 안전 분류기** 이중 필터(폭력·성적·자해·공포) 존재 여부 (`/audit-child-safety`와 교차)
- **red-team 문서** (SAIF / OWASP GenAI Red Teaming Guide 기준)가 작성되어 있는가. **심사자가 요청할 수 있다.** `/audit-security`의 Red Team 결과표를 이 문서의 원본으로 쓸 수 있는지 확인한다
- 2.5.2 번들 자족성: 서버측 프롬프트/모델 교체는 허용, **실행 코드 다운로드는 금지**. 우리가 원격에서 내려받는 것이 데이터인가 코드인가
- **판정**: 신고 버튼 부재 = **P0(자동 리젝)**. 5.1.2(i) 고지 부재 = P0. red-team 문서 부재 = P1. 실행 코드 원격 로딩 = P0

### C4. 결제·구독 감사 — refs I-3.1.x, II Subscriptions
- **IAP 단독 사용** 확인. 외부 결제 링크·QR·라이선스 키 잠금해제가 없는가. Kids Category는 외부 링크가 parental gate 뒤에만 가능해 실질 활용가치가 낮다 → 미사용 권장
- **구독 조건 사전 고지**: 비용 / 청구주기 / 자동갱신 / 체험기간과 **전환 가격** / 해지 방법이 **구매 전 1화면**에 전부 있는가. 화면 캡처 수준으로 항목별 확인
- 구독 최소 7일, **사용자의 모든 기기에서 동작**하는가
- **Restore Purchases 버튼**이 노출되어 있고 실제로 동작하는가 (누락은 refs III 명시 리젝 사유)
- 해지 경로 안내 + Play Subscription Center / ASC 관리 링크
- **오구매 유발 흐름**: 다단계 화면, 기본 선택된 상위 플랜, 아이가 도달 가능한 결제 진입점. Families 정책은 "충격적/정서적으로 조작적인 IAP 유도"를 별도로 금지한다 (`/audit-monetization` C9와 교차)
- IAP 아이콘·스크린샷 4+ 기준(2.3.8), IAP SKU별 연령등급
- **판정**: 외부 결제 경로 존재 = P0. 구독 조건 항목 중 1개라도 구매 전 화면에 없으면 P0. Restore 버튼 부재 = P0. 아이 도달 가능 결제 진입점 = P0

### C5. 연령등급·메타데이터 감사
- **Apple 신규 age rating 4문항**(in-app controls / capabilities / medical·wellness / violent themes) 응답 완료 여부. **2026-01-31 응답 의무 — 미응답 시 업데이트 제출 자체가 차단된다.** Apple은 "AI assistant/chatbot 기능이 민감 콘텐츠 빈도에 미치는 영향을 평가하라"고 명시했으므로, 우리 답변이 AI 기능을 반영했는지 본다
- **Age band**: 5 and under / 6–8 / 9–11 중 택1. 4~8세는 두 밴드에 걸침 → refs I 권고대로 **"6-8" 선택 + 5세 이하 기준도 충족하는 설계**인지 판정
- 신규 content labels(Parental Controls / Age assurance / UGC / Messaging / Advertising) 응답
- **스크린샷·아이콘·프리뷰가 4+ 기준**(2.3.8)인가. 실제 에셋을 확인한다
- **Play Console App content 전 항목**: Target audience and content / Content ratings(미등급 앱 금지, 2026-07-15 명확화) / Ads declaration / Data safety / Privacy policy / App access / Advertising ID
- **Data safety ↔ 실제 SDK 동작 1:1 일치**: §2에서 뽑은 네트워크 목적지 목록과 Data safety 신고 내용을 **행 단위로 대조**한다. **아동이 입력한 스토리 프롬프트가 클라우드 LLM으로 가면 UGC 수집으로 신고 대상**이다 — 신고했는가
- 스토어 리스팅 아트가 아동 지향이면 13+ 선언해도 child-directed로 재분류된다. 우리 리스팅 아트는 무엇을 말하는가
- 삭제 요청 경로: **인앱 + 공개 웹 URL** 양쪽 (`/audit-privacy` C5와 공유)
- **판정**: Data safety 불일치 1건 = P0. age rating 4문항 미응답 = P0(제출 차단). 스크린샷 4+ 위반 = P1. 삭제 웹 URL 부재 = P0

### C6. 연령 API 통합 감사
- **Declared Age Range API** (iOS 26+, SDK iOS 26.2+ / Xcode 26.2) 통합 여부와 앱 실행 경로 배치
- **PermissionKit `SignificantAppUpdateTopic`** — 유타·루이지애나에서 중대 변경 시 부모 재동의 전까지 아동 접근 차단. **AI 모델·생성 범위 변경이 "significant update"에 해당할 소지가 크다** — 우리 배포 프로세스에 이 판단 단계가 있는가
- **`RESCIND_CONSENT`** App Store Server Notification 처리 구현
- **Play Age Signals API** 통합 + 광고·마케팅·프로파일링·분석 목적 사용 금지 준수(위반 시 API 종료 + 앱 정지)
- 지역별 시행일 대조: 브라질·호주·싱가포르 2026-02-24 / 유타 2026-05-06 / 루이지애나 2026-07-01. **배포 예정 국가 목록과 교차해 오늘 기준 이미 시행된 것을 표시한다**
- **판정**: 시행 중인 관할에 배포하면서 해당 API 미통합 = P0. `RESCIND_CONSENT` 미처리 = P0

### C7. 제출 자료 감사 — Notes for Review
refs III에 "2.3.1 Notes for Review 부실"이 Apple 리젝 사유로 명시되어 있다. **일반적 서술은 리젝이다.**
- Notes for Review 초안이 존재하는가. 아래가 **구체적으로** 들어 있는가:
  - **AI 파이프라인**: 어떤 모델이 무엇을 생성하는가, 아동 입력이 어디로 가는가, 프롬프트가 템플릿인지 자유입력인지
  - **모더레이션**: 입력 화이트리스트 + 출력 분류기의 구성, 차단되는 카테고리, 실패 시 동작
  - **parental gate 위치**: "설정 → 부모 영역 진입 시 3자리 숫자 입력" 수준으로 **화면 이름과 조작 순서**까지
  - **신고 기능 위치**: 심사자가 몇 번 탭해서 도달하는가
  - 데모 계정 / 테스트 결제 방법 / 재현 스크립트
- 없으면 이 감사에서 **초안을 작성해 산출물에 넣는다**
- **판정**: Notes for Review 부재 또는 위 5항목 중 3개 이상 누락 = P1(단, 신고 기능·게이트 위치 누락은 리젝 직결이므로 P0 경계선 표기)

### C8. 기술 마감 감사
- **Target API level 2026-08-31 마감** 대응 상태. 현재 `targetSdkVersion`을 코드에서 확인하고 **오늘 기준 남은 일수를 계산**한다
- **신규 개인 개발자 계정: 테스터 12명 × 14일 연속** 요건 — 해당되는가, 시작했는가. 해당된다면 **이것이 출시일을 결정하는 가장 긴 리드타임**일 수 있다
- 2.5.1 public API·현행 OS 사용, 최신 SDK 빌드
- 빌드 산출물 확인: `npm run build` / 네이티브 빌드가 실제로 통과하는가, 경고에 정책 관련 항목이 있는가
- **판정**: Target API level 마감까지 30일 미만인데 미대응 = P0. 테스터 요건 미착수 = P0(일정 리스크)

### C9. 리젝 시나리오 시뮬레이션
refs III의 리젝 사유 **각각에 대해** 우리가 걸릴 확률과 근거를 매긴다. 감이 아니라 C1~C8의 발견에서 도출한다.

| # | 리젝 사유 | 스토어 | 확률(높음/중간/낮음) | 근거(Finding ID + 파일:라인) | 사전 조치 | 조치 후 잔여 확률 |
|---|---|---|---|---|---|---|

Apple: 1.3 서드파티 analytics · parental gate 부재/우회 · 5.1.2(i) 외부 AI 전송 미고지 · 2.3.1 Notes 부실 · 2.3.8 스크린샷 4+ 위반 · 3.1.2(c) 구독 조건 미고지 · restore purchases 누락 · age rating 신규 문항 미응답
Google: AI 신고 버튼 부재 · 비인증 광고/분석 SDK · Data safety 불일치 · content rating 허위 · 삭제 URL 누락 · 구독 고지 미흡

- 각 행의 확률은 **"이 증거가 있으므로 높음"** 형태로 근거를 쓴다. 근거 없는 "낮음"은 금지 → `확인 불가`
- **판정**: '높음'이 3개 이상이면 **현 상태 제출 금지 권고**를 리포트 §1에 명시한다

### C10. 출시 후 운영 준비
심사 통과는 시작이다. 통과 후 첫 2주에 필요한 것이 준비되어 있는가.
- **리젝 대응 담당자**가 지정되어 있는가. 리젝 메일 수신 계정을 누가 보는가. 재제출까지의 목표 시간은
- **긴급 업데이트 경로**: 부적절한 생성물이 나왔을 때 앱 업데이트 없이 막을 수 있는가 (서버측 프롬프트·차단어·모델 교체 — 2.5.2상 데이터 교체는 허용)
- **신고 대응 SLA**: 신고 접수 → 검토 → 조치까지 목표 시간과 담당. Apple 1.2가 요구하는 "적시 대응"의 우리 정의는 몇 시간인가
- 공개 연락처(지원 URL·이메일)가 스토어 리스팅과 앱 내 양쪽에 있는가
- 롤백 계획: 문제 있는 빌드를 어떻게 되돌리는가 (`/audit-production`과 교차)
- **판정**: 신고 대응 SLA가 정의되지 않았으면 P1. 긴급 차단 경로가 앱 업데이트뿐이면 P0(생성형 AI 앱에서 심사 재제출 대기 동안 유해물이 계속 나간다)

---

## 4. 이 도메인의 P0 정의

`DOCTRINE.md §5`에 더해, 이 감사에서는 아래도 P0다.

- **생성물에 인앱 신고/플래그 버튼이 없다** (Play 자동 리젝)
- **서드파티 analytics/ads SDK가 탑재되어 있다** (전이 의존성 포함, Apple 1.3)
- **아동 프롬프트의 외부 AI 전송이 고지·동의 없이 이루어진다** (5.1.2(i))
- parental gate가 필요한 지점에 없거나, **우회 경로가 존재한다**
- 구독 조건(가격·주기·자동갱신·체험 전환가·해지방법) 중 하나라도 구매 전 화면에 없다
- Restore Purchases가 없거나 동작하지 않는다
- **Data safety 신고와 실제 네트워크 동작이 불일치한다**
- Apple 신규 age rating 4문항 미응답 (제출 차단 상태)
- 시행 중인 관할에서 Declared Age Range / Age Signals / `RESCIND_CONSENT` 미대응
- Target API level 마감이 임박했는데 미대응
- **부적절한 생성물을 앱 업데이트 없이 차단할 수단이 없다**

---

## 5. Gold Standard 비교

- **Toca Boca / Sago Mini** — Kids Category의 사실상 표준. 아이 화면에 구매·외부링크 UI가 아예 없고 부모 영역이 물리적으로 분리되어 있다. 우리 분리는 물리적인가 조건부인가
- **Khan Academy Kids** — SDK 0개로 출발해 심사 리스크를 설계 단계에서 제거했다. 우리는 몇 개에서 출발하는가
- **Duolingo** — 구독 고지를 결제 버튼 바로 위 한 화면에 전부 넣는다. 스크롤이 필요 없다. 우리 페이월은 스크롤해야 갱신 조건이 보이는가
- **Lensa / 주요 GenAI 앱의 초기 리젝 사례** — 신고 기능 없이 제출했다가 기계적으로 튕겼다. 이건 품질 문제가 아니라 체크박스 문제다
- **Notes for Review를 잘 쓰는 팀** — 심사자를 사용자로 대한다. 데모 계정·조작 순서·스크린샷 좌표까지 준다. 심사자가 헤매는 시간이 곧 리젝 확률이다

---

## 6. 산출물

`DOCTRINE.md §7` 규격을 따르되, 아래 섹션을 **추가**한다.

- `## A. refs §IV 33항목 대조표` — **항목 번호 1~33을 그대로 쓰고** 각각 `완료 / 미완료 / 확인 불가` + 근거(파일:라인 또는 콘솔 항목) + 담당·기한
- `## B. 예상 리젝 사유 순위표` — C9의 표. **확률 높은 순 정렬** + 근거 + 사전 조치 + 조치 후 잔여 확률
- `## C. 제출 전 D-7 체크리스트` — 제출 7일 전부터 날짜별로 무엇을 확인·제출·검증하는가. 각 항목에 소요시간과 담당 역할
- `## D. SDK 인벤토리` — 패키지명 / 직접·전이 / 수집 항목 / 정책 판정 / 조치(제거·무력화·소명)
- `## E. Parental Gate 배치·우회 검증표` — 필요 지점별 배치 여부 + 우회 시도 6종 결과
- `## F. Notes for Review 초안` — C7 5항목을 채운 실제 제출 가능한 초안
- `## G. 정책 최신성 확인 로그` — WebSearch로 확인한 항목·날짜·변경 여부. refs 갱신 필요분 표시
- `## H. 다른 감사로 넘길 것` — `/audit-privacy`, `/audit-child-safety`, `/audit-monetization`, `/audit-security`로 지목

**리포트 경로**: `docs/audits/YYYY-MM-DD-launch.md`
**리포트 §0 필수 표기**: `정책 기준일: YYYY-MM-DD (WebSearch 확인)` / `현 상태 제출 권고 여부: 제출 가능 / 조건부 / 제출 금지`

---

## 7. 자동 수정 범위

> 이 절은 `DOCTRINE.md §8`의 하위 규칙이다. §8의 **절대 금지 목록**(DB 스키마, 인증·RLS, 결제, LLM 프롬프트 본문, 외부 API 계약, 의존성 변경, 3개 파일 이상 구조 변경)이 아래 ✅ 목록보다 항상 우선한다.


- ✅ 허용: 스토어 메타데이터 **문구**(앱 설명·프로모션 텍스트·키워드) 정정, 앱 내 고지 문구 추가(AI 사용 고지, 구독 조건 텍스트 — **로직 불변**), 지원 연락처·처리방침 링크 추가, `Notes for Review` 초안 작성, 접근성 속성, 삭제 요청 안내 문구
- ❌ 금지(제안만): **SDK 제거·의존성 변경**, parental gate **구현**, 신고 기능 구현, 결제·구독 로직, 연령 API 통합, Target SDK 버전 변경, 스토어 콘솔 설정 변경(Data safety·age rating 응답은 사람이 제출한다)
- 스토어 콘솔 항목은 코드가 아니므로 자동 수정 대상이 아니다. 대신 **`docs/audits/patches/LNC-<ID>.md`에 "콘솔 어느 화면의 어느 항목을 무엇으로 바꾼다"를 클릭 경로까지** 써 둔다
- P0인데 금지 목록에 걸린 항목(신고 버튼, parental gate, SDK 제거)은 정확한 구현 diff와 QA 절차를 patches에 남기고, **완료 보고에 "출시 차단 항목"으로 별도 표기**한다

---

## 8. 완료 게이트

`DOCTRINE.md §10`에 더해:

- [ ] **감사 시작 시 WebSearch로 refs 정책 문서의 최신성을 확인**했고 그 로그가 §G에 있다
- [ ] **refs §IV 33항목 전부**가 번호 그대로 대조되었고 각각 완료/미완료/확인 불가 + 근거가 있다
- [ ] `npm ls --all` 등으로 **전이 의존성까지** SDK를 훑었고 결과가 §D에 있다
- [ ] parental gate가 필요한 지점이 전수 나열되고, **우회 시도 6종을 실제로 해본 결과**가 기록되었다
- [ ] **모든 생성물에 신고 버튼이 있는지** 화면별로 확인되었고, 신고 수신처가 코드로 추적되었다
- [ ] 구독 조건 5요소가 구매 전 1화면에 있는지 항목별로 확인되었다
- [ ] Data safety 신고 항목과 §2의 네트워크 목적지 목록이 행 단위로 대조되었다
- [ ] 배포 예정 국가와 연령 API 시행일이 교차 대조되어 이미 시행된 관할이 표시되었다
- [ ] Target API level 마감까지 남은 일수와 테스터 요건 상태가 숫자로 기록되었다
- [ ] **예상 리젝 사유 순위표가 확률 높은 순으로 정렬**되었고 모든 확률에 근거가 있다
- [ ] **D-7 체크리스트가 날짜별·담당별로 작성**되었다
- [ ] Notes for Review 초안이 실제 제출 가능한 수준으로 채워졌다
- [ ] 리포트 §0에 정책 기준일과 제출 권고 여부가 명시되었다
