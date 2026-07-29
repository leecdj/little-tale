/**
 * ParentalGate — 결제 시트 앞 어른 확인 스텝 (감사 P0-3, ADR 후보 아님 — 관례 채택).
 *
 * 로그인-재방문 유저는 결제 CTA → "결제하기" 원탭으로 결제가 끝났다(동의 이력 있으면
 * 체크박스도 생략). 4~8세 대상 앱의 결제 관문 표준(앱스토어 parental gate 관례)인
 * "꾹 누르기"를 세운다 — 어린 아동의 우발 탭은 막고 어른에게는 2초의 마찰.
 * 계정 생성 경로는 4필드 타이핑이 사실상의 어른 확인이라 이 게이트를 거치지 않는다.
 *
 * 진행 로직은 src/lib/parentalGate.ts(순수, node:test)가 담당하고 여기는 렌더만.
 * 진행 바는 기능성(대기 표시)이라 reduced-motion에서도 유지한다(index.css 정책과 동일).
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { PARENTAL_HOLD_MS, holdProgress, isHoldComplete } from "@/lib/parentalGate";

export function ParentalGate({ onVerified }: { onVerified: () => void }) {
  const [progress, setProgress] = useState(0);
  const startedAtRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const doneRef = useRef(false); // onVerified 1회 보장 (rAF 마지막 프레임 중복 방지)

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const tick = useCallback(() => {
    const now = performance.now();
    setProgress(holdProgress(startedAtRef.current, now));
    if (isHoldComplete(startedAtRef.current, now)) {
      if (!doneRef.current) {
        doneRef.current = true;
        stopLoop();
        onVerified();
      }
      return;
    }
    rafRef.current = requestAnimationFrame(tick);
  }, [onVerified, stopLoop]);

  const startHold = useCallback(() => {
    if (doneRef.current) return;
    startedAtRef.current = performance.now();
    stopLoop();
    rafRef.current = requestAnimationFrame(tick);
  }, [stopLoop, tick]);

  const cancelHold = useCallback(() => {
    if (doneRef.current) return;
    startedAtRef.current = null;
    stopLoop();
    setProgress(0);
  }, [stopLoop]);

  useEffect(() => stopLoop, [stopLoop]);

  return (
    <div className="flex flex-col items-center gap-3 py-4 text-center">
      <ShieldCheck className="h-8 w-8 text-primary" aria-hidden />
      <p className="text-base font-bold text-foreground break-keep">여기부터는 부모님과 함께해요</p>
      <p className="text-sm text-muted-foreground break-keep">
        결제는 어른 확인이 필요해요. 아래 단추를 <strong>{PARENTAL_HOLD_MS / 1000}초 동안 꾹</strong> 눌러 주세요.
      </p>
      <button
        type="button"
        aria-label="어른 확인 — 2초 동안 길게 누르기 (키보드는 Enter나 스페이스를 길게)"
        onPointerDown={startHold}
        onPointerUp={cancelHold}
        onPointerLeave={cancelHold}
        onPointerCancel={cancelHold}
        // 키보드 경로 — 네이티브 button을 Enter/Space로 누르면 PointerEvent가 안 나므로
        // 이 핸들러가 없으면 키보드 전용 사용자는 게이트를 영영 통과할 수 없다(=결제 불가).
        // keydown은 길게 누르면 반복 발화하므로 repeat는 무시해 시작 시각을 보존한다.
        onKeyDown={(e) => {
          if (e.key !== "Enter" && e.key !== " ") return;
          e.preventDefault(); // Space의 기본 click(=즉시 활성화)·스크롤 차단
          if (e.repeat) return;
          startHold();
        }}
        onKeyUp={(e) => {
          if (e.key === "Enter" || e.key === " ") cancelHold();
        }}
        onBlur={cancelHold}
        onContextMenu={(e) => e.preventDefault()}
        className="relative h-12 w-full touch-none select-none overflow-hidden rounded-xl border border-primary/40 bg-card font-bold text-primary active:scale-[0.99]"
      >
        {/* 진행 바 — 홀드 중에만 차오른다. transition 없이 rAF 값 그대로(손 떼면 즉시 0) */}
        <span
          aria-hidden
          className="absolute inset-y-0 left-0 bg-primary/15"
          style={{ width: `${Math.round(progress * 100)}%` }}
        />
        <span className="relative">{progress > 0 ? "계속 누르고 계세요…" : "꾹 눌러서 어른 확인"}</span>
      </button>
    </div>
  );
}
