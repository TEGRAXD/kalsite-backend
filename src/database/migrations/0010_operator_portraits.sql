ALTER TABLE "operators"
  ADD COLUMN IF NOT EXISTS "e1_image_url" varchar(500);

ALTER TABLE "operators"
  ADD COLUMN IF NOT EXISTS "e2_image_url" varchar(500);
