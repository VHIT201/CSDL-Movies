-- Thêm cột mới (nullable tạm để backfill)
ALTER TABLE "BookingSeat" ADD COLUMN IF NOT EXISTS "showtimeId" TEXT;
ALTER TABLE "BookingSeat" ADD COLUMN IF NOT EXISTS "released" BOOLEAN NOT NULL DEFAULT false;

-- Backfill showtimeId từ Booking cha
UPDATE "BookingSeat" bs
SET "showtimeId" = b."showtimeId"
FROM "Booking" b
WHERE bs."bookingId" = b."id" AND bs."showtimeId" IS NULL;

-- NOT NULL sau backfill
ALTER TABLE "BookingSeat" ALTER COLUMN "showtimeId" SET NOT NULL;

-- Ghế của đơn đã kết thúc (hoàn/hủy) -> released
UPDATE "BookingSeat" bs
SET "released" = true
FROM "Booking" b
WHERE bs."bookingId" = b."id" AND b."status" IN ('Đã hoàn tiền', 'Đã hủy');

-- Ghế trùng còn lại (race condition cũ): giữ đơn tạo sớm nhất, release phần còn lại
WITH ranked AS (
  SELECT bs."id",
         ROW_NUMBER() OVER (PARTITION BY bs."showtimeId", bs."seatId" ORDER BY b."createdAt") AS rn
  FROM "BookingSeat" bs
  JOIN "Booking" b ON b."id" = bs."bookingId"
  WHERE bs."released" = false
)
UPDATE "BookingSeat" SET "released" = true WHERE "id" IN (SELECT "id" FROM ranked WHERE rn > 1);

-- Index + partial unique: 1 ghế chỉ thuộc 1 đơn active trên 1 suất
CREATE INDEX IF NOT EXISTS "BookingSeat_showtimeId_idx" ON "BookingSeat"("showtimeId");
CREATE UNIQUE INDEX IF NOT EXISTS "uniqueSeatPerShowtime" ON "BookingSeat"("showtimeId", "seatId") WHERE "released" = false;

ALTER TABLE "BookingSeat" ADD CONSTRAINT "BookingSeat_showtimeId_fkey" FOREIGN KEY ("showtimeId") REFERENCES "Showtime"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
