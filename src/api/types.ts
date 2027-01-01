// Shapes returned by the DataPulse AI API (see app/schemas/schemas.py in datapulse-ai).

export interface DocumentInfo {
  id: string;
  filename: string;
  file_type: 'text' | 'markdown' | 'pdf' | string;
  char_count: number;
  chunk_count: number;
  vector_store: string;
  created_at: string;
  /** Shared with every visitor and read-only. Everything else is this browser's own. */
  is_sample?: boolean;
}

export type JobStatus = 'queued' | 'processing' | 'done' | 'failed';
export type JobStage = 'extracting' | 'chunking' | 'embedding' | 'storing';

export interface IngestJob {
  job_id: string;
  filename: string;
  file_type: string;
  status: JobStatus;
  stage: JobStage | null;
  progress: number;
  chunks_total: number | null;
  chunks_done: number;
  document_id: string | null;
  error: string | null;
  created_at: string;
  completed_at: string | null;
}

export interface SourceChunk {
  chunk_index: number;
  text: string;
  document_id: string;
  filename: string;
  /** Cosine similarity to the question (1 = identical meaning). */
  score: number | null;
  /** Cross-encoder relevance logit (higher = more relevant); absent if not reranked. */
  rerank_score?: number | null;
}

export interface QueryResponse {
  query_id: string;
  question: string;
  answer: string;
  sources: SourceChunk[];
  chunks_retrieved: number;
  response_time_seconds: number;
  model_used: string;
  /** True when a cross-encoder chose and ordered the sources. */
  reranking_applied?: boolean;
}

export interface QueryRequest {
  question: string;
  document_ids?: string[];
  top_k?: number;
}

export interface QueryHistoryItem {
  query_id: string;
  question: string;
  answer: string;
  sources: SourceChunk[];
  document_ids: string[] | null;
  chunks_retrieved: number;
  response_time_seconds: number | null;
  model_used: string | null;
  reranking_applied: boolean | null;
  created_at: string;
}

export interface QueryHistoryList {
  total: number;
  items: QueryHistoryItem[];
}

export interface Analytics {
  documents: number;
  chunks: number;
  queries: number;
  queries_last_7_days: number;
  avg_response_time_seconds: number | null;
  p95_response_time_seconds: number | null;
  /** Share of answers where the documents had no answer, 0-1. */
  not_found_rate: number | null;
  reranked_rate: number | null;
  top_documents: { document_id: string; filename: string; citations: number }[];
  queries_per_day: { date: string; queries: number }[];
}
