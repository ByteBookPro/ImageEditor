import { useCallback, useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { FilePlus, ImageIcon, Loader2, MessageSquarePlus, Plus, UploadCloud } from "lucide-react";
import { useDropzone } from "react-dropzone";
import { useNavigate, useParams } from "react-router-dom";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import {
  createConversation,
  generateImage,
  getConversationDetail,
  getProjectDetail,
  getTags,
  listImages,
  uploadImage,
} from "../lib/api";
import type {
  Conversation,
  ConversationSummary,
  GenerateOptions,
  ImageAsset,
  ProjectDetail,
  ImageTag,
} from "../lib/types";
import { formatDate } from "../lib/format";

const DEFAULT_OPTIONS: GenerateOptions = {
  format: "PNG",
  aspect_w: 1,
  aspect_h: 1,
};

interface PromptFormState {
  prompt: string;
  negativePrompt: string;
  seed?: number;
  guidance?: number;
}

interface AttachmentPreview {
  file: File;
  previewUrl: string;
}

export function ProjectChatPage() {
  const params = useParams<{ projectId: string }>();
  const projectId = Number(params.projectId);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedConversationId, setSelectedConversationId] = useState<number | null>(null);
  const [promptState, setPromptState] = useState<PromptFormState>({
    prompt: "",
    negativePrompt: "",
  });
  const [attachments, setAttachments] = useState<AttachmentPreview[]>([]);
  const [options, setOptions] = useState<GenerateOptions>(DEFAULT_OPTIONS);

  const projectQuery = useQuery<ProjectDetail>({
    enabled: Number.isFinite(projectId),
    queryKey: ["projects", projectId, "detail"],
    queryFn: () => getProjectDetail(projectId),
    staleTime: 30_000,
  });

  const projectDetail = projectQuery.data;
  const isLoadingProject = projectQuery.isLoading;
  const projectError = projectQuery.isError;

  useEffect(() => {
    if (!selectedConversationId && projectDetail?.conversations.length) {
      setSelectedConversationId(projectDetail.conversations[0].id);
    }
  }, [projectDetail, selectedConversationId]);

  const { data: tags } = useQuery<ImageTag[]>({
    queryKey: ["tags"],
    queryFn: getTags,
    staleTime: 60_000,
  });

  const selectedConversation = useMemo(() => {
    return (
      projectDetail?.conversations.find(
        (conversation) => conversation.id === selectedConversationId
      ) ?? null
    );
  }, [projectDetail, selectedConversationId]);

  const {
    data: conversationDetail,
    isFetching: isLoadingConversation,
  } = useQuery({
    enabled: Boolean(selectedConversationId),
    queryKey: ["conversations", selectedConversationId, "detail"],
    queryFn: () => getConversationDetail(selectedConversationId!),
    staleTime: 15_000,
  });

  const createConversationMutation = useMutation({
    mutationFn: (title?: string) =>
      createConversation({ project_id: projectId, title }),
    onSuccess: async (conversation: Conversation) => {
      await queryClient.invalidateQueries({ queryKey: ["projects", projectId, "detail"] });
      setSelectedConversationId(conversation.id);
    },
  });

  const generateMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        prompt: promptState.prompt,
        mode: "create" as const,
        project_id: projectId,
        conversation_id: selectedConversationId ?? undefined,
        options: {
          ...options,
          negative_prompt: promptState.negativePrompt || undefined,
        },
      };
      return generateImage(payload, attachments.map((attachment) => attachment.file));
    },
    onSuccess: async () => {
      setPromptState((prev) => ({ ...prev, prompt: "" }));
      setAttachments((prev) => {
        prev.forEach((attachment) => URL.revokeObjectURL(attachment.previewUrl));
        return [];
      });
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects", projectId, "detail"] }),
        queryClient.invalidateQueries({ queryKey: ["conversations", selectedConversationId, "detail"] }),
        queryClient.invalidateQueries({ queryKey: ["images"] }),
      ]);
    },
  });

  const uploadMutation = useMutation({
    mutationFn: (file: File) => uploadImage(projectId, file),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["projects", projectId, "detail"] }),
        queryClient.invalidateQueries({
          queryKey: ["conversations", selectedConversationId, "detail"],
        }),
        queryClient.invalidateQueries({ queryKey: ["images"] }),
      ]);
    },
  });

  const galleryQueryKey = useMemo(() => {
    return ["images", { project_id: projectId, limit: 12 }];
  }, [projectId]);

  const galleryQuery = useQuery({
    queryKey: galleryQueryKey,
    queryFn: () => listImages({ project_id: projectId, limit: 12 }),
    staleTime: 15_000,
  });

  const onDrop = useCallback((acceptedFiles: File[]) => {
    const next = acceptedFiles.map((file) => ({ file, previewUrl: URL.createObjectURL(file) }));
    setAttachments((prev) => [...prev, ...next]);
  }, []);

  useEffect(() => {
    return () => {
      attachments.forEach((attachment) => URL.revokeObjectURL(attachment.previewUrl));
    };
  }, [attachments]);

  const removeAttachment = (index: number) => {
    setAttachments((prev) => {
      const target = prev[index];
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const dropzone = useDropzone({
    onDrop,
    accept: {
      "image/png": [".png"],
      "image/jpeg": [".jpg", ".jpeg"],
      "image/webp": [".webp"],
    },
  });

  const canSubmit = promptState.prompt.trim().length > 0 && !generateMutation.isPending;

  if (!Number.isFinite(projectId)) {
    return <div className="p-6">Invalid project id.</div>;
  }

  if (isLoadingProject) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (projectError || !projectDetail) {
    return (
      <div className="p-6">
        <p className="text-destructive">Unable to load project. Please try again later.</p>
      </div>
    );
  }

  return (
    <div className="flex flex-1 overflow-hidden">
      <aside className="w-72 border-r border-border overflow-y-auto p-4 space-y-4 bg-muted/30">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase text-muted-foreground">Conversations</h2>
          <Button
            size="icon"
            variant="ghost"
            onClick={() => createConversationMutation.mutate(undefined)}
            disabled={createConversationMutation.isPending}
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <div className="space-y-2">
          {(projectDetail?.conversations ?? []).map((conversation: ConversationSummary) => (
            <button
              key={conversation.id}
              type="button"
              className={`w-full text-left rounded-md px-3 py-2 text-sm transition ${
                conversation.id === selectedConversationId
                  ? "bg-primary/10 text-primary"
                  : "hover:bg-muted"
              }`}
              onClick={() => setSelectedConversationId(conversation.id)}
            >
              <div className="flex justify-between items-center">
                <span className="font-medium truncate">{conversation.title ?? "Untitled"}</span>
                <span className="text-xs text-muted-foreground">{conversation.message_count}</span>
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                {conversation.last_activity_at ? formatDate(conversation.last_activity_at) : "No activity"}
              </p>
            </button>
          ))}
          {(projectDetail?.conversations.length ?? 0) === 0 && (
            <p className="text-sm text-muted-foreground">No conversations yet. Start by generating.</p>
          )}
        </div>
      </aside>

      <main className="flex-1 flex flex-col">
        <header className="border-b border-border px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold">{projectDetail.project.name}</h1>
            <p className="text-sm text-muted-foreground">
              {projectDetail.project.description || "Add prompts, iterate, and manage assets."}
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate("/gallery")}
              >
              <ImageIcon className="h-4 w-4 mr-2" /> View Gallery
            </Button>
            <Button
              size="sm"
              onClick={() => createConversationMutation.mutate("New exploration")}
              disabled={createConversationMutation.isPending}
            >
              <MessageSquarePlus className="h-4 w-4 mr-2" /> New Chat
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-hidden flex">
          <section className="flex-1 flex flex-col">
            <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
              {isLoadingConversation ? (
                <div className="flex items-center justify-center text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin mr-2" /> Loading conversation...
                </div>
              ) : conversationDetail && conversationDetail.messages.length > 0 ? (
                conversationDetail.messages.map((message) => (
                  <article key={message.id} className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="uppercase font-semibold">{message.role}</span>
                      <span>·</span>
                      <span>{formatDate(message.created_at)}</span>
                    </div>
                    {message.text && <p className="text-sm leading-relaxed whitespace-pre-wrap">{message.text}</p>}
                    {message.images.length > 0 && (
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {message.images.map((image: ImageAsset) => (
                          <figure key={image.id} className="border border-border rounded-lg overflow-hidden bg-muted">
                            <img
                              src={`/data/${image.path_thumb}`}
                              alt={typeof image.meta_json?.prompt === "string" ? image.meta_json.prompt : "Generated image"}
                              className="w-full h-40 object-cover"
                              onError={(event) => {
                                const target = event.currentTarget;
                                if (!target.dataset.fallback) {
                                  target.dataset.fallback = "1";
                                  target.src = `/data/${image.path_full}`;
                                }
                              }}
                            />
                            <figcaption className="p-2 text-xs text-muted-foreground space-y-2">
                              <div className="flex justify-between">
                                <span>{image.width}×{image.height}</span>
                                <span>{image.format}</span>
                              </div>
                              <div className="flex items-center gap-3">
                                <a
                                  href={`/data/${image.path_full}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-primary hover:underline"
                                >
                                  View
                                </a>
                                <a
                                  href={`/api/images/${image.id}/download`}
                                  className="text-primary hover:underline"
                                  download
                                >
                                  Download
                                </a>
                              </div>
                            </figcaption>
                          </figure>
                        ))}
                      </div>
                    )}
                    {message.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
                        {message.attachments.map((attachment) => (
                          <span key={attachment.id} className="px-2 py-1 rounded-md bg-muted">
                            {attachment.mime}
                          </span>
                        ))}
                      </div>
                    )}
                  </article>
                ))
              ) : (
                <div className="text-sm text-muted-foreground border border-dashed border-border rounded-lg p-6 text-center">
                  No messages yet. Start with a prompt below.
                </div>
              )}
            </div>

            <footer className="border-t border-border px-6 py-4 space-y-4">
              <form
                className="space-y-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (!selectedConversationId) {
                    createConversationMutation.mutate("New session", {
                      onSuccess: (conversation) => {
                        setSelectedConversationId(conversation.id);
                        generateMutation.mutate();
                      },
                    });
                    return;
                  }
                  generateMutation.mutate();
                }}
              >
                <Textarea
                  placeholder="Describe what you would like Gemini to create..."
                  value={promptState.prompt ?? ""}
                  onChange={(event) =>
                    setPromptState((prev) => ({ ...prev, prompt: event.target.value }))
                  }
                  disabled={generateMutation.isPending}
                />
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
                  <label className="space-y-1">
                    <span className="font-medium">Negative prompt</span>
                    <Input
                      value={promptState.negativePrompt}
                      onChange={(event) =>
                        setPromptState((prev) => ({ ...prev, negativePrompt: event.target.value }))
                      }
                      placeholder="What to avoid"
                      disabled={generateMutation.isPending}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium">Seed</span>
                    <Input
                      type="number"
                      value={promptState.seed !== undefined ? String(promptState.seed) : ""}
                      onChange={(event) =>
                        setPromptState((prev) => ({
                          ...prev,
                          seed: event.target.value ? Number(event.target.value) : undefined,
                        }))
                      }
                      disabled={generateMutation.isPending}
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="font-medium">Guidance</span>
                    <Input
                      type="number"
                      step="0.1"
                      value={promptState.guidance !== undefined ? String(promptState.guidance) : ""}
                      onChange={(event) =>
                        setPromptState((prev) => ({
                          ...prev,
                          guidance: event.target.value ? Number(event.target.value) : undefined,
                        }))
                      }
                      disabled={generateMutation.isPending}
                    />
                  </label>
                </div>

                <div className="flex items-center gap-3 text-sm">
                  <div
                    {...dropzone.getRootProps({
                      className:
                        "flex items-center gap-2 px-3 py-2 border border-dashed border-border rounded-md cursor-pointer hover:bg-muted transition",
                    })}
                  >
                    <input {...dropzone.getInputProps()} />
                    <UploadCloud className="h-4 w-4" />
                    <span>Add reference images</span>
                  </div>
                  <Button
                    type="submit"
                    disabled={!canSubmit}
                    className="ml-auto"
                  >
                    {generateMutation.isPending ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <>
                        <FilePlus className="h-4 w-4 mr-2" /> Generate
                      </>
                    )}
                  </Button>
                </div>

                {attachments.length > 0 && (
                  <div className="flex flex-wrap gap-3 text-xs">
                    {attachments.map((attachment, index) => (
                      <div
                        key={`${attachment.file.name}-${index}`}
                        className="relative w-24 h-24 rounded-md overflow-hidden border border-border"
                      >
                        <img
                          src={attachment.previewUrl}
                          alt={attachment.file.name}
                          className="h-full w-full object-cover"
                        />
                        <button
                          type="button"
                          className="absolute top-1 right-1 rounded-full bg-black/50 text-white px-1"
                          onClick={() => removeAttachment(index)}
                          aria-label="Remove attachment"
                        >
                          ×
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </form>
            </footer>
          </section>

          <aside className="hidden lg:block w-80 border-l border-border overflow-y-auto bg-muted/20 p-4 space-y-4">
            <div className="flex items-center justify-between text-sm">
              <h3 className="font-semibold">Recent Images</h3>
              <Button variant="ghost" size="icon" onClick={() => galleryQuery.refetch()}>
                <Loader2 className={`h-4 w-4 ${galleryQuery.isFetching ? "animate-spin" : ""}`} />
              </Button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {(galleryQuery.data?.items ?? []).map((image) => (
                <figure key={image.id} className="rounded-lg overflow-hidden border border-border">
                  <img
                    src={`/data/${image.path_thumb}`}
                    alt={typeof image.meta_json?.prompt === "string" ? image.meta_json.prompt : "image"}
                    className="w-full h-28 object-cover"
                    onError={(event) => {
                      const target = event.currentTarget;
                      if (!target.dataset.fallback) {
                        target.dataset.fallback = "1";
                        target.src = `/data/${image.path_full}`;
                      }
                    }}
                  />
                </figure>
              ))}
              {(galleryQuery.data?.items.length ?? 0) === 0 && !galleryQuery.isLoading && (
                <p className="col-span-2 text-xs text-muted-foreground">Generate images to populate the gallery.</p>
              )}
            </div>

            <section className="space-y-2 text-xs">
              <h3 className="font-semibold uppercase text-muted-foreground">Tags</h3>
              <div className="flex flex-wrap gap-1">
                {(tags ?? []).map((tag) => (
                  <span key={tag.id} className="px-2 py-1 bg-muted rounded-md">
                    #{tag.name}
                  </span>
                ))}
              </div>
            </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
