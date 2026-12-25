CREATE TABLE `album` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`slug` text NOT NULL UNIQUE,
	`description` text,
	`visibility` text DEFAULT 'hide' NOT NULL,
	`event_date` text,
	`category_id` text,
	`thumbnail_file_id` text,
	`logo_file_id` text UNIQUE,
	`storage_connection_id` text NOT NULL,
	`storage_folder_ref` text,
	`created_by` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_album_category_id_category_id_fk` FOREIGN KEY (`category_id`) REFERENCES `category`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_album_thumbnail_file_id_file_id_fk` FOREIGN KEY (`thumbnail_file_id`) REFERENCES `file`(`id`) ON DELETE SET NULL,
	CONSTRAINT `fk_album_logo_file_id_file_id_fk` FOREIGN KEY (`logo_file_id`) REFERENCES `file`(`id`),
	CONSTRAINT `fk_album_storage_connection_id_storage_connection_id_fk` FOREIGN KEY (`storage_connection_id`) REFERENCES `storage_connection`(`id`),
	CONSTRAINT `fk_album_created_by_user_id_fk` FOREIGN KEY (`created_by`) REFERENCES `user`(`id`)
);
--> statement-breakpoint
CREATE TABLE `album_photo` (
	`album_id` text NOT NULL,
	`photo_id` text NOT NULL,
	`checksum` text NOT NULL,
	`taken_at` integer NOT NULL,
	`added_by` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `album_photo_pk` PRIMARY KEY(`album_id`, `photo_id`),
	CONSTRAINT `fk_album_photo_album_id_album_id_fk` FOREIGN KEY (`album_id`) REFERENCES `album`(`id`),
	CONSTRAINT `fk_album_photo_photo_id_photo_id_fk` FOREIGN KEY (`photo_id`) REFERENCES `photo`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_album_photo_added_by_user_id_fk` FOREIGN KEY (`added_by`) REFERENCES `user`(`id`)
);
--> statement-breakpoint
CREATE TABLE `album_tag` (
	`album_id` text NOT NULL,
	`tag_id` text NOT NULL,
	CONSTRAINT `album_tag_pk` PRIMARY KEY(`album_id`, `tag_id`),
	CONSTRAINT `fk_album_tag_album_id_album_id_fk` FOREIGN KEY (`album_id`) REFERENCES `album`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_album_tag_tag_id_tag_id_fk` FOREIGN KEY (`tag_id`) REFERENCES `tag`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `category` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`slug` text NOT NULL UNIQUE,
	`position` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE `file` (
	`id` text PRIMARY KEY,
	`key` text NOT NULL UNIQUE,
	`url` text NOT NULL,
	`kind` text NOT NULL,
	`mime_type` text NOT NULL,
	`size` integer NOT NULL,
	`width` integer,
	`height` integer,
	`uploaded_by` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_file_uploaded_by_user_id_fk` FOREIGN KEY (`uploaded_by`) REFERENCES `user`(`id`)
);
--> statement-breakpoint
CREATE TABLE `photo` (
	`id` text PRIMARY KEY,
	`storage_connection_id` text NOT NULL,
	`uploaded_by` text NOT NULL,
	`status` text DEFAULT 'uploading' NOT NULL,
	`storage_ref` text,
	`thumb_file_id` text UNIQUE,
	`preview_file_id` text UNIQUE,
	`file_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size` integer NOT NULL,
	`checksum` text NOT NULL,
	`width` integer,
	`height` integer,
	`taken_at` integer NOT NULL,
	`exif` text,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_photo_storage_connection_id_storage_connection_id_fk` FOREIGN KEY (`storage_connection_id`) REFERENCES `storage_connection`(`id`),
	CONSTRAINT `fk_photo_uploaded_by_user_id_fk` FOREIGN KEY (`uploaded_by`) REFERENCES `user`(`id`),
	CONSTRAINT `fk_photo_thumb_file_id_file_id_fk` FOREIGN KEY (`thumb_file_id`) REFERENCES `file`(`id`),
	CONSTRAINT `fk_photo_preview_file_id_file_id_fk` FOREIGN KEY (`preview_file_id`) REFERENCES `file`(`id`)
);
--> statement-breakpoint
CREATE TABLE `storage_connection` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`provider` text NOT NULL,
	`account_id` text NOT NULL,
	`account_name` text,
	`credentials` text,
	`status` text DEFAULT 'active' NOT NULL,
	`refresh_lock_until` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_storage_connection_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`)
);
--> statement-breakpoint
CREATE TABLE `tag` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL,
	`slug` text NOT NULL UNIQUE
);
--> statement-breakpoint
CREATE INDEX `album_list` ON `album` (`visibility`,`event_date`);--> statement-breakpoint
CREATE INDEX `album_by_category` ON `album` (`category_id`);--> statement-breakpoint
CREATE INDEX `album_by_thumbnail` ON `album` (`thumbnail_file_id`);--> statement-breakpoint
CREATE INDEX `album_by_storage` ON `album` (`storage_connection_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `album_no_dup` ON `album_photo` (`album_id`,`checksum`);--> statement-breakpoint
CREATE INDEX `album_photo_order` ON `album_photo` (`album_id`,`taken_at`,`photo_id`);--> statement-breakpoint
CREATE INDEX `album_by_photo` ON `album_photo` (`photo_id`);--> statement-breakpoint
CREATE INDEX `album_by_tag` ON `album_tag` (`tag_id`);--> statement-breakpoint
CREATE INDEX `photo_by_storage` ON `photo` (`storage_connection_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `one_connection` ON `storage_connection` (`user_id`,`provider`,`account_id`);--> statement-breakpoint
DROP TABLE `setup_check`;