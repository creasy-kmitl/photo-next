CREATE TABLE `favorite` (
	`user_id` text NOT NULL,
	`photo_id` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `favorite_pk` PRIMARY KEY(`user_id`, `photo_id`),
	CONSTRAINT `fk_favorite_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_favorite_photo_id_photo_id_fk` FOREIGN KEY (`photo_id`) REFERENCES `photo`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `favorite_by_photo` ON `favorite` (`photo_id`);