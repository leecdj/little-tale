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
    <div className={cn('mx-5 mb-5 sm:mx-6', className)} data-creation-preview>
      <div className="flex items-center gap-5 rounded-2xl border border-border/60 bg-muted/25 p-5">
        <div className="relative h-20 w-20 shrink-0" aria-hidden>
          {previewCustomType ? (
            /* key는 모드 단위로 고정 — 텍스트를 key에 넣으면 타이핑 글자마다 리마운트+팝 재생 */
            <m.span
              key="custom-type"
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={popSpring}
              className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-primary/40 bg-card p-1.5 text-center text-[11px] font-bold leading-tight break-keep text-foreground"
            >
              {previewCustomType.slice(0, 12)}
            </m.span>
          ) : previewType ? (
            <m.span key={previewType} initial={{ scale: 0.6, rotate: -4 }} animate={{ scale: 1, rotate: 0 }} transition={popSpring} className="block h-full w-full">
              <CharacterGlyph name={previewType} className="h-20 w-20" />
            </m.span>
          ) : (
            /* 미선택 — 점선 물음표는 "틀렸다"처럼 읽혔다. 부드러운 빈 자리로.
               ⚠️ tone은 warm(기본값) — companion(민트)은 이 코드베이스 전역에서
               **AI 아바타 전용**이다(Mascot.tsx 계약, PreviewStory·PaywallGate·
               AvatarPortrait 전례). 캐릭터 생성 화면에서 쓰면 "내 주인공 자리"가
               "이야기 친구"로 읽힌다. 같은 카드 헤더 Mascot도 warm을 쓴다. */
            <span className="flex h-full w-full items-center justify-center rounded-full bg-card/70 ring-1 ring-inset ring-border">
              <Mascot size={44} />
            </span>
          )}
        </div>

        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">내 주인공</span>
          <p className={cn(
            'truncate text-xl font-bold leading-tight',
            name?.trim() ? 'text-foreground' : 'text-muted-foreground',
          )}>
            {name?.trim() || '이름을 지어줄까요?'}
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
