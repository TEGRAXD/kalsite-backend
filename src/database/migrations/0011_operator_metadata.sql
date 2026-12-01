ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "position" varchar(20);
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "tags" text[];
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "dp_cost" integer;
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "block_count" integer;
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "infection_status" varchar(30);
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "birthplace" varchar(80);
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "height" integer;
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "illustrator" varchar(120);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operators_position_idx" ON "operators" USING btree ("position");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operators_infection_idx" ON "operators" USING btree ("infection_status");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "operators_birthplace_idx" ON "operators" USING btree ("birthplace");
