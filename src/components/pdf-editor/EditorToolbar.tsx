"use client";

/**
 * Editor toolbar — the row of controls above the canvas.
 *
 * All controls act on the *current selection*. If no block is selected,
 * font / color / alignment controls are disabled. "Add text" and
 * undo/redo are always available.
 *
 * We keep this component "dumb" — it fires callbacks, the parent owns the
 * state (font/color of the currently selected block, undo availability,
 * etc.). This makes it trivial to swap out or extend.
 */
import { useState } from "react";
import {
  AlignCenter,
  AlignHorizontalDistributeCenter,
  AlignHorizontalJustifyStart,
  AlignHorizontalJustifyEnd,
  AlignVerticalDistributeCenter,
  AlignVerticalJustifyStart,
  AlignVerticalJustifyEnd,
  Bold,
  Italic,
  Plus,
  Redo2,
  Undo2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { EDITOR_FONTS } from "./fonts";
import type { AlignMode, DistributeAxis } from "./EditorCanvas";

export interface EditorToolbarState {
  hasSelection: boolean;
  isMulti: boolean;
  font: string | null;
  fontSize: number | null;
  color: string | null;
  bold: boolean;
  italic: boolean;
  canUndo: boolean;
  canRedo: boolean;
}

export interface EditorToolbarProps {
  state: EditorToolbarState;
  onFontChange(font: string): void;
  onFontSizeChange(size: number): void;
  onColorChange(hex: string): void;
  onToggleBold(): void;
  onToggleItalic(): void;
  onAlign(mode: AlignMode): void;
  onDistribute(axis: DistributeAxis): void;
  onAddBlock(): void;
  onUndo(): void;
  onRedo(): void;
}

// Bit flags mirrored from PyMuPDF, used on PdfEditedBlock.flags.
export const FLAG_ITALIC = 2;
export const FLAG_BOLD = 16;

export function EditorToolbar({
  state,
  onFontChange,
  onFontSizeChange,
  onColorChange,
  onToggleBold,
  onToggleItalic,
  onAlign,
  onDistribute,
  onAddBlock,
  onUndo,
  onRedo,
}: EditorToolbarProps) {
  const {
    hasSelection,
    isMulti,
    font,
    fontSize,
    color,
    bold,
    italic,
    canUndo,
    canRedo,
  } = state;

  // Local buffer for the font size input so intermediate keystrokes ("1",
  // then "2") don't fight the parent state — we commit onBlur / Enter.
  const [sizeInput, setSizeInput] = useState<string>("");
  const [committedSize, setCommittedSize] = useState<number | null>(null);
  if (fontSize !== committedSize) {
    setCommittedSize(fontSize);
    setSizeInput(fontSize != null ? String(Math.round(fontSize)) : "");
  }

  const commitSize = () => {
    const n = Number(sizeInput);
    if (Number.isFinite(n) && n >= 4 && n <= 200) onFontSizeChange(n);
    else setSizeInput(fontSize != null ? String(Math.round(fontSize)) : "");
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 rounded-lg border bg-card px-2 py-1.5 shadow-sm">
      {/* Add block */}
      <Button
        variant="outline"
        size="sm"
        onClick={onAddBlock}
        title="Add text block"
      >
        <Plus className="h-3.5 w-3.5" /> Add text
      </Button>

      <Separator orientation="vertical" className="h-6" />

      {/* Font family */}
      <Select
        value={font ?? undefined}
        onValueChange={onFontChange}
        disabled={!hasSelection}
      >
        <SelectTrigger className="h-8 w-[140px] text-xs">
          <SelectValue placeholder="Font" />
        </SelectTrigger>
        <SelectContent>
          {EDITOR_FONTS.map((f) => (
            <SelectItem
              key={f.id}
              value={f.id}
              style={{ fontFamily: f.family }}
            >
              {f.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Font size */}
      <Input
        type="number"
        value={sizeInput}
        onChange={(e) => setSizeInput(e.target.value)}
        onBlur={commitSize}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            commitSize();
            (e.target as HTMLInputElement).blur();
          }
        }}
        disabled={!hasSelection}
        placeholder="—"
        className="h-8 w-16 text-xs"
        min={4}
        max={200}
      />

      {/* Bold / Italic */}
      <Button
        variant={bold ? "default" : "outline"}
        size="icon"
        className="h-8 w-8"
        onClick={onToggleBold}
        disabled={!hasSelection}
        title="Bold"
      >
        <Bold className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant={italic ? "default" : "outline"}
        size="icon"
        className="h-8 w-8"
        onClick={onToggleItalic}
        disabled={!hasSelection}
        title="Italic"
      >
        <Italic className="h-3.5 w-3.5" />
      </Button>

      {/* Color */}
      <label
        className="flex items-center gap-1.5 text-xs rounded-md border h-8 px-2 cursor-pointer aria-disabled:opacity-50"
        aria-disabled={!hasSelection}
        title="Text color"
      >
        <span
          className="h-3.5 w-3.5 rounded-sm border"
          style={{ background: color ?? "#000000" }}
        />
        <input
          type="color"
          value={color ?? "#000000"}
          disabled={!hasSelection}
          onChange={(e) => onColorChange(e.target.value)}
          className="sr-only"
        />
      </label>

      <Separator orientation="vertical" className="h-6" />

      {/* Align — needs 2+ selected */}
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => onAlign("left")}
        disabled={!isMulti}
        title="Align left"
      >
        <AlignHorizontalJustifyStart className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => onAlign("center-h")}
        disabled={!isMulti}
        title="Align horizontal center"
      >
        <AlignCenter className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => onAlign("right")}
        disabled={!isMulti}
        title="Align right"
      >
        <AlignHorizontalJustifyEnd className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => onAlign("top")}
        disabled={!isMulti}
        title="Align top"
      >
        <AlignVerticalJustifyStart className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => onAlign("center-v")}
        disabled={!isMulti}
        title="Align vertical center"
      >
        <AlignCenter className="h-3.5 w-3.5 rotate-90" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => onAlign("bottom")}
        disabled={!isMulti}
        title="Align bottom"
      >
        <AlignVerticalJustifyEnd className="h-3.5 w-3.5" />
      </Button>

      <Separator orientation="vertical" className="h-6" />

      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => onDistribute("horizontal")}
        disabled={!isMulti}
        title="Distribute horizontally (needs 3+)"
      >
        <AlignHorizontalDistributeCenter className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={() => onDistribute("vertical")}
        disabled={!isMulti}
        title="Distribute vertically (needs 3+)"
      >
        <AlignVerticalDistributeCenter className="h-3.5 w-3.5" />
      </Button>

      <Separator orientation="vertical" className="h-6" />

      {/* Undo / Redo */}
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={onUndo}
        disabled={!canUndo}
        title="Undo (Ctrl+Z)"
      >
        <Undo2 className="h-3.5 w-3.5" />
      </Button>
      <Button
        variant="outline"
        size="icon"
        className="h-8 w-8"
        onClick={onRedo}
        disabled={!canRedo}
        title="Redo (Ctrl+Shift+Z)"
      >
        <Redo2 className="h-3.5 w-3.5" />
      </Button>
    </div>
  );
}
