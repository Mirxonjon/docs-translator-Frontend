"use client";

/**
 * Right-hand properties panel.
 *
 * Shows the currently selected block's details and lets the user tweak
 * anything the toolbar doesn't cover (exact position, size, rotation,
 * text content in a big textarea). When the user picks a different block
 * (or clears selection), we swap contents.
 *
 * Multi-select shows a summary card and hides per-field editors — align
 * and distribute belong in the toolbar for that case.
 */
import { useEffect, useState } from "react";
import { Layers, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import type { PdfEditedBlock } from "@/lib/types";
import type { BlockPatch } from "./EditorCanvas";

export interface EditorPropertiesPanelProps {
  selectedBlocks: PdfEditedBlock[];
  onChange(blockId: string, patch: BlockPatch): void;
  onDelete(blockId: string): void;
}

export function EditorPropertiesPanel({
  selectedBlocks,
  onChange,
  onDelete,
}: EditorPropertiesPanelProps) {
  if (selectedBlocks.length === 0) {
    return (
      <div className="w-72 shrink-0 rounded-lg border bg-card p-4 text-sm text-muted-foreground">
        <div className="flex items-center gap-2 font-medium text-foreground mb-2">
          <Layers className="h-4 w-4" />
          Properties
        </div>
        Select a block to edit its details.
      </div>
    );
  }

  if (selectedBlocks.length > 1) {
    return (
      <div className="w-72 shrink-0 rounded-lg border bg-card p-4">
        <div className="flex items-center gap-2 font-medium mb-2">
          <Layers className="h-4 w-4" />
          {selectedBlocks.length} blocks
        </div>
        <p className="text-sm text-muted-foreground">
          Multi-selection. Use the toolbar to align, distribute, or change
          shared style. Individual fields appear when a single block is
          selected.
        </p>
      </div>
    );
  }

  const b = selectedBlocks[0];
  return (
    <SingleBlockPanel
      // Keying by id resets the local input buffers whenever selection swaps.
      key={b.id}
      block={b}
      onChange={onChange}
      onDelete={onDelete}
    />
  );
}

function SingleBlockPanel({
  block,
  onChange,
  onDelete,
}: {
  block: PdfEditedBlock;
  onChange(blockId: string, patch: BlockPatch): void;
  onDelete(blockId: string): void;
}) {
  const [text, setText] = useState(block.text);
  const [x, setX] = useState(String(round(block.bbox_x0)));
  const [y, setY] = useState(String(round(block.bbox_y0)));
  const [w, setW] = useState(String(round(block.bbox_x1 - block.bbox_x0)));
  const [h, setH] = useState(String(round(block.bbox_y1 - block.bbox_y0)));
  const [rot, setRot] = useState(String(round(block.rotation_deg)));

  // If the block updates upstream (drag/resize on canvas), rehydrate our
  // local buffers so the panel stays in sync.
  useEffect(() => {
    setText(block.text);
    setX(String(round(block.bbox_x0)));
    setY(String(round(block.bbox_y0)));
    setW(String(round(block.bbox_x1 - block.bbox_x0)));
    setH(String(round(block.bbox_y1 - block.bbox_y0)));
    setRot(String(round(block.rotation_deg)));
  }, [block]);

  const commitPosition = () => {
    const nx = Number(x);
    const ny = Number(y);
    const nw = Number(w);
    const nh = Number(h);
    if (![nx, ny, nw, nh].every(Number.isFinite)) return;
    onChange(block.id, {
      bbox_x0: nx,
      bbox_y0: ny,
      bbox_x1: nx + Math.max(1, nw),
      bbox_y1: ny + Math.max(1, nh),
    });
  };

  const commitRotation = () => {
    const nr = Number(rot);
    if (!Number.isFinite(nr)) return;
    onChange(block.id, { rotation_deg: nr });
  };

  return (
    <div className="w-72 shrink-0 rounded-lg border bg-card p-4 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 font-medium">
          <Layers className="h-4 w-4" />
          Block
        </div>
        <Button
          variant="ghost"
          size="icon"
          className="h-7 w-7 text-destructive"
          onClick={() => onDelete(block.id)}
          title="Delete block"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>

      <div className="space-y-1.5">
        <Label className="text-xs">Text</Label>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (text !== block.text) onChange(block.id, { text });
          }}
          rows={4}
          className="w-full rounded-md border bg-background px-2 py-1.5 text-sm font-mono resize-y min-h-[80px]"
        />
      </div>

      <Separator />

      <div className="space-y-2">
        <Label className="text-xs">Position (pt)</Label>
        <div className="grid grid-cols-2 gap-2">
          <NumberField label="X" value={x} setValue={setX} onCommit={commitPosition} />
          <NumberField label="Y" value={y} setValue={setY} onCommit={commitPosition} />
          <NumberField label="W" value={w} setValue={setW} onCommit={commitPosition} />
          <NumberField label="H" value={h} setValue={setH} onCommit={commitPosition} />
        </div>
      </div>

      <div className="space-y-2">
        <Label className="text-xs">Rotation (deg)</Label>
        <NumberField
          label=""
          value={rot}
          setValue={setRot}
          onCommit={commitRotation}
        />
      </div>

      <Separator />

      <div className="text-[11px] text-muted-foreground space-y-0.5">
        <div>Page {block.page}</div>
        <div className="font-mono">Font: {block.font}</div>
        <div>Size: {round(block.font_size)}pt</div>
      </div>
    </div>
  );
}

function NumberField({
  label,
  value,
  setValue,
  onCommit,
}: {
  label: string;
  value: string;
  setValue(v: string): void;
  onCommit(): void;
}) {
  return (
    <div className="flex items-center gap-1">
      {label && (
        <Label className="text-[10px] text-muted-foreground w-3">{label}</Label>
      )}
      <Input
        type="number"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onBlur={onCommit}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            onCommit();
            (e.target as HTMLInputElement).blur();
          }
        }}
        className="h-7 text-xs"
      />
    </div>
  );
}

function round(n: number) {
  return Math.round(n * 100) / 100;
}
