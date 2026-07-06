/**
 * Two pure helpers that bracket the editor lifecycle:
 *
 *   buildInitialHtml(elements, urlOf) — element rows + image URLs → HTML
 *      string that TipTap parses as its initial document. Pages are wrapped
 *      in <div data-page-card> blocks so each becomes a styled "page".
 *
 *   extractEdits(editor, originalsById) — given the live editor's DOM, walk
 *      every node carrying data-element-id and emit {id, target_text} for
 *      paragraphs whose text differs from the original. This is what the
 *      Save All button feeds to bulkUpdate.
 *
 * Both helpers treat element-id as the stable join key — never positional
 * index — so reordering inside a page doesn't corrupt persistence.
 */
import type { BookElement, BookBulkUpdate } from "@/lib/types";

/** Minimal HTML escape; we never accept HTML from the translation provider. */
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Saved rows can be in two shapes:
 *
 *   1. Legacy plain text — every row created before this editor existed, plus
 *      every IMAGE/SKIPPED text fallback (source_text). We must wrap these
 *      in <p data-element-id> ourselves so TipTap nodes get the id attribute.
 *
 *   2. Editor-saved HTML — `extractEdits` writes the paragraph's outerHTML
 *      (e.g. `<p data-element-id="…" style="text-align:justify"><strong>Hi</strong></p>`).
 *      For these rows we must NOT re-wrap and NOT re-escape; the HTML already
 *      carries the right tag, our id and any inline formatting (bold, italic,
 *      underline, highlight, sup/sub, link, alignment).
 *
 * Without this branch the second case would round-trip as escaped literal
 * "&lt;p&gt;…&lt;/p&gt;" rendered inside an outer <p>, which is exactly the
 * "raw HTML showing as text" bug we hit after the first save round-trip.
 */
function looksLikeSavedHtml(s: string): boolean {
  const t = s.trimStart();
  return /^<(p|h[1-6]|blockquote)\b/i.test(t);
}

export function buildInitialHtml(
  elements: BookElement[],
  urlOf: (name: string | null) => string | null,
): string {
  const parts: string[] = [];
  let currentPage = -1;
  let pageOpen = false;

  const closePage = () => {
    if (pageOpen) {
      parts.push("</div>");
      pageOpen = false;
    }
  };

  for (const el of elements) {
    if (el.page !== currentPage) {
      closePage();
      currentPage = el.page;
      parts.push(
        `<div data-page-card data-page="${el.page}">`,
        `<div class="page-card-label" contenteditable="false">— sahifa ${el.page} —</div>`,
      );
      pageOpen = true;
    }

    if (el.kind === "IMAGE") {
      const url = urlOf(el.image_name);
      if (url) {
        parts.push(
          `<img src="${url}" data-element-id="${el.id}" data-image-name="${esc(el.image_name ?? "")}" alt="" />`,
        );
      } else {
        parts.push(
          `<p data-element-id="${el.id}" class="image-fallback">[rasm]</p>`,
        );
      }
      continue;
    }

    const raw = el.target_text ?? el.source_text ?? "";
    // Editor-saved HTML already has the right wrapper + data-element-id.
    if (raw && looksLikeSavedHtml(raw)) {
      parts.push(raw);
      continue;
    }

    // Legacy / source_text fallback — wrap as plain text.
    const text = esc(raw);
    if (el.is_heading) {
      const level = Math.min(3, Math.max(1, el.heading_level ?? 1));
      parts.push(
        `<h${level} data-element-id="${el.id}">${text}</h${level}>`,
      );
    } else if (el.is_footnote) {
      parts.push(
        `<p data-element-id="${el.id}" data-footnote="1">${text}</p>`,
      );
    } else {
      parts.push(`<p data-element-id="${el.id}">${text}</p>`);
    }
  }

  closePage();
  return parts.join("");
}

/**
 * Walk the editor's contenteditable DOM and collect changed paragraphs.
 *
 * We send the paragraph's `outerHTML` (not just textContent) so the backend
 * can preserve inline formatting — bold, italic, underline, strike, highlight,
 * superscript, subscript, links and paragraph alignment all survive the
 * round-trip. The backend's HTML→DOCX renderer parses these tags and emits
 * the equivalent python-docx runs.
 *
 * The original-vs-new comparison is also done on outerHTML so toggling a
 * bold mark is detected as an edit even when the text doesn't change.
 */
export function extractEdits(
  root: HTMLElement,
  originalsById: Map<string, string>,
): BookBulkUpdate[] {
  const out: BookBulkUpdate[] = [];
  const seen = new Set<string>();
  // Skip images — they have data-element-id but aren't text-editable.
  const nodes = root.querySelectorAll<HTMLElement>(
    "p[data-element-id], h1[data-element-id], h2[data-element-id], h3[data-element-id], h4[data-element-id]",
  );
  nodes.forEach((node) => {
    const id = node.getAttribute("data-element-id");
    if (!id || seen.has(id)) return;
    seen.add(id);
    const html = node.outerHTML;
    const original = originalsById.get(id) ?? "";
    if (html !== original) {
      out.push({ id, target_text: html });
    }
  });
  return out;
}
