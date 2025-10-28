import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, RefreshCcw } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { getCategories, getProjects, createProject } from "../lib/api";
import type { Category, ProjectSummary } from "../lib/types";
import { formatDate } from "../lib/format";

interface CreateProjectFormValues {
  name: string;
  description?: string;
  category_id?: string;
}

export function ProjectsPage() {
  const [showForm, setShowForm] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: projects, isLoading: isLoadingProjects } = useQuery<ProjectSummary[]>({
    queryKey: ["projects"],
    queryFn: getProjects,
  });
  const { data: categories } = useQuery<Category[]>({
    queryKey: ["categories"],
    queryFn: getCategories,
  });

  const stats = useMemo(() => {
    const totalProjects = projects?.length ?? 0;
    const totalImages = (projects ?? []).reduce(
      (sum, project) => sum + (project.image_count ?? 0),
      0
    );
    const lastUpdated = (projects ?? [])
      .map((project) => project.last_image_at ?? project.updated_at)
      .filter(Boolean)
      .sort()
      .reverse()[0];
    return { totalProjects, totalImages, lastUpdated };
  }, [projects]);

  const form = useForm<CreateProjectFormValues>({
    defaultValues: {
      name: "",
      description: "",
      category_id: "",
    },
  });

  const { mutate: submitProject, isPending: isCreating } = useMutation({
    mutationFn: (values: CreateProjectFormValues) =>
      createProject({
        name: values.name,
        description: values.description,
        category_id: values.category_id ? Number(values.category_id) : undefined,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["projects"] });
      form.reset();
      setShowForm(false);
    },
  });

  const onSubmit = form.handleSubmit((values) => {
    submitProject(values);
  });

  return (
    <div className="flex-1 overflow-y-auto">
      <header className="border-b border-border">
        <div className="mx-auto max-w-6xl px-6 py-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-semibold">Projects</h1>
            <p className="text-muted-foreground text-sm">
              Manage your image generation workspaces and chat history.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => queryClient.invalidateQueries({ queryKey: ["projects"] })}>
              <RefreshCcw className="h-4 w-4 mr-2" /> Refresh
            </Button>
            <Button onClick={() => setShowForm((value) => !value)}>
              <Plus className="h-4 w-4 mr-2" /> New Project
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8 space-y-8">
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-lg border border-border p-4 bg-card">
            <p className="text-xs uppercase text-muted-foreground">Projects</p>
            <p className="text-2xl font-semibold mt-2">{stats.totalProjects}</p>
          </div>
          <div className="rounded-lg border border-border p-4 bg-card">
            <p className="text-xs uppercase text-muted-foreground">Images</p>
            <p className="text-2xl font-semibold mt-2">{stats.totalImages}</p>
          </div>
          <div className="rounded-lg border border-border p-4 bg-card">
            <p className="text-xs uppercase text-muted-foreground">Last Activity</p>
            <p className="text-2xl font-semibold mt-2">
              {stats.lastUpdated ? formatDate(stats.lastUpdated) : "-"}
            </p>
          </div>
        </section>

        {showForm && (
          <section className="border border-dashed border-border rounded-lg p-6 bg-muted/30">
            <form className="space-y-4" onSubmit={onSubmit}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="name">
                    Project Name
                  </label>
                  <Input
                    id="name"
                    placeholder="My new concept"
                    {...form.register("name", { required: true })}
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium" htmlFor="category_id">
                    Category
                  </label>
                  <select
                    id="category_id"
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    {...form.register("category_id")}
                  >
                    <option value="">None</option>
                    {(categories ?? []).map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="space-y-2">
                <label className="text-sm font-medium" htmlFor="description">
                  Description
                </label>
                <Textarea
                  id="description"
                  placeholder="Describe the project goals"
                  {...form.register("description")}
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="ghost" onClick={() => setShowForm(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={isCreating}>
                  {isCreating ? "Creating..." : "Create Project"}
                </Button>
              </div>
            </form>
          </section>
        )}

        <section className="space-y-4">
          <header className="flex items-center justify-between">
            <h2 className="text-lg font-semibold">All Projects</h2>
            <span className="text-sm text-muted-foreground">
              {isLoadingProjects ? "Loading..." : `${projects?.length ?? 0} projects`}
            </span>
          </header>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {(projects ?? []).map((project) => (
              <article
                key={project.id}
                className="rounded-lg border border-border bg-card p-4 hover:shadow-sm transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-medium text-base">{project.name}</h3>
                    <p className="text-xs text-muted-foreground mt-1">
                      Updated {formatDate(project.last_image_at ?? project.updated_at)}
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/projects/${project.id}`)}
                  >
                    Open
                  </Button>
                </div>
                {project.description && (
                  <p className="text-sm text-muted-foreground mt-3 line-clamp-3">
                    {project.description}
                  </p>
                )}
                <div className="mt-4 flex justify-between text-xs text-muted-foreground">
                  <span>{project.image_count} images</span>
                  <span>#{project.id}</span>
                </div>
              </article>
            ))}
            {(projects ?? []).length === 0 && !isLoadingProjects && (
              <div className="col-span-full text-sm text-muted-foreground border border-dashed border-border rounded-lg p-6 text-center">
                No projects yet. Create your first project to start generating images.
              </div>
            )}
          </div>
        </section>
      </main>
    </div>
  );
}
