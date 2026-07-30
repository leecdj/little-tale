# REF: App Store · Google Play 정책 (키즈 + AI + 구독) — 2026-07 기준

> ⚠️ 스토어 정책은 분기마다 바뀐다. 3개월 이상 됐으면 WebSearch로 갱신 후 감사할 것.

---

## 핵심 판단 3가지 (먼저 읽을 것)

1. 이 앱의 최대 리젝 리스크는 광고가 아니라 **① 아동 프롬프트의 외부 LLM 전송 미고지(Apple 5.1.2(i))** 와 **② Play의 인앱 AI 신고 버튼 부재**다.
2. **생성 범위를 템플릿·화이트리스트로 좁히는 것**이 심사 통과율을 가장 크게 올리는 설계 선택.
3. **서드파티 analytics 0개로 출발할 것.** Kids Category에서 Firebase 기본 탑재만으로 리젝된다.

---

## I. Apple App Store

### 1.3 Kids Category
- out-of-app links, purchasing opportunities, 기타 distraction은 **parental gate 뒤 지정 영역에만**
- **third-party analytics 또는 third-party advertising 포함 금지.** 예외: IDFA·아동 식별정보·위치·기기정보를 수집/전송하지 않는 analytics만 제한적 허용 → **Firebase Analytics, Crashlytics, Meta SDK, AppsFlyer 기본 설정은 리젝 사유**
- PII·device info의 third-party 전송 금지 (명시적 부모 동의 없이는 adult section 포함 불가)
- **한 번 Kids Category에 들어가면 이후 해제해도 준수 의무가 남음**
- Age band: **5 and under / 6–8 / 9–11** 중 택1 (중복 불가). 4~8세는 두 밴드에 걸침 → "6-8" 선택 + 5세 이하 기준도 충족 설계 권장
- Parental gate: 성인 수준 과제 + **선행 문해력 없는 아동을 위한 voiceover 프롬프트 제공**이 명시적 권고

### 5.1.4 Kids / 데이터
COPPA/GDPR 준수, privacy policy 필수. birthdate·부모 연락처는 **법령 준수 목적으로만** 요구 가능. "For Kids"/"For Children" 문구는 Kids Category 전용.

### 5.1.2(i) — AI 관련 유일한 명시 조항 ⚠️ 최대 리스크
> "You must clearly disclose where personal data will be shared with third parties, **including with third-party AI**, and obtain explicit permission before doing so."

→ 아동의 프롬프트/그림/이름을 외부 LLM API로 보낸다면 **명시적 고지 + (아동 앱에서는) 부모 동의** 필수.

### 1.2 / 1.2.1(a) / 4.7 — 생성 콘텐츠 모더레이션
Apple은 별도 GenAI 정책 없이 **UGC 규정 준용**: objectionable material 필터링, **신고 메커니즘 + 적시 대응**, 차단 기능, 연락처 공개. 1.2.1(a)·4.7.5는 "verified or declared age 기반 age restriction mechanism" 요구. **AI 생성물은 사실상 UGC로 취급하고 설계할 것.**

### 2.x
- 2.5.1 public API·현행 OS / **2.5.2 번들 자족성 — 앱 기능을 바꾸는 코드 다운로드 금지** (서버측 프롬프트/모델 교체는 허용, 실행 코드 주입 불가)
- 2.3.1 숨은 기능 금지 + **Notes for Review에 신규 기능 구체 기술** (일반적 서술은 리젝)
- 2.3.6 age rating 정직 응답 / **2.3.8 아이콘·스크린샷·프리뷰는 4+ 기준**

### 3.1.x — 결제
- 3.1.1 디지털 구독은 IAP 필수. license key·QR 등 자체 잠금해제 금지
- 3.1.2(a) 구독 최소 7일, **사용자의 모든 기기에서 동작**, 지속적 가치 제공
- 3.1.2(c) 가격 대비 제공 내용을 구독 전 명확 고지
- 3.1.1(a) External Purchase Link Entitlement: 미국 스토어프론트는 anti-steering 미적용. **단 Kids Category는 1.3에 의해 외부 링크가 parental gate 뒤에만 → 실질 활용가치 낮음, 미사용 권장**
- ⚠️ 불확실: Epic v. Apple 관련 Apple 대법원 상고(2026-05)로 수수료·링크 조건 변동 가능

