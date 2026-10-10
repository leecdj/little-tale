import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { SceneInterstitial } from "@/components/SceneInterstitial";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { StoryFragments } from "@/components/ui/StoryFragments";
import { PieceTracker } from "@/components/ui/PieceTracker";
import { MomentReward } from "@/components/ui/MomentReward";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { Mascot } from "@/components/ui/Mascot";
import { BrandFace, BRAND_FACE_URL } from "@/components/ui/BrandFace";
import { AvatarPortrait, REVEAL_HINT_MS } from "@/components/ui/AvatarPortrait";
import { StudioChatLog } from "@/components/studio/StudioChatLog";
import { PortraitRevealOverlay } from "@/components/studio/PortraitRevealOverlay";
import { StagedPortrait } from "@/components/studio/StagedPortrait";
import { allSceneAssets, SCENE_THEMES, type SceneTheme } from "@/lib/sceneInventory";
import { DEFAULT_WASH } from "@/lib/sceneWash";
import type { BuiltInCharacter } from "@/lib/characterModels";
import { ChatBubble } from "@/components/ChatBubble";
import { ChoiceCards } from "@/components/ChoiceCards";
import { GameGlyph } from "@/components/GameGlyph";
import { GLYPH_NAMES } from "@/lib/gameGlyphs";
import { buildAppendixLeaves } from "@/components/appendix/appendixPages";
import { HiddenMilli } from "@/components/book/HiddenMilli";
import { hidingSpot, hidingPages } from "@/lib/hiddenMilli";
import { selectAppendixWords, appendixWordLanguage } from "@/lib/appendix/selectAppendixWords";
import { appendixBackgroundsFor, appendixThemes } from "@/lib/appendix/wordDictionary";
import { APPENDIX_SLOTS } from "@/lib/appendix/appendixJourney";
import { buildTalkLeaves } from "@/components/talk/talkPages";
import { MAGIC_TALK } from "@/content/talk/magic";
import { resetAppendixProgress } from "@/lib/appendix/appendixBus";
import { computeSquareFlipDims, computeMobileSpreadDims, DESKTOP_BOOK_SCALE, IMMERSIVE_CHROME } from "@/lib/flipbookDims";
import { DEV_POPUP_SAMPLE } from "@/lib/devPopupPreview";
import { CHARACTER_REVEAL_TEXT } from "@/lib/characterRevealCopy";
import { PageStrip } from "@/components/book/PageStrip";
import { PieceTheaterLoader, PieceGatherOverlay, MagicStageLoader } from "@/components/book/PieceTheaterLoader";
import { ImageGenLoader } from "@/components/ImageGenLoader";
import type { TheaterPiece } from "@/lib/pieceTheater";
import { STORYBOOK_PAGE_COUNT, FREE_PREVIEW_PAGES, APPENDIX_PAGE_COUNT, WORDPLAY_SLOTS_WITH_TALK } from "@/lib/storyConstants";
import { appendixEntryPage, FREE_APPENDIX_SLOT } from "@/lib/appendix/appendixAccess";
import { ImageSwapFlashHarness } from "./design/ImageSwapFlashHarness";

const SAMPLE = "루비가 반짝이는 숲으로 살금살금 들어갔어요. 무엇을 만나게 될까요?";

const FONT_CANDIDATES = [
  { name: "둥글·친근 (Jua + Gowun Dodum)", title: "'Jua', sans-serif", body: "'Gowun Dodum', sans-serif" },
  { name: "손글씨 (Gaegu)", title: "'Gaegu', cursive", body: "'Gaegu', cursive" },
  { name: "깔끔 (Noto Sans KR + Nanum Myeongjo)", title: "'Noto Sans KR', sans-serif", body: "'Nanum Myeongjo', serif" },
];

const SWATCHES = ["bg-primary", "bg-secondary", "bg-accent", "bg-lilac", "bg-mint", "bg-peach", "bg-sky", "bg-paper border", "bg-ink"];
const MOTIONS = ["animate-pop", "animate-bob", "animate-shim", "animate-twinkle", "animate-spin", "animate-flip"];

/* ── 페이지 스트립 하네스 ────────────────────────────────────
   실제 책 삽화는 세션마다 다른 Storage URL이라 갤러리에 못 박는다. 여기선 표지 에셋을
   대신 쓴다 — 확인하려는 건 그림 자체가 아니라 **"그려진 칸 / 빈 칸 / 잠긴 칸"의 대비**다. */
const STRIP_COVER = "/assets/covers/book-cover-1.webp";
/** 앞 `drawn`장만 그려진 20쪽 — 나머지는 imageUrl이 없어 "그리는 중" 빈 칸이 된다. */
const STRIP_PAGES = (drawn: number) =>
  Array.from({ length: 20 }, (_, i) => ({
    number: i + 1,
    imageUrl: i < drawn ? `/assets/covers/book-cover-${(i % 4) + 1}.webp` : undefined,
  }));

/** [S10] StudioChatLog 합성 상태 하네스 — 숨쉬기 상호 배타 실측용(진짜 컴포넌트 + 샘플 데이터).
 *  loading: 직전 AI 버블 히스토리 + 하단 인디케이터 공존(리뷰 반례 시나리오) → 숨쉬기 1개(인디케이터)여야 함.
 *  thinking: 인디케이터 없음(사고 시간) → 마지막 AI 버블 아바타 1개만. */
const IdleBreatheHarness = ({ isLoading }: { isLoading: boolean }) => {
  const endRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const character = {
    id: "custom",
    name: "루니",
    description: "",
    color: "",
    imageUrl: "/characters/author-face.webp",
  } as BuiltInCharacter;
  return (
    <div
      className="h-72 rounded-xl border border-border/60 flex flex-col overflow-hidden"
      data-breathe-harness={isLoading ? "loading" : "thinking"}
    >
      <StudioChatLog
        messages={[
          { id: "m1", text: "어떤 모험이 좋아?", isAI: true, sayBubbles: ["어떤 모험이 좋아?", "천천히 골라도 돼!"] },
          { id: "m2", text: "보물 찾기!", isAI: false },
          { id: "m3", text: "좋아, 어디로 갈까?", isAI: true, sayBubbles: ["좋아, 어디로 갈까?", "숲도 있고 바다도 있어!"] },
        ]}
        sayBubbles={[]}
        revealedBubbleCount={0}
        character={character}
        customCharacter={undefined}
        theme="adventure"
        isLoading={isLoading}
        messagesEndRef={endRef}
        containerRef={containerRef}
      />
    </div>
  );
};

/**
 * [미리보기 봉투] 하네스 — 앞뒤에 진짜 말풍선을 두고 그 사이에 오퍼를 넣는다.
 * 봉투만 따로 보면 늘 "달라 보인다" — 판정은 **말풍선과 나란히 놓았을 때** 성립한다.
 */
const ParcelHarness = ({ phase }: { phase: "generating" | "done" }) => {
  const endRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  return (
    <div
      className="h-[640px] rounded-xl border border-border/60 flex flex-col overflow-hidden"
      data-parcel-harness={phase}
    >
      <StudioChatLog
        messages={[
          { id: "m1", text: "다리가 흔들려! 어떻게 건널까?", isAI: true },
          { id: "m2", text: "기어서 건너!", isAI: false },
          {
            id: "reveal",
            text: phase === "done" ? "" : CHARACTER_REVEAL_TEXT,
            isAI: true,
            block: "character-reveal",
            revealPhase: phase,
            revealProgress: phase === "generating" ? 62 : 100,
            revealProgressLabel: phase === "generating" ? "주인공을 그리고 있어!" : undefined,
            portraitUrl: phase === "done" ? DEV_POPUP_SAMPLE.portraitUrl : undefined,
          },
        ]}
        sayBubbles={[]}
        revealedBubbleCount={0}
        character={{ id: "custom", name: "루니", description: "", color: "", imageUrl: "/characters/author-face.webp" } as BuiltInCharacter}
        customCharacter={undefined}
        theme="adventure"
        isLoading={false}
        messagesEndRef={endRef}
        containerRef={containerRef}
      />
    </div>
  );
};

/**
 * [무대 위의 주인공 · 1단] 배치 전수 대조 시트.
 *
 * 편집장 결정 D4-C: 무대별 표를 미리 쓰지 않고 **공통 기본값 하나로 시작해, 어긋나는 것만**
 * `heroPlacement.PLACEMENT_EXCEPTIONS`에 적는다. 그 «어긋남»은 코드로 못 찾는다 — 137장을
 * 한 화면에 깔고 눈으로 훑는 이 시트가 유일한 판정 수단이다.
 *
 * 보는 법: 발이 땅에 닿았나 · 머리가 잘렸나 · 배경의 주인공(동굴 입구·큰 나무)을 가렸나 ·
 * 어두운 무대에서 실루엣이 먹혔나. 걸리는 칸의 **키**를 적어 두면 그게 예외 표의 한 줄이 된다.
 */
const SAMPLE_PORTRAIT = "/assets/design/sample-portrait.jpg";

const Dial = ({ label, value, min, max, step, onChange, fmt }: {
  label: string; value: number; min: number; max: number; step: number;
  onChange: (v: number) => void; fmt?: (v: number) => string;
}) => (
  <label className="flex min-w-[9.5rem] flex-col gap-1 text-xs font-medium text-muted-foreground">
    <span className="flex justify-between gap-2">
      {label}
      <b className="font-mono text-foreground">{fmt ? fmt(value) : value}</b>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(Number(e.target.value))}
      className="accent-primary"
    />
  </label>
);

