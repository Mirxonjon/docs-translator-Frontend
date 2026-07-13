/**
 * Curated font list exposed in the editor toolbar / properties panel.
 *
 * `id` is what we write to the block's `font` field. Backend renderer maps
 * these ids to concrete Noto faces at render time; here we render the CSS
 * `family` so the preview looks close.
 */
export interface EditorFont {
  id: string;
  label: string;
  family: string;
}

export const EDITOR_FONTS: EditorFont[] = [
  {
    id: "Helvetica",
    label: "Helvetica",
    family: "'Helvetica Neue', Helvetica, Arial, sans-serif",
  },
  { id: "Arial", label: "Arial", family: "Arial, sans-serif" },
  {
    id: "Times",
    label: "Times",
    family: "'Times New Roman', Times, serif",
  },
  { id: "Georgia", label: "Georgia", family: "Georgia, serif" },
  {
    id: "Courier",
    label: "Courier",
    family: "'Courier New', Courier, monospace",
  },
  { id: "Verdana", label: "Verdana", family: "Verdana, sans-serif" },
  { id: "Inter", label: "Inter", family: "'Inter', system-ui, sans-serif" },
];

export const FONT_BY_ID = new Map(EDITOR_FONTS.map((f) => [f.id, f]));

export function familyFor(fontId: string | null | undefined): string {
  if (!fontId) return EDITOR_FONTS[0].family;
  const exact = FONT_BY_ID.get(fontId);
  if (exact) return exact.family;
  const lower = fontId.toLowerCase();
  for (const f of EDITOR_FONTS) {
    if (lower.includes(f.id.toLowerCase())) return f.family;
  }
  if (lower.includes("serif")) return "serif";
  if (lower.includes("mono")) return "monospace";
  return EDITOR_FONTS[0].family;
}
