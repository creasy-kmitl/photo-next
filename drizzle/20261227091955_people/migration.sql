CREATE TABLE `appeal` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`message` text NOT NULL,
	`status` text DEFAULT 'open' NOT NULL,
	`reviewed_by` text,
	`review_note` text,
	`reviewed_at` integer,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_appeal_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_appeal_reviewed_by_user_id_fk` FOREIGN KEY (`reviewed_by`) REFERENCES `user`(`id`)
);
--> statement-breakpoint
CREATE TABLE `role_change` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`from_role` text NOT NULL,
	`to_role` text NOT NULL,
	`changed_by` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_role_change_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_role_change_changed_by_user_id_fk` FOREIGN KEY (`changed_by`) REFERENCES `user`(`id`)
);
--> statement-breakpoint
CREATE TABLE `suspension` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`reason` text NOT NULL,
	`suspended_by` text NOT NULL,
	`lifted_by` text,
	`lifted_at` integer,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_suspension_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_suspension_suspended_by_user_id_fk` FOREIGN KEY (`suspended_by`) REFERENCES `user`(`id`),
	CONSTRAINT `fk_suspension_lifted_by_user_id_fk` FOREIGN KEY (`lifted_by`) REFERENCES `user`(`id`)
);
--> statement-breakpoint
ALTER TABLE `user` ADD `deleted_at` integer;--> statement-breakpoint
CREATE INDEX `appeal_by_user` ON `appeal` (`user_id`,`created_at`);--> statement-breakpoint
CREATE UNIQUE INDEX `one_open_appeal` ON `appeal` (`user_id`) WHERE status = 'open';--> statement-breakpoint
CREATE INDEX `role_change_by_user` ON `role_change` (`user_id`,`created_at`);--> statement-breakpoint
CREATE INDEX `suspension_by_user` ON `suspension` (`user_id`,`created_at`);