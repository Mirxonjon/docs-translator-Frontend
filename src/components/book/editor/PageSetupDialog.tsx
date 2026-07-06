/**
 * Page setup dialog — width, height, and four margins in millimetres.
 *
 * Three preset rows up top (A4 / Letter / Legal) let users pick a standard
 * size with one click; a separate row of margin presets (Narrow / Normal /
 * Wide) handles the most common spacing choices. Every numeric input below
 * is bound to the same state object so users can deviate from the presets
 * (e.g. "A4 with Narrow margins, but bottom margin a bit larger") and the
 * preset row simply stops looking selected — no confusing override modes.
 *
 * Submitting closes the dialog and hands the parent a fresh BookPageSetup,
 * which it sends to the backend via `updatePageSetup`. The dialog is local
 * state only; the parent is responsible for persisting + invalidating
 * caches (output_stale becomes true on the backend).
 */
"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { BookPageSetup } from "@/lib/types";

interface Props {
  open: boolean;
  initial: BookPageSetup;
  onClose: () => void;
  onSave: (setup: BookPageSetup) => Promise<void> | void;
}

interface Preset {
  label: string;
  width: number;
  height: number;
}

interface MarginPreset {
  label: string;
  mm: number;
  hint: string;
}

const SIZE_PRESETS: Preset[] = [
  { label: "A4", width: 210, height: 297 },
  { label: "A5", width: 148, height: 210 },
  { label: "Letter", width: 216, height: 279 },
  { label: "Legal", width: 216, height: 356 },
];

const MARGIN_PRESETS: MarginPreset[] = [
  { label: "Narrow", mm: 12.7, hint: "1.27 sm" },
  { label: "Normal", mm: 25.4, hint: "2.54 sm" },
  { label: "Wide", mm: 38.1, hint: "3.81 sm" },
];

export function PageSetupDialog({ open, initial, onClose, onSave }: Props) {
  const [state, setState] = useState<BookPageSetup>(initial);
  const [saving, setSaving] = useState(false);

  // Reset state whenever the dialog reopens with a fresh `initial`.
  useEffect(() => {
    if (open) setState(initial);
  }, [open, initial]);

  // Close on Escape.
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, onClose]);

  if (!open) return null;

  const setNum = (key: keyof BookPageSetup) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = parseFloat(e.target.value);
    if (Number.isFinite(v)) {
      setState((prev) => ({ ...prev, [key]: v }));
    }
  };

  const matchesSize = (p: Preset) =>
    Math.abs(state.page_width_mm - p.width) < 0.5 &&
    Math.abs(state.page_height_mm - p.height) < 0.5;

  const matchesMargin = (mm: number) =>
    [
      state.margin_top_mm,
      state.margin_right_mm,
      state.margin_bottom_mm,
      state.margin_left_mm,
    ].every((v) => Math.abs(v - mm) < 0.5);

  const applySize = (p: Preset) =>
    setState((prev) => ({ ...prev, page_width_mm: p.width, page_height_mm: p.height }));

  const applyMargin = (mm: number) =>
    setState((prev) => ({
      ...prev,
      margin_top_mm: mm,
      margin_right_mm: mm,
      margin_bottom_mm: mm,
      margin_left_mm: mm,
    }));

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(state);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg bg-card text-card-foreground rounded-lg shadow-2xl border"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-5 py-3">
          <h2 className="text-base font-semibold">Sahifa sozlamalari</h2>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Yopish">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <div className="p-5 space-y-5 max-h-[70vh] overflow-y-auto">
          {/* Size presets */}
          <section>
            <h3 className="text-xs uppercase tracking-wide text-muted-foreground mb-2">
              O'lcham (presets)
            </h3>
            <div className="flex flex-wrap gap-2">
              {SIZE_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applySize(p)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-sm border transition-colors",
                    matchesSize(p)
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background hover:bg-accent",
                  )}
                >
                  {p.label}
                  <span className="ml-1.5 text-xs opacity-70">
                    {p.width}×{p.height}
                  </span>
                </button>
              ))}
            </div>
          </section>

          {/* Custom width / height */}
          <section className="grid grid-cols-2 gap-3">
            <NumField
              label="Eni (mm)"
              value={state.page_width_mm}
              onChange={setNum("page_width_mm")}
            />
            <NumField
              label="Bo'yi (mm)"
              value={state.page_height_mm}
              onChange={setNum("page_height_mm")}
            />
          </section>

          {/* Margin presets */}
          <section>
            <h3 className="text-xs uppercase tracking-wide text-muted-foreground mb-2">
              Chegaralar (presets)
            </h3>
            <div className="flex flex-wrap gap-2">
              {MARGIN_PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyMargin(p.mm)}
                  className={cn(
                    "px-3 py-1.5 rounded-md text-sm border transition-colors",
                    matchesMargin(p.mm)
                      ? "bg-primary text-primary-foreground border-primary"
                      : "bg-background hover:bg-accent",
                  )}
                >
                  {p.label}
                  <span className="ml-1.5 text-xs opacity-70">{p.hint}</span>
                </button>
              ))}
            </div>
          </section>

          {/* Custom four margins */}
          <section className="grid grid-cols-2 gap-3">
            <NumField
              label="Yuqori margin (mm)"
              value={state.margin_top_mm}
              onChange={setNum("margin_top_mm")}
            />
            <NumField
              label="Pastki margin (mm)"
              value={state.margin_bottom_mm}
              onChange={setNum("margin_bottom_mm")}
            />
            <NumField
              label="Chap margin (mm)"
              value={state.margin_left_mm}
              onChange={setNum("margin_left_mm")}
            />
            <NumField
              label="O'ng margin (mm)"
              value={state.margin_right_mm}
              onChange={setNum("margin_right_mm")}
            />
          </section>

          {/* Live preview indicator */}
          <section className="rounded-md border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground space-y-1">
            <div>
              <span className="font-medium text-foreground">Yakuniy:</span>{" "}
              {state.page_width_mm.toFixed(1)} × {state.page_height_mm.toFixed(1)} mm
            </div>
            <div>
              Margins: T {state.margin_top_mm.toFixed(1)} · R{" "}
              {state.margin_right_mm.toFixed(1)} · B{" "}
              {state.margin_bottom_mm.toFixed(1)} · L{" "}
              {state.margin_left_mm.toFixed(1)} mm
            </div>
          </section>
        </div>

        <div className="border-t px-5 py-3 flex items-center justify-end gap-2">
          <Button variant="ghost" onClick={onClose} disabled={saving}>
            Bekor qilish
          </Button>
          <Button variant="gradient" onClick={handleSave} disabled={saving}>
            {saving ? "Saqlanmoqda…" : "Saqlash"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function NumField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="text-xs text-muted-foreground">{label}</span>
      <input
        type="number"
        step="0.1"
        min="0"
        value={value}
        onChange={onChange}
        className={cn(
          "rounded-md border bg-background px-3 py-1.5 text-sm",
          "focus:outline-none focus:ring-2 focus:ring-ring",
        )}
      />
    </label>
  );
}
