import { useFreeBookOffer } from '@/hooks/useFreeBookOffer';
import { landingCtaFace, landingPriceFace } from '@/lib/freeBook';
import { cn } from '@/lib/utils';

/**
 * 책 버튼 밑 한 줄 — [2026-10-21 두 테스트 개선 요청 PR1 #2] «첫 권은 끝까지 무료 · 카드 등록 없이»(ADR-0068).
 * 랜딩 큰 버튼과 **같은 판정**(`landingCtaFace`)을 탄다 — 이미 무료를 썼거나 돈을 낸 부모, 아직 모르는(pending) 동안에는
 * 지킬 수 없는 약속이라 «미리보기 무료»(누구에게나 참)로 말한다.
 */
export const FreeBookLine = ({ className }: { className?: string }) => {
  const { offer, mayHaveAccount } = useFreeBookOffer();
  const face = landingCtaFace(landingPriceFace(offer, mayHaveAccount));
  return (
    <p className={cn('text-center text-sm text-muted-foreground break-keep', className)}>
      {face === 'free' ? '첫 권은 끝까지 무료 · 카드 등록 없이' : '미리보기 무료 · 카드 등록 없이'}
    </p>
  );
};
