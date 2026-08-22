-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('USER', 'ADMIN');

-- CreateEnum
CREATE TYPE "ContactComfort" AS ENUM ('NONE', 'LIGHT_TOUCH', 'HANDS_ON', 'NO_PREFERENCE');

-- CreateEnum
CREATE TYPE "SessionIntensity" AS ENUM ('GENTLE', 'MODERATE', 'INTENSIVE', 'NO_PREFERENCE');

-- CreateEnum
CREATE TYPE "ConsentType" AS ENUM ('OPTIONAL_PERSONAL_FIELDS', 'VOICE_UPLOAD', 'FACE_REFERENCE_UPLOAD', 'PALM_REFERENCE_UPLOAD', 'JOURNAL_VOICE_ATTACHMENT');

-- CreateEnum
CREATE TYPE "HealingCategory" AS ENUM ('PHYSICAL', 'MENTAL', 'EMOTIONAL_SPIRITUAL');

-- CreateEnum
CREATE TYPE "PublishState" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "IntakeStatus" AS ENUM ('IN_PROGRESS', 'SUBMITTED');

-- CreateEnum
CREATE TYPE "PathItemStatus" AS ENUM ('PLANNED', 'TRIED', 'PAUSED', 'COMPLETED');

-- CreateEnum
CREATE TYPE "MediaAssetKind" AS ENUM ('VOICE_REFERENCE', 'FACE_REFERENCE', 'PALM_REFERENCE', 'JOURNAL_VOICE_NOTE');

-- CreateEnum
CREATE TYPE "MediaStorageAdapter" AS ENUM ('LOCAL_DEV', 'BLOB');

-- CreateEnum
CREATE TYPE "ContentImportStatus" AS ENUM ('PASSED', 'FAILED');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "emailVerified" TIMESTAMP(3),
    "image" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'USER',
    "isDemoUser" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "UserProfile" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "displayName" TEXT,
    "birthDate" TIMESTAMP(3),
    "birthTime" TEXT,
    "birthPlace" TEXT,
    "gender" TEXT,
    "accessibilityNeeds" TEXT,
    "reducedMotion" BOOLEAN NOT NULL DEFAULT false,
    "preferredContactComfort" "ContactComfort" NOT NULL DEFAULT 'NO_PREFERENCE',
    "preferredIntensity" "SessionIntensity" NOT NULL DEFAULT 'NO_PREFERENCE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserProfile_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ConsentRecord" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" "ConsentType" NOT NULL,
    "granted" BOOLEAN NOT NULL,
    "grantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "ConsentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Technique" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "sourceSequence" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "category" "HealingCategory" NOT NULL,
    "origin" TEXT NOT NULL,
    "overview" TEXT NOT NULL,
    "symptoms" JSONB NOT NULL,
    "causes" JSONB NOT NULL,
    "howItWorks" TEXT NOT NULL,
    "methodSteps" JSONB NOT NULL,
    "effects" JSONB NOT NULL,
    "whatToExpect" TEXT NOT NULL,
    "durationFrequency" TEXT NOT NULL,
    "precautions" JSONB NOT NULL,
    "evidenceStatus" TEXT NOT NULL DEFAULT 'traditional_practitioner_reported',
    "publishState" "PublishState" NOT NULL DEFAULT 'PUBLISHED',
    "sourceDocument" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "sourceParagraphFrom" INTEGER NOT NULL,
    "sourceParagraphTo" INTEGER NOT NULL,
    "importNotes" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Technique_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TechniqueFAQ" (
    "id" TEXT NOT NULL,
    "techniqueId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,

    CONSTRAINT "TechniqueFAQ_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TechniqueTag" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "TechniqueTag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TechniqueTagOnTechnique" (
    "techniqueId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "TechniqueTagOnTechnique_pkey" PRIMARY KEY ("techniqueId","tagId")
);

-- CreateTable
CREATE TABLE "GuidedIntake" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "status" "IntakeStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "currentStep" INTEGER NOT NULL DEFAULT 0,
    "answers" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "GuidedIntake_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecommendationRun" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "guidedIntakeId" TEXT NOT NULL,
    "engineVersion" TEXT NOT NULL,
    "contentVersion" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RecommendationRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RecommendationReason" (
    "id" TEXT NOT NULL,
    "recommendationRunId" TEXT NOT NULL,
    "techniqueId" TEXT NOT NULL,
    "rank" INTEGER NOT NULL,
    "score" DOUBLE PRECISION NOT NULL,
    "factors" JSONB NOT NULL,
    "cautionFlags" JSONB NOT NULL,

    CONSTRAINT "RecommendationReason_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PathItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "techniqueId" TEXT NOT NULL,
    "status" "PathItemStatus" NOT NULL DEFAULT 'PLANNED',
    "intention" TEXT,
    "frequency" TEXT,
    "order" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PathItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntry" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "entryDate" TIMESTAMP(3) NOT NULL,
    "setting" TEXT,
    "intention" TEXT,
    "beforeFeeling" TEXT,
    "afterFeeling" TEXT,
    "outcome" TEXT,
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "voiceAttachmentId" TEXT,

    CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JournalEntryTechnique" (
    "journalEntryId" TEXT NOT NULL,
    "techniqueId" TEXT NOT NULL,

    CONSTRAINT "JournalEntryTechnique_pkey" PRIMARY KEY ("journalEntryId","techniqueId")
);

