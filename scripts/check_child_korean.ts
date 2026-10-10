/**
 * check_child_korean.ts — **영어를 고른 아이의 화면에 한글이 남아 있나.**
 *
 * ## 왜 생겼나 (편집장 지시 2026-09-02)
 *
 * 「step3에서 korean이면 챗·요약·제목·동화책·부록이 전부 한국어, english면 전부 영어」.
 * 재 보니 **이야기는 이미 다 영어로 나오고 있었다**(본문 48권·요약 48개·제목 144개·부록
 * 258낱말 — 프로덕션 curl 확인). 빠진 것은 내용이 아니라 그것을 담는 **화면의 틀**이었다:
 * 「제목을 골라주세요」 「읽어줄게」 「쪽 고르기」 「동화책이 완성됐어요!」.
 *
 * 🔴 **이 일의 진짜 위험은 번역 난이도가 아니라 «다 했다»를 사람이 눈으로 판정하는 것이다.**
 *    문구 하나만 놓쳐도 영어 화면에 한글 한 줄이 남는데, 그건 **아무도 안 본다** — 한국어를
 *    쓰는 개발자·편집장이 보는 화면에서는 그 줄이 자연스럽게 읽히기 때문이다.
 *    그래서 게이트를 **먼저** 세우고 빨갛게 돌린 뒤, 완료를 게이트 색으로만 말한다.
 *
 * ## 판정 규칙 — «한글이 화면에 있으면, 그 자리에 영어도 있어야 한다»
 *
 * 아래 화면 파일에서 한글을 담은 «화면에 뜨는 문자열»을 찾아, 넷 중 하나가 아니면 실패:
 *   ① **두 말이 한 줄에** 있다 — `lang === "en" ? "…" : "…"` 또는 문구 표(`copy.…`)를 거친다
 *   ② **부모가 읽는 것**이다 — `PARENT_COPY`에 이유와 함께 등재돼 있다
 *   ③ **flag-OFF 롤백 갈래**다 — 프로덕션에서 안 도는, 한국어 시절의 경로(절대룰 #5)
 *   ④ **a11y**(`aria-label`·`alt`·`sr-only`)다 — 한국어 유지가 기존 결정이다
 *
 * ## 정직한 한계
 *
 * 이건 **소스를 재는 자**다. 화면을 재는 자는 컴포넌트 렌더 테스트가 맡는다
 * (`*.test.tsx`에서 `lang="en"`으로 그려 한글 0을 확인). 소스 게이트가 잡는 것은
 * «이 파일이 한글을 낼 수 있는가»이고, 다른 모듈에서 흘러드는 한글은 못 본다 —
 * 그래서 둘이 한 쌍이다. 소스 쪽이 **새로 늘어나는 한글**을 잡고(가장 흔한 실패),
 * 렌더 쪽이 **실제로 뜨는 것**을 잡는다.
 *
 * 사용: node scripts/check_child_korean.ts [--list]
 */
import { readFileSync, existsSync } from "node:fs";
import { globSync } from "node:fs";

const KO = /[가-힣]/;

/**
 * 아이가 보는 화면. 챗의 «문구 표»(`chatShellCopy` 등)는 여기서 안 잰다 —
 * 그쪽은 `src/lib/chatShellCopy.test.ts`의 「두 언어가 같은 자리를 덮는다」가 한글 누수를
 * 잡는다(실측 확인 2026-09-02).
 * ⚠️ 한때 이 주석이 `check_en_word_level.ts --scope chat`을 안전망으로 지목했는데 **틀렸다** —
 *    그 스크립트에는 한글 검사 로직이 아예 없다(어휘 수준만 잰다). 안전망을 틀린 파일로
 *    적어 두면, 진짜 안전망이 지워지는 날 「다른 게이트가 잡아준다」는 헛믿음만 남는다.
 *
 * ⚠️ 새 화면을 만들면 여기에 더한다. 안 더하면 그 화면은 **측정 밖**이다 —
 *    이 게이트가 못 보는 것이 있다는 사실 자체가 안 보이는 종류라 그게 가장 나쁘다.
 */
const SCOPE = [
  "src/pages/PreviewStory.tsx",
  "src/pages/StoryStudio.tsx",
  "src/components/ReadAloudPlayer.tsx",
  "src/components/ChatBubble.tsx",
  "src/components/RotateHintOverlay.tsx",
  "src/components/BigScreenHintOverlay.tsx",
  /* 조각 트래커는 `ui/`에 살지만 shadcn 부품이 아니라 **챗 화면의 제품 부품**이다.
     처음 SCOPE에서 빠져 있었고, 실화면 촬영이 「거의 다 왔어요」로 그것을 잡았다
     (2026-09-02 — 게이트가 못 보는 자리는 게이트로 못 찾는다). */
  "src/components/ui/PieceTracker.tsx",
  ...globSync("src/components/studio/*.tsx"),
  ...globSync("src/components/games/*.tsx"),
  ...globSync("src/components/book/*.tsx"),
  ...globSync("src/components/appendix/*.tsx"),
  ...globSync("src/components/appendix/kit/*.tsx"),
  /* 🔴 **아이가 읽는 «세상 안» 오류 문구**(검수 지적 2026-09-02). 「앗! 이야기가 잠깐 딴 길로
     샜나 봐」는 토스트가 아니라 밀리가 하는 말이라 **아이 채널**인데, 지금 한국어 고정이고
     호출부는 이 문구를 식별자(`RETRY_BUBBLE_TEXT`)로만 참조해서 **화면 파일을 훑는 것만으로는
     안 보였다** — 이 게이트의 「정직한 한계」가 예견한 사각지대가 실물로 있었다.
     세는 것만으로는 안 고쳐지지만, **안 보이는 것보다 세어지는 편이 낫다.** */
  "src/lib/errorInWorld.ts",
  /* 🔴 **화면이 또 잡았다**(2026-09-03 · 3·4단계 실측). 게이트가 SCOPE 안에서 0이 된 뒤에
     영어 책을 실제로 띄웠더니 두 자리가 한국어로 남아 있었다:
       · `voicePersonas.ts` — 낭독 목소리 이름(엄마·아빠…). 아이가 고르는 글자다. → 옮겼다.
       · `authorLetter.ts` — 리틀테일이 어린 작가에게 보내는 편지. **아이가 읽는 책의 한 면**인데
         **편집장 확정 원문**이라(「재저작 금지 · 수정은 재승인 필요」) 내가 못 옮긴다. → 5단계.
     둘 다 SCOPE 밖이라 게이트는 초록이었다 — 세 번째로 같은 교훈이다. */
  "src/lib/voicePersonas.ts",
  "src/components/PersonaPicker.tsx",
  "src/lib/authorLetter.ts",
  /* 🔴 **표지 바이라인이 여기 산다**(검수 보너스 발견 2026-09-03). `coverByline()`이 언어를
     안 받아 영어 표지에 「지우 **작가**」가 박혀 있었다 — 이 파일이 SCOPE 밖이라 게이트는
     초록이었고, 나는 캡처에서 그 글자를 보고도 «아이 이름 데이터»로 넘겼다.
     ⚠️ 이 파일의 **나머지는 결제 문구**라 한국어다(부모 채널) — 아래 PARENT_COPY에 등재. */
  "src/lib/paywallCopy.ts",
].filter((f) => !f.includes("/_versions/") && !f.includes(".test."));

