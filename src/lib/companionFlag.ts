export const isCompanionChatEnabled = (): boolean =>
  ["on", "true", "1"].includes(String(import.meta.env.VITE_COMPANION_CHAT ?? "").trim().toLowerCase());
