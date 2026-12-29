ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "skins" jsonb DEFAULT '[]'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "class_icon_url" varchar(500);
--> statement-breakpoint
ALTER TABLE "operators" ADD COLUMN IF NOT EXISTS "branch_icon_url" varchar(500);