/** 로그는 화면이 아니다. */
const LOG = /console\.(log|warn|error|info|debug)/;

/**
 * a11y — **한국어 유지가 결정이다**(영어 챗 계획서 T24 · 2026-09-01).
 * 버튼 라벨은 그 뒤 편집장이 뒤집어 영어가 됐지만(«아이가 챗에서 누르는 것»),
 * aria·alt는 그 판정에 안 들어갔다. 뒤집으려면 편집장 판정이 먼저다.
 */
/* `alt=` 뿐 아니라 **기본값 선언**(`alt = "주인공",`)도 a11y다 — 처음엔 공백 없는
   형태만 잡아 기본값이 결함으로 보고됐다(2026-09-02). */
const A11Y = /aria-label|aria-describedby|\balt\s*=|sr-only|aria-valuetext/;

/**
 * 한 줄이 **두 말을 다 갖고 있다** — 이 게이트가 막으려는 실패가 아니다.
 * `copy.` = 문구 표를 거친 값(`chatShellCopy`·`bookShellCopy` 등 ko/en 한 쌍).
 */
const BILINGUAL_MARKER = /lang\s*===|lang\s*!==|chatLanguage|wordLanguage|\bcopy\.|shellCopy\(/;

/**
 * 🔴 **이름이 아니라 모양으로 알아본다**(2026-09-02). 처음엔 `lang ===` 같은 **이름**만
 * 찾았는데, 같은 일을 하는 `en(language) ? EN : KO` 꼴을 못 알아봐 **이미 두 말을 갖춘 줄이
 * 결함으로 보고됐다.** 그러면 사람은 정규식에 자기 헬퍼 이름을 하나씩 더하게 되고,
 * 그 목록이 곧 게이트를 무르게 한다.
 *
 * 그래서 구조를 본다 — **한 줄에 ①삼항 ②한글 리터럴 ③로마자 리터럴이 다 있으면**
 * 두 말을 갖춘 것으로 본다. 영어 문자열을 실제로 적지 않으면 만족시킬 수 없는 조건이라
 * 「우회」로 쓰기 어렵다.
 */
/**
 * 🔴 **두 말이 «같은 삼항의 두 가지»여야 한다** — 줄 어딘가에 로마자가 있는 것으로는 부족하다.
 *
 * 이 규칙을 두 번 틀렸고 **두 번 다 결함을 놓치는 방향**이었다(2026-09-02):
 *   ① 줄에 로마자 리터럴이 있기만 하면 통과 → `effClue === "gloss" ? "뜻 …" : "낱말 …"`이
 *      «두 말»로 오인됐다. `"gloss"`는 조건이지 아이가 읽는 글자가 아니다.
 *   ② 비교 대상만 지우고 다시 재니, 이번엔 **조건부 className**이 통과시켰다 —
 *      `<span className={isActive ? "text-primary" : "text-muted"}>진행 중</span>`에서
 *      「진행 중」이 통째로 면제됐다(검수 재현 2026-09-02). 의도적 우회도 아니고
 *      **흔한 JSX 한 줄**이 그렇게 만든다.
 *
 * ⇒ 그래서 «줄에 존재하는가»를 버리고 **삼항의 참/거짓 자리에 각각 놓였는가**를 본다.
 *   `cond ? "English" : "한국어"` — 이 모양이 아니면 통과시키지 않는다.
 */
const BRANCH_PAIR = /\?\s*(["'`][^"'`\n]*["'`])\s*:\s*(["'`][^"'`\n]*["'`])/g;
const KO_RE = /[가-힣]/;

/**
 * 로마자 가지가 **문구인가, 코드 값인가.**
 *
 * `size={isBig ? "big" : "작음"}`에서 `"big"`은 번역이 아니라 열거값이다 — 그걸 영어 문구로
 * 세면 「작음」이 조용히 면제된다(검수 재현 2026-09-02). 아이가 읽는 문구는 **띄어쓰기가 있거나
 * 대문자로 시작한다**(「Next」·「Word play」·「Tap to close」). 소문자 한 덩어리는 코드 값으로 본다.
 * 완벽하진 않지만 **놓치는 쪽으로 기울지 않는 방향**의 근사다.
 */
const looksLikeCopy = (lit: string): boolean => {
  /* 🔴 **변수 이름은 문구가 아니다** — 네 번째 변종(검수 2026-09-02 4차).
     `` `또 다른 한글 문장 ${count}개` ``에서 `count`가 3자 이상 로마자라, 순수 한글 분기가
     «영어 문구»로 오인돼 **반대쪽 한글이 조용히 면제**됐다. `norm()`과 같은 방식으로
     자리표시자를 먼저 지운다 — 자리에 들어가는 것은 값이지 아이가 읽는 낱말이 아니다. */
  const t = lit.slice(1, -1).replace(/\$\{[^}]*\}/g, " ").trim();
  if (!/[A-Za-z]{3,}/.test(t)) return false;
  return /\s/.test(t) || /^[A-Z]/.test(t);
};

/**
 * 🔴 **면제는 «줄»이 아니라 «조각» 단위다** (2026-09-02 · 검수가 뿌리를 지적).
 *
 * 같은 규칙을 세 번 고쳤는데 앞의 두 번은 **조건만 좁히고 판정 단위는 줄 그대로**였다.
 * 그래서 진짜 이중언어 삼항 **옆에 있는 무관한 한글**까지 같이 면제됐다:
 *   `<div>{en(l) ? "Ready" : "준비됨"} <span>다른 문구</span></div>` → 「다른 문구」가 통과.
 * 조건을 또 좁히는 대신 **그 한글 조각이 실제로 어느 삼항의 한 가지인가**를 본다.
 */
function exemptFragments(line: string): Set<string> {
  const out = new Set<string>();
  for (const m of line.matchAll(BRANCH_PAIR)) {
    const [a, b] = [m[1], m[2]];
    if (KO_RE.test(a) && looksLikeCopy(b)) out.add(a.slice(1, -1).trim());
    if (KO_RE.test(b) && looksLikeCopy(a)) out.add(b.slice(1, -1).trim());
  }
  return out;
}

type Allow = { text: string; why: string };

/**
 * **부모가 읽는 것 — 한국어로 남긴다.**
 *
 * 경계는 2026-09-01에 못박혔다(`chatShellCopy.ts` 머리말): «버튼이냐»가 아니라
 * **«누가 읽느냐»**다. 아이가 챗·책에서 누르는 것은 영어, 결제·로그인·약관·환불처럼
 * **부모가 손을 대는 자리**는 한국어. 편집장 지시(2026-09-02)는 그 경계를 챗 밖으로
 * 넓힌 것이지, 경계 자체를 지운 것이 아니다.
 *
 * ⚠️ 여기에 넣는 것은 **판정**이다. 「번역하기 귀찮아서」 넣으면 이 목록이 곧 쓰레기통이
 *    되고 게이트가 죽는다. 이유를 못 적겠으면 그건 아이가 읽는 것이다.
 */
const PARENT_COPY: Allow[] = [
  /* ── 결제 벽의 가격 줄 (편집장 확정 2026-10-06 「안 2」) ──────────────────
     부모 채널 넷(결제·로그인·약관·환불) 중 **결제**다 — 2026-09-01 경계 결정문 그대로.

     🔴 왜 새로 생겼나: 결제 벽의 버튼이 로그인 여부로 갈리는데 **비로그인 쪽에만
        금액이 없었다**. 그래서 부모가 얼마인지 모르는 채 카카오 로그인부터 해야 했고,
        그 화면 글자 전체에서 `9,900` 검색 결과가 **0건**이었다(라이브 실측).
        이 두 조각이 그 구멍을 메운다.

     ⚠️ 공백이 **NBSP**다(항목 안쪽). 일반 공백이면 「… 결제하지 / 않아요」처럼
        낱말 하나가 혼자 다음 줄로 떨어진다 — 같은 사고가 2026-08-05 에도 있었다. */
  { text: "한\u00A0번\u00A0결제로\u00A0끝", why: "결제 — 「또 돈 나가나?」에 답하는 부모 문구" },
  { text: "동화책\u00A0한\u00A0권", why: "결제 — 가격 줄의 앞머리(부모 채널)" },
  /* [2026-10-10] 카카오 로그인 복귀 → 토스 창까지 덮는 화면(PreviewStory `quickResuming`) — 결제·로그인 채널. */
  { text: "결제 창을 여는 중이에요", why: "결제 — 로그인 복귀 뒤 토스 창을 여는 동안 부모에게" },
  { text: "로그인됐어요. 잠깐만 기다려 주세요.", why: "로그인 — 카카오 복귀를 부모에게 알린다" },

  /* ── 복구 · 오류 — 무언가 잘못됐을 때 **손을 대는 사람은 부모**다.
       영어로 바꾸면 아이는 어차피 못 고치고 부모는 덜 읽는다.

     ✅ **다섯째 범주 — 편집장 확정 2026-09-03: 「이거는 부모로 두자」.**
        2026-09-01 경계 결정문이 이름 붙인 부모 채널은 결제·로그인·약관·환불 넷이었고,
        「복구·오류」는 같은 원리로 넓혀 잡은 것을 여쭈어 승인받은 것이다. 재론 금지.
        🔴 아이 채널의 «세상 안» 오류(`errorInWorld.ts`의 밀리 대사)는 **여기 없다** —
           그건 부모 토스트가 아니라 아이에게 하는 말이라 영어로 가야 한다. */
  { text: "동화책을 불러오지 못했어요", why: "복구 — 부모가 손을 댄다" },
  { text: "동화책을 불러오지 못했어요.", why: "복구 — 부모가 손을 댄다" },
  { text: "잠시 후 다시 시도해주세요", why: "복구" },
  { text: "잠시 후 다시 시도해주세요.", why: "복구" },
  { text: "잠시 후 다시 시도해 주세요.", why: "복구" },
  { text: "다시 시도해 주세요", why: "복구" },
  { text: "다시 시도", why: "복구 버튼 — 오류 카드 안에만 있다" },
  { text: "동화책을 찾을 수 없습니다", why: "복구 — 삭제·잘못된 링크" },
  { text: "삭제되었거나 잘못된 링크예요.", why: "복구" },
  { text: "그림 생성이 잠시 지연되고 있어요. 잠깐 후 한 번 더 눌러주세요.", why: "복구" },
  { text: "일부 삽화를 건너뛰었어요", why: "복구" },
  { text: "${}개 페이지는 이미지 없이 보여요. 나머지 ${}장은 그려졌어요.", why: "복구" },
  { text: "${}개 페이지를 그리지 못했어요. 잠시 뒤 다시 열면 채워질 수 있어요.", why: "복구" },
  { text: "동화책 생성에 실패했어요", why: "복구" },
  { text: "뒷부분을 불러오지 못했어요", why: "복구 — 결제 후 배달 실패" },
  { text: "‘다시 시도’를 눌러 주세요.", why: "복구" },
  { text: "뒷이야기를 불러오지 못했어요. 다시 시도해 볼까요", why: "복구" },
  { text: "AI가 잠시 멈칫했어요. 다시 시도해주세요.", why: "복구" },
  { text: "잠시만 기다려주세요", why: "복구 — 레이트리밋" },
  { text: "요청이 너무 많습니다. 잠시 후 다시 시도해주세요.", why: "복구 — 레이트리밋" },
  { text: "AI 크레딧 부족", why: "복구 — 운영 사유" },
  { text: "지금은 이야기를 만들 수 없어요. 잠시 후 다시 시도해주세요.", why: "복구 — 운영 사유" },
  { text: "질문을 불러오지 못했습니다.", why: "복구" },
  { text: "질문을 생성할 수 없습니다.", why: "복구" },
  { text: "이야기를 이어가지 못했어요", why: "복구" },
  { text: "질문을 불러오지 못했어요. 다시 시도해주세요.", why: "복구" },
  { text: "질문 생성 중 문제가 발생했어요. 다시 시도해주세요.", why: "복구" },
  { text: "연결 오류", why: "복구 — 네트워크" },
  { text: "네트워크를 확인해주세요.", why: "복구 — 네트워크" },
  { text: "이야기를 불러오지 못했어요", why: "복구" },
  { text: "네트워크를 확인하고 책장에서 다시 이어주세요.", why: "복구 — 책장으로 안내" },
  { text: "이야기 정리를 마치지 못했어요", why: "복구" },
  { text: "제목 후보를 대신 준비했어요. 이대로 만들면 아이 답변이 책에 덜 담길 수 있어요 — 잠시 후 다시 시도하면 더 좋아요.",
    why: "복구 — 「아이 답변」이라 말하는 문장이다. 읽는 사람이 아이가 아니다" },
  { text: "저장 공간이 부족해요", why: "복구 — 브라우저 저장소" },
  { text: "브라우저 저장 공간이 가득 찼어요. 다른 탭을 닫거나 새로고침 후 다시 시도해주세요.", why: "복구" },
  { text: "잠깐만요", why: "복구 토스트 — 낭독 실패" },

  // ── 결제
  { text: "결제 완료!", why: "결제" },
  { text: "전체 동화책 삽화를 만들고 있어요.", why: "결제 직후 안내" },
  { text: "이미 구매하신 책이에요", why: "결제" },
  { text: "결제는 다시 하지 않으셔도 돼요. 책을 열어 드릴게요.", why: "결제" },
  { text: "이미 결제된 이야기예요", why: "결제" },
  { text: "이어서 만들어 볼게요.", why: "결제 토스트의 짝 — 위 줄과 한 벌" },
  { text: "책을 불러오고 있어요", why: "결제 후 복구 카드" },
  { text: "결제는 정상 처리됐어요. 이야기를 다시 불러오는 중이에요 — 잠시 후 다시 시도해 주세요.", why: "결제 후 복구" },
  { text: "다시 불러오기", why: "결제 후 복구 버튼" },
  { text: "책이랑 같이 열기 · ${}", why: "결제 — 가격이 붙는 자리" },
  { text: "남은 ${}쪽이랑 낱말놀이 ${}개가 한 번에 열려요", why: "결제 — 무엇을 사는지" },
  { text: "낱말놀이 ${}개가 한 번에 열려요 }", why: "결제 — 무엇을 사는지" },

  // ── 공유 (링크를 만들고 끄는 것은 부모의 판단이다)
  { text: "공유하지 못했어요", why: "공유" },
  { text: "링크를 복사했어요", why: "공유" },
  { text: "링크를 아는 사람은 누구나 볼 수 있어요. 언제든 '공유 끄기'로 막을 수 있어요.", why: "공유 — 노출 범위 고지" },
  { text: "링크를 복사하지 못했어요", why: "공유" },
  { text: "공유를 껐어요", why: "공유" },
  { text: "이제 이 링크로는 열리지 않아요.", why: "공유" },
  { text: "공유를 끄지 못했어요", why: "공유" },
  { text: "공유 끄기", why: "공유" },
  { text: "끄는 중…", why: "공유" },

  // ── 책장 · 계정 · 저장 (ADR-0024 소유권 · 로그인 벽)
  { text: "내 책장으로", why: "책장 — 계정 영역" },
  { text: "내 책장에서 보기", why: "책장 — 계정 영역" },
  { text: "책장에 저장됐어요", why: "책장 — 계정 영역" },
  { text: "— 지금 나가도 다시 볼 수 있어요.", why: "책장 안내의 뒷부분" },
  { text: "저장했어요", why: "책장 — 만들던 이야기" },
  { text: "책장의 '만들던 이야기'에서 언제든 이어져요", why: "책장" },
  { text: "잠깐, 이야기를 멈출까요?", why: "나가기 확인 — 부모가 누른다" },
  { text: "지금까지 만든 이야기는 저장돼 있어요. 책장의 &lsquo;만들던 이야기&rsquo;에서 언제든 이어서 만들 수 있어요.", why: "나가기 확인" },
  { text: "계속 만들기", why: "나가기 확인" },
  { text: "저장하고 나가기", why: "나가기 확인" },
  { text: "이 기기에 저장했어요", why: "계정 — 기기 저장 한계 고지" },
  { text: "만들던 이야기는", why: "계정 고지" },
  { text: "내 책장 에서 이어서 만들 수 있어요. 이 기기의 기록이", why: "계정 고지" },
  { text: "지워지면 사라질 수 있는데,", why: "계정 고지" },
  { text: "로그인은 지금 이야기를 옮겨 주지 않아요", why: "계정 고지 — ADR-0024" },
  { text: "오래 보관하려면", why: "계정 고지" },
  { text: "결제할 때 계정을 만들어", why: "계정 고지" },
  { text: "주세요.", why: "계정 고지의 끝맺음" },
  { text: "이대로 계속 만들기", why: "계정 고지" },
  { text: "계정이 있으면 로그인하러 가기", why: "로그인" },

  // ── 제목 · 작가 수정 (책을 낸 뒤 고치는 자리 — 아이가 아니라 부모가 연다)
  { text: "제목 수정", why: "메타 수정 — 부모. 2026-10-05에 「제목 / 작가 수정」에서 바뀌었다(ADR-0062: 작가 칸 제거)" },
  { text: "이야기의 제목을 바꿀 수 있어요.", why: "메타 수정" },
  { text: "이야기 제목", why: "메타 수정" },
  { text: "이야기 제목을 입력하세요", why: "메타 수정" },
  { text: "저장", why: "메타 수정" },
  { text: "취소", why: "메타 수정" },
  { text: "저장 완료!", why: "메타 수정" },
  { text: "제목이 바뀌었어요.", why: "메타 수정 — 종전 문구는 저장하지도 않는 작가명을 바꿨다고 말했다" },

  // ── 굿즈 (상거래)
  { text: "${}의 굿즈도 만들어보세요", why: "상거래" },
  { text: "스티커, 컬러링북, 퍼즐 등 다양한 굿즈", why: "상거래" },
  { text: "굿즈 구경하기", why: "상거래" },

  /* ── 완성 카드 · 그 아래 CTA 띠 — **편집장 확정 2026-09-03**(영어 캡처를 보고 판정).
       「Your storybook is all done! / 내 책장에서 보기 / 책 공유 / Shall we make your hero's
        next story? / Make the next adventure … 이거는 다 한국어로 유지하자 부모가 보는 데라」

     한때 이 여덟을 `bookShellCopy`로 옮겼다가 **되돌렸다.** 그 띠에서 하는 일은 전부 부모의
     일이다 — 책장에 저장·링크 공유·다음 책을 또 만들지 결정. 책을 다 읽은 뒤 손이 가는
     곳이지 이야기의 일부가 아니다. 🔴 이 판정이 경계를 다시 못박는다:
     **«책 안이냐 밖이냐»가 아니라 «누가 읽느냐»다.** 내가 «책 화면에 있으니 아이 것»으로
     읽은 것이 틀렸다. */
  { text: "동화책이 완성됐어요!", why: "완성 카드 — 부모(편집장 확정)" },
  { text: "그림 ${}장까지 그려졌어요", why: "완성 카드 — 부모" },
  { text: "${}의 책은 저장됐어요 · 못 그린 ${}장은 다시 열면 채워져요", why: "완성 카드 — 책장 저장 안내" },
  { text: "못 그린 ${}장은 나중에 다시 열면 채워져요.", why: "완성 카드 — 책장 저장 안내" },
  { text: "${}의 다음 이야기, 만들어 볼까요?", why: "CTA 띠 — 다음 책을 또 만들지는 부모가 정한다" },
  { text: "${}의", why: "CTA 띠 — 모바일 짧은 판의 이름 조각" },
  { text: "다음 모험 만들기", why: "CTA 띠 — 부모" },
  { text: "새 이야기 만들기", why: "CTA 띠 — 부모" },

  // ── 책 화면에서 남긴 것 (3단계 판정 · 2026-09-03)
  { text: "뒷이야기를 불러오지 못했어요. 다시 시도해 볼까요?", why: "복구 — 결제 후 배달 실패. 손을 대는 사람은 부모다(편집장 확정)" },
  { text: "주인공", why: "굿즈 섹션의 한국어 이름 폴백 — 그 블록은 상거래라 한국어다. 책 쪽의 같은 폴백은 문구 표(heroFallback)로 옮겼다" },
  /* 🔴 뒤표지의 **각인** — 브랜드와 법적 고지 한 벌. 아이가 아니라 **보호자와 규제**를 향한다.
     「AI가 만들었어요」는 AI 기본법(2026-01-22 시행)이 요구하는 표시이고 `aiDisclosure.test.ts`가
     존재를 잠근다. 번역 게이트를 통과시키려고 법적 고지의 언어를 바꾸지 않는다.
     ⚠️ 편집장이 「영어 책에는 영어 고지」로 판정하면 **법률 확인이 먼저**다 — 내가 정할 일이 아니다. */
  { text: "리틀테일", why: "뒤표지 각인 — 아래 법적 고지와 한 벌이라 같은 말로 둔다" },
  { text: "글과 그림은 ${}의 이야기를 바탕으로 AI가 만들었어요.", why: "AI 기본법 고지 — 규제가 보호하는 독자는 한국어를 읽는 보호자다" },

  /* ── 결제 문구 (`paywallCopy.ts`) — 부모가 읽고 부모가 누른다.
       이 파일에서 **언어를 따르는 것은 표지 바이라인 하나뿐**이고, 그건 책 지면에
       인쇄되기 때문이다. 나머지는 결제·저장 안내라 한국어다(2026-09-01 경계 그대로). */
  { text: "전체 동화책 받기", why: "결제 버튼" },
  { text: "끝까지 만들고 책 받기", why: "결제 버튼(챗 페이월)" },
  { text: "이야기를 저장하는 중이에요", why: "결제 직전 안내" },
  { text: "잠시 후 결제 버튼을 다시 눌러주세요.", why: "결제 복구" },
  { text: "결제 화면을 열지 못했어요", why: "결제 복구" },
  { text: "잠시 후 다시 눌러주세요.", why: "결제 복구" },
  { text: "우리 작가님", why: "부모 프레임 호칭 — 결제 화면" },
  { text: "${name} 작가님", why: "부모 프레임 호칭 — 결제 화면" },
  { text: "우리 아이의 책", why: "부모 프레임 — «우리 아이»라고 말하는 문장이다" },
  { text: "${name}의 책", why: "부모 프레임 — 결제 화면" },

  // ── 부록의 부모 카드 (이름 그대로 «어른에게 하는 말»이다)
  { text: "낱말을 하나 골라 보라고 해 주세요. 고른 낱말로 같이 할 일이 열려요.", why: "ParentTalkCard — 어른에게 시키는 말" },
];

/**
 * **프로덕션에서 안 도는 갈래** — `COMPANION_CHAT`이 켜져 있어 이 문자열은 화면에
 * 도달하지 않는다. 절대룰 #5(잔존 분기는 비상 롤백 경로와 공유 — 임의 삭제 금지)라
 * 지우지 않고, 한국어 시절의 것으로 남겨 둔다.
 */
const LEGACY_OFF: Allow[] = [
  { text: "${character.name}와 함께한 모험이 따뜻하게 마무리됐어. 이제 우리 이야기를 예쁜 동화책으로 정리해볼게.",
    why: "companion OFF 갈래 — 켜진 프로덕션에서는 `companionWrapUpText(…, chatLanguageRef)`가 이긴다" },
  { text: "우리의 모험이 따뜻하게 마무리됐어. 이제 이야기를 예쁜 동화책으로 정리해볼게.",
    why: "companion OFF 갈래 — 위 줄의 캐릭터 없는 짝" },
  { text: "이제 마지막 질문이야. 천천히 마무리해보자!\\n\\n${displayText}",
    why: "companion OFF 갈래 — 켜져 있으면 `displayText`만 나간다" },
];

/**
 * **a11y 전용 도우미가 만드는 문구** — 화면에 글자로는 안 뜨고 `aria-label`로만 나간다.
 *
 * 🔴 위 `A11Y` 정규식은 **그 줄에 `aria-label=`이 있을 때만** 알아본다. 그런데 라벨을
 *    도우미 함수가 만들어 반환하면(`cellLabel(cell)` → `aria-label={cellLabel(...)}`)
 *    문자열이 사는 줄에는 표식이 없다 — 「식별자 뒤에 숨은 문구」의 거울상이다.
 *
 * ⚠️ `PARENT_COPY`에 섞지 않는다. 그건 «부모가 읽는 것»이라는 **판정**이고 이건 «화면에 글자로
 *    안 뜬다»는 **사실**이다. 섞으면 다음 사람이 목록을 못 믿는다.
 * ⚠️ 등재 기준: 그 문자열의 **모든** 소비처가 aria/alt임을 grep으로 확인했을 때만.
 */
const A11Y_ONLY: Allow[] = [
  // `PageStrip.cellLabel` · `appendixLabel` — 소비처는 `aria-label` 두 곳뿐(실측 2026-09-03).
  { text: "낱말놀이", why: "PageStrip: aria-label 전용(cellLabel·«…로 가기»)" },
  { text: "표지", why: "PageStrip.cellLabel — aria 전용" },
  { text: "${cell.page}쪽", why: "PageStrip.cellLabel — aria 전용" },
  { text: "잠긴 ${cell.count}장 — 열어보기", why: "PageStrip.cellLabel — aria 전용" },
  { text: "${appendixLabel} ${cell.slot}번째", why: "PageStrip.cellLabel — aria 전용" },
  { text: "잠긴 ${appendixLabel} ${cell.count}개 — 열어보기", why: "PageStrip.cellLabel — aria 전용" },
  /* `talkLabel`(「낱말놀이 2 + 속마음 질문 2」) — 소비처는 `cellLabel` 하나이고 그 반환값은
     `aria-label`로만 나간다(실측 2026-10-01: `grep -rn "talkLabel" src` → 선언·기본값·
     `cellLabel`·핀 라벨뿐. 칸의 얼굴은 `aria-hidden` 숫자 배지라 글자가 안 뜬다).
     ⚠️ 이 SCOPE 안에서만의 판정이다 — 같은 낱말이 **책 안 쪽 배지**(`src/components/talk/`)와
        소비자 문구에도 뜨지만 그 파일들은 SCOPE 밖이다(부모·한국어 책 채널).
     ⚠️ 영어 책에는 토론이 아예 안 붙는다(`bookLang !== "ko"` → 리프 0) — 번역 대상이 아니라
        **그 경로가 없는** 것이다. 영어 책에 토론을 열면 이 줄은 즉시 거짓이 된다. */
  { text: "대화 카드", why: "PageStrip: aria-label 전용(cellLabel·«…로 가기» — 토론 칸) · 2026-10-10 «속마음 질문» → «대화 카드»" },
];

/**
 * **화면에 안 뜬다** — 로그·내부 오류 문자열·프롬프트로 들어가는 데이터.
 *
 * 🔴 이 목록이 가장 위험하다. 「어차피 안 보인다」가 사유가 되면 보이는 것까지 여기로 샌다.
 *    등재 기준: 그 문자열이 **JSX로 그려지는 경로가 없다**는 것을 grep으로 확인했을 때만.
 */
const NOT_ON_SCREEN: Allow[] = [
  { text: "[preview-async] 미완(${}/${}) — 완성표시 보류.", why: "console.error 인자(여러 줄이라 한 줄 규칙에 안 걸린다)" },
  { text: "결제상태는 유지되므로 재열람 시 self-heal이 채운다.", why: "위 로그의 뒷줄" },
  { text: "이미지 URL이 올바르지 않아요", why: "throw — 호출부가 삼키고 화면엔 다른 문구가 뜬다" },
  { text: "초상을 만들 캐릭터가 없어요", why: "throw — 개발용 불변식" },
  { text: "음성이 곧 추가돼요", why: "throw(501) — `toChildSafeMessage`가 갈아 끼운다" },
  { text: "오디오 생성 실패 (${res.status})", why: "throw — 화면엔 안 뜬다" },
  { text: "오디오 URL 오류", why: "throw — 화면엔 안 뜬다" },
  { text: "${kindKo} 친구", why: "storyBible 데이터 폴백 — 프롬프트로 가고 화면엔 안 뜬다" },
  { text: "${kindKo} 친구예요. 시그니처 아이템은 ${character.signatureItem}이에요!", why: "storyBible 데이터 폴백" },
  { text: "${kindKo} 친구예요.", why: "storyBible 데이터 폴백 — 시그니처 소품이 없을 때(2026-10-08 시그니처 단계 생략)" },
  { text: "따뜻하고 상냥해요", why: "storyBible 데이터 폴백" },
  { text: "${theme} 이야기 속에서 멋진 모험을 하고 싶어요!", why: "storyBible 데이터 폴백" },
  { text: "새로운 모험, 친구들과 놀기, 재미있는 이야기", why: "storyBible 데이터 폴백" },
];

/** `${…}` 안은 값이라 문구가 아니다 — 자리표시자로 정규화해 대조한다. */
const norm = (s: string) => s.replace(/\$\{[^}]*\}/g, "${}").replace(/\s+/g, " ").trim();

const ALLOWED = new Set([...PARENT_COPY, ...LEGACY_OFF, ...A11Y_ONLY, ...NOT_ON_SCREEN].map((a) => norm(a.text)));

function stripComments(src: string): string {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/(?<!:)\/\/(?!\/)[^\n]*$/gm, "");
}

