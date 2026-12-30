CREATE TABLE `album_helper` (
	`album_id` text NOT NULL,
	`user_id` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `album_helper_pk` PRIMARY KEY(`album_id`, `user_id`),
	CONSTRAINT `fk_album_helper_album_id_album_id_fk` FOREIGN KEY (`album_id`) REFERENCES `album`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_album_helper_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `creator_request` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`team` text NOT NULL,
	`purpose` text NOT NULL,
	`albums` integer NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`reviewed_by` text,
	`review_note` text,
	`reviewed_at` integer,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_creator_request_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_creator_request_reviewed_by_user_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `user`(`id`)
);
--> statement-breakpoint
ALTER TABLE `user` ADD `album_limit` integer;--> statement-breakpoint
CREATE INDEX `album_by_owner` ON `album` (`created_by`);--> statement-breakpoint
CREATE INDEX `helper_by_user` ON `album_helper` (`user_id`);--> statement-breakpoint
CREATE INDEX `creator_request_by_user` ON `creator_request` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `creator_request_by_status` ON `creator_request` (`status`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `one_open_creator_request` ON `creator_request` (`user_id`) WHERE status = 'open';--> statement-breakpoint
CREATE INDEX `photo_by_uploader` ON `photo` (`uploaded_by`);