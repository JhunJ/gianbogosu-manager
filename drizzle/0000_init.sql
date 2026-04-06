CREATE TABLE IF NOT EXISTS `projects` (
  `id` text PRIMARY KEY NOT NULL,
  `title` text NOT NULL,
  `created_at` integer NOT NULL
);

CREATE TABLE IF NOT EXISTS `templates` (
  `id` text PRIMARY KEY NOT NULL,
  `name` text NOT NULL,
  `schema` text NOT NULL
);

CREATE TABLE IF NOT EXISTS `documents` (
  `id` text PRIMARY KEY NOT NULL,
  `project_id` text NOT NULL REFERENCES `projects`(`id`) ON DELETE CASCADE,
  `template_id` text REFERENCES `templates`(`id`),
  `title` text NOT NULL,
  `order` integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS `blocks` (
  `id` text PRIMARY KEY NOT NULL,
  `document_id` text NOT NULL REFERENCES `documents`(`id`) ON DELETE CASCADE,
  `type` text NOT NULL,
  `content` text NOT NULL,
  `order` integer DEFAULT 0 NOT NULL
);

CREATE TABLE IF NOT EXISTS `comments` (
  `id` text PRIMARY KEY NOT NULL,
  `document_id` text NOT NULL REFERENCES `documents`(`id`) ON DELETE CASCADE,
  `block_id` text REFERENCES `blocks`(`id`) ON DELETE CASCADE,
  `author` text NOT NULL,
  `body` text NOT NULL,
  `created_at` integer NOT NULL
);

CREATE TABLE IF NOT EXISTS `versions` (
  `id` text PRIMARY KEY NOT NULL,
  `document_id` text NOT NULL REFERENCES `documents`(`id`) ON DELETE CASCADE,
  `snapshot` text NOT NULL,
  `memo` text,
  `created_at` integer NOT NULL
);
