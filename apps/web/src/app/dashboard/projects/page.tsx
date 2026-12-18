"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PageEmpty, PageError, PageLoading } from "@/components/page-states";
import { useUser } from "@/features/auth/user-context";
import type { Project } from "@/features/projects/api";
import { useProjects } from "@/features/projects/hooks";
import { ProjectFormDialog } from "@/features/projects/project-dialogs";
import { formatDate, idr } from "@/lib/format";

export default function ProjectsPage() {
  const router = useRouter();
  const user = useUser();
  const isDirector = user?.role === "DIRECTOR";

  const { data: projects, isLoading, isError, error, refetch } = useProjects();

  const [search, setSearch] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (projects ?? []).filter((p) => {
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.supervisor.name.toLowerCase().includes(q) ||
        p.supervisor.email.toLowerCase().includes(q)
      );
    });
  }, [projects, search]);

  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-semibold md:text-3xl">
            Proyek
          </h1>
          <p className="text-sm text-muted-foreground">
            {isDirector
              ? "Daftar seluruh proyek landscape, supervisor penanggung jawab, dan nilai kontrak."
              : "Daftar proyek landscape yang ditugaskan kepada Anda."}
          </p>
        </div>
        {isDirector && (
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="mr-1.5 size-4" />
            Buat Proyek
          </Button>
        )}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Daftar Proyek</CardTitle>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari proyek atau supervisor…"
                aria-label="Cari proyek"
                className="pl-8"
              />
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {isLoading ? (
            <PageLoading rows={5} />
          ) : isError ? (
            <PageError
              message={error instanceof Error ? error.message : undefined}
              onRetry={() => refetch()}
            />
          ) : filtered.length === 0 ? (
            <PageEmpty
              title="Belum ada proyek"
              description={
                projects && projects.length > 0
                  ? "Tidak ada proyek yang sesuai dengan kata kunci pencarian."
                  : isDirector
                    ? "Buat proyek pertama untuk mulai mencatat kehadiran dan arus kas."
                    : "Belum ada proyek yang ditugaskan kepada Anda."
              }
              action={
                isDirector && projects && projects.length === 0 ? (
                  <Button onClick={() => setCreateOpen(true)}>
                    <Plus className="mr-1.5 size-4" />
                    Buat Proyek
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Proyek</TableHead>
                    <TableHead>Supervisor</TableHead>
                    <TableHead>Periode</TableHead>
                    <TableHead className="text-right">Nilai Kontrak</TableHead>
                    <TableHead className="text-right">Modal Awal</TableHead>
                    <TableHead className="text-right">Retensi</TableHead>
                    <TableHead className="text-right">Garansi</TableHead>
                    {isDirector && <TableHead className="text-right">Aksi</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((project) => (
                    <TableRow
                      key={project.id}
                      className="cursor-pointer"
                      onClick={() =>
                        router.push(`/dashboard/projects/${project.id}`)
                      }
                    >
                      <TableCell>
                        <Link
                          href={`/dashboard/projects/${project.id}`}
                          className="font-medium text-primary hover:underline"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {project.name}
                        </Link>
                        {project.description && (
                          <p className="line-clamp-1 max-w-xs text-xs text-muted-foreground">
                            {project.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="grid">
                          <span className="font-medium">
                            {project.supervisor.name}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {project.supervisor.email}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-sm">
                        {formatDate(project.startDate)} –{" "}
                        {formatDate(project.endDate)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {idr(project.contractValue)}
                      </TableCell>
                      <TableCell className="text-right font-mono tabular-nums">
                        {idr(project.initialCapital)}
                      </TableCell>
                      <TableCell className="text-right tabular-nums">
                        {project.retentionRate}%
                      </TableCell>
                      <TableCell className="text-right whitespace-nowrap tabular-nums">
                        {project.warrantyDuration} bln
                      </TableCell>
                      {isDirector && (
                        <TableCell
                          className="text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingProject(project)}
                          >
                            <Pencil className="mr-1 size-3.5" />
                            Ubah
                          </Button>
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ProjectFormDialog
        open={createOpen}
        onOpenChange={setCreateOpen}
      />

      <ProjectFormDialog
        open={Boolean(editingProject)}
        onOpenChange={(open) => {
          if (!open) setEditingProject(null);
        }}
        project={editingProject}
      />
    </div>
  );
}