const StageContactSheet = () => {
  const [portrait, setPortrait] = useState(SAMPLE_PORTRAIT);
  const [draft, setDraft] = useState(SAMPLE_PORTRAIT);
  const [theme, setTheme] = useState<SceneTheme | "all">("adventure");
  const [wash, setWash] = useState(DEFAULT_WASH);
  const [copied, setCopied] = useState(false);
  const assets = allSceneAssets().filter((a) => theme === "all" || a.theme === theme);

  const snippet = [
    "export const DEFAULT_WASH: SceneWash = {",
    `  blurPx: ${wash.blurPx},`,
    `  saturate: ${wash.saturate},`,
    `  brightness: ${wash.brightness},`,
    "};",
  ].join("\n");

  return (
    <div className="space-y-3">
      <div className="space-y-3 rounded-xl border border-border/60 bg-muted/20 p-3">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            초상 원판 URL (순백 배경)
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => setPortrait(draft.trim() || SAMPLE_PORTRAIT)}
              className="w-[24rem] max-w-full rounded-lg border border-border bg-card px-2 py-1 text-sm"
              placeholder="Storage 공개 URL을 붙여 넣으면 그 아이로 봅니다"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
            테마
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as SceneTheme | "all")}
              className="rounded-lg border border-border bg-card px-2 py-1 text-sm"
            >
              <option value="all">전부 ({allSceneAssets().length}장)</option>
              {SCENE_THEMES.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </label>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-2 border-t border-border/50 pt-3">
          <Dial label="배경 흐림" value={wash.blurPx} min={0} max={16} step={0.5}
            onChange={(v) => setWash({ ...wash, blurPx: v })} fmt={(v) => `${v}px`} />
          <Dial label="배경 채도" value={wash.saturate} min={0} max={1.2} step={0.02}
            onChange={(v) => setWash({ ...wash, saturate: v })} />
          <Dial label="배경 밝기" value={wash.brightness} min={0.8} max={1.4} step={0.02}
            onChange={(v) => setWash({ ...wash, brightness: v })} />
          <button
            type="button"
            onClick={() => {
              setWash(DEFAULT_WASH);
              setCopied(false);
            }}
            className="h-8 self-end rounded-full border border-border px-3 text-xs font-semibold"
          >
            기본값으로
          </button>
        </div>

        <details className="border-t border-border/50 pt-2">
          <summary className="cursor-pointer text-xs font-semibold text-muted-foreground">
            지금 값을 코드로 ({copied ? "복사됨" : "펼치기"})
          </summary>
          <textarea
            readOnly
            value={snippet}
            onFocus={(e) => { e.currentTarget.select(); setCopied(true); }}
            className="mt-2 h-[9.5rem] w-full rounded-lg border border-border bg-card p-2 font-mono text-[11px] leading-relaxed"
          />
          <p className="mt-1 text-[11px] text-muted-foreground">
            마음에 드는 값이 나오면 이 상자를 눌러 전체 선택 → 복사해서 보내 주세요.
이 화면 {assets.length}장 · 캐릭터는 원판에 있던 자리·크기 그대로 선다(편집장 확정)
          </p>
        </details>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {assets.map((a) => (
          <figure key={a.key} className="space-y-1">
            <StagedPortrait
              portraitUrl={portrait}
              sceneSrc={a.src}
              wash={wash}
              alt={a.key}
            />
            <figcaption className="truncate text-[11px] text-muted-foreground" title={a.key}>
              {a.key}
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
};

/** [초상 탭-공개] 하네스 — 아바타에 어포던스(빛)가 뜨고 탭하면 열리는지 진짜 StudioChatLog로 검수.
 *
 *  🔴 **이 어포던스는 라이브 챗에서 은퇴했다**(ADR-0045 결정 2 — 초상은 편지가 자동으로 연다).
 *  하네스를 남기는 이유는 `AvatarPortrait.revealable`이 아직 살아 있는 **범용 능력**이기 때문이고
 *  (다른 자리에서 다시 쓸 수 있다), 여기 보이는 것은 **제품 화면이 아니다** — 미감 검수에서
 *  "챗이 이렇게 동작한다"로 읽지 말 것. 완전 제거는 BACKLOG 정리 항목. */
const PortraitRevealHarness = ({ loading = false }: { loading?: boolean }) => {
  const endRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  // 실앱과 같은 의미 — 한 번 열면 어포던스를 거둔다(다시 조르지 않는다)
  const [opened, setOpened] = useState(false);
  return (
    <div className="h-[430px] rounded-xl border border-border/60 flex flex-col overflow-hidden" data-portrait-harness>
      <StudioChatLog
        messages={[
          { id: "m1", text: "어떤 모험이 좋아?", isAI: false },
          { id: "m3", text: "좋아!", isAI: true, sayBubbles: ["첫번째 버블이야.", "두번째 버블이야.", "세번째 버블이야?"] },
        ]}
        sayBubbles={[]}
        revealedBubbleCount={0}
        character={{ id: "custom", name: "밀리", description: "", color: "", imageUrl: "/characters/author-face.webp" } as BuiltInCharacter}
        customCharacter={undefined}
        theme="adventure"
        isLoading={loading}
        portraitRevealable={!opened}
        onPortraitReveal={() => { setOpen(true); setOpened(true); }}
        messagesEndRef={endRef}
        containerRef={containerRef}
      />
      {/* 실제 공개 오버레이 — 하네스가 진짜 컴포넌트를 띄운다(목업 복제 금지 원칙) */}
      {open && (
        <PortraitRevealOverlay
          url="/characters/author-face.webp"
          name="밀리"
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
};


/**
 * [부록 QA 하네스] 테마·배경·분기를 골라 **실제 부록 네 장**을 그대로 렌더한다.
 *
 * 왜 여기인가: 부록은 책 맨 뒤에 있어서 실플레이로 도달하려면 책 한 권을 만들어야 한다.
 * 그 비용 때문에 지금까지 아티팩트 모형으로만 봤는데, 모형은 **소리·이미지 로딩·터치 판정**을
 * 검증하지 못한다. 여기서는 `buildAppendixLeaves`가 만든 **진짜 리프**를 그대로 놓는다 —
 * 앱과 같은 컴포넌트·같은 오디오 훅·같은 이미지 경로다.
 *
 * ⚠️ 플립북(react-pageflip)만 없다. 리프를 나란히 놓고 슬롯을 버튼으로 넘긴다 —
 *    페이지 넘김 자체는 본문 QA의 몫이고, 여기서 볼 것은 **한 장 안에서 벌어지는 일**이다.
 */
/**
 * 실제 책 페이지 치수 — **앱과 같은 함수로 유도한다**(숫자를 베끼지 않는다).
 *
 * 두 번 틀리기 쉬운 자리다:
 *  ① 페이지는 **정사각**이다(`computeSquareFlipDims`가 `pageW === pageH`를 낸다).
 *  ② 데스크탑은 그 값에 `DESKTOP_BOOK_SCALE`을 곱한 **실제 픽셀**이 리프 크기다
 *     (`PreviewStory.tsx:2374` → `width={bookWidth}`). CSS 변형이 아니라 진짜 크기라,
 *     데스크탑 상한은 480이 아니라 **576**이다. 480으로 보고 판정하면 없는 압박을 본다.
 */
const VIEWPORTS = [
  { label: "데스크탑 1440", vw: 1440, vh: 900, mobile: false, immersive: false },
  { label: "노트북 1180", vw: 1180, vh: 780, mobile: false, immersive: false },
  /**
   * 🔴 **아이패드 세로** — R8이 `TalkPage`에 만든 `roomy=false && !phone`(narrow-desk, ≈340-479px
   *    리프) 분기가 이 목록엔 없어서 한 번도 렌더되지 않았다(controller 지적 2026-10-01,
   *    fix round 2). 820×1180은 **합성 숫자가 아니라 실제 기기값**이다 — 현행 iPad(10세대)·
   *    iPad Air 11"의 세로 CSS px. `computeSquareFlipDims` × `DESKTOP_BOOK_SCALE`로 역산하면
   *    리프 385px(roomy=false·narrow=false — `isRoomyPage`는 480 미만, `narrow`는 340 미만만
   *    해당해 385는 둘 다 아니다) — R8 주석의 "~361px"는 구형 4:3 iPad(768×1024) 기준 숫자였고,
   *    지금은 쓰지 않는다. 데스크탑/노트북과 폰들 사이, **의도한 그 자리**에 끼워 넣는다.
   */
  { label: "아이패드 세로 820", vw: 820, vh: 1180, mobile: false, immersive: false },
  { label: "아이폰 390", vw: 390, vh: 844, mobile: true, immersive: false },
  /**
   * 🔴 **크게 보기**(읽기 몰입)를 치수로 세운다 [편집장 제약 2026-08-15].
   *    "모바일에서 그냥 스크롤 돼도 돼, 크게 보기 했을 때만 스크롤 없이 다 볼 수 있으면 돼."
   *    즉 넘침 0을 요구받는 화면은 세로 폰 평상시가 아니라 **여기**다. 요구가 걸린 치수를
   *    안 재고 있었으니 판정이 계속 어긋났다.
   */
  { label: "크게 보기 390", vw: 390, vh: 844, mobile: true, immersive: true },
  /**
   * 🔴 **짧은 창**(검수 경고 2026-08-16). `ActivityBoard`의 선반이 `basis`로 자리를 **요구**하게
   *    바뀌었는데, 과거에 "고정 높이 선반이 짧은 페이지에서 활동 칸을 41px 뚫었다"는 이력이 있다.
   *    그 시나리오를 재는 치수가 목록에 없어서 "이번엔 안 난다"가 **과거 기억에 기댄 주장**이었다.
   *    세로만 짧은 창을 세워 `shrink`가 실제로 양보하는지 매 회차 확인한다.
   */
  { label: "짧은 창 390×620", vw: 390, vh: 620, mobile: true, immersive: false },
  { label: "좁은 폰 320", vw: 320, vh: 568, mobile: true, immersive: false },
] as const;

/**
 * 그 뷰포트에서 리프 한 장이 실제로 갖는 **가로 × 세로**.
 *
 * 🔴 **모바일 리프는 정사각이 아니다**(2026-08-15 · 하네스 오계측 정정).
 *
 * 종전엔 `computeSquareFlipDims`로 한 변만 구해 액자를 **371×371 정사각**으로 그렸다.
 * 그런데 실물(`PreviewStory`)의 모바일 경로는 `computeMobileSpreadDims`를 쓰고 그 값은
 * **371×640**이다 — 액자가 실제보다 **269px 짧았다.** 그 상자에 재니 세로 폰이 늘 넘쳤고
 * (아이폰390 슬롯1 "넘침 109px"), 붕괴한 선반이 카드와 "겹쳐" 보였다. 둘 다 도구가 만든
 * 유령이다. 하네스가 실물보다 좁으면 QA는 **없는 압박**을 보고 판정한다 — 2026-08-04에
 * 반대 방향(늘어나는 상자)으로 한 번 겪은 사고를 이번엔 반대로 겪었다.
 *
 * 데스크탑은 종전 그대로 정사각이 맞다(`computeSquareFlipDims` × `DESKTOP_BOOK_SCALE`).
 */
function leafSizeFor(v: (typeof VIEWPORTS)[number]): { w: number; h: number } {
  if (!v.mobile) {
    const { pageW } = computeSquareFlipDims(v.vw, v.vh, v.mobile);
    const side = Math.round(pageW * DESKTOP_BOOK_SCALE);
    return { w: side, h: side };
  }
  /* 크게 보기 = 헤더 0 + 떠 있는 알약 + 조인 여백. 세 숫자는 `PreviewStory`가 넘기는 것과
     **같은 값**이어야 한다 — 여기서 베끼면 그쪽이 바뀔 때 하네스만 낡는다. */
  const { spreadW, spreadH } = computeMobileSpreadDims(v.vw, v.vh, v.immersive ? IMMERSIVE_CHROME : undefined);
  return { w: spreadW, h: spreadH };
}


/**
 * 이 프레임 안에서 **무엇이든 넘치면** px로 말한다.
 *
 * 왜 필요한가: 부록은 늘어나는 웹 페이지가 아니라 **고정된 종이 한 장**이다. 하네스가
 * 늘어나는 상자에 그리면 QA는 실제로 없는 공간을 보고 판정한다 — 2026-08-04에 그렇게 됐다
 * (오른쪽이 커지자 grid stretch가 왼쪽까지 128px 늘렸고, `object-cover` 삽화가 확대돼
 * "클릭하면 그림이 줌인된다"는 결함으로 보였다. 실제 책에선 안 나는 현상이다).
 *
 * 자식 전부를 훑는 이유: 넘침은 프레임이 아니라 **안쪽 스크롤러**에서 먼저 난다
 * (`SlotActivity`가 `overflow-y-auto`라 조용히 스크롤로 흡수해 버린다).
 */
function usePageOverflow(ref: RefObject<HTMLElement>) {
  const [over, setOver] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      let worst = 0;
      for (const n of [el, ...el.querySelectorAll<HTMLElement>("*")]) {
        /* sr-only(1px 클립) 같은 시각적 실체 없는 노드는 넘침의 증인이 아니다 —
           잠금 상태에서 "넘침 23px" 오탐을 만들었다(신선한 눈 QA 2026-08-07). */
        if (n.clientWidth <= 1 || n.clientHeight <= 1) continue;
        /* **흡수하는 상자만 잰다**(프레임 자신 + overflow가 visible이 아닌 상자) — 이 훅의 원래
           의도가 "넘침은 안쪽 스크롤러가 조용히 삼킨다"의 검출이다. overflow-visible 위에
           그려지는 돌출(레일 손가락 확장 ::after 등)은 페이지 넘침이 아닌데, 종전엔 그것까지
           세어 무대 리프 전체가 "넘침 4px"로 붉었다(오탐 실사고 2026-08-07). */
        if (n !== el && getComputedStyle(n).overflowY === "visible") continue;
        worst = Math.max(worst, n.scrollHeight - n.clientHeight);
      }
      setOver(worst);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const mo = new MutationObserver(measure);
    mo.observe(el, { childList: true, subtree: true, attributes: true });
    /* 신선한 로드 직후 폰트·이미지가 도착하기 전 값으로 "넘침 1px" 오탐(같은 QA) —
       이미지 load는 버블하지 않으므로 캡처로 받고, 폰트 준비 후 한 번 더 잰다. */
    el.addEventListener("load", measure, true);
    const fonts = (document as Document & { fonts?: { ready: Promise<unknown> } }).fonts;
    fonts?.ready.then(measure).catch(() => {});
    return () => { ro.disconnect(); mo.disconnect(); el.removeEventListener("load", measure, true); };
  }, [ref]);
  return over;
}

/**
 * 리프 하나를 **실제 리프 치수 그대로** 담는 액자. 늘어나지 않는다 — 그게 요점이다.
 *
 * 🔴 **정사각 강제를 걷었다**(2026-08-15). 종전 `size` 하나로 `width: size, height: size`를
 *    줬는데, 모바일 실물 리프는 371×640이라 액자가 **269px 짧았다.** 그 상자에서 잰 넘침·겹침은
 *    전부 도구가 만든 유령이었고(아이폰390 슬롯1 "넘침 109px"), 그 유령을 근거로 제품을
 *    고칠 뻔했다. 액자는 실물과 **같은 치수**여야 한다 — 크면 없는 공간을 보고, 작으면 없는
 *    압박을 본다. 2026-08-04에 큰 쪽으로 한 번, 오늘 작은 쪽으로 한 번 겪었다.
 */
const PageFrame = ({ w, h, label, children }: { w: number; h: number; label: string; children: ReactNode }) => {
  const ref = useRef<HTMLDivElement>(null);
  const over = usePageOverflow(ref);
  return (
    <div className="flex shrink-0 flex-col gap-1">
      <div className="flex items-center justify-between gap-3 text-[11px]">
        <span className="text-muted-foreground">{label}</span>
        <span data-testid="fit-badge" className={over > 0 ? "font-bold text-destructive" : "text-muted-foreground"}>
          {over > 0 ? `넘침 ${over}px` : `들어감 · ${w}\u00d7${h}`}
        </span>
      </div>
      <div
        ref={ref}
        data-testid="page-frame"
        style={{ width: w, height: h }}
        className={cn(
          "shrink-0 overflow-hidden rounded-2xl border-2 bg-card",
          over > 0 ? "border-destructive" : "border-border",
        )}
      >
        {children}
      </div>
    </div>
  );
};

const AppendixHarness = () => {
  const themes = appendixThemes();
  const [theme, setTheme] = useState(themes[0] ?? "nature");
  const backgrounds = appendixBackgroundsFor(theme);
  const [bg, setBg] = useState(backgrounds[0] ?? "");
  const [branch, setBranch] = useState(0);
  const [name, setName] = useState("지호");
  const [paid, setPaid] = useState(true);
  const [slot, setSlot] = useState(1);
  const [nonce, setNonce] = useState(0);
  /** 책 언어 — 영어 사전이 있는 테마(가족)에서만 실제로 영어 판이 선다. */
  const [lang, setLang] = useState<"ko" | "en">("ko");
  /** 뷰포트를 고르면 규격도 배치도 따라온다 — 데스크탑은 리프 2장, 모바일은 한 장에 둘 다. */
  const [vpIndex, setVpIndex] = useState(0);
  const viewport = VIEWPORTS[vpIndex];
  const leafSize = leafSizeFor(viewport);
  const pageSize = leafSize.w;
  const mobile = viewport.mobile;

  // 테마를 바꾸면 배경도 그 테마 것으로 — 안 맞는 조합이면 낱말이 0이 된다.
  const activeBg = backgrounds.includes(bg) ? bg : (backgrounds[0] ?? "");
  const wordSet = activeBg ? selectAppendixWords({ theme, background: activeBg, branch, language: lang }) : null;
  /** «고른 언어»가 아니라 «나온 언어» — 미저작 테마는 한국어로 떨어진다. */
  const wordLang = activeBg ? appendixWordLanguage({ theme, background: activeBg, branch, language: lang }) : "ko";

  const restart = () => { resetAppendixProgress(); setNonce((n) => n + 1); };

  const leaves = wordSet
    ? buildAppendixLeaves({
        wordSet, wordLanguage: wordLang, authorName: name, mobileSpread: mobile, pageSide: pageSize, hasPaid: paid,
        onPayClick: () => window.alert("[QA] 결제 시트 자리"),
        /*
          맞힌 순간 "내 책 N쪽"이 뜨는지 보려면 본문이 있어야 한다. 실제 산문은 Edge
          (`prompts/companionBookProse.ts`)에 있어 프런트 번들에 넣을 수 없다 —
          그래서 **가짜**를 넣되 문장 안에 `[QA 샘플]`을 박아 진짜로 오인할 수 없게 한다.
          여기서 볼 것은 문장 자체가 아니라 **어떻게 보이는지**(줄 수·넘침·쪽 배지)다.
        */
        storyPages: wordSet.all.map((w, i) => ({
          number: i + 3,
          content: `[QA 샘플] 그때 ${w.word} 소리가 들렸어요.`,
        })),
        onGoToPage: (p) => window.alert(`[QA] ${p}쪽으로 이동`),
        /* 실물(PreviewStory)과 같은 배선 — 없으면 완주 지도의 이동 버튼이 하네스에서만
           전부 비활성이라 "죽은 문"으로 오진된다(신선한 눈 QA 2026-08-07 실사고). */
        appendixEntry: appendixEntryPage(STORYBOOK_PAGE_COUNT),
        /* 슬롯 1 문장 듣기용 스코프 — 가짜 문장 10개가 QA 전용 폴더에만 합성되게 한다. */
        tts: { storyId: "design-qa", childName: name },
      })
    : [];
  // 데스크탑은 슬롯당 리프 2개(무대, 슬롯) — 그 쌍을 나란히 놓는다. 모바일은 1개다.
  const left = mobile ? leaves[slot - 1] : leaves[(slot - 1) * 2];
  const right = mobile ? undefined : leaves[(slot - 1) * 2 + 1];

  const pill = "rounded-full border px-3 py-1 text-xs transition-colors";
  const on = "bg-foreground text-background border-foreground";
  const off = "bg-background text-muted-foreground border-border";

  return (
    <section className="space-y-3">
      <h2 className="font-sans text-2xl">부록 {APPENDIX_PAGE_COUNT}장 — 실물 QA</h2>
      <p className="text-muted-foreground text-sm">
        실제 컴포넌트·오디오·그림 그대로다. 카드를 눌러 소리가 나는지, 조각이 붙는지, 잠긴 문이 어떻게 보이는지 확인한다.
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        {themes.map((t) => (
          <button key={t} type="button" className={`${pill} ${t === theme ? on : off}`}
            onClick={() => { setTheme(t); setBg(appendixBackgroundsFor(t)[0] ?? ""); restart(); }}>{t}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        {backgrounds.map((b) => (
          <button key={b} type="button" className={`${pill} ${b === activeBg ? on : off}`}
            onClick={() => { setBg(b); restart(); }}>{b}</button>
        ))}
        {[0, 1].map((br) => (
          <button key={br} type="button" className={`${pill} ${br === branch ? on : off}`}
            onClick={() => { setBranch(br); restart(); }}>분기 {br === 0 ? "A" : "B"}</button>
        ))}
        {/* 책 언어 — 영어 사전이 있는 테마에서만 실제로 영어 판이 선다(없으면 한국어로 떨어진다). */}
        {(["ko", "en"] as const).map((lg) => (
          <button key={lg} type="button" className={`${pill} ${lg === lang ? on : off}`}
            onClick={() => { setLang(lg); restart(); }}>{lg === "ko" ? "한국어" : (wordLang === "en" ? "English" : "English(미저작)")}</button>
        ))}
        <button type="button" className={`${pill} ${paid ? on : off}`} onClick={() => setPaid((p) => !p)}>
          {paid ? "구매함" : "무료"}
        </button>
        <Input value={name} onChange={(e) => setName(e.target.value)} className="h-8 w-24 text-xs" />
        <Button size="sm" variant="outline" onClick={restart}>처음부터</Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {APPENDIX_SLOTS.map((s) => (
          <button key={s.index} type="button" className={`${pill} ${s.index === slot ? on : off}`}
            onClick={() => setSlot(s.index)}>{s.index}. {s.title}</button>
        ))}
      </div>

      {/* 규격 — 손으로 고른 숫자가 아니라 `computeSquareFlipDims`가 그 뷰포트에 실제로 주는 값이다. */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <span className="text-xs text-muted-foreground">뷰포트</span>
        {VIEWPORTS.map((v, i) => (
          <button key={v.label} type="button" className={`${pill} ${i === vpIndex ? on : off}`}
            onClick={() => setVpIndex(i)}>
            {v.label} · {leafSizeFor(v).w}\u00d7{leafSizeFor(v).h}{v.mobile ? " · 1장" : " · 2장"}
          </button>
        ))}
      </div>

      {!wordSet ? (
        <p className="rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm">
          이 조합에 낱말이 없다 — 사전 키를 확인할 것.
        </p>
      ) : (
        /*
          ⚠️ **액자를 절대 늘리지 않는다.** 이전엔 `grid md:grid-cols-2` + `min-h-[30rem]`이었는데,
             grid가 두 칸 높이를 맞추는 바람에 오른쪽이 자라면 왼쪽도 같이 자랐다(실측 +128px).
             실제 책은 정사각 고정이라 그런 일이 없다 — 하네스만의 거짓말이었다.
          max-w-3xl을 벗어나 화면 폭을 쓴다: 480 두 장 = 968px라 3xl(768px) 안에선 못 본다.
        */
        <div key={`${theme}/${activeBg}/${branch}/${nonce}/${pageSize}/${mobile}`}
          className="relative left-1/2 w-screen -translate-x-1/2 px-5">
          <div className="mx-auto flex w-fit max-w-full items-start gap-3 overflow-x-auto pb-2">
            <PageFrame w={leafSize.w} h={leafSize.h} label={mobile ? "모바일 — 한 장에 둘 다" : "왼쪽 — 무대"}>{left}</PageFrame>
            {right ? <PageFrame w={leafSize.w} h={leafSize.h} label="오른쪽 — 슬롯">{right}</PageFrame> : null}
          </div>
        </div>
      )}
    </section>
  );
};

/**
 * [토론 QA 하네스] 「속마음 질문 2장」을 **실제 `buildTalkLeaves`**로 그대로 렌더한다.
 *
 * 하네스는 **편집장 승인 기준형 한 권**(마법 s0A — `MAGIC_TALK[0]`, 「마법 숲」·분기 A =
 * 목업 v3.3의 자)에 못박아 둔다 — 넘침·치수 판정의 앵커가 권마다 흔들리면 「전/후」를 못
 * 잰다. 그래서 부록처럼 테마·배경·분기를 고르지 않고, 대신 **문항**(속마음 질문 1·소원 /
 * 2·내 마음)과 **뷰포트**(부록과 같은 알약·같은 `leafSizeFor`)를 고른다.
 *
 * 도움말 펼침·칩 고르기는 하네스가 흉내 내지 않는다 — `TalkPage` 안의 진짜 토글 버튼과
 * 칩을 그대로 클릭한다(`scripts/talk_sheet.mjs`도 같은 경로로 간다). props로 상태를 밀어
 * 넣으면 하네스가 못 보는 상태를 "본 척"하게 된다 — 아이가 못 가는 상태를 하네스만 간다.
 *
 * 왼쪽(데스크 변형)은 그 책의 실제 쪽 삽화 — magic-s0A 샘플북에서 `scene.page`와 같은 번호.
 */
const TALK_ITEM_LABELS = ["토론 1 · 소원", "토론 2 · 내 마음"] as const;
/** 토론이 인용하는 쪽의 실제 삽화 — magic-s0A 샘플(scene.page 1·7과 같은 번호). */
const TALK_SAMPLE_PAGES = [
  { number: 1, imageUrl: "/assets/sample-books/magic-s0A/p01.webp" },
  { number: 7, imageUrl: "/assets/sample-books/magic-s0A/p07.webp" },
];

const TalkHarness = () => {
  const book = MAGIC_TALK[0];
  const [itemIndex, setItemIndex] = useState(0);
  const [name, setName] = useState("토리");
  const [vpIndex, setVpIndex] = useState(0);
  const [nonce, setNonce] = useState(0);
  /**
   * 「뒤장 4장 한 줄로」 — 속마음 질문 2장 **다음에** 낱말놀이 2장을 이어 놓는다(§13.1 순서).
   *
   * 🔴 이것이 §13.3「하나의 시스템」의 **유일한 판정 자리**다. 통일된 것은 지면 하나가 아니라
   *    네 장을 지나는 **기호**(조각색 점 + 「N / 4」, 하단 가운데)라서, 한 장만 보면 1/4이 맞게
   *    세어졌는지도 두 절의 기호가 같은 물건인지도 보이지 않는다. 그래서 라이브 ON 인자
   *    (`slotCount: 2` · 낱말놀이 `backOffset: 2`)를 그대로 써서 1/4→2/4→3/4→4/4를 한 줄에 놓는다.
   * ⚠️ 분리안 알약(옛 §13.2)의 「옆에 놓기」와 다른 물건이다 — 안이 둘 없고 고를 것도 없다.
   *    낱말놀이 렌더도 라이브와 **같은 `buildAppendixLeaves`** 그대로다(여기서 바꾸는 것 0).
   */
  const [backRow, setBackRow] = useState(false);
  const viewport = VIEWPORTS[vpIndex];
  const leafSize = leafSizeFor(viewport);
  const mobile = viewport.mobile;

  const leaves = buildTalkLeaves({
    book,
    heroName: name,
    mobileSpread: mobile,
    pageSide: leafSize.w,
    pages: TALK_SAMPLE_PAGES,
    tts: { storyId: "design-qa-talk", childName: name },
    /* 실물(PreviewStory)과 같은 쌍 — §13.1로 순서가 뒤집혀 속마음 질문이 뒤장 **1·2번째**다
       (앞에 선 뒤장 장수 0). 낱말놀이가 3·4로 그 뒤를 잇는다. 분모는 여전히 뒤장 4장. */
    backOffset: 0,
    backTotal: WORDPLAY_SLOTS_WITH_TALK + book.items.length,
  });
  // 데스크탑은 문항당 리프 2개(삽화 + 토론) — 그 쌍을 나란히. 모바일은 문항당 1개.
  const left = mobile ? leaves[itemIndex] : leaves[itemIndex * 2];
  const right = mobile ? undefined : leaves[itemIndex * 2 + 1];

  /**
   * 뒤장 3·4장(낱말놀이) — **같은 권**의 낱말이다(`book.theme`/`background`/`branch`). 테마를
   * 따로 고르지 않는 이유: 기호가 이어지는지는 아이가 **실제로 연달아 넘기는 네 장**에서만 보인다.
   * 🔴 낱말놀이 쪽을 **한 글자도 안 바꾼다** — 라이브와 같은 `buildAppendixLeaves`에 라이브 ON
   *    인자(`slotCount: 2` · `backOffset: 2` · `backTotal: 4`)를 넘겨 3/4·4/4를 그린다.
   */
  const backWordSet = backRow
    ? selectAppendixWords({ theme: book.theme, background: book.background, branch: book.branch === "A" ? 0 : 1, language: "ko" })
    : null;
  const backWordplayLeaves = backWordSet
    ? buildAppendixLeaves({
        wordSet: backWordSet, wordLanguage: "ko", authorName: name, mobileSpread: mobile,
        pageSide: leafSize.w, hasPaid: true, slotCount: WORDPLAY_SLOTS_WITH_TALK,
        /* 결제 뒤라 잠금이 없다(ADR-0049) — 이 콜백은 호출되지 않는다. 필수 인자라 자리만 채운다. */
        onPayClick: () => window.alert("[QA] 뒤장 줄 — 잠금 없음"),
        appendixEntry: appendixEntryPage(STORYBOOK_PAGE_COUNT) + book.items.length,
        tts: { storyId: "design-qa-talk-apx", childName: name },
        /* §13.3 — 쪽 마크를 뒤장 통산으로. 속마음 질문 2장이 앞에 섰으므로 3/4·4/4다. */
        backOffset: book.items.length,
        backTotal: WORDPLAY_SLOTS_WITH_TALK + book.items.length,
      })
    : [];

  const pill = "rounded-full border px-3 py-1 text-xs transition-colors";
  const on = "bg-foreground text-background border-foreground";
  const off = "bg-background text-muted-foreground border-border";

  return (
    /* `data-testid="talk-harness"` — 이 절의 뷰포트 알약은 부록 절(AppendixHarness)과 **같은
       라벨**("데스크탑 1440" 등, `leafSizeFor` 재사용이 계약이라 문구도 재사용한다)을 쓴다.
       텍스트로 버튼을 찾는 하네스 스크립트(`talk_sheet.mjs`)가 스코프 없이 전역으로 찾으면
       DOM에서 먼저 나오는 부록 절 알약을 집어 부록의 뷰포트만 바뀌고 이 절은 그대로 있는
       사고가 난다(실측: 리프폭이 "좁은 폰 320"을 눌러도 계속 576이었다) — 그래서 식별자를 둔다. */
    <section data-testid="talk-harness" className="space-y-3">
      <h2 className="font-sans text-2xl">속마음 질문 2장 — 실물 QA</h2>
      <p className="text-muted-foreground text-sm">
        실제 컴포넌트·오디오·그림 그대로다(마법 s0A 1권). 도움말을 펼치고 칩을 눌러 — 아이가 가는 경로 그대로 확인한다.
      </p>

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        {TALK_ITEM_LABELS.map((label, i) => (
          <button key={label} type="button" className={`${pill} ${i === itemIndex ? on : off}`}
            onClick={() => { setItemIndex(i); setNonce((n) => n + 1); }}>{label}</button>
        ))}
        <Input value={name} onChange={(e) => setName(e.target.value)} className="h-8 w-24 text-xs" />
        <Button size="sm" variant="outline" onClick={() => setNonce((n) => n + 1)}>처음부터</Button>
        {/* §13.3 판정용 — 네 장을 한 줄에 놓는다(위 `backRow` 주석). 기본은 꺼짐: 폭이 넓어서
            평소 QA(문항 하나 자세히 보기)에 방해가 된다. */}
        <button type="button" className={`${pill} ${backRow ? on : off}`}
          onClick={() => setBackRow((v) => !v)}>뒤장 4장 한 줄로</button>
      </div>

      {/* 규격 — 부록과 **같은 뷰포트 알약·같은 함수**(leafSizeFor). 숫자를 따로 손으로 안 짠다. */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3">
        <span className="text-xs text-muted-foreground">뷰포트</span>
        {VIEWPORTS.map((v, i) => (
          <button key={v.label} type="button" className={`${pill} ${i === vpIndex ? on : off}`}
            onClick={() => setVpIndex(i)}>
            {v.label} · {leafSizeFor(v).w}×{leafSizeFor(v).h}{v.mobile ? " · 1장" : " · 2장"}
          </button>
        ))}
      </div>

      {/* ⚠️ 액자는 절대 늘리지 않는다(부록 하네스와 같은 이유 — 위 주석 참고). key가 바뀌면
          TalkPage가 완전히 새로 마운트돼 열림·칩 선택이 접힘으로 돌아간다(진짜 다시 읽는 것과 같다).
          `data-testid="talk-harness-frames"` — `PageFrame`을 부록 하네스와 공유하므로
          `[data-testid="page-frame"]`이 전역 쿼리에선 두 절 것이 섞인다(talk_sheet.mjs가 실제로
          그렇게 걸려 캡처 1장이 두 하네스를 통째로 담았다). 시트 스크립트는 이 래퍼 **안쪽**만 본다. */}
      <div key={`${itemIndex}/${vpIndex}/${nonce}/${name}`}
        data-testid="talk-harness-frames"
        className="relative left-1/2 w-screen -translate-x-1/2 px-5">
        <div className="mx-auto flex w-fit max-w-full items-start gap-3 overflow-x-auto pb-2">
          <PageFrame w={leafSize.w} h={leafSize.h} label={mobile ? "모바일 — 그림 띠 + 토론" : "왼쪽 — 그 쪽 삽화"}>{left}</PageFrame>
          {right ? <PageFrame w={leafSize.w} h={leafSize.h} label="오른쪽 — 토론">{right}</PageFrame> : null}
        </div>
      </div>

      {/* 🔴 **뒤장 4장 한 줄** — 1/4 → 2/4 → 3/4 → 4/4가 **같은 기호**로 이어지는지 보는 자리다
             (§13.3). `data-testid`를 따로 둔다: `talk_sheet.mjs`의 넘침 계측은 위
             `talk-harness-frames` **안쪽만** 보므로 이 줄이 끼어들어 클립이 벌어질 수 없다.
          ⚠️ 폭이 넓다(데스크탑 4리프 ≈ 2.4k px) — `max-w-full`을 걸지 않아야 캡처가 통째로 담긴다.
             리프 치수는 창이 아니라 **뷰포트 알약**이 정하므로 창을 넓혀 찍으면 된다. */}
      {backRow && (
        <div key={`back/${vpIndex}/${nonce}/${name}`}
          data-testid="talk-backmatter-row"
          className="relative left-1/2 w-screen -translate-x-1/2 px-5">
          <div className="flex w-fit items-start gap-3 pb-2">
            {/* 속마음 질문 2장 — 데스크탑은 지면(오른쪽 리프)만 놓는다. 삽화 리프까지 넣으면
                한 줄이 6리프가 되어 기호 네 개가 한 화면에 안 들어온다. */}
            {(mobile ? [leaves[0], leaves[1]] : [leaves[1], leaves[3]]).map((leaf, i) => (
              <PageFrame key={`t${i}`} w={leafSize.w} h={leafSize.h} label={`뒤장 ${i + 1} — ${TALK_ITEM_LABELS[i]}`}>{leaf}</PageFrame>
            ))}
            {/* 낱말놀이 2장 — 데스크탑은 리프가 (무대, 슬롯) 쌍이라 슬롯 쪽(홀수)만 놓는다. */}
            {(mobile ? [backWordplayLeaves[0], backWordplayLeaves[1]] : [backWordplayLeaves[1], backWordplayLeaves[3]]).map((leaf, i) => (
              leaf ? <PageFrame key={`w${i}`} w={leafSize.w} h={leafSize.h} label={`뒤장 ${i + 3} — 낱말놀이 ${i + 1}`}>{leaf}</PageFrame> : null
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

/* ── 조각 극장 하네스 ────────────────────────────────────
   대기(PieceTheaterLoader)와 도착(PieceGatherOverlay)을 실앱과 같은 정사각 페이지 안에서 본다.
   조각 5장 = 실앱의 "Q6~Q10 마지막 5장"을 흉내낸 실제 카드 에셋 id. */
const THEATER_SAMPLE: TheaterPiece[] = [
  { id: "adventure.advance.2", label: "숲길로 더 깊이 들어가기" },
  { id: "adventure.celebrate.0", label: "친구와 손뼉 마주치기" },
  { id: "adventure.advance.0", label: "지도를 펼쳐 보기" },
  { id: "adventure.celebrate.2", label: "노래를 부르며 걷기" },
  { id: "adventure.advance.3", label: "반짝이는 돌 줍기" },
];

/**
 * [숨은 밀리 QA 하네스] 삽화 위의 밀리와 **안내 문구**를 실제 컴포넌트로 띄운다.
 *
 * 왜 여기인가: 숨은 밀리는 `PreviewStory`·`SharedStory`에만 있어 **결제한 책 한 권**이
 * 있어야 보인다. 그래서 편집장이 「동화책에서 밀리를 찾아라가 잘 안 보인다」(2026-10-07)고
 * 했을 때 **그 화면을 띄울 자리가 없었다** — 부록·속마음 질문이 같은 이유로 여기 있는 것과
 * 같은 사정이다. 배경 밝기를 갈아 가며 문구가 읽히는지 보는 것이 이 블록의 일이다.
 */
const HiddenMilliHarness = () => {
  const [found, setFound] = useState(false);
  const [bg, setBg] = useState(0);
  /* 밝은 배경일수록 흰 글자가 묻힌다 — 그게 「안 보인다」의 조건이었다. */
  const BGS = [
    { label: "밝은 낙엽", css: "linear-gradient(140deg,#ffe9b8,#ffd089)" },
    { label: "풀밭", css: "linear-gradient(140deg,#cfe8a8,#9fd27a)" },
    { label: "밤하늘", css: "linear-gradient(140deg,#2b3566,#121a3d)" },
    { label: "흰 눈", css: "linear-gradient(140deg,#ffffff,#eef3fb)" },
  ];
  /* 🔴 자리는 **실제 규칙이 내는 것**을 쓴다 — 손으로 지어내면 하네스만 다른 조건이 된다.
     (실패하면 그 자체가 신호다: 규칙이 그 쪽에 밀리를 안 두는 것이다.) */
  const spot = hidingSpot("디자인 하네스", hidingPages("디자인 하네스", 10)[0], 10);
  return (
    <section className="space-y-3">
      <h2 className="font-sans text-2xl">숨은 밀리 — 실물 QA</h2>
      <p className="text-sm text-muted-foreground">
        실제 컴포넌트다. 배경을 갈아 가며 <strong>안내 문구가 읽히는지</strong>와 밀리를 눌렀을 때
        반응을 본다. (편집장 2026-10-07 「잘 안 보인다 — 글자가 애니메이션으로 빛나게 더 크게, 로고는 왼쪽」)
      </p>
      <div className="flex flex-wrap gap-2">
        {BGS.map((b, i) => (
          <Button key={b.label} size="sm" variant={i === bg ? "default" : "outline"} onClick={() => setBg(i)}>
            {b.label}
          </Button>
        ))}
        <Button size="sm" variant="outline" onClick={() => setFound(false)}>다시 숨기기</Button>
      </div>
      <div
        data-testid="hidden-milli-harness"
        className="relative mx-auto aspect-square w-full max-w-[480px] overflow-hidden rounded-2xl border border-border"
        style={{ background: BGS[bg].css }}
      >
        {spot && <HiddenMilli spot={spot} found={found} onFound={() => setFound(true)} language="ko" />}
      </div>
    </section>
  );
};

const TheaterHarness = () => {
  const [count, setCount] = useState(5);
  const [arrivedKey, setArrivedKey] = useState(0); // >0이면 도착 오버레이 1회 재생
  const pieces = THEATER_SAMPLE.slice(0, count);
  return (
    <section className="space-y-3">
      <h2 className="font-sans text-2xl">조각 극장 — 삽화 대기 자리표시</h2>
      <p className="text-muted-foreground text-sm">
        실앱에선 무료 1~3쪽 lazy 생성·결제 후 나머지 굽는 동안에만 뜬다. 조각 0장 경로(공유 뷰어·DB 재열람)는 오른쪽 폴백.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        {[5, 3, 1].map((n) => (
          <Button key={n} size="sm" variant={count === n ? "hero" : "outline"} onClick={() => setCount(n)}>
            조각 {n}장
          </Button>
        ))}
        <Button size="sm" variant="outline" onClick={() => setArrivedKey((k) => k + 1)}>
          삽화 도착 연출 ▶
        </Button>
      </div>
      <div className="flex flex-wrap items-start gap-3">
        <div className="relative aspect-square w-[22rem] max-w-full overflow-hidden rounded-xl border border-border/60 bg-card">
          <PieceTheaterLoader pieces={pieces} theme="adventure" />
          {arrivedKey > 0 && (
            <div key={arrivedKey} className="absolute inset-0">
              <PieceGatherOverlay pieces={pieces} theme="adventure" />
            </div>
          )}
        </div>
        <div data-magic-stage className="relative aspect-square w-[22rem] max-w-full overflow-hidden rounded-xl border border-border/60 bg-card">
          <MagicStageLoader />
        </div>
        <div className="relative aspect-square w-[16rem] max-w-full overflow-hidden rounded-xl border border-border/60 bg-card">
          <ImageGenLoader />
        </div>
      </div>
    </section>
  );
};

const DesignPreview = () => {
  const [showFinale, setShowFinale] = useState(false);
  // [초상 탭-공개] 도착 후광 재생용 — key를 올려 리마운트하면 REVEAL_HINT_MS 타이머가 되감긴다.
  const [revealDemoKey, setRevealDemoKey] = useState(0);
  // [보상 순간 B 프로토] 조각 트래커(하단 중앙) + 중앙 순간 팡. done=채워진 조각, moment=재생 중 장면.
  // ?pieces=N (0~4)로 초기 채움 상태 지정 — 정적 캡처용(escalation 확인). 없으면 0.
  const initPieces = (() => {
    const n = Number(new URLSearchParams(window.location.search).get("pieces"));
    return Number.isFinite(n) ? Math.min(5, Math.max(0, n)) : 0;
  })();
  const [rewardDone, setRewardDone] = useState(initPieces);
  const [rewardMoment, setRewardMoment] = useState<number | null>(null);
  useEffect(() => {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href =
      "https://fonts.googleapis.com/css2?family=Gaegu:wght@400;700&family=Noto+Sans+KR:wght@400;700&family=Nanum+Myeongjo:wght@400;700&display=swap";
    document.head.appendChild(link);
    return () => { document.head.removeChild(link); };
  }, []);

  // [진단] 삽화 src 교체 흰 프레임 — 계측 전용 화면. 이 페이지의 다른 하네스들은 무한 CSS
  // 애니를 돌려서(twinkle·bob 등) 같은 문서에 두면 rAF 샘플이 흔들린다. `?flash=raw|decoded`로
  // **한 번에 하나만** 띄우고 자동 실행한다.
  const flashMode = new URLSearchParams(window.location.search).get("flash");
  if (flashMode === "raw" || flashMode === "decoded") {
    return (
      <div className="min-h-screen bg-background p-5 space-y-4 max-w-3xl mx-auto">
        <h1 className="font-sans text-2xl text-primary">삽화 src 교체 — 빈 프레임 계측 ({flashMode})</h1>
        <ImageSwapFlashHarness mode={flashMode} autoStart />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background p-5 sm:p-8 space-y-10 max-w-3xl mx-auto">
      <header className="space-y-1">
        <h1 className="font-sans text-3xl text-primary">/_design 프리뷰</h1>
        <p className="text-muted-foreground text-sm">파운데이션 검증용 임시 페이지 (DESIGN.md 대조)</p>
      </header>

      <AppendixHarness />

      <TalkHarness />

      {/* [조각 극장] 이미지 대기 자리표시 — 실앱에선 챗 완주 + 삽화 생성 중에만 잠깐 뜨는
          자리라 검수가 사실상 불가능했다. 진짜 컴포넌트를 진짜 책 페이지 비율(정사각)에 넣는다.
          도착 연출(PieceGatherOverlay)은 justArrived 700ms 창에서만 살아 있으므로 버튼으로 되감는다. */}
      <HiddenMilliHarness />
      <TheaterHarness />

      {/* [보상 순간 B 프로토] 조각 성장 + 중앙 순간 — 실제 앱 엔진(motion·토큰)으로 렌더 */}
      <section className="mx-auto max-w-3xl space-y-3">
        <h2 className="font-sans text-2xl">보상 순간 B — 조각 성장 + 중앙 팡 (프로토)</h2>
        <p className="text-muted-foreground text-sm">
          「장면 완성」을 눌러 조각이 중앙에서 팡 → 하단 트래커로 꽂히는 걸 실렌더로 확인. 채울수록 색·크기·연결·발광 escalation.
        </p>
        <div className="flex items-center gap-3">
          <Button
            variant="hero"
            disabled={rewardMoment !== null || rewardDone >= 5}
            onClick={() => setRewardMoment(rewardDone + 1)}
          >
            {rewardDone >= 4 ? "Q10 마지막 조각 →" : "장면 완성 →"} (조각 {rewardDone}/5)
          </Button>
          <Button variant="outline" onClick={() => { setRewardDone(0); setRewardMoment(null); setShowFinale(false); }}>
            처음부터
          </Button>
        </div>
        {/* 가짜 무대 — 실제 StoryStudio 레이아웃 근사(채팅 + 마스코트 + 하단 트래커 + 선택카드) */}
        <div
          className="relative mx-auto h-[520px] w-[300px] overflow-hidden rounded-[30px] border-8 border-ink"
          style={{ background: "linear-gradient(180deg, hsl(32 78% 91%), hsl(10 66% 86%))" }}
        >
          <div className="flex h-full flex-col">
            <div className="flex-1 space-y-2 p-3">
              <ChatBubble isAI message="다음엔 어디로 가볼까?" />
              <ChatBubble message="숲으로!" characterName="지우" authorFaceUrl={BRAND_FACE_URL} />
              <ChatBubble isAI message="좋아, 숲으로 살금살금 들어가자…" />
            </div>
            {/* 마스코트(리액션 앵커 위치) */}
            <div className="pointer-events-none mx-auto mb-1 grid h-11 w-11 place-items-center rounded-full bg-card text-2xl shadow-lg">🦊</div>
            {/* 조각 트래커 — 하단 중앙, 선택카드 위 */}
            <PieceTracker completed={rewardDone} className="mb-1" />
            <div className="grid grid-cols-2 gap-2 border-t border-border/60 bg-card/95 p-3">
              <div className="flex h-11 items-end rounded-xl border-2 border-sky bg-sky/20 p-2 text-xs font-bold">시냇가로</div>
              <div className="flex h-11 items-end rounded-xl border-2 border-peach bg-peach/20 p-2 text-xs font-bold">언덕으로</div>
            </div>
          </div>
          {/* 중앙 순간 팡 — 재생 중일 때만. 착지 시 트래커 채우고 종료. (fixed라 이 무대 밖 기준이지만 프로토 확인용) */}
          {rewardMoment !== null && (
            <MomentReward
              sceneIndex={rewardMoment}
              onLanded={() => {
                const filled = rewardMoment;
                setRewardDone(filled);
                setRewardMoment(null);
                // 5번째 조각(Q10)이 꽂히면 → 조각 수렴 → 책 탄생(SceneInterstitial)
                if (filled >= 5) setTimeout(() => setShowFinale(true), 700);
              }}
            />
          )}
        </div>
        <p className="text-muted-foreground text-xs">※ 중앙 팡은 fixed 오버레이라 이 데모 프레임 밖에도 걸쳐 보일 수 있음(실앱은 전체화면 기준). 트래커·색·연결·발광 escalation을 봐줘.</p>
      </section>

      {/* [Q10 탄생 책 검증] 인터스티셜 — 완성 표지(state4) + 하드커버 틀로 태어나는지 */}
      <section className="mx-auto max-w-3xl space-y-2">
        <h2 className="font-sans text-2xl">Q10 탄생 책 (SceneInterstitial scene5)</h2>
        <p className="text-muted-foreground text-sm">완성 표지(book-cover-4)가 하드커버 틀 안에서 태어나는지 확인. 탭하면 닫힘.</p>
        <Button variant="hero" onClick={() => setShowFinale(true)}>피날레 재생 ▶</Button>
        {showFinale && (
          <SceneInterstitial theme="adventure" sceneIndex={5} durationMs={99999} onDone={() => setShowFinale(false)} />
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-sans text-2xl">폰트 후보 (한글 실렌더 비교)</h2>
        {FONT_CANDIDATES.map((f) => (
          <Card key={f.name}><CardContent className="pt-5 space-y-2">
            <p className="text-xs text-muted-foreground">{f.name}</p>
            <p style={{ fontFamily: f.title }} className="text-2xl">별이의 마법 동화책 ✨ Little Tale</p>
            <p style={{ fontFamily: f.body }} className="text-lg leading-relaxed">{SAMPLE}</p>
          </CardContent></Card>
        ))}
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">색 토큰</h2>
        <div className="flex flex-wrap gap-2">
          {SWATCHES.map((c) => (
            <div key={c} className="text-center">
              <div className={`h-14 w-14 rounded-xl ${c}`} />
              <span className="text-[10px] text-muted-foreground">{c.replace("bg-", "")}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">모션</h2>
        <div className="flex flex-wrap gap-6">
          {MOTIONS.map((m) => (
            <div key={m} className="text-center space-y-1" style={{ perspective: 600 }}>
              <div className={`h-12 w-12 rounded-xl bg-gradient-to-r from-primary to-peach bg-[length:200%_100%] ${m}`} />
              <span className="text-[10px] text-muted-foreground">{m.replace("animate-", "")}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">프리미티브</h2>
        <div className="flex flex-wrap gap-3">
          {/* 배치3-A4(2026-08-23): 갤러리도 **실재하는 것만** 보여준다. 죽은 variant를
              전시하면 다음 사람이 그걸 쓸 수 있는 선택지로 읽는다 — cute·secondary·mint·sky·
              link·destructive 여섯은 제품 사용 0건이라 삭제됐다(이 갤러리가 유일한 호출부였다). */}
          <Button variant="hero" size="lg">1계층 hero</Button>
          <Button variant="default" size="lg">1계층 default (hero와 동일 문자열)</Button>
          <Button variant="outline">2계층 outline</Button>
          <Button variant="ghost">2계층 ghost</Button>
          {/* 🔴 판정 대기 자리 — 아이콘 크기에서 1계층이 어떻게 보이는가.
              원본 문법은 **아이콘 버튼을 2계층**에 두는데, 우리 책 리더의 "다음 장"
              버튼 셋이 variant 미지정이라 이번 변경으로 1계층(그라데이션+글로우)이 됐다.
              작은 정사각에서 글로우가 지저분한지는 눈으로 볼 일이라 여기 세워 둔다. */}
          <Button size="icon" aria-label="1계층 아이콘 크기">→</Button>
          <Button variant="outline" size="icon" aria-label="2계층 아이콘 크기">→</Button>
        </div>
        <Input placeholder="예: 별이 ⭐" />
        <div className="flex items-center gap-3">
          {/* 두 역할을 나란히 — 왼쪽 자리표 / 오른쪽 브랜드 얼굴(2026-08-03 계약, BrandFace.tsx) */}
          <Mascot /> <span className="text-sm text-muted-foreground">자리표(초상 대기·주인공 미선택)</span>
          <BrandFace /> <span className="text-sm text-muted-foreground">브랜드 얼굴(영구)</span>
        </div>
        <ProgressStars total={5} current={3} />
        <StoryFragments currentQuestion={5} />
        <div className="w-40"><IllustrationPlaceholder label="page-3 · 숲속" sceneColor="mint" /></div>
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">ChatBubble</h2>
        {/* authorFaceUrl은 실제 챗(StudioChatLog)이 companion 경로에서 항상 넘긴다 — 여기서 빼면
            검수 화면에서만 아이 쪽이 자리표로 보여 "얼굴=아이" 계약을 반대로 읽게 된다. */}
        <ChatBubble isAI message="안녕! 오늘은 어떤 이야기를 만들어 볼까?" />
        <ChatBubble message="용이 나오는 이야기!" characterName="지우" authorFaceUrl={BRAND_FACE_URL} />
        {/* 힌트 카드 답변 — 카드(사진+글귀) 그대로. id 없으면 글리프 폴백 */}
        <ChatBubble message="🥾 신발 끈 꽉 묶고 출발!" characterName="지우" authorFaceUrl={BRAND_FACE_URL} hintCard={{ id: "adventure.advance.0" }} theme="adventure" />
        <ChatBubble message="앞으로 가볼래!" characterName="지우" authorFaceUrl={BRAND_FACE_URL} hintCard={{}} theme="magic" />
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">AvatarPortrait (S10 숨쉬기 — 초상·마스코트 폴백)</h2>
        <div className="flex items-center gap-4">
          {/* breathe = 활성 아바타 전용 opt-in (TypingIndicator·마지막 AI 메시지) — 로드 완료 후에만.
              author-face는 실존 자산(작가 아바타와 동일). 두 번째는 breathe 없이(스크롤백 기본값) 대조. */}
          <AvatarPortrait imageUrl="/characters/author-face.webp" zoom={false} alt="샘플 초상" breathe />
          <AvatarPortrait imageUrl="/characters/author-face.webp" zoom={false} alt="숨쉬기 없음 대조" />
          <AvatarPortrait />
        </div>
        {/* 탭-공개 어포던스 실물 — 채팅에서 실제로 아이가 보는 모습.
            후광은 REVEAL_HINT_MS 동안만 뜨고 이후 링만 남는다. 그래서 **다시 보기**가 필요하다:
            페이지를 열어 두고 검수하면 창이 이미 지나 있어 "후광이 안 나온다"로 오판한다
            (실제로 이 세션에서 스크린샷을 여러 장 그렇게 놓쳤다). key로 리마운트해 타이머를 되감는다. */}
        <div className="flex items-center gap-3">
          <p className="text-sm text-muted-foreground">
            탭-공개 어포던스 — 초상 로드 후 {REVEAL_HINT_MS}ms 후광 → 이후 링만
          </p>
          <button
            type="button"
            onClick={() => setRevealDemoKey((k) => k + 1)}
            className="rounded-full border border-border px-3 py-1 text-xs font-semibold"
            data-reveal-replay
          >
            다시 보기
          </button>
        </div>
        {/* ⚠️ gap은 **실제 채팅 행과 같은 값**(gap-3 = 12px)이어야 한다.
            처음엔 보기 좋으라고 gap-8(32px)을 썼는데, 그건 실사용 간격의 3배라
            "어포던스가 옆 말풍선을 침범하는가"를 **구조적으로 못 보는** 하네스였다(검수 지적 — 실제로 이 갭에서 손가락 안이 반려됐다).
            인공 픽스처는 결함을 가린다 — 하네스는 실제 조건을 재현해야 한다. */}
        <div className="flex items-center gap-3" data-reveal-affordance-demo>
          <AvatarPortrait
            key={revealDemoKey}
            imageUrl="/characters/author-face.webp"
            zoom={false}
            alt="탭-공개 어포던스"
            revealable
            onReveal={() => {}}
          />
          <AvatarPortrait imageUrl="/characters/author-face.webp" zoom={false} alt="어포던스 없음 대조" />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">StudioChatLog 숨쉬기 상호 배타 (S10 — loading vs thinking)</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <IdleBreatheHarness isLoading />
          <IdleBreatheHarness isLoading={false} />
        </div>
      </section>

      {/* [미리보기 봉투 2026-08-04] 실앱 경로(`/story-studio?_popup=teaser-*`)는 **로그인 게이트 뒤**라
          (chatEntryGate는 조건 없이 켜져 있다) 계정 없이는 열 수 없다. 여기서는 진짜 StudioChatLog에
          진짜 메시지를 넣어 세 단계를 나란히 본다 — 마크업 복제 0. 판정 질문은 하나다:
          **앞뒤 말풍선과 같은 것으로 읽히는가, 다른 사물로 읽히는가.** */}
      {/* [무대 위의 주인공 · 1단 2026-08-31] 아직 **어느 화면에도 배선하지 않았다**(D5 미정).
          여기서 정하는 것은 기능이 아니라 «주인공이 무대 어디에 얼마나 크게 서는가» 하나다. */}
      <section className="space-y-3">
        <h2 className="font-sans text-2xl">무대 위의 주인공 — 배치 전수 대조</h2>
        <p className="text-sm text-muted-foreground break-keep">
          초상 <b>원판은 그대로 두고</b> 누끼만 떠서 무대 위에 세운다(D1-B). 누끼가 실패하면 종전
          순백 카드로 조용히 진다 — 흰 캐릭터는 색으로 분리가 안 되므로 그 칸은 무대가 안 보이는 게 정상이다.
        </p>
        <StageContactSheet />
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">미리보기 편지 2단계 (도착·대기 · 공개)</h2>
        <div className="grid gap-3 lg:grid-cols-3">
          {(["generating", "done"] as const).map((phase) => (
            <ParcelHarness key={phase} phase={phase} />
          ))}
        </div>
      </section>

      {/* [2026-08-04 재설계 · 2026-08-05 상수화] 페이지 스트립 — 미결제 상태는 `?_state=free-*`로도
          열 수 있게 됐지만, **잠금·생성·부록 표현을 나란히 대조**하려면 여기가 여전히 유일한 자리다.
          바 셋(삽화 리본 · 읽기 트랙 · 부록 트랙)이 이 한 줄로 합쳐졌다.

          ⚠️ 장수를 하드코딩하지 않는다(커널 P1). 20→15 전환 때 이 갤러리만 20에 머물러
             **제품과 다른 그림을 "정상"으로 보여줬다** — 검수 화면이 거짓말하면 검수가 거짓이 된다. */}
      <section className="space-y-3">
        <h2 className="font-sans text-2xl">페이지 스트립 (책 아래)</h2>
        <div className="space-y-5 rounded-xl border border-border/60 bg-card p-4">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted-foreground">
              ① 그리는 중 · 미결제 — 접힘(스크롤 0), 낱말놀이 칸 펄스
            </p>
            <PageStrip
              currentPage={FREE_PREVIEW_PAGES} storyPageCount={STORYBOOK_PAGE_COUNT}
              appendixCount={APPENDIX_PAGE_COUNT} appendixEntry={appendixEntryPage(STORYBOOK_PAGE_COUNT)}
              freeAppendixSlots={FREE_APPENDIX_SLOT} freePreviewPages={FREE_PREVIEW_PAGES}
              hasPaid={false} drawing pages={STRIP_PAGES(FREE_PREVIEW_PAGES - 1)} coverImageUrl={STRIP_COVER}
              onJump={() => {}}
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted-foreground">② 다 그림 · 미결제 — 무료 칸이 다 찼다</p>
            <PageStrip
              currentPage={FREE_PREVIEW_PAGES} storyPageCount={STORYBOOK_PAGE_COUNT}
              appendixCount={APPENDIX_PAGE_COUNT} appendixEntry={appendixEntryPage(STORYBOOK_PAGE_COUNT)}
              freeAppendixSlots={FREE_APPENDIX_SLOT} freePreviewPages={FREE_PREVIEW_PAGES}
              hasPaid={false} pages={STRIP_PAGES(FREE_PREVIEW_PAGES)} coverImageUrl={STRIP_COVER}
              onJump={() => {}}
            />
          </div>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted-foreground">③ 결제 완료 — 전 칸 펼침·가로 스크롤, 부록 안에서 읽는 중</p>
            <PageStrip
              currentPage={appendixEntryPage(STORYBOOK_PAGE_COUNT) + 2} storyPageCount={STORYBOOK_PAGE_COUNT}
              appendixCount={APPENDIX_PAGE_COUNT} appendixEntry={appendixEntryPage(STORYBOOK_PAGE_COUNT)}
              freeAppendixSlots={FREE_APPENDIX_SLOT} freePreviewPages={FREE_PREVIEW_PAGES}
              hasPaid pages={STRIP_PAGES(STORYBOOK_PAGE_COUNT)} coverImageUrl={STRIP_COVER}
              onJump={() => {}}
            />
          </div>
          <div className="space-y-1.5">
            {/* 상수와 **다른** 장수를 일부러 넣는다 — 컴포넌트가 상수에 안 묶였다는 증거.
                20장 시절 책이 책장에 남아 있어도 같은 스트립이 성립해야 한다. */}
            <p className="text-xs font-semibold text-muted-foreground">④ 다른 장수(20장·무료4) — 같은 컴포넌트</p>
            <PageStrip
              currentPage={3} storyPageCount={20} appendixCount={APPENDIX_PAGE_COUNT} appendixEntry={21}
              freeAppendixSlots={FREE_APPENDIX_SLOT} freePreviewPages={4}
              hasPaid={false} pages={STRIP_PAGES(3)} coverImageUrl={STRIP_COVER}
              onJump={() => {}}
            />
          </div>
          <div className="space-y-1.5">
            {/* [Task 8 — 편집장 눈 필요] 속마음 질문 2문항이 붙으면 토론 2칸(`talkCount=2`)이
                뒤장 **앞**에 서고 낱말놀이가 2칸으로 접혀 뒤를 잇는다(§13.1) — 뒤장 합은 그대로 4.
                ①과 같은 「그리는 중」
                상태를 재현해 **펄스 유무 대비**를 한 줄에서 본다: 낱말놀이 칸(①과 같은 색)은
                은은히 펄스하고, 토론 칸(`CellFace` — `cell.kind === "talk"`)은 펄스가 없다.
                근거(Task 7 결정) — 그리는 동안의 펄스는 "그동안 할 일이 있다"는 유인인데, 토론
                쪽은 그 쪽 삽화 **위에** 서므로 안 그려진 동안 부르면 빈 띠로 데려간다. 결함이
                아니라 편집장 판정이 필요한 설계 결정 — `docs/content/book-talk-pages` Task 8 보고. */}
            <p className="text-xs font-semibold text-muted-foreground">
              ⑤ 그리는 중 · 속마음 질문 2문항(talkCount=2) — 낱말놀이 칸만 펄스, 토론 칸은 펄스 없음(편집장 판정 필요)
            </p>
            <PageStrip
              currentPage={FREE_PREVIEW_PAGES} storyPageCount={STORYBOOK_PAGE_COUNT}
              appendixCount={2} talkCount={2} appendixEntry={appendixEntryPage(STORYBOOK_PAGE_COUNT)}
              freeAppendixSlots={FREE_APPENDIX_SLOT} freePreviewPages={FREE_PREVIEW_PAGES}
              hasPaid={false} drawing pages={STRIP_PAGES(FREE_PREVIEW_PAGES - 1)} coverImageUrl={STRIP_COVER}
              onJump={() => {}}
            />
          </div>
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">초상 탭-공개 (아바타 어포던스)</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <PortraitRevealHarness loading />
          <PortraitRevealHarness />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">ChoiceCards</h2>
        <ChoiceCards
          theme="adventure"
          options={[
            { display: "🥾 신발 끈 꽉 묶고 출발!", value: "a", id: "adventure.play.0" }, // 에셋 없으면 compass 글리프 폴백, 라벨 이모지 strip
            { display: "앞으로 가볼래!", value: "b" }, // id 없음 → 글리프 폴백
          ]}
          onSelect={() => {}}
          onSpeakLabel={(label) => { (window as unknown as { __spoken?: string }).__spoken = label; }}
        />
        {/* [S15] 폴백 2장 세트 — 글리프 2종 분리 + 스피커 배지 검수용(둘 다 id 없음) */}
        <div data-fallback-cards>
          <ChoiceCards
            theme="adventure"
            options={[
              // 라벨 줄수 비대칭 쌍 — 그리드 행 높이 stretch 회귀 검수용(리뷰 실측 44px 사고)
              { display: "가자!", value: "fa" },
              { display: "여기서 잠깐 멈춰서 반짝이는 것을 천천히 살펴볼래!", value: "fb" },
            ]}
            onSelect={() => {}}
            onSpeakLabel={(label) => { (window as unknown as { __spoken?: string }).__spoken = label; }}
          />
        </div>
        <h2 className="font-sans text-2xl">GameGlyph</h2>
        <div className="flex flex-wrap items-center gap-3">
          {GLYPH_NAMES.map((n) => (
            <div key={n} className="flex flex-col items-center gap-1">
              <GameGlyph name={n} className="h-8 w-8" />
              <span className="text-[10px] text-muted-foreground">{n}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export default DesignPreview;
