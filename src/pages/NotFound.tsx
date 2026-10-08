import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { GameGlyph } from "@/components/GameGlyph";
import { Button } from "@/components/ui/button";
import { useNightChrome } from "@/hooks/useNightChrome";

/**
 * 없는 주소로 들어왔을 때 — **캐치올 라우트**(`App.tsx`의 `path="*"`)라
 * 오래된 북마크·잘못 공유된 링크가 전부 여기로 온다.
 *
 * [감사 W2-5] 원래는 Lovable/shadcn 스캐폴드 그대로였다 — 회색 배경에
 * **"404" · "Oops! Page not found" · "Return to Home"** 전부 영문.
 * 한국어 4~8세 서비스에서 아이가 읽을 수 없는 화면이었다.
 * 숫자 코드(404)도 뺀다 — 아이에게 아무 의미가 없고 "고장"처럼만 보인다.
 *
 * 🔴 [실주행 2026-08-03] **문구가 데이터 손실로 읽히면 안 된다.** 직전 카피는
 * "여긴 아직 이야기가 없어요 / 처음으로 돌아가서 새 이야기를 만들어 볼까요?"였는데,
 * 이 화면에 오는 사람의 상당수는 **오래된 북마크·만료된 공유 링크·오타 URL**로 온
 * 기존 사용자다. 돈을 낸 부모에게 그 문장은 "**내 책이 없어졌다**"로 읽힌다 —
 * 404와 데이터 손실이 같은 화면이 된다. (실제로 감사자도 `/library`(실경로
 * `/my-library`) 오타로 들어와 이 화면을 보고 책장 결함으로 오판했다.)
 *
 * 그래서 계약은 둘이다: ⑴ **길을 잃었다고만 말하고 없어졌다고 말하지 않는다**
 * ⑵ **책이 안전하다는 사실과 책장으로 가는 길을 같은 화면에 둔다.**
 * "이야기가 없다"류 문구는 빈 책장(`MyLibrary`)에만 둔다 — 거기서는 사실이다.
 */
const NotFound = () => {
  const location = useLocation();
  useNightChrome(); // 🌙 밤 테마 «틀» 화면 — DESIGN.md §3-N (2026-10-09 전수조사)

  useEffect(() => {
    // 진단 정보는 콘솔에만 — 화면에는 내보내지 않는다
    console.error("404: 없는 경로 접근", location.pathname);
  }, [location.pathname]);

  return (
    <div className="theme-night flex min-h-[100dvh] flex-col items-center justify-center gap-6 bg-background px-6 text-center">
      <GameGlyph name="sparkle" className="h-16 w-16 text-primary" aria-hidden />
      <p className="text-lg font-bold text-foreground">여긴 길이 없는 곳이에요</p>
      <p className="text-sm text-muted-foreground">
        주소가 바뀌었거나 없는 주소예요.
        <br />
        만든 책은 책장에 그대로 있어요.
      </p>
      <div className="flex flex-col items-center gap-3">
        <Button asChild className="min-h-11 px-6">
          <Link to="/my-library">내 책장으로</Link>
        </Button>
        <Button asChild variant="ghost" className="min-h-11 px-6">
          <Link to="/">처음으로</Link>
        </Button>
      </div>
    </div>
  );
};

export default NotFound;
