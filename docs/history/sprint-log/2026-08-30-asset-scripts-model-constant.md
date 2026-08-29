# 2026-08-30 — 자산 생성기 12곳의 모델명을 상수로 (Phase 2)

이미지 파이프라인 4단계 중 **Phase 2**. 유일하게 **외부 강제 마감**(2026-10-02)이 있던 항목.

## 무엇이 위험했나

런타임 3함수는 `_shared/imageModels.ts` 상수를 경유해 모델 교체(PR#1336)로 이미 안전했다.
그런데 **오프라인 자산 생성기 12곳이 모델명을 파일에 박아 두고 있었다** — 종료일 이후
힌트 카드·표지·저자 얼굴·카드 배경·부록 그림·게임 스프라이트·배경 파이프라인을
**새로 못 뽑게 된다**(기존 자산은 무사). 라이브가 안 죽으니 조용히 지나갈 뻔한 종류였다.

## 무엇을 했나

12파일 전부 `PAGE_MODEL_PRIMARY` 임포트로 교체.
- `scripts/` 9 (`gen_choice_cards`·`gen_book_cover`·`gen_author_face`·`gen_card_backgrounds`·
  `gen_appendix_art` + `.mjs` 4: `gen_game_assets`·`gen_character_art`·`bg-pipeline/bg_gen_from_spec`·
  `bg-pipeline/bg_base_scenes`)
- `littletale-evals/` 3

**`.mjs`가 `.ts`를 직접 임포트할 수 있다**(Node 26 type-stripping 기본, 실측 확인). 그래서
`.mjs` 4곳도 별도 래퍼 없이 같은 상수를 본다. `.ts` 스크립트가 `supabase/functions/_shared/`를
임포트하는 전례는 이미 있었다(`appendix_word_scan.ts` 등).

## 게이트 (전부 통과)

1. `grep -rln "gemini-2.5-flash-image" scripts/ littletale-evals/ | grep -v "_versions/" | wc -l` → **0**
2. 12파일이 실제로 상수를 해석하는지 모듈 로드로 확인 → **12/12** `gemini-3.1-flash-lite-image`
3. 힌트 카드 1장 실제 생성 → **성공 3.9초**, 화풍 연속성 육안 확인

## 화풍은 유지됐다

`growth.ep3.obstacle.a`를 새 모델로 다시 뽑아 기존과 나란히 봤다. 같은 캐릭터(빨간 곱슬머리·
노란 우비·빨간 장화)·같은 선화·같은 파스텔 팔레트. 이 스크립트가 **기존 카드를 참조로 첨부**
하는 설계라 화풍이 자연히 따라온다.

덤으로 **프롬프트 충실도가 올랐다** — 프롬프트가 요구한 "round grey pebbles"가 기존본에서는
회색 길로 뭉개져 있었는데 새 모델은 자갈로 그렸다. 다만 표본 1장이라 일반화하지 않는다.

## 함정 하나 — 확인법이 영영 통과하지 않을 뻔했다

처음 쓴 `[확인법]`이 `_versions/`를 안 걸렀다. 자동 백업 `*.bak` 5건이 그 문자열을 갖고 있어
**손대면 안 되는 파일 때문에 게이트가 영원히 빨간불**이 될 상태였다(DEV-LESSONS L5의
"백업이 소스처럼 보인다"의 새 변종). `grep -v "_versions/"`를 넣어 고쳤다.

그리고 **내가 넣은 설명 주석이 그 문자열을 다시 넣어** 1차 치환 후에도 grep이 7을 냈다 —
주석에서 모델명을 빼고 "구 이미지 모델"로 바꿨다. 상수화의 요지가 "이름을 한 곳에만 둔다"인데
주석에 복제하면 같은 문제다.

## 실수 하나

`littletale-evals/` 3곳은 URL이 **큰따옴표 문자열**이었는데 `${PAGE_MODEL_PRIMARY}`를 그대로
넣어 **문자 그대로 들어갔다**(템플릿 리터럴이 아니라서). 백틱으로 고쳤다. 일괄 치환에서
따옴표 종류를 안 본 탓이다.
