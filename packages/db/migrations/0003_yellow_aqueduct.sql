CREATE INDEX "booking_credit_grant_id_idx" ON "booking" USING btree ("credit_grant_id");--> statement-breakpoint
CREATE INDEX "booking_quota_tariff_id_idx" ON "booking" USING btree ("quota_tariff_id");--> statement-breakpoint
CREATE INDEX "credit_grant_correction_of_id_idx" ON "credit_grant" USING btree ("correction_of_id");