### 새 연령등급 체계 & Declared Age Range API
- **4+ / 9+ / 13+ / 16+ / 18+** 5단계, in-app controls·capabilities·medical/wellness·violent themes 4개 신규 문항. **2026-01-31까지 응답 의무**, 미응답 시 업데이트 제출 차단
- Apple 명시: **"AI assistant/chatbot 기능이 민감 콘텐츠 빈도에 미치는 영향을 평가하라"**
- 신규 content labels: Parental Controls / Age assurance / UGC / Messaging / Advertising
- **Declared Age Range API** (iOS 26+, 전 세계): 생일 노출 없이 age category + 검증 방식 반환. iOS 26.2에서 ID·결제 검증 추가. SDK iOS 26.2+ / Xcode 26.2 필요
- 지역 의무: 브라질·호주·싱가포르 2026-02-24 / 유타 2026-05-06 / 루이지애나 2026-07-01
- **PermissionKit `SignificantAppUpdateTopic`**: 유타·루이지애나에서 중대 변경 시 부모 재동의 전까지 아동 접근 차단 필수. `RESCIND_CONSENT` 알림 처리 필수. **AI 모델/생성 범위 변경이 "significant update"에 해당할 소지 큼**

---

## II. Google Play

### Families 정책
- DFF는 별도 프로그램이 아니라 **Target audience 선언 + Families policy로 통합**. 13세 미만 age group 선언 시 자동 적용
- **AAID, IMEI, IMSI, MAC/BSSID/SSID, serial 전송 금지, 위치 수집 금지**
- 광고는 **Families Self-Certified Ads SDK**(AdMob 19.0.0+, Unity Ads 4.0.1+, ironSource, SuperAwesome 등)만 허용, interest-based/remarketing 금지. 프로그램 신규 SDK 접수 마감 → **구독 모델이면 광고 SDK 전면 배제가 최선**
- 혼합 대상 앱은 비승인 SDK 호출 전 **neutral age screen** 필요
- **스토어 리스팅 아트가 아동 지향이면 13+ 선언해도 child-directed로 재분류됨**

### App content 필수 선언
Target audience and content / **Content ratings**(미등급 앱 금지, 2026-07-15 명확화) / Ads declaration / **Data safety** / Privacy policy(아동 대상 필수) / App access / Advertising ID
- Data safety: 서드파티 SDK 전송분 포함 전량 신고, 전송 중 암호화, **삭제 요청 경로(인앱 + 웹 URL)** 필수. **아동이 입력한 스토리 프롬프트가 클라우드 LLM으로 가면 UGC 수집으로 신고 대상**

### AI-Generated Content 정책
- **하드 요건: "앱을 벗어나지 않고 offensive 콘텐츠를 신고/플래그할 수 있는 인앱 기능"** ← GenAI 앱 최다 기계적 리젝 사유
- CSAM·비동의 성적 딥페이크·기만·선거 허위정보·자해 조장 생성 차단 의무
- 안전성 테스트는 **SAIF / OWASP GenAI Red Teaming Guide** 참조 권고 (심사자 요청 가능)
- 13세 미만 GenAI를 명시적으로 금지하는 조항은 없음. 단 "모든 콘텐츠가 연령 적합해야 한다"와 개방형 생성은 충돌 → **프롬프트 템플릿화·화이트리스트·출력 분류기·자유 채팅 배제**로 생성 범위를 좁힐 것

### Age Signals API & 결제
- **Play Age Signals API** (beta): 브라질 2026-03-17, 텍사스 2026-05-28 적용. **광고·마케팅·프로파일링·분석 목적 사용 금지**(위반 시 API 종료 + 앱 정지)
- 미국 주법(Play 측): 앨라배마 2027-01-01, 유타 2027-05-06, 루이지애나 2027-07-01
- Subscriptions: 비용·청구주기·자동갱신·체험기간과 전환가격·해지 방법 **사전 명시**, 현지화 가격, 해지 경로 제공. **다단계 화면으로 오구매 유발 금지.** Families 정책은 "충격적/정서적으로 조작적인 IAP 유도" 별도 금지
- 절차: 신규 개인 개발자 계정은 **테스터 12명 × 14일 연속** 필요. **Target API level 마감 2026-08-31**
- ⚠️ 불확실: Epic v. Google 이후 미국 anti-steering·수수료 구조 변경(단일 출처 미검증)

