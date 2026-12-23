CREATE TYPE "public"."purpose" AS ENUM('reading', 'recording', 'trial', 'hearing');--> statement-breakpoint
CREATE TYPE "public"."quality" AS ENUM('best', 'cheap', 'off');--> statement-breakpoint
CREATE TABLE "api_keys" (
	"user_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"sealed" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "api_keys_user_id_provider_pk" PRIMARY KEY("user_id","provider")
);
--> statement-breakpoint
CREATE TABLE "natural_voices" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"quality" "quality" DEFAULT 'best' NOT NULL,
	"casts" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"month_limit" integer DEFAULT 2 NOT NULL,
	"problem" text,
	"is_told" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "purchases" (
	"user_id" uuid NOT NULL,
	"day" date NOT NULL,
	"purpose" "purpose" NOT NULL,
	"model" text NOT NULL,
	"calls" integer DEFAULT 0 NOT NULL,
	"characters" integer DEFAULT 0 NOT NULL,
	"seconds" double precision DEFAULT 0 NOT NULL,
	CONSTRAINT "purchases_user_id_day_purpose_model_pk" PRIMARY KEY("user_id","day","purpose","model")
);
--> statement-breakpoint
ALTER TABLE "sounds" ADD COLUMN "is_paid" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "natural_voices" ADD CONSTRAINT "natural_voices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;