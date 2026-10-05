import { useEffect, useRef, useState } from "react";
import { chatShellCopy } from "@/lib/chatShellCopy";
import { cn } from "@/lib/utils";
import { AvatarPortrait } from "@/components/ui/AvatarPortrait";
import type { FaceBox } from "@/lib/faceCrop";
import { choiceCardArt, nextImgRetryDelayMs, stripLeadingEmoji } from "@/lib/choiceCardArt";
import { cardTone } from "@/lib/cardTone";
import { themeGlyphName } from "@/lib/gameGlyphs";
import { GameGlyph } from "@/components/GameGlyph";

interface ChatBubbleProps {
  /** 챗 화면의 언어(서버 판정값). 이름표 폴백이 이걸 따른다. */
  language?: string;
  message: string;
  isAI?: boolean;
  className?: string;
  characterName?: string;
  characterImageUrl?: string;
  aiName?: string;
  aiImageUrl?: string;
  /**
   * 🔴 **아바타 자리를 통째로 없앤다** — 무대 띠처럼 「동그란 얼굴을 안 쓰는」 화면용.
   *
   * ⚠️ `aiImageUrl`·`authorFaceUrl` 을 `undefined` 로 비우는 것으로는 **안 사라진다.**
   *    `AvatarPortrait` 는 URL 이 없으면 빈 자리가 아니라 `<Mascot>`(코랄 원 + SVG 얼굴)을
   *    그리는 것이 계약이기 때문이다(「URL이 없거나 로드 실패 = 마스코트만」).
   *    2026-10-05 에 그 전제를 틀리게 알고 「아바타 0개」라고 보고했다가 검수에서 잡혔다 —
   *    계측이 `<img>` 만 세고 있어서 테스트도 초록이었다.
   *    없애려는 쪽은 **이 신호를 명시적으로 내려야** 한다.
   */
  hideAvatar?: boolean;
  /** 작가(아이) 얼굴 아바타 URL — companion 모드 사용자 메시지에서 핑크 마스코트 대신 얼굴 표시 */
  authorFaceUrl?: string;
  /** 그 초상의 Vision 얼굴 상자 — 오른쪽(아이) 아바타 전용. 없으면 픽셀 폴백. */
  characterFaceBox?: FaceBox;
  /** 힌트 카드로 답한 사용자 메시지 — 텍스트 버블 대신 선택한 카드(사진+글귀)를 그대로 렌더 */
  hintCard?: { id?: string };
  /** 카드 크롬 톤·글리프 폴백용 스토리 테마 (hintCard 렌더에만 사용) */
  theme?: string;
  /**
   * 무대 모드(장면 배경이 깔린 채팅) 여부. true면 AI 버블이 반투명 머티리얼이 된다.
   * 배경이 없는 경로에서 유리를 쓰면 흰 위에 흰 것이라 의미가 없어 무대 모드 한정.
   */
  onStage?: boolean;
  /**
   * [S10] AI 아바타 숨쉬기 — 호출부(StudioChatLog)가 **마지막 AI 메시지에만** 켠다.
   * 스크롤백 전체에 걸면 모든 아바타가 위상 동기로 동시 맥동(과자극). 기본 off.
   */
  breatheAvatar?: boolean;
  /** [초상 탭-공개] AI 아바타에 "열 수 있음" 신호 — 호출부가 활성 아바타 하나에만 켠다 */
  revealAvatar?: boolean;
  onAvatarReveal?: () => void;
  /**
   * [살아 있는 무대] **찢은 종이** 말풍선 (ADR-0060). 유리 대신 종이, 아바타·이름표 없음.
   *
   * 왜 아바타·이름표가 없나: 밴드 바로 아래에 **밀리 본인이 서 있다.** 화자가 그림으로
   * 이미 보이는데 얼굴 칩과 이름표를 또 붙이면 «같은 말을 세 번» 하는 것이고, 종이 쪽지에
   * 칩이 붙어 쪽지로 안 읽힌다.
   * ✅ 아바타를 지워도 죽는 배선이 없음을 확인했다 — `revealAvatar` 를 켜는 `portraitRevealable`
   *    은 StoryStudio 가 **넘기지 않는다**(ADR-0045 결정 2: 초상을 여는 문은 편지 하나).
   *
   * 🔴 플래그를 여기서 읽지 않는다 — 호출부(StudioChatLog)가 판정해 내린다. 이 컴포넌트는
   *    flag OFF 폴백 경로와 공용이라, 여기서 플래그를 읽으면 두 경로가 한 파일에서 엉킨다(절대룰 #6).
   */
  paper?: boolean;
}