-- CreateTable
CREATE TABLE "MediaAsset" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "MediaAssetKind" NOT NULL,
    "storagePath" TEXT NOT NULL,
    "adapter" "MediaStorageAdapter" NOT NULL DEFAULT 'LOCAL_DEV',
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MediaAsset_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContentImport" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "sourceDocument" TEXT NOT NULL,
    "sourceVersion" TEXT NOT NULL,
    "status" "ContentImportStatus" NOT NULL,
    "totalTechniques" INTEGER NOT NULL,
    "categoryCounts" JSONB NOT NULL,
    "errors" JSONB NOT NULL,
    "warnings" JSONB NOT NULL,
    "reportJson" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContentImport_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "UserProfile_userId_key" ON "UserProfile"("userId");

-- CreateIndex
CREATE INDEX "ConsentRecord_userId_type_idx" ON "ConsentRecord"("userId", "type");

-- CreateIndex
CREATE UNIQUE INDEX "Technique_slug_key" ON "Technique"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "Technique_sourceSequence_key" ON "Technique"("sourceSequence");

-- CreateIndex
CREATE INDEX "Technique_category_idx" ON "Technique"("category");

-- CreateIndex
CREATE INDEX "Technique_publishState_idx" ON "Technique"("publishState");

-- CreateIndex
CREATE INDEX "TechniqueFAQ_techniqueId_idx" ON "TechniqueFAQ"("techniqueId");

-- CreateIndex
CREATE UNIQUE INDEX "TechniqueTag_slug_key" ON "TechniqueTag"("slug");

-- CreateIndex
CREATE INDEX "TechniqueTagOnTechnique_tagId_idx" ON "TechniqueTagOnTechnique"("tagId");

-- CreateIndex
CREATE INDEX "GuidedIntake_userId_status_idx" ON "GuidedIntake"("userId", "status");

-- CreateIndex
CREATE INDEX "RecommendationRun_userId_idx" ON "RecommendationRun"("userId");

-- CreateIndex
CREATE INDEX "RecommendationReason_recommendationRunId_idx" ON "RecommendationReason"("recommendationRunId");

-- CreateIndex
CREATE INDEX "RecommendationReason_techniqueId_idx" ON "RecommendationReason"("techniqueId");

-- CreateIndex
CREATE INDEX "PathItem_userId_order_idx" ON "PathItem"("userId", "order");

-- CreateIndex
CREATE UNIQUE INDEX "PathItem_userId_techniqueId_key" ON "PathItem"("userId", "techniqueId");

-- CreateIndex
CREATE UNIQUE INDEX "JournalEntry_voiceAttachmentId_key" ON "JournalEntry"("voiceAttachmentId");

-- CreateIndex
CREATE INDEX "JournalEntry_userId_entryDate_idx" ON "JournalEntry"("userId", "entryDate");

-- CreateIndex
CREATE INDEX "JournalEntryTechnique_techniqueId_idx" ON "JournalEntryTechnique"("techniqueId");

-- CreateIndex
CREATE INDEX "MediaAsset_userId_kind_idx" ON "MediaAsset"("userId", "kind");

-- CreateIndex
CREATE INDEX "ContentImport_status_idx" ON "ContentImport"("status");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserProfile" ADD CONSTRAINT "UserProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ConsentRecord" ADD CONSTRAINT "ConsentRecord_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TechniqueFAQ" ADD CONSTRAINT "TechniqueFAQ_techniqueId_fkey" FOREIGN KEY ("techniqueId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TechniqueTagOnTechnique" ADD CONSTRAINT "TechniqueTagOnTechnique_techniqueId_fkey" FOREIGN KEY ("techniqueId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TechniqueTagOnTechnique" ADD CONSTRAINT "TechniqueTagOnTechnique_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "TechniqueTag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GuidedIntake" ADD CONSTRAINT "GuidedIntake_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecommendationRun" ADD CONSTRAINT "RecommendationRun_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecommendationRun" ADD CONSTRAINT "RecommendationRun_guidedIntakeId_fkey" FOREIGN KEY ("guidedIntakeId") REFERENCES "GuidedIntake"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecommendationReason" ADD CONSTRAINT "RecommendationReason_recommendationRunId_fkey" FOREIGN KEY ("recommendationRunId") REFERENCES "RecommendationRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecommendationReason" ADD CONSTRAINT "RecommendationReason_techniqueId_fkey" FOREIGN KEY ("techniqueId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PathItem" ADD CONSTRAINT "PathItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PathItem" ADD CONSTRAINT "PathItem_techniqueId_fkey" FOREIGN KEY ("techniqueId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_voiceAttachmentId_fkey" FOREIGN KEY ("voiceAttachmentId") REFERENCES "MediaAsset"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntryTechnique" ADD CONSTRAINT "JournalEntryTechnique_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "JournalEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JournalEntryTechnique" ADD CONSTRAINT "JournalEntryTechnique_techniqueId_fkey" FOREIGN KEY ("techniqueId") REFERENCES "Technique"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MediaAsset" ADD CONSTRAINT "MediaAsset_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContentImport" ADD CONSTRAINT "ContentImport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
