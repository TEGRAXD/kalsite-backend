ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "room_code" varchar(16);
--> statement-breakpoint
ALTER TABLE "games" ADD COLUMN IF NOT EXISTS "room_name" varchar(100);
--> statement-breakpoint
UPDATE "games" g
SET "room_code" = r."code", "room_name" = r."name"
FROM "rooms" r
WHERE g."room_id" = r."id" AND g."room_code" IS NULL;
--> statement-breakpoint
ALTER TABLE "games" ALTER COLUMN "room_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "games" DROP CONSTRAINT IF EXISTS "games_room_id_rooms_id_fk";
--> statement-breakpoint
ALTER TABLE "games"
  ADD CONSTRAINT "games_room_id_rooms_id_fk"
  FOREIGN KEY ("room_id") REFERENCES "public"."rooms"("id")
  ON DELETE SET NULL ON UPDATE NO ACTION;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "games_started_at_idx" ON "games" USING btree ("started_at");
