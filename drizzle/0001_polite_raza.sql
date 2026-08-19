CREATE TABLE `cases` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`title` varchar(180) NOT NULL,
	`status` enum('active','monitoring','closed') NOT NULL DEFAULT 'active',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `cases_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `claimEvidence` (
	`id` int AUTO_INCREMENT NOT NULL,
	`claimId` int NOT NULL,
	`evidenceId` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `claimEvidence_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `claims` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int NOT NULL,
	`laneId` int,
	`body` text NOT NULL,
	`classification` enum('fact','provider_confirmed','victim_observation','hypothesis') NOT NULL,
	`severity` enum('routine','material','serious') NOT NULL DEFAULT 'routine',
	`status` enum('draft','supported','needs_evidence','conflict') NOT NULL DEFAULT 'draft',
	`conflictNote` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `claims_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `deadlines` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int NOT NULL,
	`laneId` int,
	`title` varchar(255) NOT NULL,
	`dueAt` timestamp NOT NULL,
	`type` enum('follow_up','escalation','filing','review') NOT NULL DEFAULT 'follow_up',
	`status` enum('open','done','dismissed') NOT NULL DEFAULT 'open',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `deadlines_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `evidence` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int NOT NULL,
	`userId` int NOT NULL,
	`evidenceCode` varchar(20) NOT NULL,
	`fileName` varchar(255) NOT NULL,
	`storageKey` varchar(512) NOT NULL,
	`storageUrl` varchar(700) NOT NULL,
	`sha256` varchar(64) NOT NULL,
	`source` varchar(160) NOT NULL,
	`capturedAt` timestamp,
	`description` text NOT NULL,
	`classification` enum('fact','provider_confirmed','victim_observation','hypothesis') NOT NULL,
	`accessRestriction` enum('standard','restricted','private') NOT NULL DEFAULT 'standard',
	`mimeType` varchar(120) NOT NULL,
	`sizeBytes` int NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `evidence_id` PRIMARY KEY(`id`),
	CONSTRAINT `evidence_code_idx` UNIQUE(`evidenceCode`)
);
--> statement-breakpoint
CREATE TABLE `lanes` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int NOT NULL,
	`laneKey` enum('account_safety','criminal_investigation','government_identity','financial_remediation','non_action_governance') NOT NULL,
	`label` varchar(120) NOT NULL,
	`owner` varchar(255) NOT NULL,
	`status` enum('not_started','collecting','ready','submitted','monitoring','resolved') NOT NULL DEFAULT 'not_started',
	`evidenceThreshold` int NOT NULL DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lanes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `packets` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int NOT NULL,
	`laneId` int NOT NULL,
	`recipient` varchar(240) NOT NULL,
	`status` enum('draft','blocked','ready_for_review','approved','exported') NOT NULL DEFAULT 'draft',
	`version` int NOT NULL DEFAULT 1,
	`brief` text NOT NULL,
	`redactionAcknowledged` boolean NOT NULL DEFAULT false,
	`explicitSafetyOverride` boolean NOT NULL DEFAULT false,
	`blockedReason` text,
	`approvedAt` timestamp,
	`approvedByUserId` int,
	`approvedVersion` int,
	`exportedAt` timestamp,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `packets_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `receipts` (
	`id` int AUTO_INCREMENT NOT NULL,
	`caseId` int NOT NULL,
	`laneId` int,
	`authority` varchar(255) NOT NULL,
	`referenceNumber` varchar(160) NOT NULL,
	`submittedAt` timestamp NOT NULL,
	`responseDueAt` timestamp,
	`status` enum('submitted','assigned','pending','closed','no_response') NOT NULL DEFAULT 'submitted',
	`notes` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `receipts_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `safetyFindings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`packetId` int NOT NULL,
	`findingType` varchar(60) NOT NULL,
	`snippet` varchar(255) NOT NULL,
	`severity` enum('blocking') NOT NULL DEFAULT 'blocking',
	`status` enum('open','overridden') NOT NULL DEFAULT 'open',
	`overrideAt` timestamp,
	`overrideByUserId` int,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `safetyFindings_id` PRIMARY KEY(`id`)
);
