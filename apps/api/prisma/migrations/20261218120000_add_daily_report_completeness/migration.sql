CREATE TABLE "DailyReport" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "attendanceConfirmedAt" TIMESTAMP(3),
    "attendanceConfirmedById" TEXT,
    "expensesConfirmedAt" TIMESTAMP(3),
    "expensesConfirmedById" TEXT,
    CONSTRAINT "DailyReport_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "DailyReport_projectId_date_key" ON "DailyReport"("projectId", "date");
CREATE INDEX "DailyReport_projectId_date_idx" ON "DailyReport"("projectId", "date");
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_attendanceConfirmedById_fkey" FOREIGN KEY ("attendanceConfirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DailyReport" ADD CONSTRAINT "DailyReport_expensesConfirmedById_fkey" FOREIGN KEY ("expensesConfirmedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
