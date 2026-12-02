/** Chat bubbles show raw text: strip markdown an AI reply may contain, keeping order ids like #QJ03TCGQ. */
export const plainText = (t: string) =>
  String(t ?? "")
    .replace(/\*\*(.+?)\*\*/g, "$1")
    .replace(/__(.+?)__/g, "$1")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*+]\s+/gm, "• ")
    .replace(/`{1,3}([^`]*)`{1,3}/g, "$1")
    .replace(/(^|\s)\*(\S[^*\n]*?)\*(?=\s|[.,!?]|$)/g, "$1$2")
    .replace(/\*\*/g, "")
    .trim();
