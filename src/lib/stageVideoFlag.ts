/**
 * stageVideoFlag — 챗 무대 배경을 **움직이게** 할지의 단일 스위치. **기본 OFF.**
 *
 * 🔴 왜 `livingStageFlag` 와 따로 두나 (편집장 지시 2026-10-07):
 *    「q1에서 영상으로 바꾼 거 그냥 기존 그림으로 다시 돌아간다.」
 *    그런데 `VITE_LIVING_STAGE` 를 끄면 **무대 개편 전체**가 되돌아간다 — 말풍선 규격·
 *    고른 카드 보드·밀리까지 같이 사라진다(그 플래그의 머리 주석이 그렇게 선언한다).
 *    편집장이 되돌리라고 한 것은 **배경이 움직이는 것 하나**이므로 그 한 겹만 뗀다.
 *
 * 무엇을 가르나: `StageBackdrop` 의 **영상 층 하나**다. 배경 그림(`<img>`)은 플래그와
 * 무관하게 **항상 선다** — 영상은 그 위에 얹히는 층이고, 재생이 거절되면 원래도 그림이
 * 그대로 남는 설계였다(그 컴포넌트 주석: 「그게 이 화면에서 옳은 상태다」).
 * 그래서 이 스위치를 끄는 것은 «기능을 빼는 것»이 아니라 «얹지 않는 것»이다.
 *
 * ⚠️ OFF 면 **영상 파일을 쳐다보지도 않는다** — `<video>` 를 만들지 않으므로 네트워크도
 *    안 샌다(CSS 로 숨기기만 하면 대역폭은 그대로 나간다 — `StageBackdrop.test.tsx` 의
 *    기존 계약 ④와 같은 규율).
 *
 * 판정 어휘는 `livingStageFlag`·`bookTalkFlag` 와 같다(on/true/1) — 스위치마다 규칙이
 * 다르면 Preview 환경변수에서 사고가 난다.
 *
 * 되살리려면 Vercel 에 `VITE_STAGE_VIDEO=on` 을 넣고 **재배포**한다(`VITE_` 는 빌드 타임에
 * 박히므로 변수만 넣으면 라이브는 옛 번들이다 — PLAYTEST 세션 M 2번 항목의 그 함정).
 */
export const isStageVideoEnabled = (): boolean =>
  ["on", "true", "1"].includes(String(import.meta.env.VITE_STAGE_VIDEO ?? "").trim().toLowerCase());
