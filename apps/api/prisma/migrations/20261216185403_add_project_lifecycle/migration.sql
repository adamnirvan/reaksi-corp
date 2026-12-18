-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('ACTIVE', 'RETENTION', 'COMPLETED');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "completedAt" DATE,
ADD COLUMN     "retentionEndsAt" DATE,
ADD COLUMN     "retentionStartedAt" DATE,
ADD COLUMN     "status" "ProjectStatus" NOT NULL DEFAULT 'ACTIVE';
