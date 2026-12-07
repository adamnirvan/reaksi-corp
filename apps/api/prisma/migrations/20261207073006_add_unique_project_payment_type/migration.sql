/*
  Warnings:

  - A unique constraint covering the columns `[projectId,type]` on the table `ProjectPayment` will be added. If there are existing duplicate values, this will fail.

*/
-- CreateIndex
CREATE UNIQUE INDEX "ProjectPayment_projectId_type_key" ON "ProjectPayment"("projectId", "type");
