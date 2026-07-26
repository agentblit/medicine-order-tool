CREATE SCHEMA "medicine";
--> statement-breakpoint
CREATE TABLE "medicine"."connectors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"agent_id" varchar(10) NOT NULL,
	"user_id" varchar(255) NOT NULL,
	"store_label" varchar(100) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "connectors_agent_id_unique" UNIQUE("agent_id")
);
--> statement-breakpoint
CREATE TABLE "medicine"."medicines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"connector_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"quantity" integer DEFAULT 0 NOT NULL,
	"amount_cents" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medicine"."order_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"medicine_id" uuid NOT NULL,
	"medicine_name" varchar(255) NOT NULL,
	"quantity" integer NOT NULL,
	"unit_amount_cents" integer DEFAULT 0 NOT NULL,
	"amount_cents" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "medicine"."orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"connector_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"email" varchar(255) NOT NULL,
	"user_id" varchar(64) DEFAULT 'anonymous' NOT NULL,
	"status" varchar(20) DEFAULT 'confirmed' NOT NULL,
	"total_amount_cents" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "medicine"."medicines" ADD CONSTRAINT "medicines_connector_id_connectors_id_fk" FOREIGN KEY ("connector_id") REFERENCES "medicine"."connectors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicine"."order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "medicine"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicine"."order_items" ADD CONSTRAINT "order_items_medicine_id_medicines_id_fk" FOREIGN KEY ("medicine_id") REFERENCES "medicine"."medicines"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "medicine"."orders" ADD CONSTRAINT "orders_connector_id_connectors_id_fk" FOREIGN KEY ("connector_id") REFERENCES "medicine"."connectors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "medicine_connectors_agent_id_idx" ON "medicine"."connectors" USING btree ("agent_id");--> statement-breakpoint
CREATE INDEX "medicine_connectors_user_id_idx" ON "medicine"."connectors" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "medicine_medicines_connector_name_uidx" ON "medicine"."medicines" USING btree ("connector_id","name");--> statement-breakpoint
CREATE INDEX "medicine_medicines_connector_id_idx" ON "medicine"."medicines" USING btree ("connector_id");--> statement-breakpoint
CREATE INDEX "medicine_order_items_order_id_idx" ON "medicine"."order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "medicine_order_items_medicine_id_idx" ON "medicine"."order_items" USING btree ("medicine_id");--> statement-breakpoint
CREATE INDEX "medicine_orders_connector_id_idx" ON "medicine"."orders" USING btree ("connector_id");--> statement-breakpoint
CREATE INDEX "medicine_orders_email_idx" ON "medicine"."orders" USING btree ("email");