/** 선택지 카드(ChoiceCard)와 동일 크롬의 미니 카드 — 채팅 히스토리용 (탭 불가·체크 없음) */
const HintCardBody = ({ id, theme, label }: { id?: string; theme?: string; label: string }) => {
  // [T3 누락 호출부 2026-08-01] ChoiceCards는 T3(69f30195)에서 점증 재시도를
  // 받았는데 이 미니 카드만 빠져 있었다 — 일회성 로드 실패(모바일 순단)가 곧바로 영구 글리프로
  // 굳는다. 그런데 이 카드는 **스크롤백에 계속 남는** 유일한 카드라 아이 눈에 가장 오래 보인다:
  // "고른 카드만 그림이 없다"로 보이는 자리가 여기다. 규약은 ChoiceCards와 동일하게 맞춘다
  // (지연 재시도 2회 → 소진 후에만 글리프 = "절대 깨지지 않음" 계약 유지).
  const [imgFails, setImgFails] = useState(0);
  const [imgFailed, setImgFailed] = useState(false); // 재시도 소진 → 글리프 확정
  const [imgLoaded, setImgLoaded] = useState(false); // 성공 전 투명 — 깨진 아이콘 은폐
  const retryTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    return () => {
      if (retryTimerRef.current) clearTimeout(retryTimerRef.current);
    };
  }, []);
  const tone = cardTone(theme);
  const art = choiceCardArt({ id });
  const showImage = art.kind === "image" && !imgFailed;

  return (
    <div
      className={cn(
        // 선택 결과 카드는 아이가 "내가 고른 것"을 확인하는 대상 — 기존 w-36/w-52 대비 +20%
        "w-[173px] sm:w-[250px] self-end overflow-hidden rounded-2xl border-2 bg-card shadow-lg",
        tone.border,
      )}
    >
      <span className={cn("relative flex aspect-square w-full items-center justify-center", tone.tile)}>
        {showImage ? (
          <img
            key={imgFails} // 실패마다 리마운트 → 브라우저가 재요청한다
            src={art.src}
            alt=""
            className={cn(
              "h-full w-full object-cover transition-opacity duration-200",
              imgLoaded ? "opacity-100" : "opacity-0",
            )}
            onLoad={() => setImgLoaded(true)}
            onError={() => {
              const delay = nextImgRetryDelayMs(imgFails);
              if (delay === null) {
                setImgFailed(true); // 소진 — 글리프 확정
                return;
              }
              retryTimerRef.current = setTimeout(() => setImgFails((n) => n + 1), delay);
            }}
          />
        ) : (
          <GameGlyph name={themeGlyphName(theme)} className="h-12 w-12 drop-shadow-sm" />
        )}
      </span>
      <span
        className={cn(
          "block w-full px-2.5 py-2 text-center text-[15px] sm:text-base font-semibold leading-snug break-keep text-foreground",
          tone.band,
        )}
      >
        {stripLeadingEmoji(label)}
      </span>
    </div>
  );
};

