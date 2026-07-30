# REF: 아동 개인정보·온라인 안전 규제 (2026-07 기준)

> 4~8세 대상 AI 동화 앱 / 한국 본사 / 글로벌 배포 전제.
> **전제:** 4~8세 전용 앱은 미국 COPPA상 명백한 child-directed service, EU·UK 전 회원국 digital age of consent 미만, 한국 만 14세 미만 → **모든 주요 관할에서 예외 없이 verifiable parental consent(VPC)가 진입 요건.**
> ⚠️ 규제는 자주 바뀐다. 이 문서가 3개월 이상 됐으면 WebSearch로 갱신 후 감사할 것.

---

## 1. 미국 연방 — COPPA 개정규칙

- 최종규칙 2025-04-22 관보(90 FR 16934), 발효 2025-06-23, **전면 준수기한 2026-04-22 (이미 도래)**
- 주요 변경:
  1. VPC 방법에 KBA, 정부발급 신분증+얼굴대조, **text-plus** 추가
  2. **제3자 제공·타겟광고에 별도 opt-in 동의** (수집 동의와 물리적으로 분리, 수령자 신원/범주 명시)
  3. **무기한 보유 금지** + 서면 retention policy를 **개인정보처리방침에 공개 게시**
  4. **written information security program** (담당자 지정, 위험평가, 벤더 실사, 정기 테스트, 연 1회 재검토)
  5. personal information에 **biometric identifier(voiceprint·faceprint) 및 정부발급 식별자** 추가
  6. "directed to children" 판단에 마케팅 자료·리뷰 추가
- **AI 특이 리스크**: 아동 음성 녹음 = voiceprint = PI / 아동 사진 기반 삽화 = facial template = PI / 프롬프트·대화로그도 식별자 결합 시 PI. **아동 데이터로 모델 학습은 "support for internal operations" 예외 불인정 → 별도 동의 필요.**
- 2026 동향: FTC 2026-02-25 age verification 정책성명(연령확인 목적만의 수집은 6개 조건 충족 시 미집행) + age assurance 규칙제정 예고. 집행: Disney $10M(2025-12), Apitor(2025-10). COPPA 2.0은 2026-03-05 상원 통과, **하원 계류 — 적용연령 여전히 13세 미만.**
- 역외적용: 사업자 국적·서버 위치 무관. 위반당 $50,000 초과.
- 출처: federalregister.gov/documents/2025/04/22/2025-05904 · ftc.gov 2026-02 정책성명 · whitecase.com COPPA amendments alert

## 2. 미국 주 — 앱스토어 연령확인법

| 법 | 시행 | 상태 (2026-07) |
|---|---|---|
| Texas SB 2420 | 2026-01-01 | 2025-12 injunction → **2026-06-04 해제, 집행 중** |
| Utah SB 142 | 개발자 의무 **2026-05-06** | 시행 중 |
| Louisiana HB 570 | **2026-07-01** | 시행 |
| California AB 1043 | 2027-01-01 | OS 사업자 대상, 개발자는 age signal 요청 의무 |

- **개발자 의무(스토어 의무와 별개)**: 스토어 API로 age category + 부모동의 여부 조회 / **significant change 시 스토어 통지 → 재동의 트리거** / 연령정보 암호화 수신·목적 외 사용 금지
- 구현 산출물: Apple **Declared Age Range API**, **PermissionKit Significant Change API**, `RESCIND_CONSENT` App Store Server Notification 처리, Play **Age Signals API**
- 주 AADC: California AADC는 enjoined. 2025년 Arkansas·Connecticut·Montana·Nebraska·Vermont가 AADC형 법 제정(최고수준 프라이버시 기본값, 위치정보 제한, 미성년자 타겟광고 금지, dark pattern 금지). **2026 신규 제정 주 목록은 미검증.**

## 3. EU

- **GDPR Art.8 동의연령**: 13세(BE·DK·EE·FI·LV·MT·PT·SE) / 14세(AT·BG·CY·IT·LT·ES) / 15세(CZ·FR·GR·SI) / 16세(HR·DE·HU·IE·LU·NL·PL·RO·SK). 4~8세는 전 회원국 부모동의 필수 + "reasonable efforts to verify"
- **Art.27 EU 대리인 지정 의무** (면제 불가). 미지정 제재 선례 €525,000
- **한-EU adequacy 유효** (2026-07-23 집행위 보고서 재확인) → SCC 불요
- **DPIA 필수**(Art.35), Art.12 아동 이해가능 고지, Art.22 프로파일링 기반 결정 금지, Art.25 privacy by default
- **EDPB Statement 1/2025 on Age Assurance**(2025-02-11): age assurance ≠ identity verification, 최소수집, unlinkability
- **DSA Art.28**: 집행위 minor protection guidelines 2025-07-14 확정. **단, 사용자 간 공개 공유 기능이 없으면 "online platform"이 아니어서 Art.28 미적용** + Art.19 소규모기업 면제. Art.13 법정대리인·Art.14 T&C는 규모 무관 적용.
  → **⚠️ 공개 스토리 갤러리를 넣는 순간 DSA Art.28 + UK OSA가 전부 발동. 최대 설계 분기점.**
