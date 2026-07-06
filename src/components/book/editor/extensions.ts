/**
 * TipTap node extensions that preserve our per-element identity through edits.
 *
 * Each BookElement row in the database maps to exactly one DOM node in the
 * editor. To survive serialization round-trips (parseHTML on init, renderHTML
 * on save), we need every paragraph / heading / image node to carry a
 * `data-element-id` attribute. The vanilla StarterKit nodes don't, so we
 * extend them here.
 *
 * `PageCard` is a custom block-level container that wraps each source page's
 * elements. It renders as a styled white "page" div, giving the editor the
 * stacked-paper look the user asked for. Editing inside the card works
 * normally; ProseMirror's selection model handles intra-card edits with no
 * extra work from us.
 */
import Heading from "@tiptap/extension-heading";
import Image from "@tiptap/extension-image";
import Paragraph from "@tiptap/extension-paragraph";
import { Node, mergeAttributes } from "@tiptap/core";

// Shared attribute spec: `data-element-id` flows untouched both ways.
const elementIdAttr = {
  "data-element-id": {
    default: null as string | null,
    parseHTML: (el: HTMLElement) => el.getAttribute("data-element-id"),
    renderHTML: (attrs: Record<string, unknown>) => {
      const v = attrs["data-element-id"];
      return v ? { "data-element-id": String(v) } : {};
    },
  },
  "data-footnote": {
    default: null as string | null,
    parseHTML: (el: HTMLElement) =>
      el.getAttribute("data-footnote") === "1" ? "1" : null,
    renderHTML: (attrs: Record<string, unknown>) =>
      attrs["data-footnote"] ? { "data-footnote": "1", class: "is-footnote" } : {},
  },
};

export const ParagraphWithId = Paragraph.extend({
  addAttributes() {
    return { ...this.parent?.(), ...elementIdAttr };
  },
});

export const HeadingWithId = Heading.extend({
  addAttributes() {
    return { ...this.parent?.(), ...elementIdAttr };
  },
});

export const ImageWithId = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      "data-element-id": {
        default: null as string | null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-element-id"),
        renderHTML: (attrs: Record<string, unknown>) => {
          const v = attrs["data-element-id"];
          return v ? { "data-element-id": String(v) } : {};
        },
      },
      "data-image-name": {
        default: null as string | null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-image-name"),
        renderHTML: (attrs: Record<string, unknown>) => {
          const v = attrs["data-image-name"];
          return v ? { "data-image-name": String(v) } : {};
        },
      },
    };
  },
});

// Block-level "page card" that wraps an entire source page's worth of content.
// Marked draggable=false / selectable=false so the user can edit inside it but
// can't accidentally tear it out of its position in the document.
export const PageCard = Node.create({
  name: "pageCard",
  group: "block",
  content: "block+",
  defining: true,
  isolating: true,

  addAttributes() {
    return {
      "data-page": {
        default: "1",
        parseHTML: (el: HTMLElement) => el.getAttribute("data-page") ?? "1",
        renderHTML: (attrs: Record<string, unknown>) => ({
          "data-page": String(attrs["data-page"] ?? "1"),
        }),
      },
    };
  },

  parseHTML() {
    return [{ tag: "div[data-page-card]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes(HTMLAttributes, {
        "data-page-card": "",
        class: "tiptap-page-card",
      }),
      0,
    ];
  },
});