export const ChatBubble = ({
  message,
  isAI = false,
  className,
  characterName,
  characterImageUrl,
  aiName,
  aiImageUrl,
  hideAvatar = false,
  language,
  authorFaceUrl,
  characterFaceBox,
  hintCard,
  theme,
  onStage = false,
  breatheAvatar = false,
  revealAvatar = false,
  onAvatarReveal,
  paper = false,
}: ChatBubbleProps) => {
  const displayName = isAI ? (aiName ?? chatShellCopy(language).storyFriend) : characterName;

  /* [살아 있는 무대] 찢은 종이 쪽지 — 아바타·이름표 없이 종이 하나만. 사유는 `paper` prop 주석. */
  if (paper) {
    return (
      <div
        data-stage-paper
        /* 🔴 여백까지 **편집장이 고른 시안(`.ln`) 값 그대로**다 — 14 / 19 / 22px.
           내가 한 번은 「더 나아 보이게」 고쳤고(반려), 한 번은 **더 오래된 목업의 값**을
           집어 왔다(여백·모서리·그림자가 다 달랐다). 경위 = index.css `.stage-paper` 주석. */
        className={cn(
          "w-fit max-w-full px-[19px] pt-[14px] pb-[22px]",
          "stage-paper stage-paper-torn stage-paper-new",
          className,
        )}
      >
        {/* 글자 크기는 ADR-0060 확정 20/22 (DESIGN.md §2 등재). `break-keep` = 한국어 단어 중간 줄바꿈 금지.
            색도 시안 값 #33291d 그대로 — 토큰이 아닌 이유는 이 종이에만 쓰는 잉크색이라서다.
            바꾸려면 시안을 같이 고친다. */}
        <p className="stage-paper-ink break-keep text-[20px] font-bold leading-[1.45] text-[#33291d] md:text-[22px]">
          {message}
        </p>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex gap-2.5 sm:gap-3 animate-fade-in",
        isAI ? "justify-start" : "justify-end",
        className,
      )}
    >
      {isAI && !hideAvatar && (
        /* [ADR-0048] 왼쪽 = 밀리. **이미 얼굴 컷이라 줌을 끈다** — 켜면 1.6배가 더 들어가
           이마와 턱이 잘린다. 종전에 여기 줌이 켜져 있던 건 왼쪽이 «전신 장면 초상»이던 시절의
           설정이고, 스왑과 함께 반대쪽으로 옮겨갔다. */
        <AvatarPortrait
          imageUrl={aiImageUrl}
          alt={aiName || "이야기 친구"}
          zoom={false}
          breathe={breatheAvatar}
          revealable={revealAvatar}
          onReveal={onAvatarReveal}
        />
      )}

      <div className="flex flex-col gap-1 max-w-[85%] sm:max-w-[75%]">
        {/* 화자 이름표는 **말풍선 밖**, 즉 장면 배경 위에 직접 놓인다.
            배경 농도를 0.92로 올리자 실측 대비가 3.08:1까지 떨어져 AA(4.5) 미달이 됐다
            (2026-07-26 픽셀 실측 — 밝은 하늘 6.93 / 어두운 잎사귀 3.08).
            ⚠️ 이 위험은 0.78 시점 주석에 이미 적어뒀는데 농도를 올리며 확인하지 않았다.
            → 무대에서는 얇은 유리 칩을 깔아 **배경이 무엇이든 같은 세기로** 읽히게 한다.
            말풍선(thick)보다 얇은 regular를 쓰는 이유: 이름표는 보조 정보라
            본문보다 강해지면 시선이 분산된다 — "집중은 채팅에" 원칙.

            [편집장 2026-08-30] **밀리 이름표만 유리에서 크림 노랑으로.** 왼쪽 아바타 배경과
            같은 값(`--milli-cream`, author-face.webp 실측 #fbedd0)이라 이름표가 얼굴에
            붙는다 — 화자가 색으로 먼저 읽힌다. 유리는 배경을 비추므로 장면마다 다른 색이
            됐고, 그래서 이름표가 «누구»가 아니라 «어디»를 말하고 있었다.
            ⚠️ 아이(오른쪽) 이름표는 유리 그대로다. 둘 다 색을 가지면 대비가 사라지고,
               오른쪽은 코랄 말풍선이 이미 «나»를 말한다.
            ⚠️ 무대(onStage) 한정 — flag OFF 폴백 경로의 렌더는 그대로다(절대룰 #6). */}
        {displayName && (
          <span
            className={cn(
              "text-sm font-medium px-1 text-foreground w-fit",
              onStage && "rounded-full px-2 py-0.5 shadow-sm",
              onStage && (isAI ? "bg-milli-cream border border-gold/40" : "material-regular"),
              !isAI && "text-right self-end",
            )}
          >
            {displayName}
          </span>
        )}

        {!isAI && hintCard ? (
          <HintCardBody id={hintCard.id} theme={theme} label={message} />
        ) : (
          <div
            className={cn(
              "px-4 py-3 sm:px-5 sm:py-3.5 shadow-sm transition-all",
              isAI
                ? cn(
                    "text-card-foreground rounded-[18px_18px_18px_5px] border",
                    // 무대에서는 유리 — 장면이 비쳐 "무대 안에서 대화하는" 느낌이 된다.
                    // 테두리를 흰빛으로 올려 유리 가장자리의 빛을 만든다(머티리얼 관례).
                    //
                    // [편집장 2026-08-31] 면 색만 크림으로 — 투명도·블러는 `material-thick`과
                    // 동일하다(`material-thick-milli`, index.css). 이름표·아바타와 같은 노랑이라
                    // 왼쪽 말풍선이 «밀리의 말»로 색부터 읽힌다. 테두리(흰빛 유리 가장자리)와
                    // 안쪽 하이라이트는 그대로 둔다 — 바꾼 것은 «채팅버블색만».
                    // ⚠️ 무대 한정. flag OFF 폴백 경로(bg-card)는 손대지 않는다(절대룰 #6).
                    onStage
                      ? "material-thick-milli border-white/60 shadow-[inset_0_1px_0_hsl(var(--card)/.7)]"
                      : "bg-card border-border/60",
                  )
                : "bg-primary text-primary-foreground rounded-[20px_20px_6px_20px] shadow-[0_4px_12px_hsl(12_80%_60%/.25)]",
            )}
          >
            <p className="text-[18px] sm:text-[20px] leading-relaxed break-keep font-medium">{message}</p>
          </div>
        )}
      </div>

      {!isAI && !hideAvatar &&
        (characterImageUrl ? (
          <AvatarPortrait imageUrl={characterImageUrl} alt={characterName || "캐릭터"} faceBox={characterFaceBox} />
        ) : (
          /* [ADR-0048] 오른쪽 = 아이가 만든 **전신 장면 초상**이라 얼굴 줌을 켠다.
             종전엔 여기가 브랜드 얼굴(이미 얼굴 컷)이라 zoom={false}였다 — 스왑과 함께 뒤집힌다.
             ⚠️ 지금 줌은 고정 1.6배·상단 22% 기준이라 캐릭터 프레이밍이 다르면 얼굴이 잘리거나
                몸이 비친다(편집장 지적). 초상별 얼굴 박스로 가는 것은 별도 작업 — AvatarPortrait 주석. */
          <AvatarPortrait
            imageUrl={authorFaceUrl}
            alt={characterName || "주인공"}
            faceBox={characterFaceBox}
          />
        ))}
    </div>
  );
};