/** 그 줄에서 «화면에 뜰 수 있는» 한글 조각. 문자열 리터럴 + JSX 텍스트 노드. */
function fragmentsOf(line: string): string[] {
  const out = new Set<string>();
  for (const m of line.matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`\n]*)`/g)) {
    const s = (m[1] ?? m[2] ?? m[3] ?? "").trim();
    if (KO.test(s)) out.add(s);
  }
  // JSX 텍스트 — 리터럴과 태그·중괄호를 걷어낸 나머지
  const bare = line
    .replace(/"[^"\n]*"|'[^'\n]*'|`[^`\n]*`/g, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\{[^{}]*\}/g, "${}");
  /**
   * 🔴 구두점으로 쪼개지 않는다. 한때 `[|&?:;,()]`로도 쪼갰더니 「{이름}의 다음 이야기,
   * 만들어 볼까요?」가 조각 셋이 되어 **등재해야 할 줄이 세 배로 불었다** — 목록이 길어지면
   * 사람이 이유를 안 적고 밀어 넣게 되고, 그 순간 이 게이트가 쓰레기통이 된다.
   */
  for (const chunk of bare.split(/\s{2,}/)) {
    const c = chunk.trim();
    if (KO.test(c) && c.length > 1) out.add(c);
  }
  return [...out];
}

