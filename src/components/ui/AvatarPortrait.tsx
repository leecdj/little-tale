import { useEffect, useRef, useState } from "react";
import { Mascot } from "@/components/ui/Mascot";
import { cn } from "@/lib/utils";
import { detectFaceTransform, faceTransformFromBox, type FaceBox, type FaceTransform } from "@/lib/faceCrop";

/**
 * 채팅 아바타 공용 — 초상 있으면 마스코트와 같은 원형 + 얼굴(상단) 줌, 없으면 마스코트 폴백.
 * ChatBubble·TypingIndicator가 같은 AI 얼굴을 **동일 크롬**으로 렌더하도록 단일화한다.
 * (미리보기 오퍼는 2026-08-04부터 소비처가 아니다 — 봉투는 말풍선이 아니라 중앙 오브젝트라 아바타를 안 쓴다.)
 * (과거 세 파일이 rounded-xl 크롬 문자열을 복제 → 원형화 때 한 곳만 고쳐 드리프트 회귀. 단일 소스로 방지.)
 *
 * ⚠️ 폴백은 "URL이 없을 때"가 아니라 **"초상이 아직 화면에 없을 때"** 걸려야 한다.
 * 초상은 백그라운드 생성이라 URL이 먼저 붙고 파일은 나중에 올라온다. 예전 구현은
 * `if (!imageUrl)`로만 폴백해서, URL은 있고 파일은 없는 구간(실측 약 15초) 동안
 * bg-white 원만 남아 아이가 만나는 첫 화면이 **빈 흰 동그라미 3개**였다(2026-07-25 미감 감사).
 * → 로드가 실제로 성공하기 전까지 마스코트를 깔아두고, 성공하면 페이드로 교체한다.
 */
export const AVATAR_SIZE = 48;

/**
 * 도착 후광이 퍼지는 시간.
 *
 * 유한하다는 게 요점이다 — 채팅은 게임과 달리 "탭이 유일한 할 일"인 화면이 아니다.
 * 강한 신호가 대화 내내 튀면 안내가 아니라 소음이고, 아이 시선을 읽던 곳에서 계속 뺏는다.
 * 이 창이 지나면 조용한 링 펄스만 남는다(신호는 사라지지 않는다).
 */
export const REVEAL_HINT_MS = 6000;

interface AvatarPortraitProps {
  /** 초상 이미지 URL. 없거나·아직 안 떴거나·실패하면 마스코트 폴백. */
  imageUrl?: string;
  alt?: string;
  /**
   * 얼굴 줌 — 전신 초상은 true(얼굴만 확대), 이미 얼굴 컷인 이미지(밀리)는 false.
   *
   * true면 먼저 **초상을 실제로 재서** 얼굴 정사각형을 구한다(`faceCrop.ts`). 못 구하면
   * 종전 고정 줌(`scale 1.6` · `origin center 22%`)으로 떨어진다 — 그 값은 캐릭터마다
   * 얼굴이 잘리거나 몸이 비쳤고, 그게 이 계측을 넣은 이유다(편집장 지적 2026-08-30).
   */
  zoom?: boolean;
  /**
   * Vision이 준 정규화 얼굴 상자. 있으면 **픽셀 스캔을 아예 건너뛴다.**
   *
   * 실루엣 스캔(`faceCrop.ts`)은 «어디가 얼굴인가»를 모른다 — 귀·꼬리·망토·날개가 실루엣
   * 안에서 얼굴과 구별되지 않아, 귀가 긴 캐릭터는 원이 귀로 채워지고 얼굴이 밖으로 나갔다
   * (2026-09-02 편집장). 상자는 그 축을 여는 유일한 입력이다.
   * 없으면 종전 스캔으로 내려간다 — 옛 초상과 Vision 실패 구간이 거기 산다.
   */
  faceBox?: FaceBox;
  /**
   * [S10] 초상 숨쉬기(animate-breathe) — **활성 아바타에만** 켠다(TypingIndicator·마지막 AI
   * 메시지). 전 인스턴스에 걸면 스크롤백의 모든 아바타가 4.2s 위상 동기로 동시에 맥동한다
   * (과자극 경계 위반, 2026-07-30 리뷰). 초상 로드 완료(loaded) 전엔 미적용 — pending 폴백
   * 마스코트의 bob과 이중 재생 방지.
   */
  breathe?: boolean;
  /**
   * [초상 공개 — 탭 방식] 이 아바타가 "열 수 있는 것"임을 알리고, 탭하면 onReveal을 부른다.
   * 어포던스 = 링 펄스(ui-ux-pro-max: "interactive해 보여야 한다"). 4~8세는 라벨을 못 읽으므로
   * 문구가 아니라 빛으로 알린다. 안 눌러도 손해 0 — 아바타는 이미 그 초상이다.
   */
  revealable?: boolean;
  onReveal?: () => void;
  size?: number;
  className?: string;
}

