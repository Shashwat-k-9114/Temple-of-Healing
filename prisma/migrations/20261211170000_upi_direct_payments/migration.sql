-- AlterEnum
ALTER TYPE "PaymentStatus" ADD VALUE 'AWAITING_VERIFICATION';

-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "upiUtr" TEXT,
ADD COLUMN     "utrSubmittedAt" TIMESTAMP(3),
ADD COLUMN     "verificationNote" TEXT,
ADD COLUMN     "verifiedAt" TIMESTAMP(3),
ADD COLUMN     "verifiedById" TEXT;

-- AlterTable
ALTER TABLE "Refund" ADD COLUMN     "manualReference" TEXT,
ADD COLUMN     "manualSettledAt" TIMESTAMP(3),
ADD COLUMN     "manualSettledBy" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Payment_upiUtr_key" ON "Payment"("upiUtr");

-- CreateIndex
CREATE INDEX "Payment_status_utrSubmittedAt_idx" ON "Payment"("status", "utrSubmittedAt");


-- A UPI transaction reference (UTR / RRN) is exactly 12 digits.
ALTER TABLE "Payment" ADD CONSTRAINT "Payment_upiUtr_format" CHECK ("upiUtr" IS NULL OR "upiUtr" ~ '^[0-9]{12}$');
