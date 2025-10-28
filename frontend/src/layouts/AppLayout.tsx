import { useState } from "react";
import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";

import { Button } from "../components/ui/button";
import { ProjectsQuickSwitcher } from "../components/ProjectsQuickSwitcher";
import { getProjects } from "../lib/api";
import { ProjectSummary } from "../lib/types";

export function AppLayout() {
  const navigate = useNavigate();
  const [projectSearch, setProjectSearch] = useState("");
  const { data: projects } = useQuery<ProjectSummary[]>({
    queryKey: ["projects", "sidebar"],
    queryFn: getProjects,
  });

  const filteredProjects = (projects ?? []).filter((project) =>
    project.name.toLowerCase().includes(projectSearch.toLowerCase())
  );

  return (
    <div className="flex h-screen w-full bg-background text-foreground">
      <aside className="w-72 border-r border-border flex flex-col">
        <div className="p-4 border-b border-border">
          <Link to="/projects" className="font-semibold text-lg">
            Personal AI Image Studio
          </Link>
          <ProjectsQuickSwitcher
            projects={projects ?? []}
            onSelect={(projectId: number) => navigate(`/projects/${projectId}`)}
            search={projectSearch}
            onSearchChange={setProjectSearch}
          />
          <Button className="w-full mt-3" onClick={() => navigate("/projects")}>New Project</Button>
        </div>
        <nav className="flex-1 overflow-y-auto p-4 space-y-2 text-sm">
          <div>
            <h3 className="text-xs uppercase text-muted-foreground mb-2">Projects</h3>
            <div className="space-y-1">
              {filteredProjects.map((project) => (
                <NavLink
                  key={project.id}
                  to={`/projects/${project.id}`}
                  className={({ isActive }) =>
                    `block rounded-md px-2 py-1 ${
                      isActive ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                    }`
                  }
                >
                  <div className="flex justify-between items-center">
                    <span className="truncate">{project.name}</span>
                    <span className="text-xs text-muted-foreground">
                      {project.image_count}
                    </span>
                  </div>
                </NavLink>
              ))}
              {filteredProjects.length === 0 && (
                <p className="text-muted-foreground text-xs">No projects yet.</p>
              )}
            </div>
          </div>
          <div className="pt-4">
            <h3 className="text-xs uppercase text-muted-foreground mb-2">Library</h3>
            <div className="space-y-1">
              <NavLink
                to="/gallery"
                className={({ isActive }) =>
                  `block rounded-md px-2 py-1 ${
                    isActive ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                  }`
                }
              >
                Global Gallery
              </NavLink>
              <NavLink
                to="/settings"
                className={({ isActive }) =>
                  `block rounded-md px-2 py-1 ${
                    isActive ? "bg-accent text-accent-foreground" : "hover:bg-muted"
                  }`
                }
              >
                Settings
              </NavLink>
            </div>
          </div>
        </nav>
        <div className="border-t border-border p-4 text-xs text-muted-foreground">
          <p>Gemini 2.5 Flash</p>
          <p>Local Workspace</p>
        </div>
      </aside>
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
}
