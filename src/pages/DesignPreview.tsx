import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { SceneInterstitial } from "@/components/SceneInterstitial";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { StoryFragments } from "@/components/ui/StoryFragments";
import { StoryBook } from "@/components/ui/StoryBook";
import { PieceTracker } from "@/components/ui/PieceTracker";
import { MomentReward } from "@/components/ui/MomentReward";
import { IllustrationPlaceholder } from "@/components/ui/IllustrationPlaceholder";
import { Mascot } from "@/components/ui/Mascot";
import { ChatBubble } from "@/components/ChatBubble";
import { ChoiceCards } from "@/components/ChoiceCards";
import { GameGlyph } from "@/components/GameGlyph";
import { GLYPH_NAMES } from "@/lib/gameGlyphs";

const SAMPLE = "루비가 반짝이는 숲으로 살금살금 들어갔어요. 무엇을 만나게 될까요?";

const FONT_CANDIDATES = [
  { name: "둥글·친근 (Jua + Gowun Dodum)", title: "'Jua', sans-serif", body: "'Gowun Dodum', sans-serif" },
  { name: "손글씨 (Gaegu)", title: "'Gaegu', cursive", body: "'Gaegu', cursive" },
  { name: "깔끔 (Noto Sans KR + Nanum Myeongjo)", title: "'Noto Sans KR', sans-serif", body: "'Nanum Myeongjo', serif" },
];

const SWATCHES = ["bg-primary", "bg-secondary", "bg-accent", "bg-lilac", "bg-mint", "bg-peach", "bg-sky", "bg-paper border", "bg-ink"];
const MOTIONS = ["animate-pop", "animate-bob", "animate-shim", "animate-twinkle", "animate-spin", "animate-flip"];

const DesignPreview = () => {
  const [showFinale, setShowFinale] = useState(false);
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

  return (
    <div className="min-h-screen bg-background p-5 sm:p-8 space-y-10 max-w-3xl mx-auto">
      <header className="space-y-1">
        <h1 className="font-sans text-3xl text-primary">/_design 프리뷰</h1>
        <p className="text-muted-foreground text-sm">파운데이션 검증용 임시 페이지 (DESIGN.md 대조)</p>
      </header>

      {/* [성장 책 검증] 전체폭 가짜 무대(StoryStudio 레이아웃 재현) — 390=책등 / 1440=gutter, 가림 확인 */}
      <section className="relative left-1/2 right-1/2 -mx-[50vw] w-screen space-y-3 px-4">
        <div className="mx-auto max-w-3xl">
          <h2 className="font-sans text-2xl">StoryBook — 성장 책 (신규)</h2>
          <p className="text-muted-foreground text-sm">
            무대 위 진행 오브젝트. 모바일=책등↔펼침 · 데스크탑=좌측 gutter 상주. 390/1440에서 채팅·힌트 가림 확인.
          </p>
        </div>
        {[
          { label: "평소 (책등 · 모바일) / gutter (데스크탑)", q: 7, bloom: null as number | null },
          { label: "장면 완성 순간 (펼침)", q: 7, bloom: 3 as number | null },
        ].map((d) => (
          <div key={d.label} className="mx-auto max-w-6xl space-y-1">
            <p className="text-muted-foreground text-xs">{d.label} · 조각 3/5</p>
            <div
              className="relative min-h-[440px] overflow-hidden rounded-2xl border border-border"
              style={{ background: "linear-gradient(180deg, hsl(32 78% 91%), hsl(10 66% 86%))" }}
            >
              {/* 콘텐츠 컬럼(가운데) — 실제 채팅 max-w-4xl mx-auto 재현 */}
              <div className="mx-auto flex h-[440px] max-w-4xl flex-col">
                <div className="flex-1 space-y-2 p-3">
                  <ChatBubble isAI message="다음엔 어디로 가볼까?" />
                  <ChatBubble message="숲으로!" characterName="지우" />
                  <ChatBubble isAI message="좋아, 숲으로 살금살금 들어가자. 나뭇잎 사이로 햇살이 반짝였어요." />
                </div>
                <div className="grid grid-cols-2 gap-2 border-t border-border/60 bg-card/95 p-3">
                  <div className="flex h-12 items-end rounded-xl border-2 border-sky bg-sky/20 p-2 text-xs font-bold">시냇가로</div>
                  <div className="flex h-12 items-end rounded-xl border-2 border-peach bg-peach/20 p-2 text-xs font-bold">언덕으로</div>
                </div>
              </div>
              {/* 마스코트 리액션 앵커 위치 힌트 (fly-to 출발점) */}
              <div className="pointer-events-none absolute bottom-[120px] left-1/2 h-11 w-11 -translate-x-1/2 rounded-full bg-card shadow-lg" />
              <StoryBook currentQuestion={d.q} sceneComplete={d.bloom} />
            </div>
          </div>
        ))}
      </section>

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
              <ChatBubble message="숲으로!" characterName="지우" />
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
          <Button variant="hero" size="lg">hero (primary→peach)</Button>
          <Button variant="cute" size="lg">cute (lilac→sky)</Button>
          <Button variant="secondary" size="lg">secondary (mint)</Button>
          <Button variant="default">default</Button>
          <Button variant="outline">outline</Button>
        </div>
        <Input placeholder="예: 별이 ⭐" />
        <div className="flex items-center gap-3">
          <Mascot /> <span className="text-sm text-muted-foreground">이야기 친구</span>
        </div>
        <ProgressStars total={5} current={3} />
        <StoryFragments currentQuestion={5} />
        <div className="w-40"><IllustrationPlaceholder label="page-3 · 숲속" sceneColor="mint" /></div>
      </section>

      <section className="space-y-3">
        <h2 className="font-sans text-2xl">ChatBubble</h2>
        <ChatBubble isAI message="안녕! 오늘은 어떤 이야기를 만들어 볼까?" />
        <ChatBubble message="용이 나오는 이야기!" characterName="지우" />
        {/* 힌트 카드 답변 — 카드(사진+글귀) 그대로. id 없으면 글리프 폴백 */}
        <ChatBubble message="🥾 신발 끈 꽉 묶고 출발!" characterName="지우" hintCard={{ id: "adventure.advance.0" }} theme="adventure" />
        <ChatBubble message="앞으로 가볼래!" characterName="지우" hintCard={{}} theme="magic" />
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
        />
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
