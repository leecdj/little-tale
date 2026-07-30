/**
 * generateStoryPdf — 결제완료 동화책을 인앱 PDF로 다운로드.
 *
 * 한글 폰트 임베딩을 피하려고 각 페이지를 html2canvas로 이미지 렌더 → jsPDF.addImage.
 * jspdf/html2canvas는 함수 내부에서 동적 import(초기 번들 제외 + node:test가 모듈을
 * import해도 브라우저 전용 lib을 로드하지 않게).
 */

export type PdfPage = { number: number; content: string; imageUrl?: string };

const FILENAME_FALLBACK = "나의 동화책";

/** 제목 → 파일시스템 안전한 .pdf 파일명 (금지문자 → _, 빈 제목 fallback) */
export function pdfFileName(title: string): string {
  const base = (title || "").trim() || FILENAME_FALLBACK;
  return base.replace(/[/\\:*?"<>|]/g, "_") + ".pdf";
}

/** PDF용 페이지 정렬 (number 오름차순, 원본 불변) */
export function orderPagesForPdf(pages: PdfPage[]): PdfPage[] {
  return [...pages].sort((a, b) => a.number - b.number);
}

/**
 * PDF 문서 속성 — AI 기본법(2026-01-22 시행) 생성물 **기계판독 표시**.
 *
 * 왜 파일 내부인가: 법이 요구하는 것은 "사람 인식 표시 **또는** 기계판독 워터마크/메타데이터"이고,
 * 감사 기준(refs §8-24)은 **다운로드·공유 파일 내부에도** 삽입되어야 함을 명시한다.
 * 화면에만 표시하면 파일이 손을 떠난 뒤 표시가 사라진다.
 *
 * 순수 함수로 분리한 이유: `generateStoryPdf`는 DOM·jsPDF가 필요해 node:test로 못 부른다.
 * 표시 문자열이 사라지는 회귀를 막으려면 이 함수만 테스트하면 된다.
 * 감사 근거: `audits/2026-07-30-privacy.md` PRV-P0-003
 */
export function pdfDocumentProperties(title: string) {
  return {
    title: (title || "").trim() || FILENAME_FALLBACK,
    author: "Little Tale",
    creator: "Little Tale",
    subject: "AI-generated storybook / 인공지능 생성 동화책",
    keywords: "AI-generated, 인공지능 생성물, Little Tale",
  };
}

/** storage URL → dataURL (html2canvas CORS 회피). data: URL은 그대로, 실패 시 undefined */
async function toDataUrl(url?: string): Promise<string | undefined> {
  if (!url) return undefined;
  if (url.startsWith("data:")) return url;
  try {
    const res = await fetch(url, { mode: "cors" });
    const blob = await res.blob();
    return await new Promise<string | undefined>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(undefined);
      reader.readAsDataURL(blob);
    });
  } catch {
    return undefined;
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

const FONT_STACK = "'Apple SD Gothic Neo','Noto Sans KR','Malgun Gothic',sans-serif";

function coverHtml(title: string, imageDataUrl?: string): string {
  const img = imageDataUrl
    ? `<div style="width:100%;aspect-ratio:1/1;overflow:hidden;flex-shrink:0;"><img src="${imageDataUrl}" style="width:100%;height:100%;object-fit:cover;display:block;" /></div>`
    : `<div style="width:100%;aspect-ratio:1/1;background:#f0ece4;flex-shrink:0;"></div>`;
  return `<div style="width:100%;height:100%;display:flex;flex-direction:column;font-family:${FONT_STACK};background:#fff;">
    ${img}
    <div style="flex:1;display:flex;align-items:center;justify-content:center;padding:32px;">
      <h1 style="font-size:34px;font-weight:800;color:#2b2b2b;text-align:center;line-height:1.3;margin:0;">${escapeHtml(title)}</h1>
    </div>
  </div>`;
}

function pageHtml(page: PdfPage, imageDataUrl?: string): string {
  const img = imageDataUrl
    ? `<div style="width:100%;aspect-ratio:1/1;overflow:hidden;flex-shrink:0;"><img src="${imageDataUrl}" style="width:100%;height:100%;object-fit:cover;display:block;" /></div>`
    : `<div style="width:100%;aspect-ratio:1/1;background:#f0ece4;flex-shrink:0;"></div>`;
  return `<div style="width:100%;height:100%;display:flex;flex-direction:column;font-family:${FONT_STACK};background:#fff;">
    ${img}
    <div style="flex:1;padding:36px 44px;font-size:21px;line-height:1.7;color:#2b2b2b;white-space:pre-wrap;">${escapeHtml(page.content)}</div>
    <div style="padding:0 44px 24px;text-align:right;font-size:14px;color:#9a948a;">${page.number}</div>
  </div>`;
}

/**
 * 결제완료 동화책 → PDF 다운로드(jsPDF.save). 한글은 html2canvas 이미지 렌더로 폰트 무관.
 * @param pages    storyPages (number/content/imageUrl)
 * @param title    책 제목 (파일명 + 표지)
 * @param coverUrl 표지 이미지 (없으면 첫 페이지 이미지)
 */
export async function generateStoryPdf(pages: PdfPage[], title: string, coverUrl?: string): Promise<void> {
  const { jsPDF } = await import("jspdf");
  const html2canvas = (await import("html2canvas")).default;

  const ordered = orderPagesForPdf(pages);
  const pageImgs = await Promise.all(ordered.map((p) => toDataUrl(p.imageUrl)));
  const cover = await toDataUrl(coverUrl ?? ordered[0]?.imageUrl);

  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const W = pdf.internal.pageSize.getWidth();
  const H = pdf.internal.pageSize.getHeight();

  const renderNode = async (html: string, isFirst: boolean): Promise<void> => {
    const host = document.createElement("div");
    host.style.cssText = `position:fixed;left:-9999px;top:0;width:${W}px;height:${H}px;`;
    host.innerHTML = html;
    document.body.appendChild(host);
    try {
      const canvas = await html2canvas(host, { scale: 2, useCORS: true, backgroundColor: "#ffffff" });
      if (!isFirst) pdf.addPage();
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 0, 0, W, H);
    } finally {
      document.body.removeChild(host);
    }
  };

  await renderNode(coverHtml(title, cover), true);
  for (let i = 0; i < ordered.length; i++) {
    await renderNode(pageHtml(ordered[i], pageImgs[i]), false);
  }

  // [PRV-P0-003] AI 생성물 기계판독 표시. save() 전에 설정해야 파일에 실린다.
  pdf.setProperties(pdfDocumentProperties(title));

  pdf.save(pdfFileName(title));
}
