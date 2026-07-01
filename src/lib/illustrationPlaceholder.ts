export type SceneColor = "lilac" | "mint" | "peach" | "sky";

/** 장면색 → Tailwind 배경 클래스. 미지정/미상은 lilac. */
export function sceneColorClass(scene?: SceneColor): string {
  switch (scene) {
    case "mint":
      return "bg-mint/20";
    case "peach":
      return "bg-peach/20";
    case "sky":
      return "bg-sky/20";
    case "lilac":
    default:
      return "bg-lilac/20";
  }
}
