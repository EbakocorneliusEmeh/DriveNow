CREATE TYPE "public"."driver_license_review_status" AS ENUM('not_submitted', 'pending', 'verified', 'rejected');--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_review_status" "driver_license_review_status" DEFAULT 'not_submitted' NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_review_note" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_reviewed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_reviewed_by_id" uuid;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_license_reviewed_by_id_users_id_fk" FOREIGN KEY ("license_reviewed_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;