import { createBrowserRouter, Navigate } from "react-router-dom";

import { AppLayout } from "./layouts/AppLayout";
import { GalleryPage } from "./pages/GalleryPage";
import { ProjectChatPage } from "./pages/ProjectChatPage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { SettingsPage } from "./pages/SettingsPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/projects" replace /> },
      { path: "projects", element: <ProjectsPage /> },
      { path: "projects/:projectId", element: <ProjectChatPage /> },
      { path: "gallery", element: <GalleryPage /> },
      { path: "settings", element: <SettingsPage /> },
    ],
  },
]);
