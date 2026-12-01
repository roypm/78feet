ALTER TYPE "public"."BookingPool" ADD VALUE 'free';--> statement-breakpoint
ALTER TABLE "class_instance" ADD COLUMN "consumption_override" boolean;--> statement-breakpoint
ALTER TABLE "class_type" ADD COLUMN "consumes_quota" boolean DEFAULT true NOT NULL;