CREATE TABLE `face_search_count` (
	`user_id` text PRIMARY KEY,
	`since` integer NOT NULL,
	`count` integer NOT NULL,
	CONSTRAINT `fk_face_search_count_user_id_user_id_fk` FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
ALTER TABLE `album` ADD `face_search` integer DEFAULT false NOT NULL;--> statement-breakpoint
-- Two albums that this site already has. Their faces were found before this was deployed.
UPDATE `album` SET `face_search` = true WHERE `slug` IN ('back-to-school', 'unite8') AND `visibility` != 'hide';