- **EU AI Act**:
  - Art.5 금지관행 + Art.4 AI literacy 2025-02-02 시행 중
  - **Art.5(1)(b) 연령 기반 취약성 착취 금지** → 4~8세 대상 parasocial 애착 유도 과금, pester-power, streak·가변보상 설계 금지 (과징금 €35M/7%)
  - **Art.50 투명성(AI 상호작용 고지 + 합성 콘텐츠 machine-readable 표시) 2026-08-02 시행 — 연기되지 않음**
  - 동화 생성은 고위험 아님. 단 **학습평가·독해수준 진단 기능 추가 시 Annex III(3) 교육 편입 위험**
- **GPSR (EU) 2023/988**: 독립형 앱 포함, EU responsible person 지정 + **정신건강 피해 포함 중대사고 신고 의무**
- ePrivacy Art.5(3) 유효 → 광고 SDK·행태분석 탑재 사실상 불가

## 4. 영국

- UK GDPR 동의연령 13세. **Children's Code(15 standards)** 적용 — best interests, DPIA, 고프라이버시 기본값, 위치 off, 프로파일링 off, nudge 금지. **Art.27 UK 대리인 필요**
- **Data (Use and Access) Act 2025**: s81이 UK GDPR **Art.25(1A)–(1B)** 신설 → 아동 고수준 보호를 직접 집행가능한 by-design 의무화, **2026-02-05 시행**. **불만처리 절차 의무 2026-06-19 시행**(30일 내 접수확인)
- 집행 활성: Reddit £14.47M(2026-02-24), Imgur £247,590(2026-02-05) — age assurance 부재 + DPIA 미실시. ICO·Ofcom 공동성명(2026-03-25): **self-declaration은 HEAA 아님**
- **Online Safety Act**: 사용자 간 상호작용 없는 봇 전용 서비스는 범위 밖(Ofcom 2025-12-18 해설). 공유 기능 탑재 시 user-to-user service로 전환, 벌칙 £18M 또는 전세계 매출 10%

## 5. 한국

- **PIPA 제22조의2**: 만 14세 미만 → **법정대리인 동의 + 동의 여부 확인 의무**, 이해하기 쉬운 양식·명확한 언어 고지, 법정대리인 최소정보는 아동에게서 직접 수집 가능. (시행령상 동의확인 방법 열거는 원문 대조 필요)
- **PIPC 아동·청소년 개인정보 보호 가이드라인**(2022-07-22, KISA 2024-12 안내서): 프라이버시 기본설정 최고수준, 위치추적 기본 off, **14세 미만 인지 시 행태정보 광고 타겟팅 금지**, nudge 금지, **일반 처리방침과 별도의 아동용 처리방침**
- **생성형 AI 개발·활용 개인정보 처리 안내서**(2025-08-06) 4단계 체계 + AI 프라이버시 리스크 관리 모델(2024-12) + 비정형데이터 가명처리 기준(2024-02)
- **AI 기본법 2026-01-22 시행**: 생성형 AI **이용사실 사전고지** + **생성물에 사람 인식 표시 또는 기계판독 워터마크/메타데이터**(다운로드·공유 파일 내부에도), 과태료 3천만원 이하, 최소 1년 계도기간. 고영향 AI 11개 영역 중 '교육' 해당 여부는 학습평가·진단 기능 유무로 개별 판단
- 2026 PIPC 추진과제: AI 합성 콘텐츠 삭제요구권 신설, 지우개 서비스 법제화, 아동·청소년 과도수집 실태점검
- **미검증 항목**: 정보통신망법 제42조·42조의2, 청소년보호법 심의대상성, 게임산업법 등급분류 해당 여부, 전자상거래법 다크패턴·미성년자 계약취소권, PIPA 제37조의2·35조의2 시행일

## 6. 미국 주 — AI 챗봇 규제

