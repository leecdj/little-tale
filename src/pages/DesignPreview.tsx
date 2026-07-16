import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { ProgressStars } from "@/components/ui/ProgressStars";
import { StoryFragments } from "@/components/ui/StoryFragments";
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
