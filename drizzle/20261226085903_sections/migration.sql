CREATE TABLE `photo_section` (
	`album_id` text NOT NULL,
	`section_id` text NOT NULL,
	`photo_id` text NOT NULL,
	CONSTRAINT `photo_section_pk` PRIMARY KEY(`section_id`, `photo_id`),
	CONSTRAINT `fk_photo_section_section_id_album_id_section_id_album_id_fk` FOREIGN KEY (`section_id`,`album_id`) REFERENCES `section`(`id`,`album_id`) ON DELETE CASCADE,
	CONSTRAINT `fk_photo_section_album_id_photo_id_album_photo_album_id_photo_id_fk` FOREIGN KEY (`album_id`,`photo_id`) REFERENCES `album_photo`(`album_id`,`photo_id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `section` (
	`id` text PRIMARY KEY,
	`album_id` text NOT NULL,
	`name` text NOT NULL,
	`name_en` text,
	`slug` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_section_album_id_album_id_fk` FOREIGN KEY (`album_id`) REFERENCES `album`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `user` ADD `username` text;--> statement-breakpoint
ALTER TABLE `user` ADD `show_credit` integer DEFAULT true NOT NULL;--> statement-breakpoint
CREATE INDEX `section_by_photo` ON `photo_section` (`album_id`,`photo_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `section_slug` ON `section` (`album_id`,`slug`);--> statement-breakpoint
CREATE UNIQUE INDEX `section_in_album` ON `section` (`id`,`album_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `one_username` ON `user` (`username`);