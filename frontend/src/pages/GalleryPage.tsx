import { useCallback, useEffect, useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Download,
  Eye,
  Filter,
  Info,
  Loader2,
  RefreshCcw,
  Star,
  Tag,
  Trash2,
} from "lucide-react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  bulkDeleteImages,
  bulkDownloadImages,
  bulkUpdateImages,
  downloadImage,
  getCategories,
  getTags,
  listImages,
} from "../lib/api";
import type { Category, ImageAsset, ImageListResponse, ImageTag } from "../lib/types";
import { downloadBlob, toggleFromArray } from "../lib/utils";
import { formatDate } from "../lib/format";

interface FiltersState {
  q: string;
  category?: string;
  tags: string[];
  favorite?: boolean;
}

const INITIAL_FILTERS: FiltersState = {
  q: "",
  category: "",
  tags: [],
  favorite: undefined,
};

const ITEMS_PER_PAGE = 24;

function formatBytes(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "—";
  const units = ["B", "KB", "MB", "GB"];
  let value = bytes;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(unitIndex === 0 ? 0 : 1)} ${units[unitIndex]}`;
}

export function GalleryPage() {
  const [filters, setFilters] = useState<FiltersState>(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [focusedImageId, setFocusedImageId] = useState<number | null>(null);
  const [showInfoPanel, setShowInfoPanel] = useState(false);
  const queryClient = useQueryClient();

  const categoriesQuery = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: getCategories,
    staleTime: 60_000,
  });

  const tagsQuery = useQuery<ImageTag[]>({
    queryKey: ["tags"],
    queryFn: getTags,
    staleTime: 60_000,
  });

  const imagesQuery = useQuery<ImageListResponse>({
    queryKey: ["images", { ...filters, page }],
    queryFn: () =>
      listImages({
        q: filters.q || undefined,
        category: filters.category || undefined,
        tags: filters.tags.length ? filters.tags : undefined,
        favorite: filters.favorite,
        page,
        limit: ITEMS_PER_PAGE,
      }),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });

  const imagesData = imagesQuery.data;

  const focusedImage = useMemo(() => {
    if (!imagesData?.items.length || focusedImageId === null) {
      return imagesData?.items[0] ?? null;
    }
    return imagesData.items.find((item) => item.id === focusedImageId) ?? imagesData.items[0] ?? null;
  }, [imagesData, focusedImageId]);

  useEffect(() => {
    if (!imagesData?.items?.length) {
      setFocusedImageId(null);
      return;
    }
    if (!focusedImageId || !imagesData.items.some((item) => item.id === focusedImageId)) {
      setFocusedImageId(imagesData.items[0].id);
    }
  }, [imagesData, focusedImageId]);

  const toggleSelectImage = useCallback((id: number) => {
    setSelectedIds((prev) => toggleFromArray(prev, id));
  }, []);

  const resetSelection = useCallback(() => setSelectedIds([]), []);

  const handleFocusImage = useCallback((image: ImageAsset) => {
    setFocusedImageId(image.id);
  }, []);

  const handleOpenImage = useCallback((image: ImageAsset) => {
    window.open(`/data/${image.path_full}`, "_blank", "noopener,noreferrer");
  }, []);

  const handleDownloadSingle = useCallback(async (image: ImageAsset) => {
    try {
      const blob = await downloadImage(image.id);
      const extension = (image.format || "png").toLowerCase();
      const filenameBase = typeof image.meta_json?.prompt === "string" ? image.meta_json.prompt : `image-${image.id}`;
      const safeName = filenameBase.replace(/[^a-z0-9-]+/gi, "-").slice(0, 40) || `image-${image.id}`;
      await downloadBlob(blob, `${safeName}.${extension}`);
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error("Failed to download image", error);
    }
  }, []);

  const bulkDeleteMutation = useMutation({
    mutationFn: () => bulkDeleteImages(selectedIds),
    onSuccess: async () => {
      resetSelection();
      await queryClient.invalidateQueries({ queryKey: ["images"] });
    },
  });

  const bulkFavoriteMutation = useMutation({
    mutationFn: (favorited: boolean) => bulkUpdateImages({ image_ids: selectedIds, favorited }),
    onSuccess: async () => {
      resetSelection();
      await queryClient.invalidateQueries({ queryKey: ["images"] });
    },
  });

  const bulkDownloadMutation = useMutation({
    mutationFn: async () => {
      const blob = await bulkDownloadImages(selectedIds, "gallery-download.zip");
      await downloadBlob(blob, "gallery-download.zip");
    },
    onSuccess: () => {
      resetSelection();
    },
  });

  const totalPages = useMemo(() => {
    if (!imagesData) return 1;
    return Math.max(1, Math.ceil(imagesData.total / ITEMS_PER_PAGE));
  }, [imagesData]);

  const handleFilterChange = (key: keyof FiltersState, value: string | boolean | undefined) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
    setPage(1);
  };

  const handleTagToggle = (tag: string) => {
    setFilters((prev) => ({
      ...prev,
      tags: toggleFromArray(prev.tags, tag),
    }));
    setPage(1);
  };

  const isBulkActionDisabled = selectedIds.length === 0;

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Gallery</h1>
            <p className="text-muted-foreground text-sm">
              Browse generated images across all projects with filters and bulk actions.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ["images"] })}>
              <RefreshCcw className="h-4 w-4 mr-2" /> Refresh
            </Button>
            <Button
              variant={showInfoPanel ? "default" : "outline"}
              onClick={() => setShowInfoPanel((prev) => !prev)}
            >
              <Info className="h-4 w-4 mr-2" /> Info
            </Button>
            <Button
              variant="outline"
              disabled={isBulkActionDisabled || bulkDownloadMutation.isPending}
              onClick={() => bulkDownloadMutation.mutate()}
            >
              {bulkDownloadMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Download className="h-4 w-4 mr-2" /> Download
                </>
              )}
            </Button>
            <Button
              variant="outline"
              disabled={isBulkActionDisabled || bulkFavoriteMutation.isPending}
              onClick={() => bulkFavoriteMutation.mutate(true)}
            >
              {bulkFavoriteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Star className="h-4 w-4 mr-2" /> Favorite
                </>
              )}
            </Button>
            <Button
              variant="outline"
              disabled={isBulkActionDisabled || bulkFavoriteMutation.isPending}
              onClick={() => bulkFavoriteMutation.mutate(false)}
            >
              {bulkFavoriteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Star className="h-4 w-4 mr-2" /> Unfavorite
                </>
              )}
            </Button>
            <Button
              variant="destructive"
              disabled={isBulkActionDisabled || bulkDeleteMutation.isPending}
              onClick={() => bulkDeleteMutation.mutate()}
            >
              {bulkDeleteMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  <Trash2 className="h-4 w-4 mr-2" /> Delete
                </>
              )}
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">
        <section className="border border-border rounded-lg p-4 bg-card space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <label className="space-y-1 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Filter className="h-4 w-4" /> Search
              </span>
              <Input
                placeholder="Search descriptions, prompts, tags..."
                value={filters.q}
                onChange={(event) => handleFilterChange("q", event.target.value)}
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="flex items-center gap-2 font-medium">
                <Tag className="h-4 w-4" /> Category
              </span>
              <select
                value={filters.category}
                onChange={(event) => handleFilterChange("category", event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">All</option>
                {(categoriesQuery.data ?? []).map((category) => (
                  <option key={category.id} value={category.name}>
                    {category.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-sm">
              <span className="font-medium">Favorites</span>
              <select
                value={filters.favorite === undefined ? "" : filters.favorite ? "1" : "0"}
                onChange={(event) => {
                  if (event.target.value === "") {
                    handleFilterChange("favorite", undefined);
                  } else {
                    handleFilterChange("favorite", event.target.value === "1");
                  }
                }}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">All</option>
                <option value="1">Only favorites</option>
                <option value="0">Hide favorites</option>
              </select>
            </label>
            <div className="space-y-1 text-sm">
              <span className="font-medium">Tags</span>
              <div className="flex flex-wrap gap-2">
                {(tagsQuery.data ?? []).map((tag) => {
                  const active = filters.tags.includes(tag.name);
                  return (
                    <button
                      key={tag.id}
                      type="button"
                      className={`px-2 py-1 rounded-md border text-xs ${
                        active ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted"
                      }`}
                      onClick={() => handleTagToggle(tag.name)}
                    >
                      #{tag.name}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <div className="flex flex-col xl:flex-row gap-6">
          <section className="flex-1 space-y-4">
            <header className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">Images</h2>
              <span className="text-sm text-muted-foreground">
                {imagesQuery.isFetching ? "Loading..." : `${imagesData?.total ?? 0} images`}
              </span>
            </header>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {(imagesData?.items ?? []).map((image: ImageAsset) => {
                const selected = selectedIds.includes(image.id);
                const promptText = typeof image.meta_json?.prompt === "string" ? image.meta_json.prompt : image.model;
                return (
                  <article
                    key={image.id}
                    className={`relative overflow-hidden rounded-2xl bg-black shadow-sm transition group ${
                      focusedImage?.id === image.id ? "ring-2 ring-primary" : ""
                    }`}
                    onClick={() => handleFocusImage(image)}
                  >
                    <img
                      src={`/data/${image.path_thumb}`}
                      alt={promptText ?? "Generated image"}
                      className="h-56 w-full object-cover"
                      onError={(event) => {
                        const target = event.currentTarget;
                        if (!target.dataset.fallback) {
                          target.dataset.fallback = "1";
                          target.src = `/data/${image.path_full}`;
                        }
                      }}
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent opacity-0 transition group-hover:opacity-100" />
                    <div className="absolute bottom-0 left-0 right-0 p-4 text-white opacity-0 transition group-hover:opacity-100">
                      <p className="text-sm font-medium line-clamp-2">{promptText}</p>
                    </div>
                    <div className="absolute top-3 right-3 flex gap-2 opacity-0 transition group-hover:opacity-100">
                      <button
                        type="button"
                        className="rounded-full bg-black/60 p-2 text-white backdrop-blur hover:bg-black/80"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleOpenImage(image);
                        }}
                        aria-label="Open in Preview"
                      >
                        <Eye className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        className="rounded-full bg-black/60 p-2 text-white backdrop-blur hover:bg-black/80"
                        onClick={(event) => {
                          event.stopPropagation();
                          handleFocusImage(image);
                          setShowInfoPanel(true);
                        }}
                        aria-label="Show info"
                      >
                        <Info className="h-4 w-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      className={`absolute top-3 left-3 rounded-full border bg-black/60 p-2 text-white backdrop-blur transition ${
                        selected ? "bg-primary text-primary-foreground" : "hover:bg-black/80"
                      }`}
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleSelectImage(image.id);
                      }}
                      aria-pressed={selected}
                      aria-label={selected ? "Deselect image" : "Select image"}
                    >
                      <CheckCircle2 className="h-4 w-4" />
                    </button>
                  </article>
                );
              })}
              {(imagesData?.items.length ?? 0) === 0 && !imagesQuery.isFetching && (
                <div className="col-span-full text-sm text-muted-foreground border border-dashed border-border rounded-lg p-6 text-center">
                  No images match your filters. Adjust filters to explore more results.
                </div>
              )}
            </div>

            <section className="flex items-center justify-between text-sm text-muted-foreground">
              <span>
                Page {page} of {totalPages}
              </span>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === 1 || imagesQuery.isFetching}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === totalPages || imagesQuery.isFetching}
                  onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                >
                  Next
                </Button>
              </div>
            </section>
          </section>

          {showInfoPanel && (
            <aside className="xl:w-80 flex-1 xl:flex-none border border-border rounded-2xl bg-muted/20 p-4 space-y-4">
              {focusedImage ? (
                <>
                  <div className="rounded-lg overflow-hidden border border-border">
                    <img
                      src={`/data/${focusedImage.path_full}`}
                      alt={
                        typeof focusedImage.meta_json?.prompt === "string"
                          ? focusedImage.meta_json.prompt
                          : "Selected image"
                      }
                      className="w-full object-cover"
                      onError={(event) => {
                        const target = event.currentTarget;
                        if (!target.dataset.fallback) {
                          target.dataset.fallback = "1";
                          target.src = `/data/${focusedImage.path_thumb}`;
                        }
                      }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" onClick={() => handleOpenImage(focusedImage)}>
                      <Eye className="h-4 w-4 mr-2" /> Open in Preview
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDownloadSingle(focusedImage)}
                    >
                      <Download className="h-4 w-4 mr-2" /> Download
                    </Button>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div>
                      <h3 className="text-sm font-semibold">Details</h3>
                      <dl className="mt-2 space-y-1 text-muted-foreground">
                        <div className="flex justify-between">
                          <dt>Captured</dt>
                          <dd>{formatDate(focusedImage.created_at)}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt>Dimensions</dt>
                          <dd>
                            {focusedImage.width}×{focusedImage.height}
                          </dd>
                        </div>
                        <div className="flex justify-between">
                          <dt>Format</dt>
                          <dd>{focusedImage.format}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt>Size</dt>
                          <dd>{formatBytes(focusedImage.size_bytes)}</dd>
                        </div>
                        <div className="flex justify-between">
                          <dt>Model</dt>
                          <dd>{focusedImage.model ?? "—"}</dd>
                        </div>
                      </dl>
                    </div>
                    {typeof focusedImage.meta_json?.prompt === "string" && (
                      <div>
                        <h3 className="text-sm font-semibold">Prompt</h3>
                        <p className="mt-1 text-muted-foreground leading-relaxed">
                          {focusedImage.meta_json.prompt}
                        </p>
                      </div>
                    )}
                    {focusedImage.tags.length > 0 && (
                      <div>
                        <h3 className="text-sm font-semibold">Tags</h3>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {focusedImage.tags.map((tag) => (
                            <span key={tag.id} className="px-2 py-0.5 rounded-md bg-muted text-muted-foreground text-xs">
                              #{tag.name}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">Select an image to view its details.</p>
              )}
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}
