"use client";

import axios, { AxiosInstance } from "axios";
import Cookies from "js-cookie";
import type {
  BookBulkUpdate,
  BookDownloadFormat,
  BookElement,
  BookFullDocument,
  BookJob,
  BookPageElements,
  BookPageSetup,
  DocumentItem,
  JobResult,
  Paginated,
  PdfEditSession,
  PdfEditedBlock,
  PdfEditedBlockBulkItem,
  PdfEditedBlockCreate,
  PdfEditedBlockUpdate,
  PdfEditedBlocksPage,
  PdfJob,
  PdfPageBlocks,
  PdfRenderMode,
  TokenPair,
  TranslationChunk,
  TranslationJob,
  User,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/v1";

export const ACCESS_COOKIE = "dt_access";
export const REFRESH_COOKIE = "dt_refresh";

export const setTokens = (access: string, refresh: string) => {
  Cookies.set(ACCESS_COOKIE, access, { expires: 1 });
  Cookies.set(REFRESH_COOKIE, refresh, { expires: 30 });
};
export const clearTokens = () => {
  Cookies.remove(ACCESS_COOKIE);
  Cookies.remove(REFRESH_COOKIE);
};
export const getAccess = () => Cookies.get(ACCESS_COOKIE);
export const getRefresh = () => Cookies.get(REFRESH_COOKIE);

const api: AxiosInstance = axios.create({ baseURL: API_URL });

api.interceptors.request.use((config) => {
  const token = getAccess();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

let refreshing: Promise<string | null> | null = null;
const refreshAccess = async (): Promise<string | null> => {
  if (refreshing) return refreshing;
  const refresh = getRefresh();
  if (!refresh) return null;
  refreshing = axios
    .post<TokenPair>(`${API_URL}/auth/refresh`, { refresh_token: refresh })
    .then((res) => {
      setTokens(res.data.access_token, res.data.refresh_token);
      return res.data.access_token;
    })
    .catch(() => {
      clearTokens();
      return null;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
};

api.interceptors.response.use(
  (r) => r,
  async (error) => {
    const original = error.config;
    if (
      error.response?.status === 401 &&
      !original._retry &&
      !original.url?.includes("/auth/login") &&
      !original.url?.includes("/auth/register")
    ) {
      original._retry = true;
      const newToken = await refreshAccess();
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      }
      if (typeof window !== "undefined") window.location.href = "/login";
    }
    return Promise.reject(error);
  },
);

// --- Auth ---
export const authApi = {
  register: (email: string, password: string, full_name?: string) =>
    api.post<TokenPair>("/auth/register", { email, password, full_name }),
  login: (email: string, password: string) =>
    api.post<TokenPair>("/auth/login", { email, password }),
  refresh: (refresh_token: string) =>
    api.post<TokenPair>("/auth/refresh", { refresh_token }),
  me: () => api.get<User>("/auth/me"),
};

// --- Documents ---
export const documentsApi = {
  upload: (file: File, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append("file", file);
    return api.post<DocumentItem>("/documents/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => {
        if (e.total && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    });
  },
  list: (page = 1, limit = 20) =>
    api.get<Paginated<DocumentItem>>(`/documents/?page=${page}&limit=${limit}`),
  get: (id: string) => api.get<DocumentItem>(`/documents/${id}`),
  delete: (id: string) => api.delete(`/documents/${id}`),
};

// --- Translation jobs ---
export const jobsApi = {
  create: (data: {
    document_id: string;
    target_lang: string;
    source_lang?: string;
    context?: string;
  }) => api.post<TranslationJob>("/translation/jobs/", data),
  list: (page = 1, limit = 20) =>
    api.get<Paginated<TranslationJob>>(`/translation/jobs/?page=${page}&limit=${limit}`),
  get: (id: string) => api.get<TranslationJob>(`/translation/jobs/${id}`),
  chunks: (id: string) => api.get<TranslationChunk[]>(`/translation/jobs/${id}/chunks`),
  result: (id: string) => api.get<JobResult>(`/translation/jobs/${id}/result`),
  /** Server-side export (authenticated) — returns the file as a blob. */
  downloadBlob: (id: string, fmt: "txt" | "md" | "docx") =>
    api.get<Blob>(`/translation/jobs/${id}/download/${fmt}`, {
      responseType: "blob",
    }),
  cancel: (id: string) => api.delete(`/translation/jobs/${id}`),
};

// --- PDF translator (layout-preserving) ---
export const pdfApi = {
  upload: (file: File, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append("file", file);
    return api.post<DocumentItem>("/pdf/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => {
        if (e.total && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    });
  },
  createJob: (data: {
    document_id: string;
    target_lang: string;
    source_lang?: string;
    render_mode?: PdfRenderMode;
  }) => api.post<PdfJob>("/pdf/jobs/", data),
  list: (page = 1, limit = 20) =>
    api.get<Paginated<PdfJob>>(`/pdf/jobs/?page=${page}&limit=${limit}`),
  get: (id: string) => api.get<PdfJob>(`/pdf/jobs/${id}`),
  blocks: (id: string, page = 1) =>
    api.get<PdfPageBlocks>(`/pdf/jobs/${id}/blocks?page=${page}`),
  /** Authenticated blob download — returns the translated PDF. */
  downloadBlob: (id: string) =>
    api.get<Blob>(`/pdf/jobs/${id}/download`, { responseType: "blob" }),
  cancel: (id: string) => api.delete<PdfJob>(`/pdf/jobs/${id}`),
};

// --- PDF editor (post-translation, in-browser layout tweaks) ---
export const pdfEditApi = {
  createSession: (jobId: string, name?: string) =>
    api.post<PdfEditSession>(`/pdf/jobs/${jobId}/edit-sessions/`, {
      name: name ?? null,
    }),
  listSessionsForJob: (jobId: string, page = 1, limit = 20) =>
    api.get<Paginated<PdfEditSession>>(
      `/pdf/jobs/${jobId}/edit-sessions/?page=${page}&limit=${limit}`,
    ),
  getSession: (sessionId: string) =>
    api.get<PdfEditSession>(`/pdf/edit-sessions/${sessionId}`),
  renameSession: (sessionId: string, name: string | null) =>
    api.patch<PdfEditSession>(`/pdf/edit-sessions/${sessionId}`, { name }),
  deleteSession: (sessionId: string) =>
    api.delete(`/pdf/edit-sessions/${sessionId}`),

  listBlocks: (sessionId: string, page: number, includeDeleted = false) =>
    api.get<PdfEditedBlocksPage>(
      `/pdf/edit-sessions/${sessionId}/blocks?page=${page}` +
        (includeDeleted ? "&include_deleted=true" : ""),
    ),
  createBlock: (sessionId: string, data: PdfEditedBlockCreate) =>
    api.post<PdfEditedBlock>(`/pdf/edit-sessions/${sessionId}/blocks`, data),
  updateBlock: (
    sessionId: string,
    blockId: string,
    data: PdfEditedBlockUpdate,
  ) =>
    api.patch<PdfEditedBlock>(
      `/pdf/edit-sessions/${sessionId}/blocks/${blockId}`,
      data,
    ),
  deleteBlock: (sessionId: string, blockId: string, hard = false) =>
    api.delete(
      `/pdf/edit-sessions/${sessionId}/blocks/${blockId}` +
        (hard ? "?hard=true" : ""),
    ),
  bulkUpdateBlocks: (sessionId: string, updates: PdfEditedBlockBulkItem[]) =>
    api.post<{ updated: number; not_found: string[] }>(
      `/pdf/edit-sessions/${sessionId}/blocks/bulk-update`,
      { updates },
    ),

  render: (sessionId: string) =>
    api.post<PdfEditSession>(`/pdf/edit-sessions/${sessionId}/render`),
  downloadBlob: (sessionId: string) =>
    api.get<Blob>(`/pdf/edit-sessions/${sessionId}/download`, {
      responseType: "blob",
    }),
};

// --- Book translator (large PDF -> reflowed DOCX) ---
export const bookApi = {
  upload: (file: File, onProgress?: (pct: number) => void) => {
    const form = new FormData();
    form.append("file", file);
    return api.post<DocumentItem>("/book/upload", form, {
      headers: { "Content-Type": "multipart/form-data" },
      onUploadProgress: (e) => {
        if (e.total && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
      },
    });
  },
  createJob: (data: {
    document_id: string;
    target_lang: string;
    source_lang?: string;
    context?: string;
  }) => api.post<BookJob>("/book/jobs/", data),
  list: (page = 1, limit = 20) =>
    api.get<Paginated<BookJob>>(`/book/jobs/?page=${page}&limit=${limit}`),
  get: (id: string) => api.get<BookJob>(`/book/jobs/${id}`),
  elements: (id: string, page = 1) =>
    api.get<BookPageElements>(`/book/jobs/${id}/elements?page=${page}`),
  /** Full document — job + all elements in one call (powers full-doc editor). */
  document: (id: string) => api.get<BookFullDocument>(`/book/jobs/${id}/document`),
  /** Edit a single element's translated text. Marks job output as stale. */
  updateElement: (elementId: string, target_text: string) =>
    api.patch<BookElement>(`/book/elements/${elementId}`, { target_text }),
  /** Bulk-update many elements in one round-trip. */
  bulkUpdate: (id: string, updates: BookBulkUpdate[]) =>
    api.put<{ updated: number }>(`/book/jobs/${id}/elements/bulk`, { updates }),
  /** Absolute URL for an image element (authenticated GET). */
  imageUrl: (id: string, name: string) =>
    `${API_URL}/book/jobs/${id}/images/${encodeURIComponent(name)}`,
  /** Rebuild the DOCX from the current element state (run after batched edits). */
  rebuild: (id: string) => api.post<BookJob>(`/book/jobs/${id}/rebuild`),
  /** Update per-job page setup (width / height / margins, all mm). */
  updatePageSetup: (id: string, setup: BookPageSetup) =>
    api.patch<BookJob>(`/book/jobs/${id}/page-setup`, setup),
  /** Authenticated blob download in the requested format (docx default). */
  downloadBlob: (id: string, format: BookDownloadFormat = "docx") =>
    api.get<Blob>(`/book/jobs/${id}/download?format=${format}`, {
      responseType: "blob",
    }),
  cancel: (id: string) => api.delete<BookJob>(`/book/jobs/${id}`),
};

// --- Health ---
export const healthApi = {
  check: () =>
    api.get<{ app: string; postgres: string; redis: string; timestamp: string }>(
      "/health/",
    ),
};

export default api;
