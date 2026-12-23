-- Nobody can say any more who has paid for these.
DELETE FROM "sounds" WHERE "is_paid";--> statement-breakpoint
ALTER TABLE "sounds" ADD COLUMN "user_id" uuid;--> statement-breakpoint
ALTER TABLE "sounds" ADD CONSTRAINT "sounds_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "sounds_user_id_index" ON "sounds" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "sounds" DROP COLUMN "is_paid";