CREATE TABLE "games" (
	"code" text PRIMARY KEY,
	"version" integer DEFAULT 1 NOT NULL,
	"state" jsonb NOT NULL,
	"previous" jsonb,
	"undo_by" text,
	"host_hash" text NOT NULL,
	"seats" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "games_updated_at_idx" ON "games" ("updated_at");