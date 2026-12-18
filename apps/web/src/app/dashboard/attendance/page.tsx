"use client";

import { useMemo, useState } from "react";
import { CheckCheck, CheckCircle2, Pencil, Save } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { DatePicker } from "@/components/date-picker";
import {
  AttendanceStatusBadge,
  PageEmpty,
  PageError,
  PageLoading,
} from "@/components/page-states";
import type { AttendanceItem } from "@/features/attendance/api";
import {
  useAttendance,
  useCreateDailyAttendance,
  useUpdateAttendance,
} from "@/features/attendance/hooks";
import { useUser } from "@/features/auth/user-context";
import { useProjects } from "@/features/projects/hooks";
import { useWorkers } from "@/features/workers/hooks";
import {
  ATTENDANCE_STATUS_LABELS,
  formatDate,
  idr,
  parseCalendarDate,
  toDateParam,
  type AttendanceStatus,
} from "@/lib/format";

type RowDraft = {
  selected: boolean;
  status: AttendanceStatus;
  jobTitle: string;
  overtimeHours: string;
};

const PAGE_SIZE = 15;

export default function AttendancePage() {
  const user = useUser();
  const isDirector = user?.role === "DIRECTOR";

  const projectsQuery = useProjects();
  const workersQuery = useWorkers();

  const [selectedProjectId, setSelectedProjectId] = useState("");
  const effectiveProjectId = selectedProjectId || projectsQuery.data?.[0]?.id || "";
  const [inputDate, setInputDate] = useState(() => toDateParam(new Date()));
  const [drafts, setDrafts] = useState<Record<string, RowDraft>>({});
  const [lastSavedCount, setLastSavedCount] = useState<number | null>(null);

  // Filters for Riwayat
  const [historyProjectId, setHistoryProjectId] = useState<string>("ALL");
  const [historyWorkerId, setHistoryWorkerId] = useState<string>("ALL");
  const [historyStart, setHistoryStart] = useState<string>("");
  const [historyEnd, setHistoryEnd] = useState<string>("");
  const [page, setPage] = useState(1);

  // Edit Dialog state
  const [editing, setEditing] = useState<AttendanceItem | null>(null);
  const [editStatus, setEditStatus] = useState<AttendanceStatus>("PRESENT");
  const [editJobTitle, setEditJobTitle] = useState("");
  const [editOvertimeHours, setEditOvertimeHours] = useState("0");
  const [editDailyWage, setEditDailyWage] = useState("0");
  const [editOvertimeAmount, setEditOvertimeAmount] = useState("0");

  const activeWorkers = useMemo(
    () => (workersQuery.data ?? []).filter((w) => w.isActive),
    [workersQuery.data],
  );

  const existingDailyQuery = useAttendance(
    effectiveProjectId
      ? { projectId: effectiveProjectId, date: inputDate }
      : undefined,
  );

  const recordedWorkerIds = useMemo(() => {
    if (!effectiveProjectId) return new Set<string>();
    return new Set((existingDailyQuery.data ?? []).map((a) => a.workerId));
  }, [existingDailyQuery.data, effectiveProjectId]);

  const createMutation = useCreateDailyAttendance();
  const updateMutation = useUpdateAttendance();

  function getWorkerDraft(workerId: string): RowDraft {
    const existing = drafts[workerId];
    if (existing) return existing;
    const worker = activeWorkers.find((w) => w.id === workerId);
    return {
      selected: false,
      status: "PRESENT",
      jobTitle: worker?.defaultJobTitle ?? "",
      overtimeHours: "0",
    };
  }

  function updateDraft(workerId: string, patch: Partial<RowDraft>) {
    setDrafts((prev) => {
      const base = prev[workerId] ?? getWorkerDraft(workerId);
      return {
        ...prev,
        [workerId]: {
          ...base,
          ...patch,
        },
      };
    });
  }

  function markAllPresent() {
    setDrafts((prev) => {
      const next = { ...prev };
      for (const w of activeWorkers) {
        if (recordedWorkerIds.has(w.id)) continue;
        next[w.id] = {
          ...(next[w.id] ?? {
            jobTitle: w.defaultJobTitle ?? "",
            overtimeHours: "0",
          }),
          selected: true,
          status: "PRESENT",
        };
      }
      return next;
    });
  }

  const selectedRecords = useMemo(() => {
    return activeWorkers
      .filter((w) => !recordedWorkerIds.has(w.id) && drafts[w.id]?.selected)
      .map((w) => {
        const d = drafts[w.id]!;
        const isPresent = d.status === "PRESENT";
        return {
          workerId: w.id,
          status: d.status,
          ...(d.jobTitle.trim() ? { jobTitle: d.jobTitle.trim() } : {}),
          // Spec mewajibkan field numeric string; gunakan defaultDailyWage tanpa menghitung di UI
          dailyWage: isPresent ? String(w.defaultDailyWage ?? "0") : "0",
          overtimeHours: isPresent ? d.overtimeHours.trim() || "0" : "0",
          overtimeAmount: "0",
        };
      });
  }, [activeWorkers, drafts, recordedWorkerIds]);

  async function handleSubmitDaily() {
    if (!effectiveProjectId || selectedRecords.length === 0) return;
    setLastSavedCount(null);
    try {
      const saved = await createMutation.mutateAsync({
        projectId: effectiveProjectId,
        date: inputDate,
        records: selectedRecords,
      });
      setLastSavedCount(saved.length);
      setDrafts((prev) => {
        const next = { ...prev };
        for (const r of selectedRecords) {
          if (next[r.workerId]) {
            next[r.workerId] = { ...next[r.workerId], selected: false };
          }
        }
        return next;
      });
    } catch {
      // Ditangani oleh onError toast pada useCreateDailyAttendance
    }
  }

  // History data & client-side range/worker filtering
  const historyQuery = useAttendance(
    historyProjectId !== "ALL" ? { projectId: historyProjectId } : undefined,
  );

  const filteredHistory = useMemo(() => {
    return (historyQuery.data ?? []).filter((item) => {
      if (historyWorkerId !== "ALL" && item.workerId !== historyWorkerId) {
        return false;
      }
      const d = item.date.slice(0, 10);
      if (historyStart && d < historyStart) return false;
      if (historyEnd && d > historyEnd) return false;
      return true;
    });
  }, [historyQuery.data, historyWorkerId, historyStart, historyEnd]);

  const totalPages = Math.max(1, Math.ceil(filteredHistory.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pagedHistory = filteredHistory.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );

  function openEditDialog(row: AttendanceItem) {
    setEditing(row);
    setEditStatus(row.status);
    setEditJobTitle(row.jobTitle ?? "");
    setEditOvertimeHours(row.overtimeHours ?? "0");
    setEditDailyWage(row.dailyWage ?? "0");
    setEditOvertimeAmount(row.overtimeAmount ?? "0");
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    const isPresent = editStatus === "PRESENT";
    try {
      await updateMutation.mutateAsync({
        id: editing.id,
        data: {
          status: editStatus,
          jobTitle: editJobTitle.trim() || undefined,
          overtimeHours: isPresent ? editOvertimeHours.trim() || "0" : "0",
          dailyWage: isPresent ? editDailyWage.trim() || "0" : "0",
          overtimeAmount: isPresent ? editOvertimeAmount.trim() || "0" : "0",
        },
      });
      setEditing(null);
    } catch {
      // Ditangani oleh onError toast pada useUpdateAttendance
    }
  }

  return (
    <div className="grid gap-6">
      <div>
        <h1 className="font-display text-2xl font-semibold md:text-3xl">
          Kehadiran
        </h1>
        <p className="text-sm text-muted-foreground">
          Catat kehadiran harian pekerja per proyek dan pantau riwayat presensi.
        </p>
      </div>

      <Tabs defaultValue="daily" className="grid gap-4">
        <TabsList className="w-fit">
          <TabsTrigger value="daily">Input Harian</TabsTrigger>
          <TabsTrigger value="history">Riwayat</TabsTrigger>
        </TabsList>

        {/* Tab 1: Input Harian */}
        <TabsContent value="daily" className="grid gap-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="grid gap-1.5">
                    <Label htmlFor="att-project">Proyek</Label>
                    <Select
                      value={effectiveProjectId}
                      onValueChange={setSelectedProjectId}
                    >
                      <SelectTrigger
                        id="att-project"
                        className="w-64"
                        aria-label="Pilih proyek"
                      >
                        <SelectValue placeholder="Pilih proyek…" />
                      </SelectTrigger>
                      <SelectContent>
                        {(projectsQuery.data ?? []).map((p) => (
                          <SelectItem key={p.id} value={p.id}>
                            {p.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="grid gap-1.5">
                    <Label htmlFor="att-date">Tanggal</Label>
                    <DatePicker
                      id="att-date"
                      value={parseCalendarDate(inputDate)}
                      onChange={(d) => {
                        setInputDate(toDateParam(d));
                        setLastSavedCount(null);
                      }}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={markAllPresent}
                    disabled={!effectiveProjectId || activeWorkers.length === 0}
                  >
                    <CheckCheck className="mr-1.5 size-4" />
                    Tandai Semua Hadir
                  </Button>
                  <Button
                    type="button"
                    onClick={handleSubmitDaily}
                    disabled={
                      !effectiveProjectId ||
                      selectedRecords.length === 0 ||
                      createMutation.isPending
                    }
                  >
                    <Save className="mr-1.5 size-4" />
                    {createMutation.isPending
                      ? "Menyimpan…"
                      : `Simpan Kehadiran (${selectedRecords.length})`}
                  </Button>
                </div>
              </div>
              <CardDescription className="pt-2">
                Pekerja yang sudah tercatat pada proyek dan tanggal terpilih
                ditandai &ldquo;Sudah tercatat&rdquo;. Perhitungan nominal upah
                dikelola oleh sistem backend.
              </CardDescription>
            </CardHeader>

            <CardContent className="grid gap-4">
              {lastSavedCount !== null && (
                <Alert>
                  <CheckCircle2 className="size-4 text-primary" />
                  <AlertTitle>Kehadiran tersimpan</AlertTitle>
                  <AlertDescription>
                    Total {lastSavedCount} catatan presensi pada tanggal{" "}
                    {formatDate(inputDate)} telah tercatat di proyek terpilih.
                  </AlertDescription>
                </Alert>
              )}

              {projectsQuery.isLoading || workersQuery.isLoading ? (
                <PageLoading rows={5} />
              ) : projectsQuery.isError ? (
                <PageError
                  message={
                    projectsQuery.error instanceof Error
                      ? projectsQuery.error.message
                      : undefined
                  }
                  onRetry={() => projectsQuery.refetch()}
                />
              ) : !projectsQuery.data?.length ? (
                <PageEmpty
                  title="Belum ada proyek tersedia"
                  description="Proyek diperlukan sebelum mencatat kehadiran pekerja."
                />
              ) : activeWorkers.length === 0 ? (
                <PageEmpty
                  title="Belum ada pekerja aktif"
                  description="Tambahkan atau aktifkan pekerja di menu Pekerja terlebih dahulu."
                />
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-12">Pilih</TableHead>
                        <TableHead>Nama Pekerja</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Jabatan</TableHead>
                        <TableHead className="w-32">Lembur (Jam)</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {activeWorkers.map((worker) => {
                        const alreadyRecorded = recordedWorkerIds.has(worker.id);
                        const draft = getWorkerDraft(worker.id);
                        const isPresent = draft.status === "PRESENT";

                        return (
                          <TableRow
                            key={worker.id}
                            className={alreadyRecorded ? "opacity-65" : undefined}
                          >
                            <TableCell>
                              <Checkbox
                                checked={draft.selected}
                                disabled={alreadyRecorded}
                                aria-label={`Pilih ${worker.name}`}
                                onCheckedChange={(checked) =>
                                  updateDraft(worker.id, {
                                    selected: Boolean(checked),
                                  })
                                }
                              />
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-medium">{worker.name}</span>
                                {alreadyRecorded && (
                                  <Badge variant="secondary">
                                    Sudah tercatat
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell>
                              <Select
                                value={draft.status}
                                disabled={alreadyRecorded}
                                onValueChange={(v) =>
                                  updateDraft(worker.id, {
                                    status: v as AttendanceStatus,
                                    ...(v !== "PRESENT"
                                      ? { overtimeHours: "0" }
                                      : {}),
                                  })
                                }
                              >
                                <SelectTrigger
                                  className="w-36"
                                  aria-label={`Status ${worker.name}`}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {(
                                    Object.keys(
                                      ATTENDANCE_STATUS_LABELS,
                                    ) as AttendanceStatus[]
                                  ).map((st) => (
                                    <SelectItem key={st} value={st}>
                                      {ATTENDANCE_STATUS_LABELS[st]}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </TableCell>
                            <TableCell>
                              <Input
                                value={draft.jobTitle}
                                disabled={alreadyRecorded}
                                placeholder="Jabatan"
                                aria-label={`Jabatan ${worker.name}`}
                                onChange={(e) =>
                                  updateDraft(worker.id, {
                                    jobTitle: e.target.value,
                                  })
                                }
                                className="min-w-36"
                              />
                            </TableCell>
                            <TableCell>
                              <Input
                                type="number"
                                min={0}
                                step="0.5"
                                value={isPresent ? draft.overtimeHours : "0"}
                                disabled={alreadyRecorded || !isPresent}
                                aria-label={`Jam lembur ${worker.name}`}
                                onChange={(e) =>
                                  updateDraft(worker.id, {
                                    overtimeHours: e.target.value,
                                  })
                                }
                              />
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Tab 2: Riwayat */}
        <TabsContent value="history" className="grid gap-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Riwayat Kehadiran</CardTitle>
              <div className="grid gap-3 pt-2 sm:grid-cols-2 lg:grid-cols-4">
                <div className="grid gap-1">
                  <Label htmlFor="hist-proj" className="text-xs">
                    Proyek
                  </Label>
                  <Select
                    value={historyProjectId}
                    onValueChange={(v) => {
                      setHistoryProjectId(v);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="hist-proj">
                      <SelectValue placeholder="Semua proyek" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua proyek</SelectItem>
                      {(projectsQuery.data ?? []).map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1">
                  <Label htmlFor="hist-worker" className="text-xs">
                    Pekerja
                  </Label>
                  <Select
                    value={historyWorkerId}
                    onValueChange={(v) => {
                      setHistoryWorkerId(v);
                      setPage(1);
                    }}
                  >
                    <SelectTrigger id="hist-worker">
                      <SelectValue placeholder="Semua pekerja" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="ALL">Semua pekerja</SelectItem>
                      {(workersQuery.data ?? []).map((w) => (
                        <SelectItem key={w.id} value={w.id}>
                          {w.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid gap-1">
                  <Label htmlFor="hist-start" className="text-xs">
                    Dari Tanggal
                  </Label>
                  <DatePicker
                    id="hist-start"
                    value={historyStart ? parseCalendarDate(historyStart) : undefined}
                    onChange={(d) => {
                      setHistoryStart(toDateParam(d));
                      setPage(1);
                    }}
                    placeholder="Semua tanggal"
                  />
                </div>

                <div className="grid gap-1">
                  <Label htmlFor="hist-end" className="text-xs">
                    Sampai Tanggal
                  </Label>
                  <div className="flex gap-1.5">
                    <DatePicker
                      id="hist-end"
                      className="flex-1"
                      value={historyEnd ? parseCalendarDate(historyEnd) : undefined}
                      onChange={(d) => {
                        setHistoryEnd(toDateParam(d));
                        setPage(1);
                      }}
                      placeholder="Semua tanggal"
                    />
                    {(historyStart || historyEnd) && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setHistoryStart("");
                          setHistoryEnd("");
                        }}
                      >
                        Reset
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </CardHeader>

            <CardContent className="grid gap-4">
              {historyQuery.isLoading ? (
                <PageLoading rows={5} />
              ) : historyQuery.isError ? (
                <PageError
                  message={
                    historyQuery.error instanceof Error
                      ? historyQuery.error.message
                      : undefined
                  }
                  onRetry={() => historyQuery.refetch()}
                />
              ) : filteredHistory.length === 0 ? (
                <PageEmpty
                  title="Belum ada riwayat kehadiran"
                  description="Ubah filter proyek, pekerja, atau rentang tanggal."
                />
              ) : (
                <>
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Tanggal</TableHead>
                          <TableHead>Proyek</TableHead>
                          <TableHead>Pekerja</TableHead>
                          <TableHead>Jabatan</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead className="text-right">Lembur</TableHead>
                          {isDirector && (
                            <TableHead className="text-right">Upah Harian</TableHead>
                          )}
                          {isDirector && (
                            <TableHead className="text-right">Upah Lembur</TableHead>
                          )}
                          <TableHead className="text-right">Aksi</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {pagedHistory.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell className="whitespace-nowrap">
                              {formatDate(row.date)}
                            </TableCell>
                            <TableCell>{row.project?.name ?? row.projectId}</TableCell>
                            <TableCell className="font-medium">
                              {row.worker?.name ?? row.workerId}
                            </TableCell>
                            <TableCell>{row.jobTitle || "-"}</TableCell>
                            <TableCell>
                              <AttendanceStatusBadge status={row.status} />
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {row.overtimeHours} jam
                            </TableCell>
                            {isDirector && (
                              <TableCell className="text-right font-mono tabular-nums">
                                {idr(row.dailyWage)}
                              </TableCell>
                            )}
                            {isDirector && (
                              <TableCell className="text-right font-mono tabular-nums">
                                {idr(row.overtimeAmount)}
                              </TableCell>
                            )}
                            <TableCell className="text-right">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => openEditDialog(row)}
                              >
                                <Pencil className="mr-1 size-3.5" />
                                Ubah
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>

                  {totalPages > 1 && (
                    <div className="flex items-center justify-between text-sm text-muted-foreground">
                      <span>
                        Halaman {safePage} dari {totalPages} ({filteredHistory.length} data)
                      </span>
                      <div className="flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={safePage <= 1}
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                          Sebelumnya
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={safePage >= totalPages}
                          onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                          Berikutnya
                        </Button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Dialog Edit Kehadiran */}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Ubah Catatan Kehadiran</DialogTitle>
            <DialogDescription>
              {editing?.worker?.name} — {formatDate(editing?.date)}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveEdit} className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="edit-att-status">Status Kehadiran</Label>
              <Select
                value={editStatus}
                onValueChange={(v) => setEditStatus(v as AttendanceStatus)}
              >
                <SelectTrigger id="edit-att-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(
                    Object.keys(ATTENDANCE_STATUS_LABELS) as AttendanceStatus[]
                  ).map((st) => (
                    <SelectItem key={st} value={st}>
                      {ATTENDANCE_STATUS_LABELS[st]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-att-job">Jabatan</Label>
              <Input
                id="edit-att-job"
                value={editJobTitle}
                onChange={(e) => setEditJobTitle(e.target.value)}
              />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="edit-att-ot">Jam Lembur</Label>
              <Input
                id="edit-att-ot"
                type="number"
                min={0}
                step="0.5"
                disabled={editStatus !== "PRESENT"}
                value={editStatus === "PRESENT" ? editOvertimeHours : "0"}
                onChange={(e) => setEditOvertimeHours(e.target.value)}
              />
            </div>

            {isDirector && (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="grid gap-1.5">
                  <Label htmlFor="edit-att-wage">Upah Harian (Rp)</Label>
                  <Input
                    id="edit-att-wage"
                    inputMode="numeric"
                    disabled={editStatus !== "PRESENT"}
                    value={editStatus === "PRESENT" ? editDailyWage : "0"}
                    onChange={(e) => setEditDailyWage(e.target.value)}
                  />
                </div>
                <div className="grid gap-1.5">
                  <Label htmlFor="edit-att-ot-amt">Upah Lembur (Rp)</Label>
                  <Input
                    id="edit-att-ot-amt"
                    inputMode="numeric"
                    disabled={editStatus !== "PRESENT"}
                    value={editStatus === "PRESENT" ? editOvertimeAmount : "0"}
                    onChange={(e) => setEditOvertimeAmount(e.target.value)}
                  />
                </div>
              </div>
            )}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={updateMutation.isPending}>
                {updateMutation.isPending ? "Menyimpan…" : "Simpan"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
