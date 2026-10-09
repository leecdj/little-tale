/**
 * overlayHost — 책장 위에 띄우는 시트·확대(포털)가 **어디에 붙을지**.
 *
 * [2026-10-09 편집장 «데모에서 부모님을 위한 도움말이 안 켜진다»] 시트는 `document.body`로 포털했는데,
 * 랜딩 샘플북은 **Radix 모달 팝업 안**이다. 모달이 열리면 ① 바깥 전체가 `pointer-events: none`이 되고
 * ② 팝업(z-50)이 시트(z-40)를 덮는다 — 시트가 열려도 보이지도 눌리지도 않았다(브라우저 실측).
 *
 * 그래서 열린 모달이 있으면 **그 모달 안**에 붙인다. 모달 콘텐츠의 직계 자식이라 여전히
 * 플립북(`distElement`) **바깥**이다 — 시트를 눌러도 책장이 넘어가지 않는다는 계약(ParentHelpSheet 머리말)은 그대로다.
 * 모달이 없으면(본편 책 화면) 종전대로 `document.body`.
 */
export function overlayHost(): HTMLElement {
  const dialog = document.querySelector<HTMLElement>('[role="dialog"][data-state="open"]');
  return dialog ?? document.body;
}