- **California SB 243** (companion chatbot) 2026-01-01 시행: AI임을 고지, 미성년자에게 3시간마다 휴식 알림·AI 고지 반복, 자해 관련 프로토콜 수립·공개, 연례 보고. **동화 생성기가 "companion chatbot" 정의에 해당하는지는 대화형 정도에 따라 달라짐 — 법률 검토 필요**
- 연방 GUARD Act(S.3062) 등 미성년자 AI 챗봇 규제 법안 다수 계류, 2026년 주 단위 확산 중

---

## 7. 실무 산출물 목록

**문서**: ① 3중 처리방침(부모용 상세 / 아동용 easy-read / 아동용 한국어) — retention policy·제3자 목록 공개 필수 ② DPIA(EU/UK) + PIPC 리스크 관리 모델 문서 ③ 서면 information security program ④ ROPA ⑤ subprocessor 목록 + DPA(LLM 벤더 학습 사용 금지 조항) ⑥ retention schedule ⑦ AI 시스템 카드 / AI Act Art.50 고지문
**대리인 4건**: EU Art.27 · DSA Art.13 · GPSR responsible person · UK Art.27
**동의 플로우**: 부모 온보딩 → VPC(text-plus 또는 결제카드) → **제3자 제공/광고 별도 opt-in 화면** → 앱스토어 age signal 조회 → significant change 시 재동의
**기술**: Declared Age Range API, RESCIND_CONSENT 처리, 워터마킹 파이프라인, 삭제 API(계정+백업+로그+벡터스토어), 광고 SDK 0개

---

## 8. 감사 체크리스트 (25항목)

1. VPC 방법이 COPPA 개정규칙 열거 방법 중 하나로 구현되었는가 (text-plus 사용 시 2차 확인 존재)
2. 수집·이용 동의와 **제3자 제공/타겟광고 동의**가 물리적으로 분리된 별도 화면인가
3. 처리방침에 **서면 데이터 보유정책이 공개 게시**되어 있는가
4. 데이터 유형별 retention schedule이 존재하고 무기한 보유 항목이 0인가
5. written information security program에 담당자·위험평가·벤더실사·연간 테스트가 문서화되었는가
6. 아동 **음성 녹음·얼굴 이미지**를 biometric identifier로 분류·처리하는가
7. 아동 데이터가 LLM 학습에 사용되지 않음이 벤더 DPA에 명시되었는가
8. Texas SB2420 대응: Declared Age Range API 조회가 앱 실행 경로에 구현되었는가
9. Significant Change API 통지 및 `RESCIND_CONSENT` 서버 알림 처리가 구현되었는가
10. Apple 신규 age rating(13+/16+/18+) 전환 및 Social Media descriptor 응답 완료
11. Utah(2026-05-06)·Louisiana(2026-07-01) 개발자 의무 대응 완료 여부
12. EU Art.27 / DSA Art.13 / GPSR responsible person / UK Art.27 — 4건 모두 지정·공개
13. DPIA가 작성·서명되고 최근 12개월 내 갱신되었는가
14. 회원국별 age of consent(13/14/15/16) 매핑 테이블이 구현에 반영되었는가
15. 부모동의의 "reasonable efforts to verify"가 문서화된 근거를 갖는가
16. **AI Act Art.50: AI 상호작용 고지 + 생성물 machine-readable 표시**가 2026-08-02 전에 배포되는가
17. Art.5(1)(b) 점검: streak·가변보상·pester-power·과금 유도 캐릭터 대사가 0인가
18. 사용자 간 스토리 공유/갤러리 기능 부재 확인 (있으면 DSA Art.28 + UK OSA 전면 발동)
19. 광고 SDK·행태분석 SDK 0개 확인
20. UK Children's Code 15개 standard 대조표 작성 및 기본값 점검
21. UK DUAA Art.25(1A) 대응 및 불만처리 절차(30일 접수확인) 가동
22. PIPA 제22조의2 법정대리인 동의 **확인** 절차가 시행령 방법에 부합하는가
23. **아동용 별도 처리방침**(알기 쉬운 언어)이 존재하는가
24. AI 기본법 생성형 AI 사전고지 + 워터마크가 다운로드/공유 파일 메타데이터에도 삽입되는가
25. 삭제 요청 시 계정·백업·로그·벡터 스토어·벤더까지 전파되는 end-to-end 삭제가 실증되었는가

---

**⚠️ 미검증**: 2026년 신규 제정 주 AADC/앱스토어법 목록, 한국 정보통신망법·청소년보호법·게임산업법·전자상거래법 적용 여부, PIPA 시행령 동의확인 방법 원문. **법률자문 필수 — 이 문서는 감사 출발점이지 법률 의견이 아니다.**
