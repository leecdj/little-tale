# 이미지 PNG→WebP + immutable 경로/장기캐시 — Plan

**목표·성공기준**: 신규 업로드 이미지가 실제로 WebP 바이트로 저장되고(현재는 `.webp` 확장자여도 실바이트는 PNG), 업로드 경로가 매 호출 유니크해 장기 CDN 캐시(`cacheControl=31536000`)가 안전하다 — `npm run typecheck` + `npm test` 그린, 소비부(PDF/Vision fetch/플립북) 전수 확인으로 판정.

## 진단 요약 (증거)

- Producer: `supabase/functions/generate-images/index.ts:244`, `generate-character-images/index.ts:255` — Gemini 응답을 `data:image/png;base64,...`로 반환(하드코딩 아님, Gemini가 실제 PNG 반환). 이 자체는 변경 범위 밖(모델 산출물).
- Upload 진입점 2곳:
  - `src/lib/uploadPortrait.ts` (`character-portraits` 버킷) — path `.../portrait-{variantIdx}.png`, contentType=blob.type(png), cacheControl 미지정(Supabase 기본 3600s).
  - `src/lib/uploadStoryImage.ts` (`story-images` 버킷, 3개 export: uploadStoryImage/uploadPreviewCover/uploadAnchorImage) — path가 이미 `.webp`로 명명돼 있으나 **실바이트는 PNG**(blob.type 그대로 사용) — 확장자만 웹P인 기존 버그. cacheControl 미지정.
- 두 버킷 모두 마이그레이션에서 `allowed_mime_types`에 `image/webp` 이미 포함(`20260508120000_create_character_portraits_bucket.sql`, `20260619000000_create_story_images_bucket.sql`) — 버킷 설정 변경 불필요.
- RLS는 `(storage.foldername(name))[1] = auth.uid()`만 검사(첫 세그먼트=userId) — 경로에 세그먼트를 더 추가해도 무영향.
- 호출부 전수(grep, 아래 "검증" 절 결과): `helperPortrait.ts:45`, `portraitGeneration.ts:41` (uploadPortraitToStorage) / `PreviewStory.tsx:1316` (uploadStoryImage), `StoryStudio.tsx:793`(uploadPreviewCover), `StoryStudio.tsx:1732`(uploadAnchorImage) — 5곳 모두 반환된 `publicUrl`을 그대로 쓰고 경로를 직접 재구성하지 않음 → 경로 유니크화가 안전.
- Consumer 검증:
  - `src/lib/generateStoryPdf.ts:82-97` — jsPDF가 WebP를 직접 먹지 않지만, 이미 `<img src>`→`html2canvas` 래스터라이즈→`canvas.toDataURL("image/jpeg")`→`pdf.addImage(..., "JPEG")` 경로라 WebP 여부 무관(브라우저 `<img>`가 WebP를 이미 널리 지원). **어댑터 불필요.**
  - `supabase/functions/_shared/referenceImageForGemini.ts:53` — 이미 `res.headers.get("content-type") || "image/png"`로 응답 Content-Type을 따름(하드코딩 아님). **수정 불필요.** (Edge 함수 자체는 배포 대상 아님 — 코드 변경 없음)
  - 플립북(`PreviewStory.tsx:100,269`) — 평범한 `<img src={imageUrl}>`, 포맷 불가지. 문제 없음.
  - `sessionHandoff.ts`/`cacheBust.ts` — `startsWith("data:")` 여부만 검사, 경로 구조 파싱 없음. 문제 없음.

## 변경 지점

1. **신규** `src/lib/imageEncode.ts` — `encodeImageForUpload(dataUrl, quality=0.82)`: canvas 지원 시 WebP 인코딩, 결과 blob.type이 `image/webp`가 아니면(구형 Safari 등 미지원) 원본 PNG로 폴백. `document`/`Image` 부재 환경(Node 테스트 등)도 안전 폴백.
2. `src/lib/uploadPortrait.ts` — `encodeImageForUpload` 사용, path에 유니크 세그먼트(`crypto.randomUUID()`) + 실제 인코딩 결과의 확장자 반영, `cacheControl: "31536000"` 추가.
3. `src/lib/uploadStoryImage.ts` — 동일 패턴. `uploadDataUrlToStoryImages`가 path base(확장자 없이)를 받아 인코딩 결과 확장자로 완성. 기존 `withCacheBust` 호출은 **유지**(레거시 경로 재열람 호환 — 제거는 별도 cleanup).

## 영향 분석

- 캐릭터 lock/Vision 파이프라인(절대룰 #8): 참조 이미지 fetch가 Content-Type 기반이라 무영향.
- Free/Paid 양쪽(절대룰 #6): 무료 구간(StoryStudio 티저/앵커) + 유료 구간(PreviewStory 결제 후 페이지 영속화) 모두 같은 공유 함수를 거치므로 동일 로직 적용.
- 유료 책장 영구 약속: 경로가 매 업로드 유니크해지므로 오히려 덮어쓰기 리스크가 사라짐(더 안전). 재생성(re-roll) 시 이전 경로는 orphan으로 남음 — BACKLOG "미전환 무료 자산 수명주기" cleanup 항목과 연결(별도 스콥).
- Storage 사용량: 재생성 시 새 경로가 쌓이므로 orphan 누적 가능성 — 기존에도 있던 특성(재생성마다 새 파일)이 아니라 오히려 신규로 생기는 특성. 별도 lifecycle 정책은 이미 BACKLOG에 있음(본 PR 범위 아님).

## 검증 방법

- `npm run typecheck`, `npm test` (신규 `imageEncode.test.ts`로 폴백 경로 pure-logic 커버).
- `grep -rn "uploadPortraitToStorage\|uploadStoryImage\b\|uploadPreviewCover\|uploadAnchorImage" src --include="*.ts" --include="*.tsx"`로 호출부 전수 재확인(누락 0).
- 실브라우저 WebP 인코딩·PDF 실렌더·라이브 CDN 응답 헤더는 로컬 환경 한계로 미검증(최종 보고에 명시).
