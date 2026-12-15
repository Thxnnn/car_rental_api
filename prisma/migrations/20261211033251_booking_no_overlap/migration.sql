-- Prisma สร้าง constraint พวกนี้ให้ไม่ได้ เลยเขียน SQL เอง (ดู DATABASE.md หัวข้อ "กันจองซ้ำ")

-- return_at ต้องมากกว่า pickup_at
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_return_after_pickup"
  CHECK ("return_at" > "pickup_at");

-- รถคันเดียวกันที่ pending / approved ห้ามมีช่วงเวลาทับกัน
-- tstzrange ค่าเริ่มต้นเป็น [) ช่วงที่ต่อกันพอดี (คืน 10:00 / รับ 10:00) จึงไม่นับว่าชน
CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "bookings" ADD CONSTRAINT "bookings_no_overlap"
  EXCLUDE USING gist (
    "car_id" WITH =,
    tstzrange("pickup_at", "return_at") WITH &&
  ) WHERE ("status" IN ('pending', 'approved'));
