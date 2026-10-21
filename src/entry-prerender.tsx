/**
 * 빌드 때 공개 쪽을 HTML로 굽는 입구 — `scripts/prerender.ts`만 부른다(브라우저 번들에 안 들어간다).
 *
 * 앱과 **같은 `<App />`**을 그린다 — 쪽마다 따로 만든 «로봇용 본문»이 아니다(그건 금지: 클로킹).
 * 지금 주소는 스크립트가 jsdom 의 `location`으로 넘긴다(BrowserRouter가 그걸 읽는다).
 * `onAllReady` — lazy 라우트(약관·양육 테스트 등)까지 다 받은 뒤에 내보낸다. 안 기다리면 «책방으로 가는 중»만 구워진다.
 *
 * ⚠️ 브라우저에서는 이 HTML 위에 `createRoot`(main.tsx)가 처음부터 다시 그린다 — hydrate 가 아니다.
 *    그래서 화면 모양·동작은 굽기 전과 같고, 구운 본문은 «JS가 뜨기 전 첫 그림 + 검색 로봇이 읽는 글»이다.
 */
import { Writable } from "node:stream";
import { renderToPipeableStream } from "react-dom/server";
import App from "./App";

export function render(): Promise<string> {
  return new Promise((resolve, reject) => {
    let html = "";
    const sink = new Writable({
      write(chunk, _enc, cb) {
        html += chunk.toString();
        cb();
      },
    });
    sink.on("finish", () => resolve(html));
    const { pipe } = renderToPipeableStream(<App />, {
      onAllReady: () => pipe(sink),
      onShellError: reject,
      onError: (e) => reject(e),
    });
  });
}
