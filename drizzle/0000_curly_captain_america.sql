CREATE TABLE `coop_rooms` (
	`code` text PRIMARY KEY NOT NULL,
	`host_token` text NOT NULL,
	`guest_token` text,
	`host_state` text DEFAULT '{}' NOT NULL,
	`guest_state` text DEFAULT '{}' NOT NULL,
	`guest_actions` text DEFAULT '[]' NOT NULL,
	`host_seq` integer DEFAULT 0 NOT NULL,
	`guest_seq` integer DEFAULT 0 NOT NULL,
	`ack` integer DEFAULT 0 NOT NULL,
	`host_seen` integer NOT NULL,
	`guest_seen` integer DEFAULT 0 NOT NULL,
	`expires` integer NOT NULL
);
