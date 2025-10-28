import axios from "axios";

import type {
  Category,
  Conversation,
  ConversationDetail,
  ConversationSummary,
  GenerateOptions,
  GenerateResponse,
  ImageAsset,
  ImageListResponse,
  ImageTag,
  ProjectDetail,
  ProjectRead,
  ProjectSummary,
  UploadImageResponse,
} from "./types";

export const api = axios.create({
  baseURL: "/api",
});

export async function getProjects(): Promise<ProjectSummary[]> {
  const { data } = await api.get<ProjectSummary[]>("/projects/");
  return data;
}

export async function getProjectDetail(projectId: number): Promise<ProjectDetail> {
  const { data } = await api.get<ProjectDetail>(`/projects/${projectId}`);
  return data;
}

export async function createProject(payload: {
  name: string;
  description?: string;
  category_id?: number | null;
}): Promise<ProjectRead> {
  const { data } = await api.post<ProjectRead>("/projects/", payload);
  return data;
}

export async function updateProject(
  projectId: number,
  payload: Partial<{ name: string; description: string; category_id: number | null; archived: boolean }>
): Promise<ProjectRead> {
  const { data } = await api.patch<ProjectRead>(`/projects/${projectId}`, payload);
  return data;
}

export async function getConversations(
  projectId: number
): Promise<ConversationSummary[]> {
  const { data } = await api.get<ConversationSummary[]>(`/projects/${projectId}/conversations`);
  return data;
}

export async function getConversationDetail(
  conversationId: number
): Promise<ConversationDetail> {
  const { data } = await api.get<ConversationDetail>(`/conversations/${conversationId}`);
  return data;
}

export async function createConversation(payload: {
  project_id: number;
  title?: string | null;
}): Promise<Conversation> {
  const { data } = await api.post<Conversation>("/conversations/", payload);
  return data;
}

export async function listImages(params: {
  project_id?: number;
  category?: string;
  tags?: string[];
  q?: string;
  favorite?: boolean;
  page?: number;
  limit?: number;
}): Promise<ImageListResponse> {
  const { data } = await api.get<ImageListResponse>("/images/", { params });
  return data;
}

export async function updateImage(
  imageId: number,
  payload: {
    favorited?: boolean;
    category_id?: number | null;
    tag_ids?: number[];
    add_tags?: string[];
    remove_tags?: string[];
  }
): Promise<ImageAsset> {
  const { data } = await api.patch<ImageAsset>(`/images/${imageId}`, payload);
  return data;
}

export async function favoriteImage(imageId: number, favorited: boolean): Promise<ImageAsset> {
  return updateImage(imageId, { favorited });
}

export async function bulkUpdateImages(payload: {
  image_ids: number[];
  favorited?: boolean;
  category_id?: number | null;
  add_tags?: string[];
  remove_tags?: string[];
}): Promise<ImageAsset[]> {
  const { data } = await api.post<ImageAsset[]>("/images/bulk/update/", payload);
  return data;
}

export async function bulkDeleteImages(imageIds: number[]): Promise<void> {
  await api.post("/images/bulk/delete/", { image_ids: imageIds });
}

export async function downloadImage(imageId: number): Promise<Blob> {
  const { data } = await api.get(`/images/${imageId}/download`, {
    responseType: "blob",
  });
  return data;
}

export async function bulkDownloadImages(
  imageIds: number[],
  archiveName?: string
): Promise<Blob> {
  const { data } = await api.post(
    "/images/bulk/download/",
    { image_ids: imageIds, archive_name: archiveName },
    { responseType: "blob" }
  );
  return data;
}

export async function uploadImage(
  projectId: number,
  file: File
): Promise<UploadImageResponse> {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("project_id", String(projectId));
  const { data } = await api.post<UploadImageResponse>("/images/upload/", formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function getCategories(): Promise<Category[]> {
  const { data } = await api.get<Category[]>("/categories/");
  return data;
}

export async function createCategory(name: string): Promise<Category> {
  const { data } = await api.post<Category>("/categories/", { name });
  return data;
}

export async function getTags(): Promise<ImageTag[]> {
  const { data } = await api.get<ImageTag[]>("/tags/");
  return data;
}

export async function createTag(name: string): Promise<ImageTag> {
  const { data } = await api.post<ImageTag>("/tags/", { name });
  return data;
}

export async function generateImage(
  payload: {
    prompt: string;
    mode: "create" | "edit";
    project_id: number;
    conversation_id?: number | null;
    options: GenerateOptions;
  },
  files: File[]
): Promise<GenerateResponse> {
  const formData = new FormData();
  formData.append("prompt", payload.prompt);
  formData.append("mode", payload.mode);
  formData.append("project_id", String(payload.project_id));
  if (payload.conversation_id) {
    formData.append("conversation_id", String(payload.conversation_id));
  }
  formData.append("output_format", payload.options.format);
  if (payload.options.aspect_w) {
    formData.append("aspect_w", String(payload.options.aspect_w));
  }
  if (payload.options.aspect_h) {
    formData.append("aspect_h", String(payload.options.aspect_h));
  }
  if (payload.options.guidance !== undefined && payload.options.guidance !== null) {
    formData.append("guidance", String(payload.options.guidance));
  }
  if (payload.options.safety) {
    formData.append("safety", payload.options.safety);
  }
  if (payload.options.seed !== undefined && payload.options.seed !== null) {
    formData.append("seed", String(payload.options.seed));
  }
  if (payload.options.negative_prompt) {
    formData.append("negative_prompt", payload.options.negative_prompt);
  }

  files.forEach((file) => {
    formData.append("images", file);
  });

  const { data } = await api.post<GenerateResponse>('/chat/generate', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