export type Hit = { file: string; line: number; text: string };

/** 한 파일에서 «남은 한글». 테스트가 이 함수를 직접 부른다. */
export function scanSource(file: string, src: string): Hit[] {
  const out: Hit[] = [];
  const body = stripComments(src);
  /**
   * 🔴 **짝인 영어 상수가 같은 파일에 있으면 통과**(2026-09-02).
   *
   * 한글 상수가 자기 줄에 홀로 선언되고(`const RETRY_BUBBLE_TEXT = '앗! …'`) 영어 짝이
   * 아랫줄에 있는 꼴은 위 「한 줄에 두 말」 규칙으로는 못 본다. 줄 몇 개를 훑는 창을 두면
   * 우회로가 넓어지므로, **이름으로 짝을 확인한다** — `X`의 짝은 `X_EN`뿐이다.
   * 영어 문자열을 실제로 적지 않으면 만족시킬 수 없다.
   */
  /**
   * 🔴 **이름이 아니라 «내용»을 본다.** 처음엔 `const X_EN`이 **있기만** 하면 `X`를 면제했는데,
   *    `const BODY_EN = BODY;`(영어가 한 글자도 없는 껍데기)로도 통과했다 — 돌연변이로 확인.
   *    같은 방향의 실수를 다섯 번째로 한 자리다(전부 «놓치는» 쪽이었다).
   *    ⇒ 짝으로 인정하려면 그 `_EN` 선언이 **로마자를 담고 한글이 없어야** 한다.
   *      영어를 실제로 적지 않으면 만족시킬 수 없다.
   */
  const paired = new Set<string>();
  for (const m of body.matchAll(/\bconst\s+([A-Za-z0-9_]+)_EN\b[^=]*=\s*/g)) {
    const from = m.index! + m[0].length;
    // 선언의 값 부분 — 중괄호 표면 닫힐 때까지, 아니면 세미콜론까지.
    let val: string;
    if (body[from] === "{") {
      /* 🔴 **문자열 안의 중괄호를 세지 않는다.** 처음엔 문자 단위로 `{`/`}`를 그냥 셌는데,
         한글 문장에 `{`가 하나 섞이면 짝이 **파일 끝까지 번졌다**(검수 재현 2026-09-03).
         같은 방향(놓치는 쪽)의 여섯 번째 실수라, 리터럴을 먼저 지우고 센다. */
      let depth = 0, k = from, quote = "";
      for (; k < body.length; k++) {
        const c = body[k];
        if (quote) { if (c === "\\") k++; else if (c === quote) quote = ""; continue; }
        if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
        if (c === "{") depth++;
        else if (c === "}" && --depth === 0) break;
      }
      val = body.slice(from, k + 1);
    } else {
      val = body.slice(from, body.indexOf(";", from) + 1);
    }
    /* 🔴 **따옴표 안의 영어**여야 한다 — 식별자는 안 센다.
       `const BODY_EN = BODY;`·`const GREETING_EN = GREETING_KO;`가 「로마자가 있다」로
       통과했다(돌연변이 ①②). 값이 다른 이름을 가리키기만 하면 영어는 한 글자도 없다. */
    const hasEnglishText = /["'`][^"'`\n]*[A-Za-z]{3,}/.test(val);
    if (hasEnglishText && !KO.test(val)) paired.add(m[1]);
  }
  /** `X_KO`/`X_EN`도 같은 짝이다 — 한쪽만 접미사가 붙는 꼴(`BODY`/`BODY_EN`)과 함께 본다. */
  const declaresPaired = (line: string): boolean => {
    const m = line.match(/\bconst\s+([A-Za-z0-9_]+)\s*[:=]/);
    if (!m) return false;
    return paired.has(m[1]) || paired.has(m[1].replace(/_KO$/, ""));
  };
  /**
   * 🔴 **짝 상수가 «표»면 그 안쪽 줄도 짝이다**(2026-09-03 · 작가의 편지에서 나왔다).
   *
   * `const BODY = {…}` / `const BODY_EN = {…}`처럼 **여러 줄짜리 표**가 짝을 이루면,
   * 한국어 표 **안쪽 줄들**은 자기 줄에 영어가 없다. 위 한 줄 규칙으로는 못 보고, 그렇다고
   * 36줄을 래칫에 얹으면 「짝이 있는데도 빨간」 상태가 굳는다.
   * ⇒ `X`와 `X_EN`이 **둘 다 있을 때만** `X` 표의 여는 줄부터 닫는 줄까지를 면제한다.
   *   영어 표를 지우면 그 즉시 다시 빨개진다(돌연변이로 확인).
   */
  const pairedBlock = new Set<number>();
  {
    const lines = body.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const m = lines[i].match(/\bconst\s+([A-Za-z0-9_]+)[^=]*=\s*\{\s*$/);
      if (!m || !paired.has(m[1])) continue;
      /* 🔴 위와 같은 이유로 **리터럴을 걷어낸 뒤** 센다. 그리고 상한을 둔다 —
         짝이 안 닫히면 면제가 파일 끝까지 새는데, 그건 «게이트가 통째로 죽는» 모양이다.
         닫는 줄을 못 찾으면 **아무것도 면제하지 않는다**(안전한 쪽으로 실패한다). */
      /* ⚠️ **이스케이프 따옴표는 못 읽는다** — `"그는 \\"안녕\\"이라며 { 말했다"` 같은 줄에서는
         짝짓기가 어긋난다. 방향은 **안전한 쪽**이다(면제를 안 해서 과탐이 날 뿐, 놓치지 않는다).
         지금 SCOPE에 그런 줄은 0건이고, 고치려면 문자 단위 스캐너가 필요하다 — 그 복잡도가
         이 오탐보다 비싸다고 판단했다(검수 지적 2026-09-03). */
      const bare = (l: string) => l.replace(/"[^"\n]*"|'[^'\n]*'|`[^`\n]*`/g, "");
      let depth = 1;
      const block: number[] = [];
      let closed = false;
      for (let j = i + 1; j < lines.length; j++) {
        const l = bare(lines[j]);
        depth += (l.match(/\{/g) ?? []).length - (l.match(/\}/g) ?? []).length;
        block.push(j);
        if (depth <= 0) { closed = true; break; }
      }
      if (closed) for (const j of block) pairedBlock.add(j);
    }
  }
  body.split("\n").forEach((line, i) => {
    if (!KO.test(line)) return;
    if (LOG.test(line) || A11Y.test(line) || declaresPaired(line) || pairedBlock.has(i)) return;
    /**
     * 🔴 **명시적 표식(`lang === "en"` 등)만 줄 단위로 면제한다 — 그리고 그게 남는 위험이다.**
     *
     * 조각 단위로 옮기려다 중첩 삼항을 놓쳤다:
     *   `{lang === "en" ? (isHere ? "Just did it" : "Done") : (isHere ? "방금 했어요" : "했어요")}`
     * 한글 쪽 안쪽 삼항은 **두 가지가 다 한글**이라 짝이 안 잡히는데, 줄 전체로 보면
     * 멀쩡히 두 말을 갖췄다. 여기서 규칙을 또 비틀면 넷째 변종이 나온다.
     *
     * 그래서 갈랐다: **암묵적 모양**(그냥 삼항)은 조각 단위로 엄격히, **명시적 표식**
     * (작성자가 `lang`으로 갈랐다고 코드에 적은 것)은 줄 단위로 느슨히.
     * 남는 위험 = 표식이 있는 줄에 **무관한 한글**이 같이 있으면 그것도 면제된다.
     * 지금 SCOPE에 그런 줄은 없다(실측). ADR-0052 「감수하는 것」에 적었다.
     */
    if (BILINGUAL_MARKER.test(line)) return;
    const exempt = exemptFragments(line);
    for (const frag of fragmentsOf(line)) {
      if (ALLOWED.has(norm(frag))) continue;
      if (exempt.has(frag)) continue;
      out.push({ file, line: i + 1, text: frag });
    }
  });
  return out;
}

export function scanAll(): Hit[] {
  const out: Hit[] = [];
  for (const file of SCOPE) {
    if (!existsSync(file)) {
      throw new Error(`측정 대상이 사라졌다: ${file} — SCOPE를 고칠 것`);
    }
    out.push(...scanSource(file, readFileSync(file, "utf8")));
  }
  return out;
}

/**
 * **래칫 — 파일마다 «지금 남은 수». 늘면 실패한다.**
 *
 * 🔴 초록이 될 때까지 게이트를 안 걸면 **잊는다.** 그래서 빨간 채로 `verify`에 걸고,
 *    줄인 만큼 숫자를 내린다. 여기 **없는 파일은 0이어야 한다** — 새 화면이 SCOPE에
 *    들어오면 한글이 하나만 있어도 붉어지고, 사람이 그 수를 명시적으로 적어야 한다.
 *
 * 🔴 **왜 총합 하나가 아니라 파일별인가**(2026-09-02에 바꿨다). 총합이면 «범위를 넓혀서
 *    늘었다»와 «고치다 늘렸다»가 화면에서 같은 모양이라, 상한을 올리는 것이 언제나
 *    정당해 보인다 — 그 순간 래칫이 죽는다. 파일별이면 넓히는 것은 **줄이 늘어나는 일**,
 *    되돌아가는 것은 **숫자가 커지는 일**이라 diff에서 갈린다.
 *    (이 리포는 자기 자를 바꿔 통과할 뻔한 이력이 있다 — 미감 헌장 「법1」 2026-08.)
 *
 * ⚠️ 숫자는 **낮추기만 한다.** 0이 된 파일은 줄째 지운다.
 *
 * ✅ **2026-09-03: 이미 있던 파일은 전부 0이 됐다.** 그러니 **기존 항목의 숫자가 커지는 것**은
 *    언제나 회귀다 — 「지금은 어쩔 수 없다」로 올리지 말 것.
 *
 * ⚠️ **새로 SCOPE에 들어오는 파일의 최초값은 예외다**(검수 지적 2026-09-03 — 앞 문장이
 *    「줄이 하나라도 생기면 회귀」였는데 바로 아래 `authorLetter.ts`를 더해 자기모순이었다).
 *    범위를 넓히는 것과 되돌아가는 것은 다른 일이고, diff에서도 다르게 보인다:
 *    전자는 **줄이 늘고**, 후자는 **숫자가 커진다**. 다만 최초값도 «옮길 수 있는데 안 옮긴 것»이면
 *    안 된다 — **왜 못 옮기는지**를 적을 수 있을 때만 등재한다(예: 사람 승인이 필요한 저작).
 */
export const RATCHET: Record<string, number> = {};

/**
 * ✅ **2026-09-03: 비었다 — 아이가 읽는 화면에 남은 한글 0.**
 *
 * 마지막까지 남아 있던 것은 `authorLetter.ts` 40줄이었다. 「CEO 확정 원문 · 재저작 금지 ·
 * 수정은 재승인 필요」라 **내가 못 옮기는 자리**였고, 게이트를 초록으로 만들자고 영어판을
 * 지어내는 대신 여기 얹어 두고 5단계(편집장 승인)로 넘겼다.
 * **편집장이 영어판 39줄을 전수 승인하며 닫혔다**(ADR-0052 5-B · 「전부 좋습니다」).
 *
 * 🔴 이제 이 표에 줄이 생기면 회귀이거나, **못 옮기는 이유를 적을 수 있는 자리**뿐이다 —
 *    「지금은 어쩔 수 없다」는 이유가 아니다.
 */

/** 파일별 실측 — 래칫과 대조할 값. */
export function countByFile(hits: Hit[]): Record<string, number> {
  const out: Record<string, number> = {};
  for (const h of hits) out[h.file] = (out[h.file] ?? 0) + 1;
  return out;
}

/** 래칫과 실측의 차이. `over` = 늘었다(실패) · `under` = 줄었다(숫자를 내려라). */
export function ratchetDrift(hits: Hit[]) {
  const now = countByFile(hits);
  const over: Array<[string, number, number]> = [];
  const under: Array<[string, number, number]> = [];
  for (const file of new Set([...Object.keys(RATCHET), ...Object.keys(now)])) {
    const want = RATCHET[file] ?? 0;
    const got = now[file] ?? 0;
    if (got > want) over.push([file, want, got]);
    else if (got < want) under.push([file, want, got]);
  }
  return { now, over, under };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const hits = scanAll();
  const LIST = process.argv.includes("--list");
  const { over, under } = ratchetDrift(hits);
  console.log(`아이가 읽는 화면의 한글 — 대상 ${SCOPE.length}파일 · 남은 ${hits.length}개`);
  if (hits.length > 0) {
    let cur = "";
    for (const h of hits) {
      if (h.file !== cur) { cur = h.file; console.log(`\n  ${cur}  (래칫 ${RATCHET[cur] ?? 0})`); }
      console.log(`    ${String(h.line).padStart(5)} │ ${h.text.slice(0, 88)}`);
    }
  }
  if (over.length > 0) {
    console.error(`\n❌ 래칫을 넘긴 파일 ${over.length}개 — 되돌아갔다`);
    for (const [f, want, got] of over) console.error(`   ${f}  ${want} → ${got}`);
    console.error(
      `   아이가 읽는 것이면 문구 표(ko/en)로 옮기고, 부모가 읽는 것이면 이 스크립트의\n` +
      `   PARENT_COPY에 **이유와 함께** 등재한다. 이유를 못 적겠으면 아이가 읽는 것이다.\n` +
      `   🔴 래칫 숫자를 올려서 통과시키지 말 것.`,
    );
    process.exit(1);
  }
  if (under.length > 0) {
    console.error(`\n🟡 줄었다 — 래칫 숫자를 내릴 것 (안 내리면 되돌아가도 안 잡힌다)`);
    for (const [f, want, got] of under) {
      console.error(got === 0 ? `   ${f}  ${want} → 0 (줄째 지운다)` : `   ${f}  ${want} → ${got}`);
    }
    process.exit(LIST ? 0 : 1);
  }
  console.log(hits.length === 0
    ? "\n✅ 남은 한글 0 — 영어를 고른 아이는 영어만 본다"
    : "\n✅ 래칫과 실측이 같다 — 되돌아간 파일 없음");
  process.exit(0);
}
