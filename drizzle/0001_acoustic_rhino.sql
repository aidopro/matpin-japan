CREATE TABLE `abuse_windows` (
	`key` text PRIMARY KEY NOT NULL,
	`hits` integer NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `expires_at` ON `abuse_windows` (`expires`);--> statement-breakpoint
ALTER TABLE `activity` ADD `pin_proof` text;--> statement-breakpoint
ALTER TABLE `activity` ADD `edited` integer;--> statement-breakpoint
ALTER TABLE `activity` ADD `revision_of` text;--> statement-breakpoint
ALTER TABLE `activity` ADD `version` integer DEFAULT 1 NOT NULL;