export interface Memory {
  id: string;
  space_id: string;
  content: string;
  metadata: string | null;
  embedding: number[] | null;
  created_at: string;
  updated_at: string;
}

export interface MemoryListResponse {
  items: Memory[];
  total: number;
}

export interface MemorySearchResult {
  id: string;
  space_id: string;
  content: string;
  metadata: string | null;
  similarity: number;
  created_at: string;
}

export interface CreateMemoryInput {
  content: string;
  metadata?: string;
}

const API_BASE = "/api/v1";

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as { message?: string; detail?: string };
      message = body.message ?? body.detail ?? message;
    } catch {
      // Keep the generic status message when no JSON error payload exists.
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export async function listMemories(
  spaceId: string,
): Promise<MemoryListResponse> {
  const response = await fetch(`${API_BASE}/spaces/${spaceId}/memories`);
  return parseResponse<MemoryListResponse>(response);
}

export async function createMemory(
  spaceId: string,
  input: CreateMemoryInput,
): Promise<Memory> {
  const response = await fetch(`${API_BASE}/spaces/${spaceId}/memories`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      content: input.content,
      metadata: input.metadata?.trim() || null,
    }),
  });
  return parseResponse<Memory>(response);
}

export async function searchMemories(
  spaceId: string,
  query: string,
): Promise<MemorySearchResult[]> {
  const response = await fetch(`${API_BASE}/spaces/${spaceId}/memories/search`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query }),
  });
  return parseResponse<MemorySearchResult[]>(response);
}
