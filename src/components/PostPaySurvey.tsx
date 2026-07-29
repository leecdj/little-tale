/**
 * 결제 후 3문항 만족도 서베이 카드 (F10 — 2026-07-29 마케팅 감사).
 *
 * 익명 계약(개인정보 처리방침 §추적 도구 미사용과 정합):
 * - 서버로 가는 것은 {book,child,reco} 정수 점수뿐 — 자유입력 없음, 유저 연결 저장 없음
 *   (엣지 submit-survey가 funnel_events 카운터로만 집계).
 * - 제출/닫기 여부는 이 기기(localStorage/sessionStorage)에만 남는다.
 *
 * 노출 계약: 결제 완료(hasPaidDigital) 화면에서만 렌더 — 호출부(PreviewStory 완성 섹션)가 보장.
 * 이미지 생성 진행 여부와 무관하게 묻는다(만족도는 이야기·경험에 대한 질문이라서).
 */
import { useState } from "react";
import { Star } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import {
  SURVEY_QUESTIONS,
  SURVEY_MIN_SCORE,
  SURVEY_MAX_SCORE,
  isCompleteSurvey,
  surveyDoneStorageKey,
  type SurveyKey,
} from "@/lib/postPaySurvey";
import { cn } from "@/lib/utils";

const DISMISS_SESSION_KEY = "surveyDismissed";

function readDone(storyId: string | null | undefined): boolean {
  try {
    return localStorage.getItem(surveyDoneStorageKey(storyId)) === "true";
  } catch {
    return false; // 저장소 접근 불가(프라이빗 모드 등)면 그냥 보여준다 — 치명 경로 아님
  }
}

function readDismissed(): boolean {
  try {
    return sessionStorage.getItem(DISMISS_SESSION_KEY) === "true";
  } catch {
    return false;
  }
}

export const PostPaySurvey = ({ storyId }: { storyId: string | null }) => {
  const [draft, setDraft] = useState<Partial<Record<SurveyKey, number>>>({});
  const [phase, setPhase] = useState<"idle" | "submitting" | "thanks">("idle");
  const [softError, setSoftError] = useState(false);
  const [hidden, setHidden] = useState(() => readDone(storyId) || readDismissed());

  if (hidden) return null;

  const submit = async () => {
    if (!isCompleteSurvey(draft) || phase === "submitting") return;
    setPhase("submitting");
    setSoftError(false);
    const { data, error } = await supabase.functions.invoke("submit-survey", { body: draft });
    const ok = !error && !!(data as { ok?: boolean } | null)?.ok;
    if (!ok) {
      // 서베이는 본 흐름이 아니다 — 조용히 재시도 가능 상태로 되돌린다(감사 F7 정직 UX).
      setPhase("idle");
      setSoftError(true);
      return;
    }
    try {
      localStorage.setItem(surveyDoneStorageKey(storyId), "true");
    } catch {
      /* 저장 실패 시 다음 방문에 다시 보일 뿐 — 무해 */
    }
    setPhase("thanks");
  };

  const dismiss = () => {
    try {
      sessionStorage.setItem(DISMISS_SESSION_KEY, "true");
    } catch {
      /* no-op */
    }
    setHidden(true);
  };

  if (phase === "thanks") {
    return (
      <div className="bg-card rounded-xl border border-border/60 p-5 text-center">
        <p className="text-sm font-semibold text-foreground break-keep">
          들려주셔서 고마워요!
        </p>
        <p className="text-xs text-muted-foreground mt-1 break-keep">
          다음 이야기를 더 좋게 만드는 데 소중히 쓸게요.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-card rounded-xl border border-border/60 p-5 space-y-4">
      <div className="text-center space-y-1">
        <h3 className="font-bold text-foreground text-sm">오늘의 책, 어땠나요?</h3>
        <p className="text-[11px] text-muted-foreground break-keep">
          답변은 익명으로 집계돼요 — 이름·이메일은 저장되지 않아요.
        </p>
      </div>

      {SURVEY_QUESTIONS.map(({ key, label }) => (
        <div key={key} className="space-y-1.5">
          <p className="text-xs font-semibold text-foreground/85 break-keep">{label}</p>
          <div role="radiogroup" aria-label={label} className="flex justify-center gap-1">
            {Array.from({ length: SURVEY_MAX_SCORE }, (_, i) => i + 1).map((score) => {
              const active = (draft[key] ?? 0) >= score;
              /* roving tabIndex(ARIA radiogroup) — 그룹당 Tab 스톱 1개(선택값, 없으면 1점).
                 화살표로 이웃 별을 선택+포커스 이동. 별 5개가 전부 Tab 스톱이면
                 키보드 사용자가 서베이 하나에 15번 Tab을 눌러야 한다. */
              const tabbable = draft[key] === score || (draft[key] == null && score === SURVEY_MIN_SCORE);
              return (
                <button
                  key={score}
                  type="button"
                  role="radio"
                  aria-checked={draft[key] === score}
                  aria-label={`${score}점`}
                  tabIndex={tabbable ? 0 : -1}
                  onClick={() => setDraft((d) => ({ ...d, [key]: score }))}
                  onKeyDown={(e) => {
                    const next =
                      e.key === "ArrowRight" || e.key === "ArrowUp"
                        ? Math.min(score + 1, SURVEY_MAX_SCORE)
                        : e.key === "ArrowLeft" || e.key === "ArrowDown"
                          ? Math.max(score - 1, SURVEY_MIN_SCORE)
                          : null;
                    if (next === null) return;
                    e.preventDefault();
                    if (next === score) return;
                    setDraft((d) => ({ ...d, [key]: next }));
                    const sibling =
                      next > score ? e.currentTarget.nextElementSibling : e.currentTarget.previousElementSibling;
                    (sibling as HTMLButtonElement | null)?.focus();
                  }}
                  className="h-10 w-10 grid place-items-center rounded-full touch-target
                    active:scale-95 transition-transform"
                >
                  <Star
                    className={cn(
                      "w-6 h-6 transition-colors",
                      active ? "text-gold fill-current" : "text-muted-foreground/35",
                    )}
                    aria-hidden
                  />
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {softError && (
        <p className="text-xs text-destructive text-center break-keep">
          지금은 보낼 수 없었어요 — 잠시 후 다시 눌러 주세요.
        </p>
      )}

      <div className="space-y-1.5">
        <Button
          variant="hero"
          size="lg"
          onClick={submit}
          disabled={!isCompleteSurvey(draft) || phase === "submitting"}
          className="w-full rounded-full touch-target-lg"
        >
          {phase === "submitting" ? "보내는 중…" : "의견 보내기"}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={dismiss}
          className="w-full text-muted-foreground"
        >
          다음에요
        </Button>
      </div>
    </div>
  );
};
