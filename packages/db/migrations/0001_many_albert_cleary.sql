DROP INDEX "shared"."outbox_events_unprocessed_idx";--> statement-breakpoint
ALTER TABLE "shared"."outbox_events" ADD COLUMN "event_version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "shared"."outbox_events" ADD COLUMN "request_id" text;--> statement-breakpoint
ALTER TABLE "shared"."outbox_events" ADD COLUMN "actor_id" uuid;--> statement-breakpoint
ALTER TABLE "shared"."outbox_events" ADD COLUMN "retry_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "shared"."outbox_events" ADD COLUMN "next_attempt_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "shared"."outbox_events" ADD COLUMN "last_error" text;--> statement-breakpoint
CREATE INDEX "outbox_events_unprocessed_idx" ON "shared"."outbox_events" USING btree ("next_attempt_at","created_at") WHERE "shared"."outbox_events"."processed_at" IS NULL;