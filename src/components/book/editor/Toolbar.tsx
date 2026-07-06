/**
 * Floating toolbar for the BookTipTapEditor.
 *
 * Each button reads its `active` state from the editor (so e.g. Bold lights up
 * when the cursor is inside a <strong>) and toggles the matching ProseMirror
 * command on click. We deliberately keep the formatting set lean — Bold,
 * Italic, three heading levels, two list flavours, blockquote, and the two
 * history commands — because everything has to round-trip through python-docx
 * on the backend, and that library has solid coverage of exactly these.
 */
"use client";

import { type Editor } from "@tiptap/react";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Heading1,
  Heading2,
  Heading3,
  Highlighter,
  Italic,
  Link as LinkIcon,
  List,
  ListOrdered,
  Quote,
  Redo2,
  Strikethrough,
  Subscript,
  Superscript,
  Underline,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ToolbarProps {
  editor: Editor | null;
}

interface ToolButtonProps {
  onClick: () => void;
  active?: boolean;
  disabled?: boolean;
  title: string;
  children: React.ReactNode;
}

function ToolButton({ onClick, active, disabled, title, children }: ToolButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onMouseDown={(e) => {
        // Prevent the editor from losing focus when the user clicks the
        // toolbar — without this, the selection collapses and the command
        // applies to an empty range.
        e.preventDefault();
      }}
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        "h-8 w-8",
        active && "bg-accent text-accent-foreground",
      )}
    >
      {children}
    </Button>
  );
}

export function EditorToolbar({ editor }: ToolbarProps) {
  if (!editor) return null;

  return (
    <div className="flex items-center gap-0.5 flex-wrap">
      <ToolButton
        onClick={() => editor.chain().focus().toggleBold().run()}
        active={editor.isActive("bold")}
        disabled={!editor.can().chain().focus().toggleBold().run()}
        title="Bold (Ctrl+B)"
      >
        <Bold className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleItalic().run()}
        active={editor.isActive("italic")}
        disabled={!editor.can().chain().focus().toggleItalic().run()}
        title="Italic (Ctrl+I)"
      >
        <Italic className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleUnderline().run()}
        active={editor.isActive("underline")}
        title="Underline (Ctrl+U)"
      >
        <Underline className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleStrike().run()}
        active={editor.isActive("strike")}
        title="Strikethrough"
      >
        <Strikethrough className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleHighlight().run()}
        active={editor.isActive("highlight")}
        title="Highlight (sariq fon)"
      >
        <Highlighter className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleSuperscript().run()}
        active={editor.isActive("superscript")}
        title="Yuqori indeks (xⁿ)"
      >
        <Superscript className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleSubscript().run()}
        active={editor.isActive("subscript")}
        title="Past indeks (xₙ)"
      >
        <Subscript className="h-3.5 w-3.5" />
      </ToolButton>

      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

      <ToolButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
        active={editor.isActive("heading", { level: 1 })}
        title="Sarlavha 1"
      >
        <Heading1 className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        active={editor.isActive("heading", { level: 2 })}
        title="Sarlavha 2"
      >
        <Heading2 className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        active={editor.isActive("heading", { level: 3 })}
        title="Sarlavha 3"
      >
        <Heading3 className="h-3.5 w-3.5" />
      </ToolButton>

      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

      <ToolButton
        onClick={() => editor.chain().focus().toggleBulletList().run()}
        active={editor.isActive("bulletList")}
        title="Belgili ro'yxat"
      >
        <List className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleOrderedList().run()}
        active={editor.isActive("orderedList")}
        title="Raqamli ro'yxat"
      >
        <ListOrdered className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().toggleBlockquote().run()}
        active={editor.isActive("blockquote")}
        title="Sitata"
      >
        <Quote className="h-3.5 w-3.5" />
      </ToolButton>

      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

      <ToolButton
        onClick={() => editor.chain().focus().setTextAlign("left").run()}
        active={editor.isActive({ textAlign: "left" })}
        title="Chap"
      >
        <AlignLeft className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().setTextAlign("center").run()}
        active={editor.isActive({ textAlign: "center" })}
        title="Markaz"
      >
        <AlignCenter className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().setTextAlign("right").run()}
        active={editor.isActive({ textAlign: "right" })}
        title="O'ng"
      >
        <AlignRight className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().setTextAlign("justify").run()}
        active={editor.isActive({ textAlign: "justify" })}
        title="Yoyish"
      >
        <AlignJustify className="h-3.5 w-3.5" />
      </ToolButton>

      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

      <ToolButton
        onClick={() => {
          const prev = editor.getAttributes("link").href as string | undefined;
          const url = window.prompt("Link URL:", prev ?? "https://");
          if (url === null) return;
          if (url === "") {
            editor.chain().focus().extendMarkRange("link").unsetLink().run();
          } else {
            editor
              .chain()
              .focus()
              .extendMarkRange("link")
              .setLink({ href: url })
              .run();
          }
        }}
        active={editor.isActive("link")}
        title="Havola qo'shish"
      >
        <LinkIcon className="h-3.5 w-3.5" />
      </ToolButton>

      <span className="mx-1 h-5 w-px bg-border" aria-hidden="true" />

      <ToolButton
        onClick={() => editor.chain().focus().undo().run()}
        disabled={!editor.can().chain().focus().undo().run()}
        title="Bekor qilish (Ctrl+Z)"
      >
        <Undo2 className="h-3.5 w-3.5" />
      </ToolButton>
      <ToolButton
        onClick={() => editor.chain().focus().redo().run()}
        disabled={!editor.can().chain().focus().redo().run()}
        title="Qayta tiklash (Ctrl+Y)"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </ToolButton>
    </div>
  );
}
