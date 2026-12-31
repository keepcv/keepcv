ALTER TABLE "resume_snapshot" DROP CONSTRAINT "resume_snapshot_version_fk";
--> statement-breakpoint
ALTER TABLE "resume_snapshot" ADD CONSTRAINT "resume_snapshot_version_fk" FOREIGN KEY ("owner_id","resume_version_id") REFERENCES "public"."resume_version"("owner_id","id") ON DELETE no action ON UPDATE no action;