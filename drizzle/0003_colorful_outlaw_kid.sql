ALTER TABLE `evidence` ADD `isEncrypted` boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE `evidence` ADD `isEncrypted` boolean NOT NULL DEFAULT false;--> statement-breakpoint
ALTER TABLE `evidence` ADD `encryptionVersion` varchar(48);--> statement-breakpoint
ALTER TABLE `evidence` ADD `encryptionSalt` varchar(128);--> statement-breakpoint
ALTER TABLE `evidence` ADD `encryptionIv` varchar(64);--> statement-breakpoint
ALTER TABLE `evidence` ADD `plaintextSha256` varchar(64);--> statement-breakpoint
ALTER TABLE `evidence` ADD `kdfIterations` int;--> statement-breakpoint
ALTER TABLE `receipts` ADD `slaTemplate` varchar(80);--> statement-breakpoint
ALTER TABLE `receipts` ADD `slaDays` int;--> statement-breakpoint
ALTER TABLE `receipts` ADD `slaSource` varchar(500);
