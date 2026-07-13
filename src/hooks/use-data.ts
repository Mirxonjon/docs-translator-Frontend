"use client";

import { useQuery } from "@tanstack/react-query";
import {
  bookApi,
  documentsApi,
  healthApi,
  jobsApi,
  pdfApi,
  pdfEditApi,
} from "@/lib/api";

export const useDocuments = (page = 1, limit = 50) =>
  useQuery({
    queryKey: ["documents", page, limit],
    queryFn: () => documentsApi.list(page, limit).then((r) => r.data),
  });

export const useJobs = (page = 1, limit = 50) =>
  useQuery({
    queryKey: ["jobs", page, limit],
    queryFn: () => jobsApi.list(page, limit).then((r) => r.data),
    refetchInterval: (q) => {
      const items = q.state.data?.data ?? [];
      const hasActive = items.some(
        (j) => j.status === "QUEUED" || j.status === "RUNNING",
      );
      return hasActive ? 3000 : false;
    },
  });

export const useJob = (id: string | undefined) =>
  useQuery({
    queryKey: ["job", id],
    queryFn: () => jobsApi.get(id!).then((r) => r.data),
    enabled: !!id,
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "QUEUED" || s === "RUNNING" ? 2000 : false;
    },
  });

export const useJobResult = (id: string | undefined, enabled: boolean) =>
  useQuery({
    queryKey: ["job-result", id],
    queryFn: () => jobsApi.result(id!).then((r) => r.data),
    enabled: !!id && enabled,
  });

export const useHealth = () =>
  useQuery({
    queryKey: ["health"],
    queryFn: () => healthApi.check().then((r) => r.data),
    refetchInterval: 30_000,
  });

// --- PDF translator hooks ---
const PDF_ACTIVE_STATUSES = new Set([
  "QUEUED",
  "ANALYZING",
  "TRANSLATING",
  "RENDERING",
]);

export const usePdfJobs = (page = 1, limit = 50) =>
  useQuery({
    queryKey: ["pdf-jobs", page, limit],
    queryFn: () => pdfApi.list(page, limit).then((r) => r.data),
    refetchInterval: (q) => {
      const items = q.state.data?.data ?? [];
      const hasActive = items.some((j) => PDF_ACTIVE_STATUSES.has(j.status));
      return hasActive ? 3000 : false;
    },
  });

export const usePdfJob = (id: string | undefined) =>
  useQuery({
    queryKey: ["pdf-job", id],
    queryFn: () => pdfApi.get(id!).then((r) => r.data),
    enabled: !!id,
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s && PDF_ACTIVE_STATUSES.has(s) ? 2000 : false;
    },
  });

export const usePdfBlocks = (
  jobId: string | undefined,
  page: number,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["pdf-blocks", jobId, page],
    queryFn: () => pdfApi.blocks(jobId!, page).then((r) => r.data),
    enabled: !!jobId && enabled,
  });

// --- PDF editor hooks ---
export const usePdfEditSessions = (jobId: string | undefined) =>
  useQuery({
    queryKey: ["pdf-edit-sessions", jobId],
    queryFn: () =>
      pdfEditApi.listSessionsForJob(jobId!, 1, 50).then((r) => r.data),
    enabled: !!jobId,
  });

export const usePdfEditSession = (sessionId: string | undefined) =>
  useQuery({
    queryKey: ["pdf-edit-session", sessionId],
    queryFn: () => pdfEditApi.getSession(sessionId!).then((r) => r.data),
    enabled: !!sessionId,
    // Poll during render so the UI reacts as soon as the Celery task finishes.
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s === "RENDERING" ? 1500 : false;
    },
  });

export const usePdfEditedBlocks = (
  sessionId: string | undefined,
  page: number,
  enabled = true,
) =>
  useQuery({
    queryKey: ["pdf-edited-blocks", sessionId, page],
    queryFn: () => pdfEditApi.listBlocks(sessionId!, page).then((r) => r.data),
    enabled: !!sessionId && enabled,
  });

// --- Book translator hooks ---
const BOOK_ACTIVE_STATUSES = new Set([
  "QUEUED",
  "ANALYZING",
  "TRANSLATING",
  "BUILDING",
]);

export const useBookJobs = (page = 1, limit = 50) =>
  useQuery({
    queryKey: ["book-jobs", page, limit],
    queryFn: () => bookApi.list(page, limit).then((r) => r.data),
    refetchInterval: (q) => {
      const items = q.state.data?.data ?? [];
      const hasActive = items.some((j) => BOOK_ACTIVE_STATUSES.has(j.status));
      return hasActive ? 3000 : false;
    },
  });

export const useBookJob = (id: string | undefined) =>
  useQuery({
    queryKey: ["book-job", id],
    queryFn: () => bookApi.get(id!).then((r) => r.data),
    enabled: !!id,
    refetchInterval: (q) => {
      const s = q.state.data?.status;
      return s && BOOK_ACTIVE_STATUSES.has(s) ? 2000 : false;
    },
  });

export const useBookElements = (
  jobId: string | undefined,
  page: number,
  enabled: boolean,
) =>
  useQuery({
    queryKey: ["book-elements", jobId, page],
    queryFn: () => bookApi.elements(jobId!, page).then((r) => r.data),
    enabled: !!jobId && enabled,
  });
