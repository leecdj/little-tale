import { startTransition, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "@/hooks/useAuth";
import { useNightChrome } from "@/hooks/useNightChrome";
import { Button } from "@/components/ui/button";
import { BrandFace } from "@/components/ui/BrandFace";
import { BookMakingSteps } from "@/components/BookMakingSteps";
import { cutoutPortraitSprite } from "@/components/games/spriteCutout";
import { type Character, createStoryBible, toEdgeCharacterPayload } from "@/lib/bookTypes";
import { convertToBuiltInCharacter } from "@/lib/builtInCharacter";
import { pickRandomStyleIdx, generatePortrait } from "@/lib/portraitGeneration";
import { isPendingPortrait } from "@/lib/portraitOutcome";
import { readPendingStoryStart } from "@/lib/pendingStoryStart";
import { writeStoryHandoff, stripVisualAnchorDataUrl } from "@/lib/sessionHandoff";
import { buildEdgeHeaders } from "@/lib/edgeHeaders";
import { fetchWithTimeout } from "@/lib/fetchWithTimeout";
import { isSummaryUsable } from "@/lib/previewAsync";
import { saveQuickDraft, markQuickParentBook } from "@/lib/quickBookDraft";
import { trackFunnel } from "@/lib/funnelClient";
import { readChildPhoto, CHILD_PHOTO_STYLE_IDX } from "@/lib/childPhotoStore";
import { theaterMessagesFromAnswers, theaterPiecesFromMessages, selectTheaterPieces, type TheaterPiece } from "@/lib/pieceTheater";
import { useBgm } from "@/hooks/useBgm";
import { useSfx } from "@/hooks/useSfx";
import { useIsMobile } from "@/hooks/use-mobile";
import { BGM_READING_SCALE } from "@/lib/bgmCore";
import type { Json } from "@/integrations/supabase/types";

/**
 * QuickBook — 부모 1분 모드(A) «지금 바로 동화 받기»의 «만드는 중» 화면.
 *
 * [2026-10-09 편집장 결정 — 「Little Tale 전환 전략」 문서] 광고로 온 부모는 혼자, 밤에, 폰으로 본다. 챗(아이 옆 15분)
 * 대신 **질문마다 기본 카드로 책을 조립**하고(서버 `chat-summary-titles` quick), 주인공 초상을 그린 뒤
 * 챗과 **같은 핸드오프**로 책 화면(`/story-studio/preview`)에 넘긴다. 책 화면은 무료 5장 → 잠금 → 결제(로그인은 결제 때).
 *
 * 🔴 StoryStudio(챗)는 건드리지 않는다 — 같은 헬퍼(초상·비블·주인공 변환·핸드오프)를 쓰되 흐름은 따로다.
 *    챗과 같은 키로 핸드오프를 쓰므로 책 화면은 두 길을 구분하지 않는다.
 */
const PORTRAIT_WAIT_MS = 60_000;
/** 사진 주인공 — GPU가 쉬고 있었으면 모델 로딩(~60초)이 더해진다. */
const PHOTO_PORTRAIT_WAIT_MS = 150_000;
/* [2026-10-10 편집장 «① 이야기 쓰기가 너무 빨리 ②로 넘어간다 — 일부러 기간을 두자, 그래야 덜 기다리는 것 같다»]
   이야기(요약)는 몇 초면 오지만 ①을 최소 이만큼 보여 준다. 주인공 그림은 그동안 이미 그려지고 있어 ② 대기가 그만큼 준다. */
/* [2026-10-10 편집장 실기 «스텝마다 너무 오래 걸려 지친다»] 12초·20초 붙잡기를 걷었다 — 그림이 일찍 끝나면 그만큼 더 기다리게
   만들었다(사진 미리 그리기가 들어온 뒤로는 특히). ①이 깜빡 지나가지 않을 만큼만(2.5초) 남긴다. */
/* [2026-10-10 편집장 실기 «① 이야기 쓰기가 너무 빨리 지나가고 ② 주인공이 상대적으로 너무 느리다 — 걸음마다 3초씩 나눠»]
   ①의 작은 일 셋(줄거리·대사·결말)을 3초씩 보여 준다(최대 9초). 🔴 단 주인공 그림이 먼저 끝나면 그 즉시 넘어간다 —
   위 «12초·20초 붙잡기»처럼 전체를 늘리지 않고, ②에서 기다릴 시간을 ①로 옮겨 나눌 뿐이다. */
/* [2026-10-10 편집장 실기 2차 «이야기 쓰기 세 걸음을 6초씩»] 3초 → 6초, 그리고 **끝까지 다 보여 준다**(주인공이 먼저 와도
   ①을 자르지 않는다 — 잘리면 «너무 빨리 지나간다»가 다시 난다). 대기 화면 아래 «1분 정도 걸려요»로 기대를 맞춘다. */
const STEP1_MICRO_MS = 6_000;
const STEP1_MIN_MS = STEP1_MICRO_MS * 3;
const PHOTO_STEP1_MIN_MS = STEP1_MICRO_MS * 3;
/** ② 진행 막대가 맞출 예상 시간 — 사진 주인공은 GPU가 깨어나는 시간 포함(실측 콜드 62~75초, 웜 ~20초). */
const DRAW_EXPECT_MS = Math.max(8_000, 25_000 - STEP1_MIN_MS); // ① 동안 이미 그리고 있었다 — ② 막대는 남은 시간에 맞춘다
const QUICK_REVEAL_LOOK_MS = 2_000; // [2026-10-10 편집장 «주인공 2초 보여 주고 바로 넘겨»]
const PHOTO_DRAW_EXPECT_MS = Math.max(15_000, 60_000 - PHOTO_STEP1_MIN_MS);

type Step = "story" | "portrait" | "done";

const QuickBook = () => {
  useNightChrome();
  const navigate = useNavigate();
  /* 책 화면(③ 표지 그리기) 코드를 미리 받아 둔다 — 이동할 때 «책방으로 가는 중…» 폴백이 끼지 않게. */
  useEffect(() => { void import("./PreviewStory"); }, []);
  const { isLoggedIn, loading: authLoading } = useAuth();
  const [step, setStep] = useState<Step>("story");
  const [failed, setFailed] = useState(false);
  /** ② 끝 — 그린 주인공을 크게 보여 줄 주소(세 걸음 화면의 «공개» 순간). */
  const [revealUrl, setRevealUrl] = useState<string | undefined>(undefined);
  const [photoMode, setPhotoMode] = useState(false);
  /** 조각 무대에 올릴 카드 — 책이 엮이면(①이 끝나면) 들어온다. 그 전엔 빈 마법진. */
  const [pieces, setPieces] = useState<readonly TheaterPiece[]>([]);
  /**
   * [2026-10-09 편집장 «여기서부터 노래를 넣자 — 끄고 싶으면 버튼, 끄면 책에서도 꺼져 있게»]
   * 책 화면과 같은 BGM 훅·같은 음소거 키(`useSfx` · `lt-sfx-muted`). 시작 버튼 탭이 오디오 잠금을 이미 풀었다.
   */
  const sfx = useSfx({ startUnmuted: true });
  const isMobile = useIsMobile();
  const startedRef = useRef(false);
  /* 한 번만 읽는다 — 렌더마다 읽으면 effect 의존성이 매번 바뀐다. */
  const [start] = useState(() => (typeof sessionStorage !== "undefined" ? readPendingStoryStart(sessionStorage, Date.now()) : null));
  const heroName = (start?.character as Character | undefined)?.name ?? "";

  useEffect(() => {
    if (authLoading || startedRef.current) return;
    if (!start?.character || !start.theme) { navigate("/#create", { replace: true }); return; }
    startedRef.current = true;
    const character = start.character as Character;
    const theme = start.theme;
    const language = start.language || "ko";
    const seed = typeof start.variationSeed === "number" ? start.variationSeed : Math.floor(Math.random() * 4);

    void (async () => {
      try {
        // ① 초상은 오래 걸리니 먼저 띄워 두고(최대 60초), ② 책 조립(결정론 · 1~2초)을 기다린다.
        /* 사진 주인공은 3D 한 화풍 — 쪽 그림도 같은 화풍으로(`CHILD_PHOTO_STYLE_IDX`). */
        const withPhoto = !!readChildPhoto();
        setPhotoMode(withPhoto);
        const step1Until = Date.now() + (withPhoto ? PHOTO_STEP1_MIN_MS : STEP1_MIN_MS);
        const styleIdx = withPhoto ? CHILD_PHOTO_STYLE_IDX : pickRandomStyleIdx(Math.random());
        const characterUuid = crypto.randomUUID();
        const bible = createStoryBible(character, "", styleIdx);
        const portraitP = Promise.race([
          generatePortrait(character, characterUuid, styleIdx, { allowDraft: !isLoggedIn }),
          new Promise<null>((r) => setTimeout(() => r(null), withPhoto ? PHOTO_PORTRAIT_WAIT_MS : PORTRAIT_WAIT_MS)),
        ]).catch(() => null);

        const builtInForPayload = convertToBuiltInCharacter(character, "", theme);
        const res = await fetchWithTimeout(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat-summary-titles`,
          {
            method: "POST",
            headers: await buildEdgeHeaders(),
            body: JSON.stringify({
              theme, bookLanguage: language, storyLevel: "sprout",
              character: toEdgeCharacterPayload(builtInForPayload, character),
              allAnswers: [],
              childName: character.authorName ?? character.name,
              variationSeed: seed,
              quick: true,
            }),
          },
          45_000,
        );
        if (!res.ok) throw new Error(`summary ${res.status}`);
        const summary = await res.json();
        if (!isSummaryUsable(summary) || !Array.isArray(summary.allAnswers)) throw new Error("quick summary unusable");
        /* [2026-10-11 편집장] 사진으로 만든 책엔 조각 무대를 세우지 않는다 — 카드 그림 속 기본 주인공(다른 아이)이 돌아
           «사진이 안 들어갔나?»로 읽혔다. 조각 0장 → 별 고리(대기)·`ImageGenLoader`(책 화면)로 폴백. */
        setPieces(withPhoto ? [] : selectTheaterPieces(theaterPiecesFromMessages(theaterMessagesFromAnswers(summary.allAnswers))));
        const hold = step1Until - Date.now();
        if (hold > 0) await new Promise((r) => setTimeout(r, hold));
        setStep("portrait");

        const portrait = await portraitP;
        let portraitUrl: string | undefined;
        if (portrait) {
          portraitUrl = isPendingPortrait(portrait) ? portrait.dataUrl : portrait.url;
          if (bible.visualAnchor) {
            bible.visualAnchor.selectedImageUrl = portraitUrl;
            if (portrait.appearance) bible.visualAnchor.appearance = portrait.appearance as typeof bible.visualAnchor.appearance;
          }
          character.avatarImageUrl = portraitUrl;
        }

        const title: string = (summary.titleSuggestions?.[0] as string | undefined) || `${character.name}의 이야기`;
        const builtIn = convertToBuiltInCharacter(character, title, theme, portraitUrl);
        sessionStorage.removeItem("generatedStorybook");
        sessionStorage.removeItem("dbStoryId");
        const handoff = writeStoryHandoff(
          sessionStorage,
          {
            finalTitle: title, allAnswers: summary.allAnswers,
            character: toEdgeCharacterPayload(builtIn, character),
            theme, bookLanguage: language, storyLevel: "sprout",
            childName: character.authorName ?? character.name,
            factPack: summary.factPack, outline20: summary.outline20, storyBible: summary.storyBible,
          },
          {
            character: builtIn, customCharacter: character, theme, language,
            /* 챗이 없어도 그림 대기 화면에 «고른 조각» 무대가 서게 — 저작 답의 카드로 채운다(`theaterMessagesFromAnswers`). */
            messages: withPhoto ? [] : theaterMessagesFromAnswers(summary.allAnswers), currentQuestion: 10, answers: summary.allAnswers,
            factPack: summary.factPack, outline20: summary.outline20, storyBible: summary.storyBible,
            consistencyChecks: summary.consistencyChecks ?? null,
            visualAnchorBible: bible,
          },
        );
        if (!handoff.wroteBase) throw new Error("handoff storage full");
        try {
          sessionStorage.setItem("selectedCharacter", JSON.stringify({
            id: builtIn.id, name: builtIn.name, authorName: character.authorName?.trim() || builtIn.authorName,
          }));
        } catch { /* 부가 기록 — 이동은 계속 */ }
        // 결제 때 로그인 → 돌아와 DB 책을 만들 재료(초상 dataURL은 빼고 — quickBookDraft 머리말).
        saveQuickDraft(sessionStorage, {
          savedAt: Date.now(), title, theme, language, variationSeed: seed,
          character: { ...character, avatarImageUrl: portraitUrl?.startsWith("data:") ? undefined : portraitUrl } as Record<string, unknown>,
          answers: summary.allAnswers as Json,
          factPack: (summary.factPack ?? null) as Json | null,
          outline20: (summary.outline20 ?? null) as Json | null,
          storyBible: stripVisualAnchorDataUrl(bible) as unknown as Json,
          artStyleIndex: styleIdx,
          characterUuid,
        });
        markQuickParentBook(sessionStorage);
        trackFunnel("quick_book_ready");
        /* [2026-10-09 세 걸음] 그린 주인공을 잠깐 크게 보여 준 뒤 책 화면(③ 표지 그리기)으로 넘어간다. */
        if (portraitUrl) {
          /* [2026-10-10 «찌지직»] 누끼를 **열기 전에** 만들어 둔다(결과는 캐시) — 편지가 열리는 순간 무대판이 바로 선다. */
          await Promise.race([
            cutoutPortraitSprite(portraitUrl, { maxDim: 1024 }).catch(() => null),
            new Promise((r) => setTimeout(r, 4000)),
          ]);
          setRevealUrl(portraitUrl);
          /* [2026-10-10 «너무 지친다»] 얼굴 보는 시간 4.8초 → 2.6초. 주인공은 ③ 내내 무대 가운데 남아 있어 놓치지 않는다. */
          await new Promise((r) => setTimeout(r, QUICK_REVEAL_LOOK_MS));
        }
        setStep("done");
        /* [2026-10-10 편집장 «②→③에서 ‘책방으로 가요’가 뜨면서 닫혔다가 ③으로 간다»] 원인: 책 화면 코드(lazy 청크)를
           받는 동안 라우트 공통 폴백(«책방으로 가는 중…»)이 떴다. → 이 화면에 들어오자마자 청크를 미리 받고(아래 effect),
           이동은 transition으로 — 새 화면이 준비될 때까지 이 대기 화면을 그대로 둔다. */
        startTransition(() => navigate("/story-studio/preview", { replace: true }));
      } catch (e) {
        console.error("[quick] 책 만들기 실패:", e);
        trackFunnel("error_shown");
        setFailed(true);
      }
    })();
  }, [authLoading, isLoggedIn, navigate, start]);

  useBgm({
    active: !failed && !!start?.theme,
    audible: true,
    theme: start?.theme,
    ducked: false,
    muted: sfx.muted,
    isMobile,
    volumeScale: BGM_READING_SCALE,
  });

  if (failed) {
    return (
      <main className="theme-night flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
        <BrandFace size={64} />
        <p className="text-lg font-bold text-foreground break-keep">동화를 만들지 못했어요</p>
        <p className="text-sm text-muted-foreground break-keep">잠시 후 다시 시도해 주세요.</p>
        <div className="flex gap-3">
          <Button variant="outline" onClick={() => navigate("/#create")}>처음으로</Button>
          <Button variant="hero" onClick={() => window.location.reload()}>다시 만들기</Button>
        </div>
      </main>
    );
  }
  /* ① 이야기 쓰기(책 조립) → ② 주인공 그리기(끝나면 공개) — ③ 표지 그리기는 책 화면이 같은 컴포넌트로 잇는다. */
  return (
    <main className="theme-night min-h-[100dvh] bg-background">
      <BookMakingSteps
        step={step === "story" ? 1 : 2}
        step1MicroMs={STEP1_MICRO_MS}
        heroName={heroName}
        portraitUrl={revealUrl}
        language={start?.language}
        theme={start?.theme}
        pieces={pieces}
        muted={sfx.muted}
        onToggleMute={sfx.toggleMuted}
        expectedDrawMs={photoMode ? PHOTO_DRAW_EXPECT_MS : DRAW_EXPECT_MS}
        photoUsed={photoMode}
      />
    </main>
  );
};

export default QuickBook;
