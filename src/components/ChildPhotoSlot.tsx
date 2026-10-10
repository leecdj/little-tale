import { useRef, useState } from "react";
import { Camera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { prepareChildPhoto } from "@/lib/childPhotoPrep";
import { START_COPY, type StartLang } from "@/lib/landingStartCopy";

/**
 * 아이 사진 넣기(선택) — 주인공 카드 오른쪽 칸(2026-10-09 편집장 «왼쪽에 캐릭터, 오른쪽에 아이 사진 올리기 optional»).
 *
 * 순서: 칸을 누른다 → **동의 창**(보호자 확인 체크 + 쓰는 법 세 줄) → 폰의 사진 고르기(앨범·카메라) →
 *       폰 안에서 줄이고 다시 그린다(EXIF 제거) → 칸에 미리보기 + 빼기(×).
 * 개인정보보호법 22조의2 — 만 14세 미만 아동 정보는 법정대리인 동의. 동의는 사진을 고르기 **전**에 받는다.
 * 🔴 사진은 이 컴포넌트 밖으로 아직 나가지 않는다(엔진 미정 — `childPhotoFlag.ts`). 세션·DB에도 쓰지 않는다.
 */
export function ChildPhotoSlot({
  value,
  onChange,
  lang = "ko",
}: {
  value?: string;
  onChange: (dataUrl: string | undefined) => void;
  lang?: StartLang;
}) {
  const copy = START_COPY[lang];
  const inputRef = useRef<HTMLInputElement>(null);
  const [consentOpen, setConsentOpen] = useState(false);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [consented, setConsented] = useState(false);

  const openPicker = () => inputRef.current?.click();

  return (
    <div className="flex h-full flex-col">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            onChange(await prepareChildPhoto(file));
          } catch {
            onChange(undefined);
          } finally {
            setBusy(false);
          }
        }}
      />
      {value ? (
        <div className="relative h-full min-h-[120px] overflow-hidden rounded-xl border-2 border-primary">
          <img src={value} alt={copy.photoAlt} className="absolute inset-0 h-full w-full object-cover" />
          <button
            type="button"
            onClick={() => onChange(undefined)}
            aria-label={copy.photoRemove}
            className="absolute right-1.5 top-1.5 grid h-8 w-8 place-items-center rounded-full bg-black/60 text-white"
          >
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => (consented ? openPicker() : setConsentOpen(true))}
          className={cn(
            "flex h-full min-h-[120px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-primary/60 bg-primary/5 px-2 text-center",
            "transition-colors hover:bg-primary/10 active:scale-[.98] disabled:opacity-60",
          )}
        >
          <Camera aria-hidden className="h-7 w-7 text-primary" />
          <span className="text-sm font-bold text-foreground break-keep">{copy.photoAdd}</span>
          <span className="text-[11px] text-muted-foreground break-keep">{copy.photoHint}</span>
        </button>
      )}

      <Dialog open={consentOpen} onOpenChange={setConsentOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>{copy.consentTitle}</DialogTitle>
            <DialogDescription className="sr-only">{copy.consentTitle}</DialogDescription>
          </DialogHeader>
          <ul className="list-disc space-y-1.5 pl-5 text-sm text-foreground break-keep">
            {copy.consentItems.map((t) => <li key={t}>{t}</li>)}
          </ul>
          <label className="mt-1 flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" className="h-5 w-5 accent-[hsl(var(--primary))]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            {copy.consentCheck}
          </label>
          <div className="mt-2 flex flex-col gap-2">
            <Button
              variant="hero"
              disabled={!checked}
              onClick={() => { setConsented(true); setConsentOpen(false); openPicker(); }}
            >
              {copy.consentPick}
            </Button>
            <Button variant="ghost" onClick={() => setConsentOpen(false)}>{copy.consentCancel}</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
