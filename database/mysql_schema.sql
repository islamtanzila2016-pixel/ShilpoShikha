CREATE DATABASE IF NOT EXISTS shilposhikha CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE shilposhikha;

CREATE TABLE IF NOT EXISTS crafts (
  id VARCHAR(40) PRIMARY KEY,
  name_bn VARCHAR(100) NOT NULL,
  icon VARCHAR(40) NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS learners (
  id VARCHAR(80) PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS assessors (
  id VARCHAR(80) PRIMARY KEY,
  display_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS courses (
  id VARCHAR(80) PRIMARY KEY,
  craft_id VARCHAR(40) NOT NULL,
  level_id VARCHAR(20) NOT NULL,
  title_bn VARCHAR(180) NOT NULL,
  UNIQUE KEY uq_course_craft_level (craft_id, level_id),
  CONSTRAINT fk_course_craft FOREIGN KEY (craft_id) REFERENCES crafts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS lessons (
  id VARCHAR(100) PRIMARY KEY,
  course_id VARCHAR(80) NOT NULL,
  lesson_index TINYINT UNSIGNED NOT NULL,
  title_bn VARCHAR(180) NOT NULL,
  detail_bn VARCHAR(240) NOT NULL DEFAULT '',
  content_bn MEDIUMTEXT NOT NULL,
  duration_minutes SMALLINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_lesson_course_order (course_id, lesson_index),
  CONSTRAINT fk_lesson_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS quiz_questions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  course_id VARCHAR(80) NOT NULL,
  lesson_index TINYINT UNSIGNED NOT NULL,
  question_bn TEXT NOT NULL,
  options_json JSON NOT NULL,
  correct_option TINYINT UNSIGNED NOT NULL,
  explanation_bn TEXT NOT NULL,
  sort_order TINYINT UNSIGNED NOT NULL,
  UNIQUE KEY uq_question_order (course_id, lesson_index, sort_order),
  CONSTRAINT fk_question_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS lesson_progress (
  learner_id VARCHAR(80) NOT NULL,
  craft_id VARCHAR(40) NOT NULL,
  level_id VARCHAR(20) NOT NULL,
  lesson_index TINYINT UNSIGNED NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  passed BOOLEAN NOT NULL DEFAULT FALSE,
  latest_score TINYINT UNSIGNED NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (learner_id, craft_id, level_id, lesson_index),
  CONSTRAINT fk_progress_learner FOREIGN KEY (learner_id) REFERENCES learners(id),
  CONSTRAINT fk_progress_craft FOREIGN KEY (craft_id) REFERENCES crafts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS quiz_attempts (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  learner_id VARCHAR(80) NOT NULL,
  craft_id VARCHAR(40) NOT NULL,
  level_id VARCHAR(20) NOT NULL,
  lesson_index TINYINT UNSIGNED NOT NULL,
  answers_json JSON NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  passed BOOLEAN NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_attempt_learner (learner_id, craft_id, level_id),
  CONSTRAINT fk_attempt_learner FOREIGN KEY (learner_id) REFERENCES learners(id),
  CONSTRAINT fk_attempt_craft FOREIGN KEY (craft_id) REFERENCES crafts(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS project_submissions (
  id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  learner_id VARCHAR(80) NOT NULL,
  craft_id VARCHAR(40) NOT NULL,
  level_id VARCHAR(20) NOT NULL,
  photo_filename VARCHAR(100) NOT NULL,
  note VARCHAR(400) NOT NULL DEFAULT '',
  status ENUM('pending', 'approved', 'revision') NOT NULL DEFAULT 'pending',
  reviewer_id VARCHAR(80) NULL,
  reviewer_note VARCHAR(400) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TIMESTAMP NULL,
  KEY idx_submission_learner (learner_id, craft_id, created_at),
  KEY idx_submission_status (status, created_at),
  CONSTRAINT fk_submission_learner FOREIGN KEY (learner_id) REFERENCES learners(id),
  CONSTRAINT fk_submission_craft FOREIGN KEY (craft_id) REFERENCES crafts(id),
  CONSTRAINT fk_submission_reviewer FOREIGN KEY (reviewer_id) REFERENCES assessors(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO learners (id, display_name) VALUES ('learner-rupa-akter', 'রূপা আক্তার')
ON DUPLICATE KEY UPDATE display_name = VALUES(display_name);
INSERT INTO assessors (id, display_name) VALUES ('craft-assessor', 'শিল্প প্রশিক্ষক')
ON DUPLICATE KEY UPDATE display_name = VALUES(display_name);

INSERT INTO crafts (id, name_bn, icon, sort_order) VALUES
  ('nakshi-kantha', 'নকশিকাঁথা', 'Flower2', 1),
  ('pottery', 'মৃৎশিল্প', 'CircleHelp', 2),
  ('bamboo-cane', 'বাঁশ ও বেত', 'Sprout', 3),
  ('jamdani', 'জামদানি', 'Grid2X2', 4),
  ('jute', 'পাটশিল্প', 'Leaf', 5),
  ('shital-pati', 'শীতলপাটি', 'Waves', 6),
  ('wood-carving', 'কাঠখোদাই', 'Hammer', 7)
ON DUPLICATE KEY UPDATE name_bn = VALUES(name_bn), icon = VALUES(icon), sort_order = VALUES(sort_order);

INSERT INTO courses (id, craft_id, level_id, title_bn)
SELECT CONCAT(c.id, '-', levels.level_id), c.id, levels.level_id, CONCAT(c.name_bn, ': ', levels.level_name, ' স্তর')
FROM crafts c
CROSS JOIN (
  SELECT 'beginner' AS level_id, 'শুরু' AS level_name
  UNION ALL SELECT 'intermediate', 'মাঝারি'
  UNION ALL SELECT 'advanced', 'উন্নত'
) levels
ON DUPLICATE KEY UPDATE title_bn = VALUES(title_bn);

INSERT INTO lessons (id, course_id, lesson_index, title_bn, detail_bn, content_bn, duration_minutes)
SELECT CONCAT(c.id, '-', levels.level_id, '-', lesson.lesson_index + 1),
       CONCAT(c.id, '-', levels.level_id), lesson.lesson_index, lesson.title_bn,
       CONCAT(c.name_bn, ' শেখার ধাপ ', lesson.lesson_index + 1),
       CONCAT(c.name_bn, ' কোর্সের বাংলা পাঠ। উপকরণ গুছিয়ে নিরাপদে ধাপে ধাপে অনুশীলন করুন।'), lesson.duration_minutes
FROM crafts c
CROSS JOIN (
  SELECT 'beginner' AS level_id UNION ALL SELECT 'intermediate' UNION ALL SELECT 'advanced'
) levels
CROSS JOIN (
  SELECT 0 AS lesson_index, 'পরিচয় ও উপকরণ' AS title_bn, 8 AS duration_minutes
  UNION ALL SELECT 1, 'প্রাথমিক কৌশল', 12
  UNION ALL SELECT 2, 'নিজের প্রথম কাজ', 18
) lesson
ON DUPLICATE KEY UPDATE title_bn = VALUES(title_bn), detail_bn = VALUES(detail_bn), content_bn = VALUES(content_bn), duration_minutes = VALUES(duration_minutes);

INSERT INTO quiz_questions (course_id, lesson_index, question_bn, options_json, correct_option, explanation_bn, sort_order)
SELECT c.id, l.lesson_index,
       CASE q.sort_order
         WHEN 0 THEN 'কাজ শুরুর আগে সবচেয়ে ভালো প্রস্তুতি কোনটি?'
         WHEN 1 THEN 'নকশা কাপড়ে বা উপকরণে তোলার আগে কী করা উচিত?'
         WHEN 2 THEN 'সমান বুনন বা সেলাইয়ের জন্য কোন অভ্যাসটি কাজে দেয়?'
         ELSE 'কাজ শেষে উপকরণ কীভাবে রাখা ভালো?'
       END,
       CASE q.sort_order
         WHEN 0 THEN JSON_ARRAY('উপকরণ গুছিয়ে ও কাজের জায়গা স্থির করা', 'সব উপকরণ একসঙ্গে ভিজিয়ে রাখা', 'নকশা না দেখেই শুরু করা', 'শেষের ধাপ আগে করা')
         WHEN 1 THEN JSON_ARRAY('সব রেখা মুছে ফেলা', 'একটি ছোট নমুনায় পরীক্ষা করা', 'উপকরণের অর্ধেক কেটে ফেলা', 'রং শুকানোর অপেক্ষা না করা')
         WHEN 2 THEN JSON_ARRAY('যত জোরে সম্ভব টানা', 'শুধু শেষে মাপ নেওয়া', 'প্রতিটি ধাপে টান ও দূরত্ব মিলিয়ে দেখা', 'প্রতি ধাপে উপকরণ বদলানো')
         ELSE JSON_ARRAY('খোলা ভেজা জায়গায়', 'ধারালো জিনিস মিশিয়ে', 'রোদে সারারাত ফেলে', 'পরিষ্কার, শুকনো জায়গায় গুছিয়ে')
       END,
       q.sort_order,
       CASE q.sort_order
         WHEN 0 THEN 'গোছানো কাজের জায়গায় নিরাপদে ও মনোযোগ দিয়ে কাজ করা যায়।'
         WHEN 1 THEN 'ছোট নমুনায় পরীক্ষা করলে উপকরণ ও কৌশল সম্পর্কে ধারণা পাওয়া যায়।'
         WHEN 2 THEN 'প্রতিটি ধাপে টান ও দূরত্ব মিলিয়ে রাখলে কাজ সমান হয়।'
         ELSE 'পরিষ্কার ও শুকনোভাবে রাখলে উপকরণ দীর্ঘদিন ভালো থাকে।'
       END,
       q.sort_order
FROM courses c
JOIN lessons l ON l.course_id = c.id
CROSS JOIN (SELECT 0 AS sort_order UNION ALL SELECT 1 UNION ALL SELECT 2 UNION ALL SELECT 3) q
ON DUPLICATE KEY UPDATE question_bn = VALUES(question_bn), options_json = VALUES(options_json), correct_option = VALUES(correct_option), explanation_bn = VALUES(explanation_bn);