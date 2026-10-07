import { m } from 'motion/react';
import type { CharacterType } from '@/lib/bookTypes';
import { cn } from '@/lib/utils';
import { CharacterGlyph } from '@/components/CharacterGlyph';
import { Mascot } from '@/components/ui/Mascot';
import { ACCENT_COLORS, hydrateSignature, SIGNATURE_ITEMS } from '@/lib/characterCreation';

/**
 * [S14 · 감사 C-1] 라이브 조립 프리뷰 — 폼 요약이 아니라 **만들어지는 중인 내 주인공**.
 *
 * [T6 2026-07-30 CEO] BookCreationCard 안에 갇혀 있어서 3단계(이야기 방향 = StoryDetailsCard)로
 * 넘어가는 순간 아이가 방금 만든 주인공이 화면에서 사라졌다. "캐릭터 설정이 **모든** 생성
 * 단계에 다 보여야 한다"는 요구로 이 파일로 추출한다 — 마크업 복제 금지(한 사실은 한 자리).
 *
 * 고른 것은 **칩 한 줄로만** 보여준다(사용자 판정 2026-07-31): 아이템이 아바타 배지 +
 * 텍스트 칩으로 두 번 나와 "같은 걸 왜 두 군데서"로 읽혔다. 글리프와 라벨을 한 칩에 합치고
 * 색 칩과 나란히 둔다. 색은 스와치 칩으로만 — ACCENT_COLORS는 비토큰 팔레트라 넓은 면에 못 쓴다.
 */
export type CharacterPreviewPanelProps = {
  /** 직접 입력한 종류 — 있으면 글리프 대신 텍스트 카드(글리프 없는 사각지대 방지) */
  customType?: string;
  /** 프리셋 종류 */
  type?: CharacterType | null;
  name?: string;
  /** 시그니처 라벨 — 프리셋 라벨이면 글리프가 붙고, 자유입력이면 텍스트만 */
  signatureLabel?: string;
  accentColor?: string;
  className?: string;
};

const popSpring = { type: 'spring', stiffness: 380, damping: 16 } as const;

