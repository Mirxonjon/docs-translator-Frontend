"use client";

/**
 * Undo/redo stack for editor blocks.
 *
 * We record snapshots keyed by block id: each entry is `{ before, after }`
 * where each side is a partial with only the fields that actually changed.
 * Undo re-applies `before`; redo re-applies `after`. The parent is the
 * source of truth — this hook only remembers deltas and calls back.
 *
 * We coalesce consecutive edits on the SAME block within COALESCE_MS so a
 * long drag becomes one undo step, not fifty micro-moves.
 */
import { useCallback, useRef, useState } from "react";
import type { BlockPatch } from "./EditorCanvas";
import type { PdfEditedBlock } from "@/lib/types";

const COALESCE_MS = 400;

interface HistoryEntry {
  blockId: string;
  before: BlockPatch;
  after: BlockPatch;
  timestamp: number;
}

type Snapshot = Pick<
  PdfEditedBlock,
  | "bbox_x0"
  | "bbox_y0"
  | "bbox_x1"
  | "bbox_y1"
  | "rotation_deg"
  | "text"
  | "font"
  | "font_size"
  | "color_hex"
  | "flags"
  | "z_order"
>;

const SNAPSHOT_FIELDS: (keyof Snapshot)[] = [
  "bbox_x0",
  "bbox_y0",
  "bbox_x1",
  "bbox_y1",
  "rotation_deg",
  "text",
  "font",
  "font_size",
  "color_hex",
  "flags",
  "z_order",
];

/**
 * Snapshot only the fields that changed between block and patch.
 * Returned "before" is the pre-patch value of only those fields.
 */
export function diffSnapshot(
  block: PdfEditedBlock,
  patch: BlockPatch,
): { before: BlockPatch; after: BlockPatch } {
  const before: BlockPatch = {};
  const after: BlockPatch = {};
  for (const key of SNAPSHOT_FIELDS) {
    if (!(key in patch)) continue;
    const patchValue = (patch as Record<string, unknown>)[key];
    const blockValue = (block as unknown as Record<string, unknown>)[key];
    if (patchValue === blockValue) continue;
    (before as Record<string, unknown>)[key] = blockValue;
    (after as Record<string, unknown>)[key] = patchValue;
  }
  return { before, after };
}

interface UseBlockHistoryOptions {
  apply(blockId: string, patch: BlockPatch): void;
  maxEntries?: number;
}

export interface BlockHistory {
  record(
    blockId: string,
    before: BlockPatch,
    after: BlockPatch,
  ): void;
  undo(): boolean;
  redo(): boolean;
  /** Reactive — safe to read inside render / memo dependency arrays. */
  canUndo: boolean;
  canRedo: boolean;
  reset(): void;
}

export function useBlockHistory({
  apply,
  maxEntries = 200,
}: UseBlockHistoryOptions): BlockHistory {
  const undoStackRef = useRef<HistoryEntry[]>([]);
  const redoStackRef = useRef<HistoryEntry[]>([]);
  const applyRef = useRef(apply);
  applyRef.current = apply;

  // Track sizes as state so parent memo deps re-run correctly.
  const [undoLen, setUndoLen] = useState(0);
  const [redoLen, setRedoLen] = useState(0);

  const record = useCallback(
    (blockId: string, before: BlockPatch, after: BlockPatch) => {
      if (Object.keys(after).length === 0) return;
      redoStackRef.current = [];
      const stack = undoStackRef.current;
      const now = Date.now();
      const top = stack[stack.length - 1];
      const changedKeys = Object.keys(after);
      if (
        top &&
        top.blockId === blockId &&
        now - top.timestamp < COALESCE_MS &&
        sameKeys(Object.keys(top.after), changedKeys)
      ) {
        top.after = { ...top.after, ...after };
        top.timestamp = now;
        setRedoLen(0);
        return;
      }
      stack.push({ blockId, before, after, timestamp: now });
      if (stack.length > maxEntries) stack.shift();
      setUndoLen(stack.length);
      setRedoLen(0);
    },
    [maxEntries],
  );

  const undo = useCallback(() => {
    const entry = undoStackRef.current.pop();
    if (!entry) return false;
    redoStackRef.current.push(entry);
    applyRef.current(entry.blockId, entry.before);
    setUndoLen(undoStackRef.current.length);
    setRedoLen(redoStackRef.current.length);
    return true;
  }, []);

  const redo = useCallback(() => {
    const entry = redoStackRef.current.pop();
    if (!entry) return false;
    undoStackRef.current.push(entry);
    applyRef.current(entry.blockId, entry.after);
    setUndoLen(undoStackRef.current.length);
    setRedoLen(redoStackRef.current.length);
    return true;
  }, []);

  const reset = useCallback(() => {
    undoStackRef.current = [];
    redoStackRef.current = [];
    setUndoLen(0);
    setRedoLen(0);
  }, []);

  return {
    record,
    undo,
    redo,
    canUndo: undoLen > 0,
    canRedo: redoLen > 0,
    reset,
  };
}

function sameKeys(a: string[], b: string[]) {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  for (const k of b) if (!setA.has(k)) return false;
  return true;
}
