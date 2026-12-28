CREATE TABLE `activity` (
	`id` text PRIMARY KEY NOT NULL,
	`owner` text NOT NULL,
	`kind` text NOT NULL,
	`target` text NOT NULL,
	`alias` text NOT NULL,
	`message` text NOT NULL,
	`payload` text NOT NULL,
	`state` text NOT NULL,
	`created` integer NOT NULL,
	`reviewed` integer
);
--> statement-breakpoint
CREATE INDEX `state_time` ON `activity` (`state`,`reviewed`);--> statement-breakpoint
CREATE INDEX `owner_time` ON `activity` (`owner`,`created`);--> statement-breakpoint
CREATE TABLE `marks` (
	`owner` text NOT NULL,
	`target` text NOT NULL,
	`kind` text NOT NULL,
	`created` integer NOT NULL,
	PRIMARY KEY(`owner`, `target`, `kind`)
);
