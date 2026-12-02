CREATE TYPE "public"."PackScope" AS ENUM('directed', 'open', 'mixed');--> statement-breakpoint
CREATE TYPE "public"."QuotaTarget" AS ENUM('total', 'directed', 'open');--> statement-breakpoint
CREATE TYPE "public"."TariffAccess" AS ENUM('included', 'pack_only', 'prohibited');--> statement-breakpoint
CREATE TYPE "public"."TariffOverflow" AS ENUM('block', 'pack');--> statement-breakpoint
DO $$ BEGIN
	IF EXISTS (SELECT 1 FROM credit_grant)
		OR EXISTS (SELECT 1 FROM booking WHERE pool = 'pack'::"BookingPool") THEN
		RAISE EXCEPTION 'Tariff and bonus rules changed. Reset the disposable local development database before applying this migration.';
	END IF;
	IF EXISTS (
		SELECT 1 FROM booking b
		WHERE b.pool IN ('quota_directed'::"BookingPool", 'quota_open'::"BookingPool")
		AND NOT EXISTS (
			SELECT 1 FROM membership m
			WHERE m.user_id = b.user_id AND m.started_at <= b.created_at
			AND (m.ended_at IS NULL OR m.ended_at >= b.created_at)
		)
	) THEN
		RAISE EXCEPTION 'Cannot identify the tariff that funded every existing quota booking. Reset the disposable local development database before applying this migration.';
	END IF;
END $$;--> statement-breakpoint
ALTER TABLE "credit_grant" DROP CONSTRAINT "credit_grant_quantity_nonzero";--> statement-breakpoint
ALTER TABLE "quota_adjustment" ALTER COLUMN "kind" SET DATA TYPE "public"."QuotaTarget" USING "kind"::text::"public"."QuotaTarget";--> statement-breakpoint
UPDATE quota_adjustment SET note = 'Motivo no registrado antes de exigir un motivo obligatorio' WHERE note IS NULL;--> statement-breakpoint
ALTER TABLE "quota_adjustment" ALTER COLUMN "note" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "credit_grant_id" uuid;--> statement-breakpoint
ALTER TABLE "booking" ADD COLUMN "quota_tariff_id" uuid;--> statement-breakpoint
UPDATE booking b SET quota_tariff_id = (
	SELECT m.tariff_id FROM membership m
	WHERE m.user_id = b.user_id AND m.started_at <= b.created_at
		AND (m.ended_at IS NULL OR m.ended_at >= b.created_at)
	ORDER BY m.started_at DESC, m.id DESC LIMIT 1
) WHERE b.pool IN ('quota_directed'::"BookingPool", 'quota_open'::"BookingPool");--> statement-breakpoint
ALTER TABLE "credit_grant" ADD COLUMN "scope" "PackScope" NOT NULL;--> statement-breakpoint
ALTER TABLE "credit_grant" ADD COLUMN "source_tariff_id" uuid;--> statement-breakpoint
ALTER TABLE "credit_grant" ADD COLUMN "source_tariff_name" text;--> statement-breakpoint
ALTER TABLE "credit_grant" ADD COLUMN "correction_of_id" uuid;--> statement-breakpoint
ALTER TABLE "tariff" ADD COLUMN "quota_total" integer;--> statement-breakpoint
ALTER TABLE "tariff" ADD COLUMN "directed_access" "TariffAccess" DEFAULT 'included' NOT NULL;--> statement-breakpoint
ALTER TABLE "tariff" ADD COLUMN "open_access" "TariffAccess" DEFAULT 'included' NOT NULL;--> statement-breakpoint
ALTER TABLE "tariff" ADD COLUMN "directed_overflow" "TariffOverflow" DEFAULT 'pack' NOT NULL;--> statement-breakpoint
ALTER TABLE "tariff" ADD COLUMN "open_overflow" "TariffOverflow" DEFAULT 'pack' NOT NULL;--> statement-breakpoint
ALTER TABLE "tariff" ADD COLUMN "pack_scope" "PackScope";--> statement-breakpoint
UPDATE tariff SET
	quota_total = CASE WHEN quota_directed IS NULL OR quota_open IS NULL THEN NULL ELSE quota_directed + quota_open END,
	directed_access = CASE WHEN quota_directed = 0 THEN 'pack_only'::"TariffAccess" ELSE 'included'::"TariffAccess" END,
	open_access = CASE WHEN quota_open = 0 THEN 'pack_only'::"TariffAccess" ELSE 'included'::"TariffAccess" END,
	pack_scope = CASE WHEN consumption_model = 'pack'::"TariffConsumption" THEN 'mixed'::"PackScope" ELSE NULL END;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_credit_grant_id_fkey" FOREIGN KEY ("credit_grant_id") REFERENCES "public"."credit_grant"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_quota_tariff_id_fkey" FOREIGN KEY ("quota_tariff_id") REFERENCES "public"."tariff"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "credit_grant" ADD CONSTRAINT "credit_grant_source_tariff_id_fkey" FOREIGN KEY ("source_tariff_id") REFERENCES "public"."tariff"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "credit_grant" ADD CONSTRAINT "credit_grant_correction_of_id_fkey" FOREIGN KEY ("correction_of_id") REFERENCES "public"."credit_grant"("id") ON DELETE restrict ON UPDATE cascade;--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_pack_grant_source" CHECK ((pool = 'pack'::"BookingPool" AND credit_grant_id IS NOT NULL) OR (pool <> 'pack'::"BookingPool" AND credit_grant_id IS NULL));--> statement-breakpoint
ALTER TABLE "booking" ADD CONSTRAINT "booking_quota_tariff_source" CHECK ((pool IN ('quota_directed'::"BookingPool", 'quota_open'::"BookingPool") AND quota_tariff_id IS NOT NULL) OR (pool NOT IN ('quota_directed'::"BookingPool", 'quota_open'::"BookingPool") AND quota_tariff_id IS NULL));--> statement-breakpoint
ALTER TABLE "credit_grant" ADD CONSTRAINT "credit_grant_root_positive" CHECK ((correction_of_id IS NULL AND quantity > 0) OR (correction_of_id IS NOT NULL AND quantity < 0));--> statement-breakpoint
ALTER TABLE "credit_grant" ADD CONSTRAINT "credit_grant_source_snapshot" CHECK ((source_tariff_id IS NULL AND source_tariff_name IS NULL) OR (source_tariff_id IS NOT NULL AND source_tariff_name IS NOT NULL));
