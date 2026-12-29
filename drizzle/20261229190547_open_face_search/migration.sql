-- The other albums that this site already has. Their faces were found before this was deployed.
UPDATE `album` SET `face_search` = true WHERE `slug` IN ('asa-14', 'tobeit-70', 'it-open-house-2026') AND `visibility` != 'hide';
