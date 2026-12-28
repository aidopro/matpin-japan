CREATE TABLE `sign_in_flows` (
	`id` text PRIMARY KEY NOT NULL,
	`client` text NOT NULL,
	`source` text NOT NULL,
	`provider` text NOT NULL,
	`destination` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `flow_expiration` ON `sign_in_flows` (`expires`);--> statement-breakpoint
CREATE TABLE `social_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`provider` text NOT NULL,
	`expires` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `session_expiration` ON `social_sessions` (`expires`);--> statement-breakpoint
CREATE INDEX `member_sessions` ON `social_sessions` (`owner`);