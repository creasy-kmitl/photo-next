CREATE TABLE `earlier_slug` (
	`slug` text PRIMARY KEY,
	`album_id` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT `fk_earlier_slug_album_id_album_id_fk` FOREIGN KEY (`album_id`) REFERENCES `album`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE INDEX `earlier_slug_by_album` ON `earlier_slug` (`album_id`);