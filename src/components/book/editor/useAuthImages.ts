/**
 * Pre-fetch every image referenced by an editor's elements so they can be
 * rendered via TipTap's <img> nodes.
 *
 * Why this is non-trivial: the image endpoint requires a JWT, and the browser
 * doesn't attach Authorization headers to a bare <img src>. So we fetch each
 * image as a blob through our authenticated axios, build object URLs, and
 * substitute those URLs into the editor's initial HTML.
 *
 * Returns { ready, urlOf, count }:
 *   - ready    — true once all (or all-but-failed) fetches resolved
 *   - urlOf(n) — returns the blob URL for an image_name, or null on failure
 *   - count    — total images we tried to load (for progress UI)
 *
 * All blob URLs are released on unmount so we don't leak memory when the user
 * navigates away from the editor on a big book.
 */
"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";

export function useAuthImages(jobId: string, names: readonly string[]) {
  const [ready, setReady] = useState(false);
  const mapRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    let cancelled = false;
    const created: string[] = [];

    const unique = Array.from(new Set(names.filter(Boolean)));
    if (unique.length === 0) {
      setReady(true);
      return () => {};
    }

    setReady(false);
    mapRef.current = new Map();

    (async () => {
      // Fetch in parallel but capped so a 1000-image book doesn't open
      // 1000 connections at once.
      const CONCURRENCY = 8;
      let i = 0;
      const next = async () => {
        while (true) {
          const idx = i++;
          if (idx >= unique.length || cancelled) return;
          const name = unique[idx];
          try {
            const res = await api.get<Blob>(
              `/book/jobs/${jobId}/images/${encodeURIComponent(name)}`,
              { responseType: "blob" },
            );
            if (cancelled) return;
            const url = URL.createObjectURL(res.data);
            created.push(url);
            mapRef.current.set(name, url);
          } catch {
            /* missing or 4xx — leave it unmapped, urlOf will return null */
          }
        }
      };
      await Promise.all(Array.from({ length: CONCURRENCY }, next));
      if (!cancelled) setReady(true);
    })();

    return () => {
      cancelled = true;
      // Defer revoke so any <img> elements still resolving the URL on unmount
      // don't throw a network error in the console.
      setTimeout(() => created.forEach((u) => URL.revokeObjectURL(u)), 0);
    };
  }, [jobId, names]);

  return {
    ready,
    count: names.length,
    urlOf: (name: string | null | undefined) =>
      name ? mapRef.current.get(name) ?? null : null,
  };
}
