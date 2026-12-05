/**
 * SHELL-006 — the vendored pdf.js worker wiring (pin `ed19717` deviation
 * norm): upstream loads the worker off the cdnjs CDN; the clone vendors
 * `pdf.worker.min.js` from the installed pdfjs-dist (3.11.174, the
 * react-pdf 8.0.2 peer) into `public/` and resolves it locally — zero
 * remote fetches. Importing this module performs the one-time
 * `GlobalWorkerOptions.workerSrc` assignment, so any `react-pdf` consumer
 * gets the vendored worker simply by importing it.
 */

import { pdfjs } from "react-pdf";

/** The vendored worker served from `public/` (pdfjs-dist 3.11.174). */
export const PDF_WORKER_SRC = "/pdf.worker.min.js";

pdfjs.GlobalWorkerOptions.workerSrc = PDF_WORKER_SRC;
