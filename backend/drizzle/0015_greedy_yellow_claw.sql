CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"booking_id" uuid NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"dealer_profile_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"rating" integer NOT NULL,
	"comment" text NOT NULL,
	"dealer_response" text,
	"dealer_responded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reviews_booking_id_unique" UNIQUE("booking_id")
);
--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "is_self_driving" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "driver_name" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "driver_email" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "driver_phone" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "driver_license_number" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "driver_license_expiry" date;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "driver_license_front_url" text;--> statement-breakpoint
ALTER TABLE "bookings" ADD COLUMN "driver_license_back_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_number" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_expiry_date" date;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_front_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_back_url" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "license_verified" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."vehicles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_dealer_profile_id_dealer_profiles_id_fk" FOREIGN KEY ("dealer_profile_id") REFERENCES "public"."dealer_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_customer_id_users_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;