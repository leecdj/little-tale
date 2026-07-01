import { useState } from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface SampleSpreadGalleryProps {
  images: string[];
  className?: string;
}

export const SampleSpreadGallery = ({ images, className }: SampleSpreadGalleryProps) => {
  const [openIdx, setOpenIdx] = useState<number | null>(null);

  return (
    <>
      <div className={cn("grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4", className)}>
        {images.map((src, i) => (
          <button
            key={i}
            type="button"
            onClick={() => setOpenIdx(i)}
            className="group rounded-2xl overflow-hidden border border-border/60 shadow-md transition-all duration-150 hover:-translate-y-0.5 hover:shadow-lg active:scale-[0.98] touch-target"
            aria-label={`동화책 샘플 ${i + 1} 크게 보기`}
          >
            <img
              src={src}
              alt={`동화책 샘플 ${i + 1}`}
              className="w-full aspect-[3/4] object-cover"
              loading="lazy"
            />
          </button>
        ))}
      </div>

      <Dialog open={openIdx !== null} onOpenChange={(o) => !o && setOpenIdx(null)}>
        <DialogContent className="max-w-lg p-2 bg-card">
          {openIdx !== null && (
            <img
              src={images[openIdx]}
              alt={`동화책 샘플 ${openIdx + 1}`}
              className="w-full h-auto rounded-xl"
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
};
