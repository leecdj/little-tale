import { cn } from "@/lib/utils";
import { sceneColorClass, type SceneColor } from "@/lib/illustrationPlaceholder";

interface IllustrationPlaceholderProps {
  label?: string;
  sceneColor?: SceneColor;
  className?: string;
}

const HATCH =
  "repeating-linear-gradient(45deg, rgba(0,0,0,.045) 0 7px, transparent 7px 14px)";

export const IllustrationPlaceholder = ({
  label,
  sceneColor,
  className,
}: IllustrationPlaceholderProps) => {
  return (
    <div
      className={cn(
        "relative w-full aspect-square rounded-2xl overflow-hidden border border-border/60",
        sceneColorClass(sceneColor),
        className,
      )}
    >
      <div className="absolute inset-0" style={{ backgroundImage: HATCH }} aria-hidden />
      {label && (
        <span className="absolute bottom-2 left-2 font-mono text-[11px] text-foreground/50 bg-card/70 rounded px-1.5 py-0.5">
          {label}
        </span>
      )}
    </div>
  );
};
