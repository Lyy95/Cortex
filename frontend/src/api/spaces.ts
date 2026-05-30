export type SpaceType = "personal" | "project";

export interface Space {
  id: string;
  name: string;
  space_type: SpaceType;
  description: string | null;
  created_at: string;
  updated_at: string;
  memory_count?: number;
}

export interface SpaceListResponse {
  items: Space[];
  total: number;
}

export interface CreateProjectSpaceInput {
  name: string;
  description?: string;
}

const API_BASE = "/api/v1";

async function parseResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `Request failed with status ${response.status}`;
    try {
      const body = (await response.json()) as { message?: string; detail?: string };
      message = body.message ?? body.detail ?? message;
    } catch {
      // Keep the generic status message when the server returns no JSON body.
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export async function listSpaces(): Promise<SpaceListResponse> {
  const response = await fetch(`${API_BASE}/spaces`);
  return parseResponse<SpaceListResponse>(response);
}

export async function createProjectSpace(
  input: CreateProjectSpaceInput,
): Promise<Space> {
  const response = await fetch(`${API_BASE}/spaces`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      name: input.name,
      space_type: "project",
      description: input.description?.trim() || null,
    }),
  });

  return parseResponse<Space>(response);
}
