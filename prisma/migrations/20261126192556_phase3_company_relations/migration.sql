-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Deal" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "amount" REAL,
    "currency" TEXT NOT NULL DEFAULT 'USD',
    "pipelineId" TEXT NOT NULL,
    "stageId" TEXT NOT NULL,
    "closeDate" DATETIME,
    "ownerId" TEXT,
    "companyId" TEXT,
    "dealType" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'Medium',
    "lostReason" TEXT,
    "lostNote" TEXT,
    "custom" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Deal_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Deal_pipelineId_fkey" FOREIGN KEY ("pipelineId") REFERENCES "Pipeline" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Deal_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "Deal_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Deal" ("amount", "closeDate", "companyId", "createdAt", "currency", "custom", "dealType", "id", "lostNote", "lostReason", "name", "ownerId", "pipelineId", "priority", "stageId", "updatedAt", "workspaceId") SELECT "amount", "closeDate", "companyId", "createdAt", "currency", "custom", "dealType", "id", "lostNote", "lostReason", "name", "ownerId", "pipelineId", "priority", "stageId", "updatedAt", "workspaceId" FROM "Deal";
DROP TABLE "Deal";
ALTER TABLE "new_Deal" RENAME TO "Deal";
CREATE INDEX "Deal_workspaceId_ownerId_idx" ON "Deal"("workspaceId", "ownerId");
CREATE INDEX "Deal_workspaceId_stageId_idx" ON "Deal"("workspaceId", "stageId");
CREATE INDEX "Deal_workspaceId_closeDate_idx" ON "Deal"("workspaceId", "closeDate");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
