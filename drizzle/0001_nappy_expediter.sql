CREATE TABLE `analysis_history` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`inputType` enum('message','url','qr') NOT NULL,
	`content` text NOT NULL,
	`preview` varchar(240) NOT NULL,
	`riskScore` int NOT NULL,
	`riskLevel` enum('LOW','MEDIUM','HIGH','CRITICAL') NOT NULL,
	`category` varchar(160) NOT NULL,
	`confidence` int NOT NULL,
	`signalsJson` text NOT NULL,
	`entitiesJson` text NOT NULL,
	`explanation` text NOT NULL,
	`recommendedAction` text NOT NULL,
	`analysisMethod` enum('RULE_ENGINE','AI_PLUS_RULES') NOT NULL DEFAULT 'RULE_ENGINE',
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `analysis_history_id` PRIMARY KEY(`id`)
);