export const CharacterPreviewPanel = ({
  customType,
  type,
  name,
  signatureLabel,
  accentColor,
  className,
}: CharacterPreviewPanelProps) => {
  const previewCustomType = (customType ?? '').trim();
  const previewType = !previewCustomType && type ? type : null;
  // 라벨 하나로 프리셋/자유입력을 되짚는다 — 호출부가 선택 인덱스를 들고 다니지 않아도 된다
  // (StoryDetailsCard는 확정된 Character.signatureItem 문자열만 갖고 있다).
  const signature = hydrateSignature(signatureLabel);
  const previewSignature = signature.index !== null ? SIGNATURE_ITEMS[signature.index] : null;
  const customSignature = signature.custom.trim();
  const previewAccent = ACCENT_COLORS.find((c) => c.value === accentColor) ?? null;

  return (
    /* [2026-08-14] **폰에서 이 패널을 낮춘다**(편집장 "이거 섹션 height 좀 더 compact").
       키를 정하는 것은 글이 아니라 **아바타 칸**이다(80px + 패딩 40 = 120px 고정).
       그래서 아바타 80→56, 패딩 20→14로 줄여 120 → 84px(−36)로 만든다. 폰의 첫 화면은
       이 패널 아래 "주인공 이름" 입력까지 보여야 하는 자리라 36px가 그대로 이득이다.
       `sm` 이상은 한 픽셀도 바뀌지 않는다. */
    <div className={cn('mx-5 mb-4 sm:mb-5 sm:mx-6', className)} data-creation-preview>
      <div className="flex items-center gap-3.5 sm:gap-5 rounded-2xl border border-border/60 bg-muted/25 p-3.5 sm:p-5">
        <div className="relative h-14 w-14 sm:h-20 sm:w-20 shrink-0" aria-hidden>
          {previewCustomType ? (
            /* key는 모드 단위로 고정 — 텍스트를 key에 넣으면 타이핑 글자마다 리마운트+팝 재생 */
            <m.span
              key="custom-type"
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={popSpring}
              className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-primary/60 bg-card p-1 sm:p-1.5 text-center text-[10px] sm:text-[11px] font-bold leading-tight break-keep text-foreground"
            >
              {previewCustomType.slice(0, 12)}
            </m.span>
          ) : previewType ? (
            <m.span key={previewType} initial={{ scale: 0.6, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={popSpring} className="block h-full w-full">
              <CharacterGlyph name={previewType} className="h-14 w-14 sm:h-20 sm:w-20" />
            </m.span>
          ) : (
            /* 미선택 — 점선 물음표는 "틀렸다"처럼 읽혔다. 부드러운 빈 자리로.
               ⚠️ 여기는 Mascot(자리표)이고 BrandFace(빨간머리)가 아니다. 이 칸은 아이가
               주인공을 고르는 순간 CharacterGlyph로 교체되는 **대기 자리**다 — 챗 왼쪽
               아바타가 초상 도착 전까지 마스코트인 것과 같은 상태다(2026-08-03 확정).
               얼굴을 넣으면 "내 주인공"이 이미 정해진 것으로 읽힌다. */
            <span className="flex h-full w-full items-center justify-center rounded-full bg-card/70 ring-1 ring-inset ring-border">
              {/* Mascot 크기는 인라인 style이라 클래스로 못 줄인다 → 감싼 칸을 축소한다.
                  🔴 **Mascot 자신에게 `scale-*`을 걸면 안 된다** — `animate-bob`이 keyframe에서
                     `transform`을 쓰므로 애니메이션이 그 scale을 통째로 덮어써 아무 일도
                     일어나지 않는다(2026-08-14 실측: 칸만 줄고 마스코트는 그대로였다).
                     감싼 칸의 transform은 자식 애니메이션과 곱해지므로 안전하다.
                  칸이 80→56이니 같은 비율(44/80)을 유지하려면 56×.55 ≈ 31 → scale .7 */}
              <span className="block scale-[0.7] sm:scale-100">
                <Mascot size={44} />
              </span>
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-1.5 sm:gap-2">
          {/* 임의값 11px → `text-xs`(12) [2026-08-23]. 이 킥커 하나 때문에 랜딩 첫
              뷰포트의 활자가 한 종 더 있었다 — 11px는 12px와 눈으로 구별되지 않으면서
              스케일만 늘린다. 임의값도 함께 갚는다.
              ⚠️ 이 주석에 `text-`+`[11px]` 형태를 **문자 그대로 쓰지 않는다** —
              `scripts/check_type_scale.mjs`가 주석·코드를 구분하지 않아 자기 자신을 세고,
              방금 갚은 1건이 상쇄돼 게이트 수치가 안 줄어든다(2026-08-23 실제로 그랬다). */}
          <span className="text-sm font-semibold uppercase tracking-[0.14em] text-muted-foreground">내 주인공</span>
          <p className={cn(
            'truncate text-lg sm:text-xl font-bold leading-tight',
            name?.trim() ? 'text-foreground' : 'text-muted-foreground',
          )}>
            {/* [카피 2026-10-07 · 편집장] 「이름을 알려 줄까요?」 → 「이름이 뭐예요?」.
               청유형 간접 요청보다 **직접 질문**이 짧고 아이 말에 가깝다. 이 칸은
               아이가 이름을 적기 전에만 보이는 자리표라 질문투가 자연스럽다. */}
            {name?.trim() || '이름이 뭐예요?'}
          </p>
          {(previewSignature || customSignature || previewAccent) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {(previewSignature || customSignature) && (
                <m.span
                  key={previewSignature ? `chip-${previewSignature.label}` : 'chip-custom'}
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={popSpring}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card py-1 pr-2.5 text-xs font-semibold text-foreground',
                    // 직접 입력한 아이템엔 글리프가 없다 — 그때도 pl-1.5면 글자가 테두리에 붙는다
                    previewSignature ? 'pl-1.5' : 'pl-2.5',
                  )}
                >
                  {/* 글리프+라벨을 한 칩에 — 배지로 따로 얹으면 같은 사실이 두 자리에 뜬다 */}
                  {previewSignature ? (
                    <CharacterGlyph name={previewSignature.glyph} className="h-4 w-4" />
                  ) : null}
                  {previewSignature?.label ?? customSignature}
                </m.span>
              )}
              {previewAccent && (
                <m.span
                  key={`chip-${previewAccent.value}`}
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={popSpring}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-card px-2.5 py-1 text-xs font-semibold text-foreground"
                >
                  <span className={cn('h-3 w-3 rounded-full ring-1 ring-inset ring-black/10', previewAccent.className)} />
                  {previewAccent.value}
                </m.span>
              )}
            </div>
          )}
        </div>
      </div>
      {/* 기대치 각주 — 한 번 지웠다가 되돌린 줄이다(사용자 판정 2026-07-31).
          지운 이유는 옛 문구가 고지사항 말투였기 때문이지 근거가 없어서가 아니었다:
          글리프 콜라주를 **완성 초상으로 오해**하면, 챗에서 진짜 초상이 열릴 때
          그게 축하가 아니라 "아까 건 틀렸었네"라는 정정으로 읽힌다(reviewer 지적).
          그래서 같은 사실을 약속으로 다시 쓴다 — "언제(이야기를 시작하면) ·
          무엇을 근거로(이걸 바탕으로) · 무엇이 되는지(진짜 모습)".
          "이야기를 시작하면"은 정확하다: 초상 생성은 StoryStudio 진입 시 시작된다
          (StoryStudio.tsx generatePortrait 호출부). 덤으로 아이에게 "이야기 안에서
          뭔가 나타난다"를 미리 심어 초상 탭-공개(ADR-0022) 인지도 조금 돕는다.
          종류를 고른 뒤부터 — 빈 패널 위에서 "이걸"은 가리킬 대상이 없다. */}
      {(previewCustomType || previewType) && (
        <p className="mt-2.5 px-1 text-[11px] leading-relaxed text-muted-foreground">
          이야기를 시작하면 이걸 바탕으로 진짜 모습을 그려줄게요.
        </p>
      )}
    </div>
  );
};
