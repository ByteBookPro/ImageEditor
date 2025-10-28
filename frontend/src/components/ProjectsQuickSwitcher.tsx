import { Search } from "lucide-react";
import { ChangeEvent } from "react";

import { Input } from "./ui/input";
import { ProjectSummary } from "../lib/types";

type ProjectsQuickSwitcherProps = {
  projects: ProjectSummary[];
  search: string;
  onSearchChange: (value: string) => void;
  onSelect: (projectId: number) => void;
};

export function ProjectsQuickSwitcher({
  projects,
  search,
  onSearchChange,
  onSelect,
}: ProjectsQuickSwitcherProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    onSearchChange(event.target.value);
  };

  const topProjects = projects.slice(0, 3);

  return (
    <div className="mt-4" data-testid="projects-quick-switcher">
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          className="pl-8"
          placeholder="Search projects"
          value={search}
          onChange={handleChange}
        />
      </div>
      {topProjects.length > 0 && (
        <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
          {topProjects.map((project) => (
            <li key={project.id}>
              <button
                type="button"
                className="w-full text-left px-2 py-1 rounded-md hover:bg-muted"
                onClick={() => onSelect(project.id)}
              >
                <span className="font-medium text-foreground">{project.name}</span>
                <span className="ml-2 text-xs">{project.image_count} images</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