---

## III. 주요 리젝 사유

**Apple**: 1.3 서드파티 analytics 탑재 · parental gate 부재/우회 가능 · 5.1.2(i) 외부 AI 전송 미고지 · 2.3.1 Notes for Review 부실 · 2.3.8 스크린샷 4+ 위반 · 3.1.2(c) 구독 조건 미고지 · restore purchases 누락 · age rating 신규 문항 미응답
**Google**: AI 신고 버튼 부재 · 비인증 광고/분석 SDK · Data safety 불일치 · content rating 허위 · 삭제 URL 누락 · 구독 고지 미흡

---

## IV. 출시 전 체크리스트 (33항목)

**Kids/개인정보**
1. Firebase/Crashlytics/AppsFlyer/Meta 등 **모든 서드파티 SDK 의존성 트리 감사** — 아동 대상 전송 0건
2. IDFA/AAID 미수집, ATT 프롬프트 미표시, 위치 권한 미요청
3. IMEI·MAC·SSID·serial 등 persistent identifier 미전송 (Android)
4. Privacy policy 게시 + 앱 내 링크 + Console/ASC 양쪽 등록
5. COPPA VPC 플로우 구현 (결제·데이터 전송 전)
6. 데이터 삭제 요청 경로: **인앱 + 공개 웹 URL** 양쪽
7. ASC Age band 6-8 선택 + 5세 이하 기준 충족
8. "For Kids"/"For Children" 문구는 Kids Category일 때만
9. 광고 SDK 전면 미탑재 (탑재 시 Families Self-Certified 목록 대조)

**Parental gate / 연령**
10. 구매·외부 링크·설정·SNS 공유 전 parental gate 배치
11. Gate는 문해력 없는 4세도 통과 불가한 성인 과제 + voiceover
12. Gate 우회 경로 QA (딥링크, 푸시, 알림센터, 복원 플로우)
13. Declared Age Range API 통합 (iOS 26.2+ SDK)
14. PermissionKit SignificantAppUpdateTopic + `RESCIND_CONSENT` 처리
15. Play Age Signals API 통합, 광고/분석 목적 사용 금지 준수

**AI 안전**
16. **모든 생성 스토리·이미지에 인앱 신고/플래그 버튼** (Play 하드 요건)
17. 신고 접수 후 적시 대응 프로세스 + 공개 연락처 (Apple 1.2)
18. 입력 프롬프트 화이트리스트/템플릿화, 자유 텍스트 채팅 배제
19. 출력 안전 분류기(폭력·성적·자해·공포) 이중 필터
20. **Red-team 로그 문서화** (SAIF / OWASP GenAI Red Teaming Guide 기준)
21. 외부 LLM API 사용 시 5.1.2(i) 고지 + 부모 동의, no-retention/no-training 계약
22. 서버측 모델 교체는 허용, 실행 코드 다운로드 금지(2.5.2) 확인

**결제/구독**
23. StoreKit / Play Billing 단독 사용, 외부 결제 링크 미사용
24. 구독 최소 7일, 전 기기 동기화, 가격·주기·자동갱신·체험 전환가 구매 전 1화면 고지
25. Restore Purchases 버튼 노출 + 동작 검증
26. 해지 방법 안내 + Play Subscription Center / ASC 관리 링크
27. 페이월 진입 전 parental gate, 다단계 오구매 유발 흐름 제거
28. IAP 아이콘·스크린샷 4+ 기준(2.3.8), IAP SKU별 연령등급 검토

**메타데이터/제출**
29. ASC 신규 연령등급 4문항 응답 완료 (AI/chatbot 영향 평가 포함)
30. Play Console App content 전 항목 완료
31. Data safety 신고 내용과 실제 SDK 동작 1:1 일치 검증
32. **Notes for Review에 AI 파이프라인·모더레이션·parental gate 위치를 구체 기술**
33. Target API level 2026-08-31 마감 대응, 신규 계정 테스터 12명×14일 사전 완료

---

**출처**: developer.apple.com/app-store/review/guidelines · developer.apple.com/kids · developer.apple.com/support/age-assurance · support.google.com/googleplay/android-developer (Families policy 9893335, Certified Ads SDKs 12955712, Data safety 10787469, AI-Generated Content 13985936, Subscriptions 9900533) · developer.android.com/google/play/age-signals/overview
