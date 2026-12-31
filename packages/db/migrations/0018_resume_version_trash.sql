ALTER TABLE "resume_version" ADD COLUMN "deleted_at" timestamp (3) with time zone;--> statement-breakpoint
ALTER TABLE "resume_version" ADD COLUMN "purge_after" timestamp (3) with time zone;--> statement-breakpoint
CREATE INDEX "resume_version_purge_due_idx" ON "resume_version" USING btree ("owner_id","purge_after","id") WHERE "resume_version"."purge_after" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "resume_version" ADD CONSTRAINT "resume_version_deletion_window_check" CHECK (
      "resume_version"."purge_after" IS NULL OR
      ("resume_version"."deleted_at" IS NOT NULL AND "resume_version"."purge_after" = "resume_version"."deleted_at" + interval '720 hours')
    );
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.resume_version_is_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = pg_catalog, public AS $$
BEGIN
  IF ROW(NEW.id, NEW.owner_id, NEW.resume_id, NEW.seq, NEW.trigger,
         NEW.restored_from_version_id, NEW.manifest, NEW.manifest_hash, NEW.created_at)
     IS DISTINCT FROM
     ROW(OLD.id, OLD.owner_id, OLD.resume_id, OLD.seq, OLD.trigger,
         OLD.restored_from_version_id, OLD.manifest, OLD.manifest_hash, OLD.created_at)
     OR ROW(NEW.deleted_at, NEW.purge_after) IS NOT DISTINCT FROM ROW(OLD.deleted_at, OLD.purge_after)
  THEN
    RAISE EXCEPTION 'resume_version is append-only' USING ERRCODE = 'restrict_violation';
  END IF;
  IF OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL THEN
    IF EXISTS (
      SELECT FROM public.resume_snapshot
      WHERE owner_id = OLD.owner_id AND resume_version_id = OLD.id
    ) THEN
      RAISE foreign_key_violation USING MESSAGE = 'A Snapshot still uses this version',
        CONSTRAINT = 'resume_snapshot_version_fk';
    END IF;
    IF EXISTS (
      SELECT FROM public.resume_version
      WHERE owner_id = OLD.owner_id AND restored_from_version_id = OLD.id
    ) THEN
      RAISE foreign_key_violation USING MESSAGE = 'A later restore references this version',
        CONSTRAINT = 'resume_version_restored_from_fk';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
