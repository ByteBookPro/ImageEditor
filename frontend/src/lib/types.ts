export interface Category {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface Project {
  id: number;
  name: string;
  description?: string | null;
  category_id?: number | null;
  archived: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProjectSummary extends Project {
  image_count: number;
  last_image_at: string | null;
}

export interface ProjectDetail {
  project: Project;
  conversations: ConversationSummary[];
  image_count: number;
  last_image_at: string | null;
}

export type ProjectRead = Project;

export interface Conversation {
  id: number;
  project_id: number;
  title?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ConversationSummary extends Conversation {
  message_count: number;
  last_activity_at: string | null;
}

export interface ConversationDetail {
  conversation: Conversation;
  messages: Message[];
}

export interface MessageAttachment {
  id: number;
  path: string;
  mime: string;
  width?: number | null;
  height?: number | null;
  sha256: string;
  created_at: string;
  updated_at: string;
}

export interface ImageTag {
  id: number;
  name: string;
  created_at: string;
  updated_at: string;
}

export interface ImageAsset {
  id: number;
  project_id: number;
  conversation_id?: number | null;
  message_id?: number | null;
  category_id?: number | null;
  favorited: boolean;
  path_full: string;
  path_thumb: string;
  mime: string;
  width?: number | null;
  height?: number | null;
  size_bytes?: number | null;
  format?: string | null;
  seed?: number | null;
  model?: string | null;
  safety_flags_json?: Record<string, unknown> | null;
  meta_json?: Record<string, unknown> | null;
  tags: ImageTag[];
  created_at: string;
  updated_at: string;
}

export interface Message {
  id: number;
  conversation_id: number;
  role: "user" | "assistant";
  text?: string | null;
  created_at: string;
  updated_at: string;
  attachments: MessageAttachment[];
  images: ImageAsset[];
}

export interface ImageListResponse {
  items: ImageAsset[];
  total: number;
}

export interface GenerateOptions {
  aspect_w?: number | null;
  aspect_h?: number | null;
  format: "PNG" | "JPG" | "JPEG" | "WEBP";
  guidance?: number | null;
  safety?: string | null;
  seed?: number | null;
  negative_prompt?: string | null;
}

export interface GenerateResponse {
  message: Message;
  images: ImageAsset[];
  safety: Record<string, unknown>[];
}

export interface SettingsState {
  dataDir: string;
  defaultFormat: "PNG" | "JPG" | "JPEG" | "WEBP";
  defaultAspect: "square" | "portrait" | "landscape" | "custom";
  customWidth?: number;
  customHeight?: number;
  guidance?: number;
  safety?: string;
  concurrency: number;
}

export interface UploadImageResponse {
  image: ImageAsset;
}
