// Mirror of backend Pydantic schemas

export type Role = "USER" | "ADMIN";

export interface User {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  created_at: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  user: User;
}

export type DocumentType = "PDF" | "DOCX" | "TXT" | "MD";
export type DocumentStatus = "UPLOADED" | "PARSED" | "FAILED";

export interface DocumentItem {
  id: string;
  user_id: string;
  original_name: string;
  mime_type: string;
  size_bytes: number;
  file_type: DocumentType;
  source_lang: string | null;
  page_count: number | null;
  char_count: number | null;
  status: DocumentStatus;
  created_at: string;
}

export type JobStatus = "QUEUED" | "RUNNING" | "COMPLETED" | "FAILED" | "CANCELLED";

export interface TranslationJob {
  id: string;
  user_id: string;
  document_id: string;
  source_lang: string;
  target_lang: string;
  status: JobStatus;
  progress: number;
  model: string;
  total_chunks: number;
  done_chunks: number;
  cost_usd: string | null;
  error_message: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface TranslationChunk {
  id: string;
  job_id: string;
  index: number;
  status: "PENDING" | "DONE" | "FAILED";
  tokens: number | null;
  source_text: string;
  target_text: string | null;
  error_message: string | null;
}

export interface Paginated<T> {
  data: T[];
  meta: { page: number; limit: number; total: number; total_pages: number };
}

export interface JobResult {
  job_id: string;
  target_lang: string;
  text: string;
}

// --- PDF translator (layout-preserving) ---
export type PdfJobStatus =
  | "QUEUED"
  | "ANALYZING"
  | "TRANSLATING"
  | "RENDERING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type PdfRenderMode = "ADAPTIVE" | "GROUPED";

export type PdfBlockStatus =
  | "PENDING"
  | "DONE"
  | "CACHED"
  | "SKIPPED"
  | "FAILED";

export interface PdfJob {
  id: string;
  user_id: string;
  document_id: string;
  source_lang: string;
  target_lang: string;
  status: PdfJobStatus;
  render_mode: PdfRenderMode;
  progress: number;
  model: string;
  total_pages: number;
  total_blocks: number;
  done_blocks: number;
  cached_blocks: number;
  skipped_blocks: number;
  failed_blocks: number;
  output_path: string | null;
  output_size_bytes: number | null;
  error_message: string | null;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface PdfBlockSpan {
  bbox: [number, number, number, number];
  text: string;
  font: string;
  size: number;
  color: string;
  flags: number;
}

export interface PdfBlock {
  id: string;
  job_id: string;
  page: number;
  block_index: number;
  spans: PdfBlockSpan[];
  bbox_x0: number;
  bbox_y0: number;
  bbox_x1: number;
  bbox_y1: number;
  font: string;
  font_size: number;
  color_hex: string;
  flags: number;
  source_text: string;
  target_text: string | null;
  status: PdfBlockStatus;
  skip_reason: string | null;
  error_message: string | null;
}

export interface PdfPageBlocks {
  page: number;
  blocks: PdfBlock[];
}

// --- PDF editor (mutable working copy of a completed PdfJob) ---
export type PdfEditSessionStatus = "DRAFT" | "RENDERING" | "READY" | "FAILED";

export interface PdfEditSession {
  id: string;
  job_id: string;
  user_id: string;
  name: string | null;
  status: PdfEditSessionStatus;
  output_size_bytes: number | null;
  error_message: string | null;
  rendered_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PdfEditedBlock {
  id: string;
  session_id: string;
  original_block_id: string | null;
  page: number;
  z_order: number;
  bbox_x0: number;
  bbox_y0: number;
  bbox_x1: number;
  bbox_y1: number;
  rotation_deg: number;
  font: string;
  font_size: number;
  color_hex: string;
  flags: number;
  text: string;
  is_deleted: boolean;
}

export interface PdfEditedBlocksPage {
  page: number;
  blocks: PdfEditedBlock[];
}

export interface PdfEditedBlockUpdate {
  page?: number;
  z_order?: number;
  bbox_x0?: number;
  bbox_y0?: number;
  bbox_x1?: number;
  bbox_y1?: number;
  rotation_deg?: number;
  font?: string;
  font_size?: number;
  color_hex?: string;
  flags?: number;
  text?: string;
  is_deleted?: boolean;
}

/** One entry in a bulk-update batch — id required, everything else optional. */
export type PdfEditedBlockBulkItem = PdfEditedBlockUpdate & { id: string };

export interface PdfEditedBlockCreate {
  page: number;
  bbox_x0: number;
  bbox_y0: number;
  bbox_x1: number;
  bbox_y1: number;
  text?: string;
  font?: string;
  font_size?: number;
  color_hex?: string;
  flags?: number;
  rotation_deg?: number;
  z_order?: number;
}

// --- Book translator (large PDF -> reflowed DOCX) ---
export type BookJobStatus =
  | "QUEUED"
  | "ANALYZING"
  | "TRANSLATING"
  | "BUILDING"
  | "COMPLETED"
  | "FAILED"
  | "CANCELLED";

export type BookDownloadFormat = "docx" | "pdf" | "txt" | "md";

export interface BookJob {
  id: string;
  user_id: string;
  document_id: string;
  source_lang: string;
  target_lang: string;
  status: BookJobStatus;
  progress: number;
  model: string;
  total_pages: number;
  done_pages: number;
  total_elements: number;
  total_text: number;
  done_text: number;
  skipped_text: number;
  cached_text: number;
  failed_text: number;
  image_count: number;
  cost_usd: string | null;
  error_message: string | null;
  output_docx_size: number | null;
  /** True when edits have invalidated the cached DOCX — next download rebuilds. */
  output_stale: boolean;
  /** Page setup (mm). Defaults: A4 + 1-inch margins. */
  page_width_mm: number;
  page_height_mm: number;
  margin_top_mm: number;
  margin_right_mm: number;
  margin_bottom_mm: number;
  margin_left_mm: number;
  started_at: string | null;
  finished_at: string | null;
  created_at: string;
}

export interface BookPageSetup {
  page_width_mm: number;
  page_height_mm: number;
  margin_top_mm: number;
  margin_right_mm: number;
  margin_bottom_mm: number;
  margin_left_mm: number;
}

export type BookElementKind = "TEXT" | "IMAGE";

export type BookElementStatus =
  | "PENDING"
  | "DONE"
  | "SKIPPED"
  | "CACHED"
  | "FAILED"
  | "NA";

export interface BookElement {
  id: string;
  job_id: string;
  page: number;
  seq_index: number;
  kind: BookElementKind;
  status: BookElementStatus;
  skip_reason: string | null;
  is_heading: boolean;
  heading_level: number | null;
  is_footnote: boolean;
  source_text: string | null;
  target_text: string | null;
  img_width: number | null;
  img_height: number | null;
  image_name: string | null;
}

export interface BookPageElements {
  page: number;
  elements: BookElement[];
}

export interface BookFullDocument {
  job: BookJob;
  elements: BookElement[];
}

export interface BookBulkUpdate {
  id: string;
  target_text: string;
}
