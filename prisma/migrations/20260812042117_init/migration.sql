-- CreateTable
CREATE TABLE "Company" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ticker" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "cik" TEXT,
    "sector" TEXT,
    "industry" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Insider" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "canonicalName" TEXT NOT NULL,
    "aliasesJson" TEXT NOT NULL DEFAULT '[]',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "InsiderRole" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "insiderId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "isDirector" BOOLEAN NOT NULL DEFAULT false,
    "isOfficer" BOOLEAN NOT NULL DEFAULT false,
    "isTenPercentOwner" BOOLEAN NOT NULL DEFAULT false,
    "isOther" BOOLEAN NOT NULL DEFAULT false,
    "fromDate" DATETIME,
    "toDate" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "InsiderRole_insiderId_fkey" FOREIGN KEY ("insiderId") REFERENCES "Insider" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "InsiderRole_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Filing" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accessionNo" TEXT NOT NULL,
    "formType" TEXT NOT NULL DEFAULT '4',
    "filedAt" DATETIME NOT NULL,
    "acceptedAt" DATETIME,
    "url" TEXT NOT NULL,
    "xmlUrl" TEXT,
    "isAmendment" BOOLEAN NOT NULL DEFAULT false,
    "amendsAccession" TEXT,
    "reportingCik" TEXT,
    "issuerCik" TEXT,
    "insiderId" TEXT,
    "rawHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Filing_insiderId_fkey" FOREIGN KEY ("insiderId") REFERENCES "Insider" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Transaction" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "transactionHash" TEXT NOT NULL,
    "filingId" TEXT NOT NULL,
    "insiderId" TEXT NOT NULL,
    "companyId" TEXT NOT NULL,
    "ticker" TEXT NOT NULL,
    "tradeDate" DATETIME NOT NULL,
    "filingDate" DATETIME NOT NULL,
    "filingDelayDays" INTEGER NOT NULL,
    "tradeType" TEXT NOT NULL,
    "tradeTypeLabel" TEXT NOT NULL,
    "price" REAL,
    "qty" REAL NOT NULL,
    "value" REAL,
    "ownedAfter" REAL,
    "ownedBefore" REAL,
    "deltaOwnPct" REAL,
    "isDerivative" BOOLEAN NOT NULL DEFAULT false,
    "isAmended" BOOLEAN NOT NULL DEFAULT false,
    "isMultiDay" BOOLEAN NOT NULL DEFAULT false,
    "hasError" BOOLEAN NOT NULL DEFAULT false,
    "securityTitle" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "perfJson" TEXT,
    CONSTRAINT "Transaction_filingId_fkey" FOREIGN KEY ("filingId") REFERENCES "Filing" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Transaction_insiderId_fkey" FOREIGN KEY ("insiderId") REFERENCES "Insider" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Transaction_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "PriceBar" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "companyId" TEXT NOT NULL,
    "ticker" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "open" REAL,
    "high" REAL,
    "low" REAL,
    "close" REAL NOT NULL,
    "volume" REAL,
    CONSTRAINT "PriceBar_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Watch" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "insiderId" TEXT,
    "companyId" TEXT,
    "transactionId" TEXT,
    "rulesJson" TEXT NOT NULL DEFAULT '{}',
    "label" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Watch_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Watch_insiderId_fkey" FOREIGN KEY ("insiderId") REFERENCES "Insider" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Watch_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Watch_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "Alert" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "watchId" TEXT,
    "title" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "payloadJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "readAt" DATETIME,
    CONSTRAINT "Alert_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "Alert_watchId_fkey" FOREIGN KEY ("watchId") REFERENCES "Watch" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "SearchPreset" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "filtersJson" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "SyncRun" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "startedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" DATETIME,
    "status" TEXT NOT NULL DEFAULT 'running',
    "filingsSeen" INTEGER NOT NULL DEFAULT 0,
    "txUpserted" INTEGER NOT NULL DEFAULT 0,
    "error" TEXT
);

-- CreateIndex
CREATE UNIQUE INDEX "Company_ticker_key" ON "Company"("ticker");

-- CreateIndex
CREATE UNIQUE INDEX "Company_cik_key" ON "Company"("cik");

-- CreateIndex
CREATE INDEX "Insider_canonicalName_idx" ON "Insider"("canonicalName");

-- CreateIndex
CREATE INDEX "InsiderRole_insiderId_idx" ON "InsiderRole"("insiderId");

-- CreateIndex
CREATE INDEX "InsiderRole_companyId_idx" ON "InsiderRole"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "InsiderRole_insiderId_companyId_key" ON "InsiderRole"("insiderId", "companyId");

-- CreateIndex
CREATE UNIQUE INDEX "Filing_accessionNo_key" ON "Filing"("accessionNo");

-- CreateIndex
CREATE INDEX "Filing_filedAt_idx" ON "Filing"("filedAt");

-- CreateIndex
CREATE INDEX "Filing_insiderId_idx" ON "Filing"("insiderId");

-- CreateIndex
CREATE UNIQUE INDEX "Transaction_transactionHash_key" ON "Transaction"("transactionHash");

-- CreateIndex
CREATE INDEX "Transaction_filingDate_idx" ON "Transaction"("filingDate");

-- CreateIndex
CREATE INDEX "Transaction_tradeDate_idx" ON "Transaction"("tradeDate");

-- CreateIndex
CREATE INDEX "Transaction_ticker_idx" ON "Transaction"("ticker");

-- CreateIndex
CREATE INDEX "Transaction_tradeType_idx" ON "Transaction"("tradeType");

-- CreateIndex
CREATE INDEX "Transaction_value_idx" ON "Transaction"("value");

-- CreateIndex
CREATE INDEX "Transaction_insiderId_idx" ON "Transaction"("insiderId");

-- CreateIndex
CREATE INDEX "Transaction_companyId_idx" ON "Transaction"("companyId");

-- CreateIndex
CREATE INDEX "PriceBar_ticker_date_idx" ON "PriceBar"("ticker", "date");

-- CreateIndex
CREATE INDEX "PriceBar_companyId_idx" ON "PriceBar"("companyId");

-- CreateIndex
CREATE UNIQUE INDEX "PriceBar_ticker_date_key" ON "PriceBar"("ticker", "date");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Watch_userId_idx" ON "Watch"("userId");

-- CreateIndex
CREATE INDEX "Watch_type_idx" ON "Watch"("type");

-- CreateIndex
CREATE INDEX "Alert_userId_createdAt_idx" ON "Alert"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "Alert_readAt_idx" ON "Alert"("readAt");
