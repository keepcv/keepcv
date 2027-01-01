-- Career dates are civil dates at whatever precision the user actually knows:
-- "2019", "Mar 2019", occasionally a full date. They have no timezone and must
-- never become a timestamptz (data-model.md #3.4). No column uses the domain
-- yet; the record store is what will.
--
-- The pattern is PARTIAL_DATE_PATTERN in @keepcv/schema, copied rather than
-- interpolated because a migration is reviewed SQL, not generated SQL. A test
-- feeds both the same values and fails if they disagree.
CREATE DOMAIN partial_date AS text
  CHECK (VALUE ~ '^\d{4}(-(0[1-9]|1[0-2])(-(0[1-9]|[12]\d|3[01]))?)?$');
--> statement-breakpoint
CREATE TABLE "agent_attachment" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"conversation_id" uuid NOT NULL,
	"name" text NOT NULL,
	"media_type" text NOT NULL,
	"data" text NOT NULL,
	CONSTRAINT "agent_attachment_owner_id_id_pk" PRIMARY KEY("owner_id","id")
);
--> statement-breakpoint
CREATE TABLE "agent_conversation" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"title" text NOT NULL,
	"state" jsonb NOT NULL,
	CONSTRAINT "agent_conversation_owner_id_id_pk" PRIMARY KEY("owner_id","id")
);
--> statement-breakpoint
CREATE TABLE "contact_channel" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"kind" text NOT NULL,
	"label" text,
	"value" text NOT NULL,
	"is_default_visible" boolean DEFAULT true NOT NULL,
	"sort_key" text NOT NULL,
	CONSTRAINT "contact_channel_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "contact_channel_kind_check" CHECK (kind in ('email', 'phone', 'website', 'linkedin', 'github', 'scholar', 'orcid', 'location', 'other'))
);
--> statement-breakpoint
CREATE TABLE "custom_section" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"heading" text NOT NULL,
	"sort_key" text NOT NULL,
	CONSTRAINT "custom_section_owner_id_id_pk" PRIMARY KEY("owner_id","id")
);
--> statement-breakpoint
CREATE TABLE "draft" (
	"owner_id" uuid NOT NULL,
	"target_kind" text NOT NULL,
	"target_id" uuid NOT NULL,
	"field" text NOT NULL,
	"body" jsonb NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "draft_owner_id_target_kind_target_id_field_pk" PRIMARY KEY("owner_id","target_kind","target_id","field"),
	CONSTRAINT "draft_target_kind_check" CHECK (target_kind in ('phrasing', 'record'))
);
--> statement-breakpoint
CREATE TABLE "evidence" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"point_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"value" text NOT NULL,
	"note" text,
	CONSTRAINT "evidence_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "evidence_kind_check" CHECK (kind in ('url', 'note', 'file'))
);
--> statement-breakpoint
CREATE TABLE "metric" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"point_id" uuid NOT NULL,
	"label" text NOT NULL,
	"value" double precision NOT NULL,
	"unit" text,
	"baseline" double precision,
	"direction" text,
	"period" text,
	"sort_key" text NOT NULL,
	CONSTRAINT "metric_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "metric_direction_check" CHECK (direction is null or direction in ('increase', 'decrease', 'neutral'))
);
--> statement-breakpoint
CREATE TABLE "organisation" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"name" text NOT NULL,
	"kind" text NOT NULL,
	"website" text,
	"industry" text,
	"location" text,
	CONSTRAINT "organisation_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "organisation_kind_check" CHECK (kind in ('company', 'institution', 'issuer', 'publisher', 'venue', 'other'))
);
--> statement-breakpoint
CREATE TABLE "owner" (
	"id" uuid PRIMARY KEY NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"display_name" text,
	"last_opened_at" timestamp (3) with time zone
);
--> statement-breakpoint
CREATE TABLE "phrasing" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"phrasing_set_id" uuid NOT NULL,
	"variant" text NOT NULL,
	"label" text,
	"sort_key" text NOT NULL,
	"current_revision_id" uuid,
	CONSTRAINT "phrasing_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "phrasing_set_member_unique" UNIQUE("owner_id","id","phrasing_set_id"),
	CONSTRAINT "phrasing_variant_check" CHECK (variant in ('standard', 'short', 'long', 'angled'))
);
--> statement-breakpoint
CREATE TABLE "phrasing_revision" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"phrasing_id" uuid NOT NULL,
	"body" jsonb NOT NULL,
	"plain_text" text NOT NULL,
	"char_count" integer NOT NULL,
	"content_hash" char(64) NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "phrasing_revision_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "phrasing_revision_member_unique" UNIQUE("owner_id","id","phrasing_id")
);
--> statement-breakpoint
CREATE TABLE "phrasing_set" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"purpose" text NOT NULL,
	"canonical_phrasing_id" uuid,
	CONSTRAINT "phrasing_set_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "phrasing_set_purpose_check" CHECK (purpose in ('point', 'profile_summary', 'record_summary'))
);
--> statement-breakpoint
CREATE TABLE "point" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"record_id" uuid,
	"phrasing_set_id" uuid NOT NULL,
	"confidence" text DEFAULT 'unverified' NOT NULL,
	"occurred_on" "partial_date",
	"sort_key" text NOT NULL,
	CONSTRAINT "point_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "point_sort_key_unique" UNIQUE NULLS NOT DISTINCT("owner_id","record_id","sort_key"),
	CONSTRAINT "point_confidence_check" CHECK (confidence in ('verified', 'estimated', 'unverified'))
);
--> statement-breakpoint
CREATE TABLE "point_record_link" (
	"owner_id" uuid NOT NULL,
	"point_id" uuid NOT NULL,
	"record_id" uuid NOT NULL,
	CONSTRAINT "point_record_link_owner_id_point_id_record_id_pk" PRIMARY KEY("owner_id","point_id","record_id")
);
--> statement-breakpoint
CREATE TABLE "point_tag" (
	"owner_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	"point_id" uuid NOT NULL,
	CONSTRAINT "point_tag_owner_id_tag_id_point_id_pk" PRIMARY KEY("owner_id","tag_id","point_id")
);
--> statement-breakpoint
CREATE TABLE "profile" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"full_name" text,
	"pronouns" text,
	"headline" text,
	"location" text,
	"summary_set_id" uuid,
	CONSTRAINT "profile_owner_id_id_pk" PRIMARY KEY("owner_id","id")
);
--> statement-breakpoint
CREATE TABLE "record" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"kind" text NOT NULL,
	"title" text,
	"subtitle" text,
	"organisation_id" uuid,
	"started_on" "partial_date",
	"ended_on" "partial_date",
	"is_current" boolean DEFAULT false NOT NULL,
	"location" text,
	"sort_key" text NOT NULL,
	"employment_type" text,
	"mode" text,
	"grade" text,
	"grade_scale" text,
	"thesis_title" text,
	"honours" text,
	"category" text,
	"proficiency" text,
	"credential_id" text,
	"expires_on" "partial_date",
	"doi" text,
	"summary_set_id" uuid,
	"custom_section_id" uuid,
	CONSTRAINT "record_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "record_sort_key_unique" UNIQUE NULLS NOT DISTINCT("owner_id","kind","custom_section_id","sort_key"),
	CONSTRAINT "record_kind_check" CHECK (kind in ('experience', 'education', 'project', 'skill', 'certification', 'publication', 'award', 'language', 'volunteering', 'speaking', 'custom_entry')),
	CONSTRAINT "record_mode_check" CHECK (mode is null or mode in ('onsite', 'hybrid', 'remote')),
	CONSTRAINT "record_proficiency_kinds_check" CHECK (kind in ('skill', 'language') or proficiency is null),
	CONSTRAINT "record_skill_proficiency_check" CHECK (kind <> 'skill' or proficiency is null or proficiency in ('familiar', 'working', 'proficient', 'expert')),
	CONSTRAINT "record_experience_columns_check" CHECK (kind = 'experience' or (employment_type is null and mode is null)),
	CONSTRAINT "record_education_columns_check" CHECK (kind = 'education' or (grade is null and grade_scale is null and thesis_title is null and honours is null)),
	CONSTRAINT "record_skill_columns_check" CHECK (kind = 'skill' or (category is null)),
	CONSTRAINT "record_certification_columns_check" CHECK (kind = 'certification' or (credential_id is null and expires_on is null)),
	CONSTRAINT "record_publication_columns_check" CHECK (kind = 'publication' or (doi is null)),
	CONSTRAINT "record_custom_section_check" CHECK ((kind = 'custom_entry') = (custom_section_id is not null))
);
--> statement-breakpoint
CREATE TABLE "record_field" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"record_id" uuid NOT NULL,
	"key" text NOT NULL,
	"label" text NOT NULL,
	"value" text NOT NULL,
	"value_kind" text DEFAULT 'text' NOT NULL,
	"sort_key" text NOT NULL,
	CONSTRAINT "record_field_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "record_field_value_kind_check" CHECK (value_kind in ('text', 'url', 'date', 'number'))
);
--> statement-breakpoint
CREATE TABLE "record_link" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"record_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"label" text,
	"url" text NOT NULL,
	"sort_key" text NOT NULL,
	CONSTRAINT "record_link_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "record_link_kind_check" CHECK (kind in ('repo', 'demo', 'docs', 'verify', 'recording', 'other'))
);
--> statement-breakpoint
CREATE TABLE "record_tag" (
	"owner_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	"record_id" uuid NOT NULL,
	CONSTRAINT "record_tag_owner_id_tag_id_record_id_pk" PRIMARY KEY("owner_id","tag_id","record_id")
);
--> statement-breakpoint
CREATE TABLE "resume" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"name" text NOT NULL,
	"target_company" text,
	"target_role" text,
	"target_url" text,
	"target_jd_text" text,
	"applied_on" "partial_date",
	"template_id" text,
	"template_config" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"page_limit" integer,
	CONSTRAINT "resume_owner_id_id_pk" PRIMARY KEY("owner_id","id")
);
--> statement-breakpoint
CREATE TABLE "resume_contact_channel" (
	"owner_id" uuid NOT NULL,
	"resume_id" uuid NOT NULL,
	"contact_channel_id" uuid NOT NULL,
	"is_visible" boolean NOT NULL,
	CONSTRAINT "resume_contact_channel_owner_id_resume_id_contact_channel_id_pk" PRIMARY KEY("owner_id","resume_id","contact_channel_id")
);
--> statement-breakpoint
CREATE TABLE "resume_content_ref" (
	"owner_id" uuid NOT NULL,
	"resume_version_id" uuid NOT NULL,
	"ref_kind" text NOT NULL,
	"ref_id" uuid NOT NULL,
	CONSTRAINT "resume_content_ref_owner_id_resume_version_id_ref_kind_ref_id_pk" PRIMARY KEY("owner_id","resume_version_id","ref_kind","ref_id"),
	CONSTRAINT "resume_content_ref_kind_check" CHECK (ref_kind in ('record', 'point', 'phrasing_revision', 'contact_channel'))
);
--> statement-breakpoint
CREATE TABLE "resume_entry" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"resume_id" uuid NOT NULL,
	"resume_section_id" uuid NOT NULL,
	"record_id" uuid NOT NULL,
	"sort_key" text NOT NULL,
	"is_visible" boolean DEFAULT true NOT NULL,
	CONSTRAINT "resume_entry_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "resume_entry_member_unique" UNIQUE("owner_id","resume_id","id"),
	CONSTRAINT "resume_entry_record_unique" UNIQUE("owner_id","resume_section_id","record_id"),
	CONSTRAINT "resume_entry_sort_key_unique" UNIQUE("owner_id","resume_section_id","sort_key")
);
--> statement-breakpoint
CREATE TABLE "resume_entry_point" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"resume_id" uuid NOT NULL,
	"resume_entry_id" uuid NOT NULL,
	"point_id" uuid NOT NULL,
	"phrasing_id" uuid NOT NULL,
	"sort_key" text NOT NULL,
	"is_visible" boolean DEFAULT true NOT NULL,
	CONSTRAINT "resume_entry_point_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "resume_entry_point_unique" UNIQUE("owner_id","resume_id","point_id"),
	CONSTRAINT "resume_entry_point_sort_key_unique" UNIQUE("owner_id","resume_entry_id","sort_key")
);
--> statement-breakpoint
CREATE TABLE "resume_section" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"resume_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"custom_section_id" uuid,
	"heading" text,
	"layout" text,
	"sort_key" text NOT NULL,
	"is_visible" boolean DEFAULT true NOT NULL,
	CONSTRAINT "resume_section_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "resume_section_member_unique" UNIQUE("owner_id","resume_id","id"),
	CONSTRAINT "resume_section_sort_key_unique" UNIQUE("owner_id","resume_id","sort_key"),
	CONSTRAINT "resume_section_kind_unique" UNIQUE NULLS NOT DISTINCT("owner_id","resume_id","kind","custom_section_id"),
	CONSTRAINT "resume_section_kind_check" CHECK (kind in ('experience', 'education', 'project', 'skill', 'certification', 'publication', 'award', 'language', 'volunteering', 'speaking', 'custom')),
	CONSTRAINT "resume_section_layout_check" CHECK (layout is null or layout in ('entries', 'inline', 'grouped')),
	CONSTRAINT "resume_section_custom_check" CHECK ((kind = 'custom') = (custom_section_id is not null))
);
--> statement-breakpoint
CREATE TABLE "resume_snapshot" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"resume_version_id" uuid NOT NULL,
	"label" text NOT NULL,
	"note" text,
	"starred_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resume_snapshot_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "resume_snapshot_version_unique" UNIQUE("owner_id","resume_version_id")
);
--> statement-breakpoint
CREATE TABLE "resume_version" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"resume_id" uuid NOT NULL,
	"seq" integer NOT NULL,
	"trigger" text NOT NULL,
	"restored_from_version_id" uuid,
	"manifest" jsonb NOT NULL,
	"manifest_hash" char(64) NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp (3) with time zone,
	"purge_after" timestamp (3) with time zone,
	CONSTRAINT "resume_version_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "resume_version_seq_unique" UNIQUE("owner_id","resume_id","seq"),
	CONSTRAINT "resume_version_trigger_check" CHECK (trigger in ('export', 'manual_save', 'restore')),
	CONSTRAINT "resume_version_deletion_window_check" CHECK (
      "resume_version"."purge_after" IS NULL OR
      ("resume_version"."deleted_at" IS NOT NULL AND "resume_version"."purge_after" = "resume_version"."deleted_at" + interval '720 hours')
    )
);
--> statement-breakpoint
CREATE TABLE "role_profile" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"name" text NOT NULL,
	"sort_key" text NOT NULL,
	CONSTRAINT "role_profile_owner_id_id_pk" PRIMARY KEY("owner_id","id")
);
--> statement-breakpoint
CREATE TABLE "role_profile_tag" (
	"owner_id" uuid NOT NULL,
	"role_profile_id" uuid NOT NULL,
	"tag_id" uuid NOT NULL,
	CONSTRAINT "role_profile_tag_owner_id_role_profile_id_tag_id_pk" PRIMARY KEY("owner_id","role_profile_id","tag_id")
);
--> statement-breakpoint
CREATE TABLE "saved_filter" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"name" text NOT NULL,
	"subject" text NOT NULL,
	"query" text DEFAULT '' NOT NULL,
	"kind" text,
	"tag_id" uuid,
	"archived" text DEFAULT 'exclude' NOT NULL,
	"unfinished" text,
	"sort_key" text NOT NULL,
	CONSTRAINT "saved_filter_owner_id_id_pk" PRIMARY KEY("owner_id","id"),
	CONSTRAINT "saved_filter_subject_check" CHECK (subject in ('record', 'point')),
	CONSTRAINT "saved_filter_archived_check" CHECK (archived in ('exclude', 'include', 'only')),
	CONSTRAINT "saved_filter_kind_check" CHECK (kind is null or kind in ('experience', 'education', 'project', 'skill', 'certification', 'publication', 'award', 'language', 'volunteering', 'speaking', 'custom_entry')),
	CONSTRAINT "saved_filter_unfinished_check" CHECK (unfinished is null or unfinished in ('unplaced', 'unmeasured')),
	CONSTRAINT "saved_filter_subject_columns_check" CHECK ((subject = 'record' and unfinished is null) or (subject = 'point' and kind is null))
);
--> statement-breakpoint
CREATE TABLE "tag" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"slug" text NOT NULL,
	"label" text NOT NULL,
	"category" text,
	CONSTRAINT "tag_owner_id_id_pk" PRIMARY KEY("owner_id","id")
);
--> statement-breakpoint
CREATE TABLE "template" (
	"id" uuid NOT NULL,
	"owner_id" uuid NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"archived_at" timestamp (3) with time zone,
	"name" text NOT NULL,
	"spec" jsonb NOT NULL,
	CONSTRAINT "template_owner_id_id_pk" PRIMARY KEY("owner_id","id")
);
--> statement-breakpoint
ALTER TABLE "agent_attachment" ADD CONSTRAINT "agent_attachment_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_attachment" ADD CONSTRAINT "agent_attachment_owner_id_conversation_id_agent_conversation_owner_id_id_fk" FOREIGN KEY ("owner_id","conversation_id") REFERENCES "public"."agent_conversation"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "agent_conversation" ADD CONSTRAINT "agent_conversation_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contact_channel" ADD CONSTRAINT "contact_channel_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "custom_section" ADD CONSTRAINT "custom_section_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "draft" ADD CONSTRAINT "draft_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_point_fk" FOREIGN KEY ("owner_id","point_id") REFERENCES "public"."point"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metric" ADD CONSTRAINT "metric_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "metric" ADD CONSTRAINT "metric_point_fk" FOREIGN KEY ("owner_id","point_id") REFERENCES "public"."point"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "organisation" ADD CONSTRAINT "organisation_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phrasing" ADD CONSTRAINT "phrasing_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phrasing" ADD CONSTRAINT "phrasing_set_fk" FOREIGN KEY ("owner_id","phrasing_set_id") REFERENCES "public"."phrasing_set"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phrasing" ADD CONSTRAINT "phrasing_current_revision_fk" FOREIGN KEY ("owner_id","current_revision_id","id") REFERENCES "public"."phrasing_revision"("owner_id","id","phrasing_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phrasing_revision" ADD CONSTRAINT "phrasing_revision_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phrasing_revision" ADD CONSTRAINT "phrasing_revision_phrasing_fk" FOREIGN KEY ("owner_id","phrasing_id") REFERENCES "public"."phrasing"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phrasing_set" ADD CONSTRAINT "phrasing_set_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "phrasing_set" ADD CONSTRAINT "phrasing_set_canonical_fk" FOREIGN KEY ("owner_id","canonical_phrasing_id","id") REFERENCES "public"."phrasing"("owner_id","id","phrasing_set_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point" ADD CONSTRAINT "point_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point" ADD CONSTRAINT "point_record_fk" FOREIGN KEY ("owner_id","record_id") REFERENCES "public"."record"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point" ADD CONSTRAINT "point_phrasing_set_fk" FOREIGN KEY ("owner_id","phrasing_set_id") REFERENCES "public"."phrasing_set"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_record_link" ADD CONSTRAINT "point_record_link_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_record_link" ADD CONSTRAINT "point_record_link_point_fk" FOREIGN KEY ("owner_id","point_id") REFERENCES "public"."point"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_record_link" ADD CONSTRAINT "point_record_link_record_fk" FOREIGN KEY ("owner_id","record_id") REFERENCES "public"."record"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_tag" ADD CONSTRAINT "point_tag_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_tag" ADD CONSTRAINT "point_tag_tag_fk" FOREIGN KEY ("owner_id","tag_id") REFERENCES "public"."tag"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "point_tag" ADD CONSTRAINT "point_tag_point_fk" FOREIGN KEY ("owner_id","point_id") REFERENCES "public"."point"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile" ADD CONSTRAINT "profile_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "profile" ADD CONSTRAINT "profile_summary_set_fk" FOREIGN KEY ("owner_id","summary_set_id") REFERENCES "public"."phrasing_set"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record" ADD CONSTRAINT "record_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record" ADD CONSTRAINT "record_organisation_fk" FOREIGN KEY ("owner_id","organisation_id") REFERENCES "public"."organisation"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record" ADD CONSTRAINT "record_summary_set_fk" FOREIGN KEY ("owner_id","summary_set_id") REFERENCES "public"."phrasing_set"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record" ADD CONSTRAINT "record_custom_section_fk" FOREIGN KEY ("owner_id","custom_section_id") REFERENCES "public"."custom_section"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_field" ADD CONSTRAINT "record_field_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_field" ADD CONSTRAINT "record_field_record_fk" FOREIGN KEY ("owner_id","record_id") REFERENCES "public"."record"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_link" ADD CONSTRAINT "record_link_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_link" ADD CONSTRAINT "record_link_record_fk" FOREIGN KEY ("owner_id","record_id") REFERENCES "public"."record"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_tag" ADD CONSTRAINT "record_tag_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_tag" ADD CONSTRAINT "record_tag_tag_fk" FOREIGN KEY ("owner_id","tag_id") REFERENCES "public"."tag"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_tag" ADD CONSTRAINT "record_tag_record_fk" FOREIGN KEY ("owner_id","record_id") REFERENCES "public"."record"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume" ADD CONSTRAINT "resume_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_contact_channel" ADD CONSTRAINT "resume_contact_channel_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_contact_channel" ADD CONSTRAINT "resume_contact_channel_resume_fk" FOREIGN KEY ("owner_id","resume_id") REFERENCES "public"."resume"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_contact_channel" ADD CONSTRAINT "resume_contact_channel_channel_fk" FOREIGN KEY ("owner_id","contact_channel_id") REFERENCES "public"."contact_channel"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_content_ref" ADD CONSTRAINT "resume_content_ref_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_content_ref" ADD CONSTRAINT "resume_content_ref_version_fk" FOREIGN KEY ("owner_id","resume_version_id") REFERENCES "public"."resume_version"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_entry" ADD CONSTRAINT "resume_entry_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_entry" ADD CONSTRAINT "resume_entry_section_fk" FOREIGN KEY ("owner_id","resume_id","resume_section_id") REFERENCES "public"."resume_section"("owner_id","resume_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_entry" ADD CONSTRAINT "resume_entry_record_fk" FOREIGN KEY ("owner_id","record_id") REFERENCES "public"."record"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_entry_point" ADD CONSTRAINT "resume_entry_point_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_entry_point" ADD CONSTRAINT "resume_entry_point_entry_fk" FOREIGN KEY ("owner_id","resume_id","resume_entry_id") REFERENCES "public"."resume_entry"("owner_id","resume_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_entry_point" ADD CONSTRAINT "resume_entry_point_point_fk" FOREIGN KEY ("owner_id","point_id") REFERENCES "public"."point"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_entry_point" ADD CONSTRAINT "resume_entry_point_phrasing_fk" FOREIGN KEY ("owner_id","phrasing_id") REFERENCES "public"."phrasing"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_section" ADD CONSTRAINT "resume_section_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_section" ADD CONSTRAINT "resume_section_resume_fk" FOREIGN KEY ("owner_id","resume_id") REFERENCES "public"."resume"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_section" ADD CONSTRAINT "resume_section_custom_section_fk" FOREIGN KEY ("owner_id","custom_section_id") REFERENCES "public"."custom_section"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_snapshot" ADD CONSTRAINT "resume_snapshot_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_snapshot" ADD CONSTRAINT "resume_snapshot_version_fk" FOREIGN KEY ("owner_id","resume_version_id") REFERENCES "public"."resume_version"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_version" ADD CONSTRAINT "resume_version_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_version" ADD CONSTRAINT "resume_version_resume_fk" FOREIGN KEY ("owner_id","resume_id") REFERENCES "public"."resume"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "resume_version" ADD CONSTRAINT "resume_version_restored_from_fk" FOREIGN KEY ("owner_id","restored_from_version_id") REFERENCES "public"."resume_version"("owner_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_profile" ADD CONSTRAINT "role_profile_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_profile_tag" ADD CONSTRAINT "role_profile_tag_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_profile_tag" ADD CONSTRAINT "role_profile_tag_profile_fk" FOREIGN KEY ("owner_id","role_profile_id") REFERENCES "public"."role_profile"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "role_profile_tag" ADD CONSTRAINT "role_profile_tag_tag_fk" FOREIGN KEY ("owner_id","tag_id") REFERENCES "public"."tag"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_filter" ADD CONSTRAINT "saved_filter_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_filter" ADD CONSTRAINT "saved_filter_tag_fk" FOREIGN KEY ("owner_id","tag_id") REFERENCES "public"."tag"("owner_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tag" ADD CONSTRAINT "tag_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "template" ADD CONSTRAINT "template_owner_id_owner_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."owner"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "contact_channel_sort_key_unique" ON "contact_channel" USING btree ("owner_id","sort_key");--> statement-breakpoint
CREATE INDEX "contact_channel_live_idx" ON "contact_channel" USING btree ("owner_id","sort_key") WHERE "contact_channel"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "custom_section_sort_key_unique" ON "custom_section" USING btree ("owner_id","sort_key");--> statement-breakpoint
CREATE INDEX "evidence_point_idx" ON "evidence" USING btree ("owner_id","point_id");--> statement-breakpoint
CREATE UNIQUE INDEX "metric_sort_key_unique" ON "metric" USING btree ("owner_id","point_id","sort_key");--> statement-breakpoint
CREATE UNIQUE INDEX "phrasing_sort_key_unique" ON "phrasing" USING btree ("owner_id","phrasing_set_id","sort_key");--> statement-breakpoint
CREATE INDEX "phrasing_live_idx" ON "phrasing" USING btree ("owner_id","phrasing_set_id","sort_key") WHERE "phrasing"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "phrasing_revision_content_hash_unique" ON "phrasing_revision" USING btree ("owner_id","phrasing_id","content_hash");--> statement-breakpoint
CREATE INDEX "phrasing_revision_history_idx" ON "phrasing_revision" USING btree ("owner_id","phrasing_id","created_at");--> statement-breakpoint
CREATE INDEX "point_live_idx" ON "point" USING btree ("owner_id","record_id","sort_key") WHERE "point"."archived_at" is null;--> statement-breakpoint
CREATE INDEX "point_record_link_record_idx" ON "point_record_link" USING btree ("owner_id","record_id");--> statement-breakpoint
CREATE INDEX "point_tag_point_idx" ON "point_tag" USING btree ("owner_id","point_id");--> statement-breakpoint
CREATE UNIQUE INDEX "profile_owner_unique" ON "profile" USING btree ("owner_id");--> statement-breakpoint
CREATE UNIQUE INDEX "record_field_key_unique" ON "record_field" USING btree ("owner_id","record_id","key");--> statement-breakpoint
CREATE UNIQUE INDEX "record_field_sort_key_unique" ON "record_field" USING btree ("owner_id","record_id","sort_key");--> statement-breakpoint
CREATE UNIQUE INDEX "record_link_sort_key_unique" ON "record_link" USING btree ("owner_id","record_id","sort_key");--> statement-breakpoint
CREATE INDEX "record_tag_record_idx" ON "record_tag" USING btree ("owner_id","record_id");--> statement-breakpoint
CREATE INDEX "resume_content_ref_usage_idx" ON "resume_content_ref" USING btree ("owner_id","ref_kind","ref_id");--> statement-breakpoint
CREATE INDEX "resume_entry_record_idx" ON "resume_entry" USING btree ("owner_id","record_id");--> statement-breakpoint
CREATE INDEX "resume_entry_point_point_idx" ON "resume_entry_point" USING btree ("owner_id","point_id");--> statement-breakpoint
CREATE INDEX "resume_version_purge_due_idx" ON "resume_version" USING btree ("owner_id","purge_after","id") WHERE "resume_version"."purge_after" IS NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "role_profile_sort_key_unique" ON "role_profile" USING btree ("owner_id","sort_key");--> statement-breakpoint
CREATE INDEX "role_profile_tag_tag_idx" ON "role_profile_tag" USING btree ("owner_id","tag_id");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_filter_sort_key_unique" ON "saved_filter" USING btree ("owner_id","subject","sort_key");--> statement-breakpoint
CREATE UNIQUE INDEX "tag_slug_unique" ON "tag" USING btree ("owner_id","slug") WHERE "tag"."archived_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "template_name_unique" ON "template" USING btree ("owner_id","name");
--> statement-breakpoint
CREATE FUNCTION public.phrasing_revision_is_immutable() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'phrasing_revision is append-only' USING ERRCODE = 'restrict_violation';
END;
$$;--> statement-breakpoint
CREATE TRIGGER phrasing_revision_no_update BEFORE UPDATE ON "phrasing_revision"
  FOR EACH ROW EXECUTE FUNCTION phrasing_revision_is_immutable();
--> statement-breakpoint
CREATE FUNCTION public.resume_version_is_immutable() RETURNS trigger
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
--> statement-breakpoint
CREATE TRIGGER resume_version_no_update BEFORE UPDATE ON "resume_version"
  FOR EACH ROW EXECUTE FUNCTION resume_version_is_immutable();
