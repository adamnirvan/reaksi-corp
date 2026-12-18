"use client";

import { ProjectWorkspaceShell } from "@/components/ProjectWorkspaceShell";

export default function ProjectWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <ProjectWorkspaceShell>{children}</ProjectWorkspaceShell>;
}
