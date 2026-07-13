/**
 * PDF.js runtime setup — configures the worker URL so the browser can
 * spin up the parallel worker thread that decodes PDFs. We use the
 * unpkg-hosted worker matched to the exact version we depend on (see
 * `pdfjs-dist` in package.json) so the worker and main-thread build
 * never drift.
 *
 * This module is import-only: importing it once before creating any
 * `getDocument` task is enough. Callers must import from a "use client"
 * component — `pdfjs-dist` reads from `window`.
 */
import * as pdfjs from "pdfjs-dist";

// The version pinned in package.json must match the CDN worker URL.
// Bumping pdfjs-dist requires bumping this too.
const PDFJS_VERSION = "4.10.38";

if (typeof window !== "undefined" && !pdfjs.GlobalWorkerOptions.workerSrc) {
  pdfjs.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${PDFJS_VERSION}/build/pdf.worker.min.mjs`;
}

export { pdfjs };
