CREATE TABLE `setup_check` (
	`id` integer PRIMARY KEY,
	`message` text NOT NULL
);

--> statement-breakpoint
INSERT INTO `setup_check` (`id`, `message`) VALUES (1, 'อ่านจาก D1 ได้แล้ว');