export const AvatarPortrait = ({
  imageUrl,
  alt = "",
  zoom = true,
  faceBox,
  breathe = false,
  revealable = false,
  onReveal,
  size = AVATAR_SIZE,
  className,
}: AvatarPortraitProps) => {
  const [status, setStatus] = useState<"pending" | "loaded" | "failed">("pending");
  const imgRef = useRef<HTMLImageElement>(null);
  /** 실측 얼굴 변환. null = 아직 못 쟀거나 실패 → 고정 줌 폴백. */
  const [face, setFace] = useState<FaceTransform | null>(null);

  useEffect(() => {
    setStatus("pending");
    // 캐시된 이미지는 마운트 시점에 이미 complete라 onLoad가 영영 안 뜰 수 있다
    // (React가 핸들러를 붙이기 전에 로드 완료) → 직접 확인해 마스코트에 갇히는 것을 막는다.
    const el = imgRef.current;
    if (el?.complete && el.naturalWidth > 0) setStatus("loaded");
  }, [imageUrl]);

  /** 상자의 **값** 지문 — deps용. 객체 신원이 아니라 값이 바뀔 때만 다시 잰다. */
  const boxKey = faceBox ? `${faceBox.x},${faceBox.y},${faceBox.w},${faceBox.h}` : "";

  // 얼굴 재기 — zoom을 쓰는 자리에서만. 비동기라 늦게 와도 되고, 오면 고정 줌을 대체한다.
  // ⚠️ 언마운트 후 setState 방지 — 아바타는 스크롤백에서 자주 사라진다.
  //
  // 상자가 있으면 스캔을 안 돈다: 캔버스도, CORS도, 이미지 재다운로드도 없다. 대신 이미 화면에
  // 붙은 `<img>`의 naturalWidth/Height만 읽는다(상자는 정규화 좌표라 실제 크기가 필요하다).
  useEffect(() => {
    setFace(null);
    if (!zoom || !imageUrl) return;
    let alive = true;
    if (faceBox) {
      const el = imgRef.current;
      const w = el?.naturalWidth ?? 0;
      const h = el?.naturalHeight ?? 0;
      // 아직 안 떴으면 아무것도 안 한다 — status가 loaded로 바뀌며 이 이펙트가 다시 돈다.
      if (w > 0 && h > 0) setFace(faceTransformFromBox(faceBox, w, h));
      return;
    }
    void detectFaceTransform(imageUrl).then((t) => {
      if (alive) setFace(t);
    });
    return () => {
      alive = false;
    };
    // deps 설명 —
    //  · `status`: 상자 경로는 이미지가 실제로 떠야(naturalWidth>0) 계산할 수 있다.
    //  · `boxKey`: 🔴 **객체 신원(faceBox)을 deps에 두면 안 된다.** 호출부가 매 렌더 새 객체를
    //    만들면 이펙트 → setFace → 리렌더 → 이펙트가 무한히 돈다. 값으로 비교해 그 축을 없앤다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, imageUrl, boxKey, status]);

  // 탭-공개 어포던스는 초상이 실제로 그려진 뒤에만 — 마스코트 상태에서 "열 수 있다"고
  // 알리면 열 것이 없다. onReveal이 없으면 신호도 안 띄운다(소비처가 결정).
  const offerReveal = revealable && status === "loaded" && !!onReveal;

  // 후광은 도착 직후 한 번만, 유한 시간. 훅은 early return 위에 있어야 한다(훅 순서 규칙).
  const [hintExpired, setHintExpired] = useState(false);
  useEffect(() => {
    if (!offerReveal) return;
    const t = setTimeout(() => setHintExpired(true), REVEAL_HINT_MS);
    return () => clearTimeout(t);
  }, [offerReveal]);

  // URL이 없거나 로드 실패 = 초상을 기대할 수 없음 → 마스코트만 (기존 동작 유지)
  if (!imageUrl || status === "failed") {
    return <Mascot size={size} className={className} />;
  }

  const loaded = status === "loaded";

  const shell = (
    // [S10] animate-breathe: 사고 시간(최장 체류)에 초상이 "죽은 인형"으로 멎지 않게 —
    // 마스코트 폴백의 bob과 같은 급의 미세 숨쉬기(scale 1.04·4.2s). reduced-motion=정지(index.css).
    // loaded 게이트: pending 구간(~15s 실경로)엔 아래 폴백 Mascot이 자체 bob 중 — 겹치면 이중 모션.
    <div
      className={cn(
        "relative flex-shrink-0",
        breathe && loaded && "animate-breathe",
        // ⚠️ 여기에 animate-pop 같은 걸 더 얹지 말 것 — Tailwind animate-*는 전부 같은
        //    `animation` 속성이라 breathe와 다툰다(둘 중 하나가 조용히 죽는다). S10에서
        //    이미 이중 모션으로 검수에 걸린 자리다. 도착 신호는 아래 후광(별도 요소)이 맡는다.
        !offerReveal && className,
      )}
      style={{ width: size, height: size }}
    >
      {/* 초상이 실제로 그려지기 전까지 자리를 지킨다 — 빈 원 금지 */}
      {!loaded && <Mascot size={size} className="absolute inset-0" />}
      <div
        className={cn(
          "absolute inset-0 rounded-full overflow-hidden border border-border/50 bg-white shadow-sm",
          "transition-opacity duration-300 motion-reduce:transition-none",
          loaded ? "opacity-100" : "opacity-0",
        )}
      >
        <img
          ref={imgRef}
          src={imageUrl}
          alt={alt}
          onLoad={() => setStatus("loaded")}
          onError={() => setStatus("failed")}
          /* 실측이 오면 그 값으로, 아니면 종전 고정 줌으로. 둘을 CSS 클래스와 style로 가른 이유는
             실측값이 캐릭터마다 달라 Tailwind 클래스로 표현할 수 없기 때문이다(JIT는 동적 값을 못 굽는다). */
          className={cn("h-full w-full object-cover", zoom && !face && "scale-[1.6] origin-[center_22%]")}
          style={
            face
              ? { transform: `scale(${face.scale}) translate(${face.tx}%, ${face.ty}%)` }
              : undefined
          }
          loading="lazy"
        />
      </div>
      {/* 어포던스 — 4~8세는 라벨을 못 읽으므로 빛으로 "열 수 있다"를 말한다.
          reduced-motion에서는 정지된 링만 남아 여전히 "다르다"가 보인다(index.css 킬리스트). */}
      {offerReveal && (
        <span
          aria-hidden
          className="pointer-events-none absolute -inset-1 rounded-full ring-2 ring-primary/70 animate-reveal-pulse"
        />
      )}
      {/* 첫 REVEAL_HINT_MS 동안 후광이 퍼진다 — 정지 화면에서 눈을 끄는 건 크기가 아니라 변화다.
          링만으로는 "여기 뭔가 있다"가 약해서, 도착 직후에만 한 겹 더 크게 말한다.

          🚫 손가락(게임 PopGame식 탭 튜토리얼)은 **넣었다가 뺐다**(사용자 판정 2026-07-31).
             재도입하려면 두 가지를 먼저 풀어야 한다 —
             ① 아바타 오른쪽 여백은 10~12px뿐이라(ChatBubble `gap-2.5 sm:gap-3`) 40px 손가락을
                옆에 두면 말풍선을 덮는다. 아래로 빼야 하는데 그러면 시선 흐름과 어긋난다.
             ② 링·후광·숨쉬기와 합쳐 한 아바타에 모션이 4개가 된다.

          ⚠️ pointer-events-none 필수 — 이 오버레이가 탭을 먹으면 아래 버튼도, 옆 영역의
          탭-스킵(S7)도 죽는다. 후광은 장식이고 실제 히트박스는 감싸는 button이다. */}
      {offerReveal && !hintExpired && (
        <span
          aria-hidden
          data-reveal-halo
          className="pointer-events-none absolute inset-0 z-10 rounded-full bg-primary/40 animate-ping motion-reduce:hidden"
        />
      )}
    </div>
  );

  if (!offerReveal) return shell;

  return (
    <button
      type="button"
      onClick={onReveal}
      aria-label={alt ? `${alt} 그림 보기` : "주인공 그림 보기"}
      // 터치 타깃 44px 보장(ui-ux-pro-max High) — 아바타는 48px이지만 규칙을 코드로 못박는다.
      // touch-action: 모바일 300ms 탭 지연 제거.
      // ⚠️ self-start + 고정 크기 필수 — 없으면 flex 라인 높이(실측 87px)만큼 세로로 늘어나
      //   말풍선 옆 빈 곳까지 이 버튼이 먹고, 그 영역의 탭-스킵(S7)이 초상 열기로 가로채인다.
      style={{ width: size, height: size }}
      className={cn(
        "relative flex-shrink-0 self-start rounded-full touch-target [touch-action:manipulation]",
        "cursor-pointer transition-transform duration-200 active:scale-95",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
        className,
      )}
    >
      {shell}
    </button>
  );
};
