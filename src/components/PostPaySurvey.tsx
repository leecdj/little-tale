/**
 * 결제 후 3문항 만족도 서베이 카드 (F10 — 2026-07-29 마케팅 감사).
 *
 * 익명 계약(개인정보 처리방침 §2 수집 항목과 정합):
 * - 점수 {book,child,reco}는 유저 연결 없이 funnel_events 카운터로만 집계된다.
 * - **선택 자유서술(2026-07-31 추가)** — 쓰면 `survey_comments`에 저장되지만 그 표에는
 *   작성자 식별 컬럼이 없고 날짜만 남는다. **전화번호·이메일·URL**은 서버가 지운다
 *   (`_shared/surveyComment.ts` — SNS 아이디·핸들은 못 잡는다. 문구를 그보다 넓히지 말 것).
 *   ⚠️ 이 항목 때문에 개인정보처리방침 §2 표에 행이 추가됐다 — 문구를 바꾸려면 그 표도 같이.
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
  COMMENT_MAX_LENGTH,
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

export const PostPaySurvey = ({
  storyId,
  className,
}: {
  storyId: string | null;
  /** 완독 화면 2열 레이아웃에 들어갈 때 폭 클래스를 부모가 준다(md:flex-1). */
  className?: string;
}) => {
  const [draft, setDraft] = useState<Partial<Record<SurveyKey, number>>>({});
  /** 선택 자유서술 — 비어 있어도 제출된다(별 3개만 필수). */
  const [comment, setComment] = useState("");
  const [phase, setPhase] = useState<"idle" | "submitting" | "thanks">("idle");
  const [softError, setSoftError] = useState(false);
  const [hidden, setHidden] = useState(() => readDone(storyId) || readDismissed());

  if (hidden) return null;

  const submit = async () => {
    if (!isCompleteSurvey(draft) || phase === "submitting") return;
    setPhase("submitting");
    setSoftError(false);
    // comment는 **비었으면 아예 보내지 않는다** — 서버가 빈 문자열을 받고 판단하게 하는 것보다
    // 필드 자체가 없는 편이 계약이 좁고, 엣지의 "허용 필드 외 거부" 검사와도 잘 맞는다.
    const trimmed = comment.trim();
    const { data, error } = await supabase.functions.invoke("submit-survey", {
      body: trimmed ? { ...draft, comment: trimmed } : draft,
    });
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
      <div className={cn("bg-card rounded-xl border border-border/60 p-5 text-center grid place-content-center", className)}>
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
    <div className={cn("bg-card rounded-xl border border-border/60 p-5 flex flex-col gap-4", className)}>
      <div className="text-center space-y-1">
        <h3 className="font-bold text-foreground text-sm">오늘의 책, 어땠나요?</h3>
        {/* 🔴 이 문구는 **구현과 일치해야 한다**. 자유서술이 생기면서 "이름·이메일은 저장되지
            않아요"만으로는 부족해졌다 — 글도 저장되지만 누가 썼는지는 남지 않는다는 사실을
            그대로 말한다. 지운다는 것도 미리 알려야 서버 제거가 조용한 변조가 아니다.
            ⚠️ "연락처"처럼 넓히지 말 것 — 서버가 잡는 건 전화번호·이메일·URL뿐이다. */}
        <p className="text-[11px] text-muted-foreground break-keep">
          누가 썼는지는 저장하지 않아요 — 전화번호·이메일은 지우고 보관해요.
        </p>
      </div>

      {/* [레이아웃 2026-07-31] 라벨과 별을 **한 줄**로 — 문항당 2줄이던 것이 1줄이 되어
          카드 세로가 절반이 된다(완독 화면이 너무 길다는 편집장 지적). 좁은 폭에서 라벨이
          감기면 별이 밀리므로 라벨은 `min-w-0 break-keep`, 별 묶음은 `shrink-0`으로 고정.
          ⚠️ 모바일(390px)에서 라벨이 2줄로 감기는 건 **의도된 타협**이다 — `touch-target`이
          별 버튼에 min 44px를 강제해(5개 = 220px) 라벨 몫이 ~100px밖에 안 남는다.
          1줄로 만들려면 탭 영역을 44px 아래로 깎아야 하므로 하지 않는다(접근성 후퇴).
          별 크기를 줄이는 "개선"은 min-width에 막혀 효과도 없다. */}
      <div className="space-y-3">
      {SURVEY_QUESTIONS.map(({ key, label }) => (
        <div key={key} className="flex items-center justify-between gap-2">
          <p className="text-xs font-semibold text-foreground/85 break-keep min-w-0">{label}</p>
          <div role="radiogroup" aria-label={label} className="flex gap-0.5 shrink-0">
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
                  className="h-9 w-9 grid place-items-center rounded-full touch-target
                    active:scale-95 transition-transform"
                >
                  <Star
                    className={cn(
                      "w-[22px] h-[22px] transition-colors",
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
      </div>

      {/* 선택 자유서술 — 별점 **아래**에 둔다. 위에 두면 빈 입력창이 문턱처럼 보여
          점수만 주려던 사람도 멈칫한다(응답률 손해). 라벨에 "선택"을 명시. */}
      <div className="space-y-1.5">
        <label
          htmlFor="survey-comment"
          className="text-xs font-semibold text-foreground/85 break-keep block"
        >
          더 하고 싶은 말 <span className="font-normal text-muted-foreground">(선택)</span>
        </label>
        <textarea
          id="survey-comment"
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            // 쓰는 만큼 늘어난다 — 기본 2줄로 카드를 짧게 유지하되, 몇 문장 쓰는 사람이
            // 2줄 스크롤 안에 갇히지 않게. 상한(≈6줄)을 둬 카드가 화면을 먹지 않게 막는다.
            const el = e.currentTarget;
            el.style.height = "auto";
            el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
          }}
          maxLength={COMMENT_MAX_LENGTH}
          rows={2}
          placeholder="어떤 점이 좋았는지, 뭐가 아쉬웠는지 편하게 적어 주세요."
          className="w-full resize-none rounded-lg border border-border bg-background px-3 py-2
            text-[13px] text-foreground placeholder:text-muted-foreground/70
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring
            focus-visible:ring-offset-2"
        />
        {/* 글자수는 **가까워졌을 때만** 보여준다 — 늘 떠 있으면 "채워야 하는 칸"처럼 읽힌다. */}
        {comment.length > COMMENT_MAX_LENGTH - 60 && (
          <p className="text-[11px] text-right text-muted-foreground" aria-live="polite">
            {comment.length} / {COMMENT_MAX_LENGTH}
          </p>
        )}
      </div>

      {softError && (
        <p className="text-xs text-destructive text-center break-keep">
          지금은 보낼 수 없었어요 — 잠시 후 다시 눌러 주세요.
        </p>
      )}

      {/* 제출 + 건너뛰기를 **한 줄**로 — 둘 다 전폭이면 서베이만 버튼 2개 높이를 더 먹는다.
          "다음에요"는 보조 행동이라 폭도 작게(위계).
          mt-auto: 2열일 때 옆 완독 카드의 CTA와 바닥을 맞춘다. */}
      <div className="mt-auto flex items-center gap-2">
        {/* [버튼 위계 2026-07-31] 미응답=outline(조용함) → 3문항 완료 시 default(오렌지)로 켜진다.
            왜 이렇게까지: 완독 화면엔 hero CTA(내 책장)+고정 툴바(읽어줄게)가 이미 오렌지다.
            제출을 처음부터 오렌지로 두면 **아무도 아직 답하지 않은 시점에** 오렌지가 3개가 되어
            주 CTA가 묻힌다(편집장 "버튼 색이 읽어주기랑 겹친다"). 색이 켜지는 순간을
            "보낼 준비 완료"로 미루면 경쟁 구간이 사라지고 색 변화 자체가 완료 신호가 된다.
            🚫 hero(그라데이션+글로우) 금지 — 스크롤 영역의 hero는 "내 책장에서 보기" 하나뿐이다.
            비활성 대비: WCAG 1.4.3은 disabled 컨트롤을 대비 최소치에서 면제한다(Incidental).
            ℹ️ `text-hero-ink`는 이제 **중복이다**(2026-08-14) — `--primary-foreground`가 순백에서
            `var(--hero-ink)`로 바뀌어 `default` variant가 그 자체로 4.83:1을 낸다. 이 덮어쓰기는
            같은 값을 한 번 더 쓰는 것이라 무해하고, 남겨 둔다(지워도 되지만 이 PR의 스코프 밖 —
            토큰 변경만으로 회귀가 없는지 보는 것이 먼저다). 옛 사정: 기본 잉크가 순백이라
            `--primary` 위에서 대비 3.0:1로 AA 미달이었고 여기만 개별로 빠져나가고 있었다. */}
        <Button
          variant={isCompleteSurvey(draft) ? "default" : "outline"}
          size="lg"
          onClick={submit}
          disabled={!isCompleteSurvey(draft) || phase === "submitting"}
          className={cn(
            "flex-1 rounded-full touch-target-lg transition-colors",
            isCompleteSurvey(draft) && "text-hero-ink",
          )}
        >
          {phase === "submitting" ? "보내는 중…" : "의견 보내기"}
        </Button>
        <Button
          variant="ghost"
          onClick={dismiss}
          className="h-11 px-3 text-[13px] text-muted-foreground shrink-0"
        >
          다음에요
        </Button>
      </div>
    </div>
  );
};
