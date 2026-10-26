/**
 * ShareInvite — 두 리포트 끝의 «다른 엄마에게도 알려 주기» 칸. [2026-10-26 리포트 본문 개편 — 공유: 결과 카드 + «너네 아이는?» 초대]
 *
 * 버튼 셋:
 *  - 카카오톡: 로그인과 같은 SDK 로 피드 공유(결과 한 줄 + «나도 해 보기» → 테스트 주소). 막히면 폰 공유 창 → 그것도 없으면 글 복사.
 *  - 인스타 스토리: 웹에서 스토리로 바로 올리는 길이 없다 — 결과 카드 그림을 저장하고 «스토리에 올려 보세요»로 안내.
 *  - 링크 복사: 초대 글 + 주소.
 * 받는 사람이 누르는 주소엔 `?src=share` 를 붙인다 — 공유로 온 방문이 계기판 «공유 링크» 갈래로 잡힌다. 이름은 세션에만 살고 서버로 안 간다
 * (사람이 직접 보내는 글에만 들어간다).
 */
import { useEffect, useState } from 'react';
import { Download, Link2, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { prefetchKakaoSdk, shareToKakao } from '@/lib/kakaoTalkLogin';
import { trackFunnel } from '@/lib/funnelClient';

export const ShareInvite = ({
  testPath, inviteText, kakaoTitle, kakaoDesc, onSaveCard, stage,
}: {
  /** '/child-report' | '/parenting-test' */
  testPath: string;
  /** 링크 복사·폰 공유 창에 들어갈 초대 글(«우리 아이는 깊은 관찰가형이래요. 너네 아이는?»). */
  inviteText: string;
  kakaoTitle: string;
  kakaoDesc: string;
  /** 결과 카드 그림 저장(인스타 스토리용) — 각 리포트의 캔버스 그리기를 그대로 쓴다. */
  onSaveCard: () => Promise<void>;
  stage: 'creport_shared' | 'ptest_shared';
}) => {
  const [note, setNote] = useState<string | null>(null);
  /* [검수 경고] 첫 탭에 SDK 를 받으면 사용자 동작이 끊겨 카카오 창이 막힐 수 있다 — 결과가 뜰 때 미리 받아 둔다. */
  useEffect(() => { prefetchKakaoSdk(); }, []);
  const url = `https://littletale.co.kr${testPath}?src=share`;

  const copy = async (text: string, done: string) => {
    try { await navigator.clipboard.writeText(text); setNote(done); } catch { setNote('복사하지 못했어요. 주소를 길게 눌러 복사해 주세요: ' + url); }
  };
  const kakao = async () => {
    void trackFunnel(stage);
    const ok = await shareToKakao({ title: kakaoTitle, description: kakaoDesc, imageUrl: 'https://littletale.co.kr/og-image.jpg', url, buttonTitle: '나도 해 보기' });
    if (ok) return;
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    try {
      if (nav.share) { await nav.share({ text: inviteText, url }); return; }
    } catch { return; /* 공유 창을 닫았다 */ }
    await copy(`${inviteText} ${url}`, '초대 글을 복사했어요. 카카오톡에 붙여 넣어 보내 주세요.');
  };
  const insta = async () => {
    void trackFunnel(stage);
    await onSaveCard();
    setNote('결과 카드를 저장했어요. 인스타그램 스토리에 올려 보세요.');
  };
  const link = async () => {
    void trackFunnel(stage);
    await copy(`${inviteText} ${url}`, '초대 글과 주소를 복사했어요.');
  };

  return (
    <section className="flex flex-col gap-3 rounded-2xl bg-card p-5 shadow-sm" aria-label="다른 엄마에게도 알려 주기">
      <p className="text-base font-semibold break-keep">다른 엄마에게도 알려 주기</p>
      <p className="text-sm text-muted-foreground break-keep">{inviteText}</p>
      <div className="grid grid-cols-3 gap-2">
        <Button variant="outline" className="min-h-12 flex-col gap-0.5 px-1 text-xs" onClick={kakao}><MessageCircle aria-hidden className="h-4 w-4" />카카오톡</Button>
        <Button variant="outline" className="min-h-12 flex-col gap-0.5 px-1 text-xs" onClick={insta}><Download aria-hidden className="h-4 w-4" />인스타 스토리</Button>
        <Button variant="outline" className="min-h-12 flex-col gap-0.5 px-1 text-xs" onClick={link}><Link2 aria-hidden className="h-4 w-4" />링크 복사</Button>
      </div>
      {note && <p role="status" className="text-sm text-muted-foreground break-keep">{note}</p>}
    </section>
  );
};
