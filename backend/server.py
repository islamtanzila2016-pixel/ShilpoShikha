import base64
import hmac
import json
import os
import re
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from uuid import uuid4

import mysql.connector
from dotenv import load_dotenv


ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT.parent / ".env")
DATABASE_NAME = os.getenv("SHILPO_DB_NAME", "shilposhikha")
DATABASE_HOST = os.getenv("SHILPO_DB_HOST", "127.0.0.1")
DATABASE_PORT = int(os.getenv("SHILPO_DB_PORT", "3306"))
DATABASE_USER = os.getenv("SHILPO_DB_USER", "root")
DATABASE_PASSWORD = os.getenv("SHILPO_DB_PASSWORD", "")
AUTH_JWT_SECRET = os.getenv("SHILPO_AUTH_JWT_SECRET", "")
AUTH_JWT_ISSUER = os.getenv("SHILPO_AUTH_JWT_ISSUER", "")
AUTH_JWT_AUDIENCE = os.getenv("SHILPO_AUTH_JWT_AUDIENCE", "")
AI_API_URL = os.getenv("AI_API_URL", "")
AI_API_KEY = os.getenv("AI_API_KEY", "")
AI_MODEL = os.getenv("AI_MODEL", "")
AI_TUTOR_URL = os.getenv("AI_TUTOR_URL", "")
AI_TUTOR_TOKEN = os.getenv("AI_TUTOR_TOKEN", "")
UPLOADS = ROOT / "uploads"
HOST = os.getenv("SHILPO_HOST", "127.0.0.1")
PORT = int(os.getenv("SHILPO_PORT", "8000"))
LEARNER_ID = "learner-rupa-akter"
LEARNER_NAME = "রূপা আক্তার"
ASSESSOR_ID = "craft-assessor"
ASSESSOR_NAME = "শিল্প প্রশিক্ষক"
QUIZ_QUESTIONS = [
    {
        "question": "কাজ শুরুর আগে সবচেয়ে ভালো প্রস্তুতি কোনটি?",
        "options": ["উপকরণ গুছিয়ে ও কাজের জায়গা স্থির করা", "সব উপকরণ একসঙ্গে ভিজিয়ে রাখা", "নকশা না দেখেই শুরু করা", "শেষের ধাপ আগে করা"],
        "answer": 0,
        "explanation": "গোছানো কাজের জায়গায় নিরাপদে ও মনোযোগ দিয়ে কাজ করা যায়।",
    },
    {
        "question": "নকশা কাপড়ে বা উপকরণে তোলার আগে কী করা উচিত?",
        "options": ["সব রেখা মুছে ফেলা", "একটি ছোট নমুনায় পরীক্ষা করা", "উপকরণের অর্ধেক কেটে ফেলা", "রং শুকানোর অপেক্ষা না করা"],
        "answer": 1,
        "explanation": "ছোট নমুনায় পরীক্ষা করলে উপকরণ ও কৌশল সম্পর্কে ধারণা পাওয়া যায়।",
    },
    {
        "question": "সমান বুনন বা সেলাইয়ের জন্য কোন অভ্যাসটি কাজে দেয়?",
        "options": ["যত জোরে সম্ভব টানা", "শুধু শেষে মাপ নেওয়া", "প্রতিটি ধাপে টান ও দূরত্ব মিলিয়ে দেখা", "প্রতি ধাপে উপকরণ বদলানো"],
        "answer": 2,
        "explanation": "প্রতিটি ধাপে টান ও দূরত্ব মিলিয়ে রাখলে কাজ সমান হয়।",
    },
    {
        "question": "কাজ শেষে উপকরণ কীভাবে রাখা ভালো?",
        "options": ["খোলা ভেজা জায়গায়", "ধারালো জিনিস মিশিয়ে", "রোদে সারারাত ফেলে", "পরিষ্কার, শুকনো জায়গায় গুছিয়ে"],
        "answer": 3,
        "explanation": "পরিষ্কার ও শুকনোভাবে রাখলে উপকরণ দীর্ঘদিন ভালো থাকে।",
    },
]
LEVELS = [
    {"id": "beginner", "name": "শুরু", "passScore": 70},
    {"id": "intermediate", "name": "মাঝারি", "passScore": 70},
    {"id": "advanced", "name": "উন্নত", "passScore": 70},
]
CRAFTS = [
    {"id": "nakshi-kantha", "name": "নকশিকাঁথা", "icon": "Flower2"},
    {"id": "pottery", "name": "মৃৎশিল্প", "icon": "CircleHelp"},
    {"id": "bamboo-cane", "name": "বাঁশ ও বেত", "icon": "Sprout"},
    {"id": "jamdani", "name": "জামদানি", "icon": "Grid2X2"},
    {"id": "jute", "name": "পাটশিল্প", "icon": "Leaf"},
    {"id": "shital-pati", "name": "শীতলপাটি", "icon": "Waves"},
    {"id": "wood-carving", "name": "কাঠখোদাই", "icon": "Hammer"},
]
LESSON_TITLES = ["পরিচয় ও উপকরণ", "প্রাথমিক কৌশল", "নিজের প্রথম কাজ"]
LESSON_CATALOG = {
    "nakshi-kantha": [
        {"title": "নকশিকাঁথার গল্প ও পরিচয়", "detail": "ঐতিহ্য, উপকরণ ও নকশার ভাষা", "duration": 8, "body": "নকশিকাঁথা বাংলার ঘরে ঘরে গল্প বোনার এক অনন্য শিল্প। পুরোনো কাপড়ের স্তর জুড়ে রঙিন সুতোয় জীবনের ছোট ছোট ছবি ফুটে ওঠে। কাজের আগে কাপড় পরিষ্কার করে সমান জায়গায় বিছিয়ে নিন।"},
        {"title": "সুতো, কাপড় আর ফোঁড়ের প্রস্তুতি", "detail": "সুঁই ধরা থেকে রানিং স্টিচ", "duration": 12, "body": "সুতি কাপড়, সূচ আর পছন্দের রঙের সুতো হাতের কাছে রাখুন। কাপড়ের দুই স্তর আলতো করে সেলাই দিয়ে আটকে নিন। রানিং স্টিচে প্রতিটি ফোঁড় সমান রাখলে নকশা সুন্দর হয় এবং কাপড় কুঁচকে যায় না।"},
        {"title": "নিজের প্রথম ফুলের নকশা", "detail": "সহজ নকশা আঁকা ও সেলাই", "duration": 15, "body": "কাগজে একটি ছোট ফুল এঁকে কাপড়ে স্থানান্তর করুন। মাঝখান থেকে পাপড়ির দিকে সেলাই এগিয়ে নিন। সুতো টানটান রাখুন, তবে কাপড় যেন ভাঁজ না পড়ে। শেষে পেছনের গিঁট গুছিয়ে কেটে দিন।"},
    ],
    "pottery": [
        {"title": "মাটির কাজের শুরু", "detail": "এঁটেল মাটি চেনা ও প্রস্তুতি", "duration": 8, "body": "মৃৎশিল্পে মাটির গুণাগুণ বুঝে নেওয়াই প্রথম ধাপ। পরিষ্কার এঁটেল মাটি থেকে পাথর ও শুকনো অংশ সরিয়ে নরম করে মেখে নিন। সমান আর্দ্রতা থাকলে মাটি সহজে আকার নেয়।"},
        {"title": "হাতে মাটি গড়ার কৌশল", "detail": "চাপ, ঘূর্ণন ও দেয়াল তোলা", "duration": 12, "body": "কাজের পাটাতন ভিজিয়ে মাটির দলা মাঝখানে বসান। দুই হাতের তালু দিয়ে ধীরে চাপ দিন, তারপর আঙুলের সাহায্যে দেয়াল তুলুন। প্রতিটি ধাপে মাটিকে সমর্থন দিলে পাত্রের আকার ভারসাম্যপূর্ণ হয়।"},
        {"title": "প্রথম মাটির প্রদীপ", "detail": "আকার দেওয়া ও শুকানোর নিয়ম", "duration": 15, "body": "একটি ছোট প্রদীপের জন্য মাটির গোল চাকতি বানিয়ে কিনারা উঁচু করুন। ভেজা হাতে পৃষ্ঠ মসৃণ করুন। সরাসরি রোদে না দিয়ে ছায়ায় শুকালে ফাটল ধরার আশঙ্কা কমে।"},
    ],
    "bamboo-cane": [
        {"title": "বাঁশ ও বেতের পরিচয়", "detail": "উপকরণ বাছাই ও নিরাপত্তা", "duration": 8, "body": "বাঁশ ও বেতের নমনীয়তা আলাদা। কাজের আগে ফাটলমুক্ত, সমান পুরু উপকরণ বাছুন। ধারালো ছুরি ব্যবহারের সময় কাটার দিক শরীর থেকে দূরে রাখুন এবং স্থির পাটাতন ব্যবহার করুন।"},
        {"title": "ফালি তৈরি ও প্রাথমিক বুনন", "detail": "সমান ফালি, সমান টান", "duration": 12, "body": "বাঁশের ফালি সমান চওড়া হলে বুনন সুন্দর হয়। একটি ফালি আড়াআড়ি, পরেরটি লম্বালম্বি রেখে উপর-নিচের ছন্দ বজায় রাখুন। প্রতিটি ধাপে আলতো টান দিন, যাতে ফাঁক সমান থাকে।"},
        {"title": "ছোট ঝুড়ির তলা বোনা", "detail": "কোণা তোলা ও কিনারা গাঁথা", "duration": 15, "body": "চারটি ফালি দিয়ে মাঝখান থেকে বর্গাকার তলা শুরু করুন। তলার মাপ হলে বাইরের ফালিগুলো ধীরে উপরে তুলুন। শেষের কিনারা ভাঁজ করে গেঁথে দিলে ঝুড়ি মজবুত ও পরিপাটি হয়।"},
    ],
    "jamdani": [
        {"title": "জামদানির বুননকথা", "detail": "নকশা, তাঁত ও সুতো", "duration": 8, "body": "জামদানি বুননে নকশা মূল কাপড়ের সঙ্গে হাতে হাতে তৈরি হয়। সূক্ষ্ম সুতি সুতো ও তাঁতের টান বুঝে নেওয়া জরুরি। নকশা ছোট কাগজে এঁকে তাঁতের পাশে রাখলে বুননের ছন্দ ধরে রাখা যায়।"},
        {"title": "তাঁতে সুতো বসানো", "detail": "টান ঠিক রাখা ও বুননের ছন্দ", "duration": 12, "body": "তাঁতের লম্বা সুতো সমান টান দিয়ে বসান। আড়াআড়ি সুতো চালানোর পর কাঠির সাহায্যে বুনন আলতো করে গুছিয়ে নিন। অতিরিক্ত টান কাপড় শক্ত করে, কম টানে ফাঁক দেখা দেয়।"},
        {"title": "জ্যামিতিক মোটিফ বোনা", "detail": "সহজ নকশার পুনরাবৃত্তি", "duration": 15, "body": "ছোট জ্যামিতিক মোটিফ দিয়ে অনুশীলন শুরু করুন। নকশার প্রতিটি ঘর দেখে আলাদা সুতো হাতে বসান। দুই পাশে সমান দূরত্ব রাখলে মোটিফটি কাপড়ে ভারসাম্য পায়।"},
    ],
    "jute": [
        {"title": "সোনালি আঁশের পরিচয়", "detail": "পাট বাছাই ও নরম করা", "duration": 8, "body": "পাটের আঁশ শক্ত ও টেকসই। কাজের আগে শুকনো আঁশ আলাদা করে নিয়ে হালকা ভিজিয়ে নরম করুন। সমান লম্বা আঁশ বেছে নিলে বুনন সহজ হয় এবং পণ্যের প্রান্ত পরিষ্কার থাকে।"},
        {"title": "পাটের সুতো ও গিঁট", "detail": "আঁশ জোড়া ও বুননের প্রস্তুতি", "duration": 12, "body": "দুই আঁশের মাথা সামান্য ওভারল্যাপ করে পাকিয়ে জোড়া দিন। গিঁট খুব বড় না করে সমান রাখুন। বুননের আগে কয়েকটি ছোট নমুনা তৈরি করলে আঁশের টান ও নমনীয়তা বোঝা যায়।"},
        {"title": "পাটের কোস্টার তৈরি", "detail": "গোল বুনন ও শেষের গিঁট", "duration": 15, "body": "পাটের দড়ি কেন্দ্র থেকে গোল করে পাকিয়ে নিন। সমান দূরত্বে সুতো দিয়ে পাকগুলো আটকে দিন। বাইরের প্রান্তে গিঁট আড়াল করে সুতো কেটে দিলে কোস্টারটি ব্যবহার উপযোগী হবে।"},
    ],
    "shital-pati": [
        {"title": "শীতলপাটির ঐতিহ্য", "detail": "মুর্তা, ফালি ও নকশা", "duration": 8, "body": "শীতলপাটি মুর্তা গাছের সরু ফালি দিয়ে বোনা হয়। ভালো ফালি নমনীয়, পরিষ্কার এবং প্রায় সমান চওড়া। বুননের আগে নকশাটি ছোট ছকে সাজিয়ে নিলে কাজের পরিকল্পনা সহজ হয়।"},
        {"title": "ফালি জোড়া ও বুনন", "detail": "উপর-নিচের ছন্দ", "duration": 12, "body": "একটি ফালি স্থির রেখে অন্যটি উপর-নিচ করে চালান। পরের সারিতে ছন্দ উল্টে দিলে ঘন বুনন তৈরি হয়। ফালির মাথা জোড়া দেওয়ার জায়গা একসঙ্গে না রেখে ছড়িয়ে দিন।"},
        {"title": "ছোট আসন বোনা", "detail": "প্রান্ত সমান ও মজবুত করা", "duration": 15, "body": "আসনের জন্য ছোট বর্গাকার বুনন শুরু করুন। প্রতিটি সারির পরে প্রান্ত গুছিয়ে নিন। শেষে বাড়তি ফালি ভেতরের দিকে ভাঁজ করে আটকে দিলে আসনটি সহজে খুলে যাবে না।"},
    ],
    "wood-carving": [
        {"title": "কাঠখোদাইয়ের প্রথম পাঠ", "detail": "কাঠ বাছাই ও হাতিয়ারের পরিচয়", "duration": 8, "body": "খোদাইয়ের জন্য নরম, শুকনো ও গিঁট কম এমন কাঠ বেছে নিন। ছেনির ধার পরীক্ষা করে কাজের পাটাতন স্থির করুন। খোদাইয়ের রেখা আগে পেন্সিলে আঁকলে কাঠের অপ্রয়োজনীয় অংশ কাটা কমে।"},
        {"title": "নিরাপদে রেখা খোদাই", "detail": "ছেনির দিক ও চাপের নিয়ন্ত্রণ", "duration": 12, "body": "কাঠের আঁশের দিক বুঝে অল্প অল্প করে কাটুন। ছেনির হাতল শক্ত করে ধরে চাপ শরীর থেকে দূরে দিন। গভীর কাটার আগে হালকা দাগ টানলে রেখা নিয়ন্ত্রণে থাকে।"},
        {"title": "পাতার নকশা ফুটিয়ে তোলা", "detail": "স্তর, ছায়া ও মসৃণ প্রান্ত", "duration": 15, "body": "পাতার মাঝের শিরা আগে চিহ্নিত করুন। পাশের অংশ অল্প করে নামিয়ে মাঝের শিরাকে উঁচু রাখুন। শেষে সূক্ষ্ম ঘষামাজা করলে নকশার প্রান্ত মসৃণ হয়।"},
    ],
}
IMAGE_TYPES = {"image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp"}


class DatabaseSession:
    def __init__(self, connection):
        self.connection = connection

    def execute(self, query, params=()):
        cursor = self.connection.cursor(dictionary=True)
        cursor.execute(query, params)
        return cursor

    def __enter__(self):
        return self

    def __exit__(self, exception_type, exception, traceback):
        try:
            if exception_type:
                self.connection.rollback()
            else:
                self.connection.commit()
        finally:
            self.connection.close()


def connect(include_database=True):
    connection = mysql.connector.connect(
        host=DATABASE_HOST,
        port=DATABASE_PORT,
        user=DATABASE_USER,
        password=DATABASE_PASSWORD,
        database=DATABASE_NAME if include_database else None,
        charset="utf8mb4",
        use_unicode=True,
    )
    return DatabaseSession(connection)


def initialize_database():
    UPLOADS.mkdir(parents=True, exist_ok=True)
    if not re.fullmatch(r"[A-Za-z0-9_]+", DATABASE_NAME):
        raise ValueError("SHILPO_DB_NAME may contain only letters, numbers, and underscores")
    with connect(include_database=False) as connection:
        connection.execute(f"CREATE DATABASE IF NOT EXISTS `{DATABASE_NAME}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")
    with connect() as connection:
        statements = [
            "CREATE TABLE IF NOT EXISTS crafts (id VARCHAR(40) PRIMARY KEY, name_bn VARCHAR(100) NOT NULL, icon VARCHAR(40) NOT NULL, sort_order TINYINT UNSIGNED NOT NULL UNIQUE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS learners (id VARCHAR(80) PRIMARY KEY, display_name VARCHAR(120) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS assessors (id VARCHAR(80) PRIMARY KEY, display_name VARCHAR(120) NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS courses (id VARCHAR(80) PRIMARY KEY, craft_id VARCHAR(40) NOT NULL, level_id VARCHAR(20) NOT NULL, title_bn VARCHAR(180) NOT NULL, UNIQUE KEY uq_course_craft_level (craft_id, level_id), CONSTRAINT fk_course_craft FOREIGN KEY (craft_id) REFERENCES crafts(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS lessons (id VARCHAR(100) PRIMARY KEY, course_id VARCHAR(80) NOT NULL, lesson_index TINYINT UNSIGNED NOT NULL, title_bn VARCHAR(180) NOT NULL, detail_bn VARCHAR(240) NOT NULL DEFAULT '', content_bn MEDIUMTEXT NOT NULL, duration_minutes SMALLINT UNSIGNED NOT NULL, UNIQUE KEY uq_lesson_course_order (course_id, lesson_index), CONSTRAINT fk_lesson_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS quiz_questions (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, course_id VARCHAR(80) NOT NULL, lesson_index TINYINT UNSIGNED NOT NULL, question_bn TEXT NOT NULL, options_json JSON NOT NULL, correct_option TINYINT UNSIGNED NOT NULL, explanation_bn TEXT NOT NULL, sort_order TINYINT UNSIGNED NOT NULL, UNIQUE KEY uq_question_order (course_id, lesson_index, sort_order), CONSTRAINT fk_question_course FOREIGN KEY (course_id) REFERENCES courses(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS lesson_progress (learner_id VARCHAR(80) NOT NULL, craft_id VARCHAR(40) NOT NULL, level_id VARCHAR(20) NOT NULL, lesson_index TINYINT UNSIGNED NOT NULL, completed BOOLEAN NOT NULL DEFAULT FALSE, passed BOOLEAN NOT NULL DEFAULT FALSE, latest_score TINYINT UNSIGNED NULL, updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP, PRIMARY KEY (learner_id, craft_id, level_id, lesson_index), CONSTRAINT fk_progress_learner FOREIGN KEY (learner_id) REFERENCES learners(id), CONSTRAINT fk_progress_craft FOREIGN KEY (craft_id) REFERENCES crafts(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS quiz_attempts (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, learner_id VARCHAR(80) NOT NULL, craft_id VARCHAR(40) NOT NULL, level_id VARCHAR(20) NOT NULL, lesson_index TINYINT UNSIGNED NOT NULL, answers_json JSON NOT NULL, score TINYINT UNSIGNED NOT NULL, passed BOOLEAN NOT NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, KEY idx_attempt_learner (learner_id, craft_id, level_id), CONSTRAINT fk_attempt_learner FOREIGN KEY (learner_id) REFERENCES learners(id), CONSTRAINT fk_attempt_craft FOREIGN KEY (craft_id) REFERENCES crafts(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
            "CREATE TABLE IF NOT EXISTS project_submissions (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, learner_id VARCHAR(80) NOT NULL, craft_id VARCHAR(40) NOT NULL, level_id VARCHAR(20) NOT NULL, photo_filename VARCHAR(100) NOT NULL, note VARCHAR(400) NOT NULL DEFAULT '', status ENUM('pending', 'approved', 'revision') NOT NULL DEFAULT 'pending', reviewer_id VARCHAR(80) NULL, reviewer_note VARCHAR(400) NULL, created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP, reviewed_at TIMESTAMP NULL, KEY idx_submission_learner (learner_id, craft_id, created_at), KEY idx_submission_status (status, created_at), CONSTRAINT fk_submission_learner FOREIGN KEY (learner_id) REFERENCES learners(id), CONSTRAINT fk_submission_craft FOREIGN KEY (craft_id) REFERENCES crafts(id), CONSTRAINT fk_submission_reviewer FOREIGN KEY (reviewer_id) REFERENCES assessors(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4",
        ]
        for statement in statements:
            connection.execute(statement)
        lesson_fields = {row["Field"] for row in connection.execute("SHOW COLUMNS FROM lessons").fetchall()}
        if "detail_bn" not in lesson_fields:
            connection.execute("ALTER TABLE lessons ADD COLUMN detail_bn VARCHAR(240) NOT NULL DEFAULT '' AFTER title_bn")
        if "content_bn" not in lesson_fields:
            connection.execute("ALTER TABLE lessons ADD COLUMN content_bn MEDIUMTEXT NULL AFTER detail_bn")
        connection.execute("INSERT INTO learners(id, display_name) VALUES (%s, %s) ON DUPLICATE KEY UPDATE display_name = VALUES(display_name)", (LEARNER_ID, LEARNER_NAME))
        connection.execute("INSERT INTO assessors(id, display_name) VALUES (%s, %s) ON DUPLICATE KEY UPDATE display_name = VALUES(display_name)", (ASSESSOR_ID, ASSESSOR_NAME))
        for order, craft in enumerate(CRAFTS):
            connection.execute(
                "INSERT INTO crafts(id, name_bn, icon, sort_order) VALUES (%s, %s, %s, %s) ON DUPLICATE KEY UPDATE name_bn = VALUES(name_bn), icon = VALUES(icon), sort_order = VALUES(sort_order)",
                (craft["id"], craft["name"], craft["icon"], order),
            )
            for level in LEVELS:
                course_id = f"{craft['id']}-{level['id']}"
                connection.execute(
                    "INSERT INTO courses(id, craft_id, level_id, title_bn) VALUES (%s, %s, %s, %s) ON DUPLICATE KEY UPDATE title_bn = VALUES(title_bn)",
                    (course_id, craft["id"], level["id"], f"{craft['name']}: {level['name']} স্তর"),
                )
                for lesson_index, lesson in enumerate(LESSON_CATALOG[craft["id"]]):
                    connection.execute(
                        "INSERT INTO lessons(id, course_id, lesson_index, title_bn, detail_bn, content_bn, duration_minutes) VALUES (%s, %s, %s, %s, %s, %s, %s) ON DUPLICATE KEY UPDATE title_bn = VALUES(title_bn), detail_bn = VALUES(detail_bn), content_bn = VALUES(content_bn), duration_minutes = VALUES(duration_minutes)",
                        (f"{course_id}-{lesson_index + 1}", course_id, lesson_index, lesson["title"], lesson["detail"], lesson["body"], lesson["duration"]),
                    )
                    for question_index, question in enumerate(QUIZ_QUESTIONS):
                        connection.execute(
                            "INSERT INTO quiz_questions(course_id, lesson_index, question_bn, options_json, correct_option, explanation_bn, sort_order) VALUES (%s, %s, %s, %s, %s, %s, %s) ON DUPLICATE KEY UPDATE question_bn = VALUES(question_bn), options_json = VALUES(options_json), correct_option = VALUES(correct_option), explanation_bn = VALUES(explanation_bn)",
                            (course_id, lesson_index, question["question"], json.dumps(question["options"], ensure_ascii=False), question["answer"], question["explanation"], question_index),
                        )


def utc_now():
    return datetime.now(timezone.utc).replace(tzinfo=None)


def valid_craft(craft_id):
    return any(craft["id"] == craft_id for craft in CRAFTS)


def request_ai_completion(messages, max_tokens=600):
    if not AI_API_URL or not AI_API_KEY or not AI_MODEL:
        return None
    body = json.dumps({
        "model": AI_MODEL,
        "messages": messages,
        "temperature": 0.4,
        "max_tokens": max_tokens,
    }, ensure_ascii=False).encode("utf-8")
    request = urllib.request.Request(
        AI_API_URL,
        data=body,
        headers={
            "Authorization": f"Bearer {AI_API_KEY}",
            "Content-Type": "application/json",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            result = json.loads(response.read(256 * 1024))
        content = result["choices"][0]["message"]["content"]
        if isinstance(content, list):
            content = "".join(part.get("text", "") for part in content if isinstance(part, dict))
        if isinstance(content, str) and content.strip():
            return content.strip()[:2000]
    except (urllib.error.URLError, TimeoutError, json.JSONDecodeError, KeyError, IndexError, TypeError):
        return None
    return None


class AuthenticationError(Exception):
    pass


class LearningHandler(BaseHTTPRequestHandler):
    server_version = "ShilpoSikha/1.0"

    def send_json(self, status, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def read_json(self):
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            raise ValueError("Invalid request length") from None
        if length <= 0 or length > 8 * 1024 * 1024:
            raise ValueError("Request must be under 8 MB")
        try:
            return json.loads(self.rfile.read(length))
        except (json.JSONDecodeError, UnicodeDecodeError):
            raise ValueError("Request body must be valid JSON") from None

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()

    def do_GET(self):
        from urllib.parse import parse_qs, urlparse

        parsed_url = urlparse(self.path)
        path = parsed_url.path
        if path == "/api/health":
            try:
                with connect() as connection:
                    connection.execute("SELECT 1 AS connected").fetchone()
                self.send_json(200, {"ok": True, "service": "shilposhikha-learning-api", "database": "connected"})
            except mysql.connector.Error:
                self.send_json(503, {"ok": False, "service": "shilposhikha-learning-api", "database": "disconnected"})
            return
        if path == "/api/auth/me":
            user = self.require_identity({"learner", "artisan", "buyer", "assessor", "admin"})
            if user:
                self.send_json(200, user)
            return
        if path == "/api/crafts":
            with connect() as connection:
                crafts = connection.execute("SELECT id, name_bn, icon, sort_order FROM crafts ORDER BY sort_order").fetchall()
            self.send_json(200, {"crafts": crafts, "levels": LEVELS})
            return
        if path == "/api/courses":
            self.get_courses(parse_qs(parsed_url.query).get("craftId", [None])[0])
            return
        course_lessons_match = re.fullmatch(r"/api/courses/([A-Za-z0-9_-]+)/([a-z]+)/lessons", path)
        if course_lessons_match:
            self.get_course_lessons(*course_lessons_match.groups())
            return
        quiz_match = re.fullmatch(r"/api/courses/([A-Za-z0-9_-]+)/([a-z]+)/lessons/(\d+)/quiz", path)
        if quiz_match:
            self.get_quiz(quiz_match.group(1), quiz_match.group(2), int(quiz_match.group(3)))
            return
        qualification_match = re.fullmatch(r"/api/learners/([A-Za-z0-9_-]+)/qualification", path)
        if qualification_match:
            self.get_qualification(qualification_match.group(1))
            return
        upload_match = re.fullmatch(r"/api/uploads/([a-f0-9]{32}\.(?:jpg|png|webp))", self.path)
        if upload_match:
            self.send_upload(upload_match.group(1))
            return
        project_match = re.fullmatch(r"/api/projects/(\d+)", path)
        if project_match:
            self.get_project(int(project_match.group(1)))
            return
        if path == "/api/learner/summary":
            self.get_summary()
            return
        self.send_json(404, {"error": "Not found"})

    def do_POST(self):
        try:
            payload = self.read_json()
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
            return
        try:
            if self.path == "/api/lessons/complete":
                self.complete_lesson(payload)
            elif self.path == "/api/quizzes/submit":
                self.submit_quiz(payload)
            elif self.path == "/api/projects":
                self.submit_project(payload)
            elif re.fullmatch(r"/api/projects/\d+/review", self.path):
                self.review_project(payload)
            elif self.path == "/api/ai/feedback":
                self.learning_feedback(payload)
            elif self.path == "/api/ai/tutor":
                self.lesson_tutor(payload)
            else:
                self.send_json(404, {"error": "Not found"})
        except ValueError as error:
            self.send_json(400, {"error": str(error)})
        except LookupError as error:
            self.send_json(404, {"error": str(error)})
        except PermissionError as error:
            self.send_json(409, {"error": str(error)})
        except mysql.connector.Error:
            self.send_json(503, {"error": "MySQL could not complete the request"})
        except Exception:
            self.send_json(500, {"error": "The request could not be completed"})

    def require_course_input(self, payload):
        craft_id = payload.get("craftId")
        level_id = payload.get("levelId", "beginner")
        if not valid_craft(craft_id):
            raise ValueError("Unknown craft category")
        if level_id not in {level["id"] for level in LEVELS}:
            raise ValueError("Unknown learning level")
        try:
            lesson_index = int(payload.get("lessonIndex", -1))
        except (TypeError, ValueError):
            raise ValueError("Invalid lesson index") from None
        if lesson_index not in range(3):
            raise ValueError("Lesson index must be between 0 and 2")
        return craft_id, level_id, lesson_index

    def decode_session(self):
        authorization = self.headers.get("Authorization", "")
        scheme, separator, token = authorization.partition(" ")
        if not separator or scheme.lower() != "bearer" or not token:
            raise AuthenticationError("A Member 3 access token is required")
        try:
            encoded_header, encoded_payload, encoded_signature = token.split(".")
            header = json.loads(base64.urlsafe_b64decode(encoded_header + "=" * (-len(encoded_header) % 4)))
            payload = json.loads(base64.urlsafe_b64decode(encoded_payload + "=" * (-len(encoded_payload) % 4)))
            signature = base64.urlsafe_b64decode(encoded_signature + "=" * (-len(encoded_signature) % 4))
        except (ValueError, json.JSONDecodeError, UnicodeDecodeError):
            raise AuthenticationError("The access token is malformed") from None
        if not isinstance(header, dict) or header.get("alg") != "HS256":
            raise AuthenticationError("Only HS256 access tokens are supported")
        signed = f"{encoded_header}.{encoded_payload}".encode("ascii")
        expected = hmac.digest(AUTH_JWT_SECRET.encode("utf-8"), signed, "sha256")
        if not hmac.compare_digest(signature, expected):
            raise AuthenticationError("The access token signature is invalid")
        if not isinstance(payload, dict) or not payload.get("sub") or not payload.get("role"):
            raise AuthenticationError("The access token must include sub and role claims")
        try:
            if int(payload.get("exp", 0)) <= int(time.time()):
                raise AuthenticationError("The access token has expired")
        except (TypeError, ValueError):
            raise AuthenticationError("The access token expiry is invalid") from None
        if AUTH_JWT_ISSUER and payload.get("iss") != AUTH_JWT_ISSUER:
            raise AuthenticationError("The access token issuer is invalid")
        audience = payload.get("aud")
        if AUTH_JWT_AUDIENCE and AUTH_JWT_AUDIENCE not in (audience if isinstance(audience, list) else [audience]):
            raise AuthenticationError("The access token audience is invalid")
        return {
            "id": str(payload["sub"])[:80],
            "name": str(payload.get("name") or payload["sub"])[:120],
            "role": str(payload["role"]),
            "local": False,
        }

    def require_identity(self, allowed_roles):
        if AUTH_JWT_SECRET:
            try:
                user = self.decode_session()
            except AuthenticationError as error:
                self.send_json(401, {"error": str(error)})
                return None
        else:
            if "learner" in allowed_roles:
                user = {"id": LEARNER_ID, "name": LEARNER_NAME, "role": "learner", "local": True}
            else:
                user = {"id": ASSESSOR_ID, "name": ASSESSOR_NAME, "role": "assessor", "local": True}
        if user["role"] not in allowed_roles:
            self.send_json(403, {"error": "Your account role cannot perform this action"})
            return None
        if not user["local"]:
            with connect() as connection:
                if user["role"] == "learner":
                    connection.execute(
                        "INSERT INTO learners(id, display_name) VALUES (%s, %s) ON DUPLICATE KEY UPDATE display_name = VALUES(display_name)",
                        (user["id"], user["name"]),
                    )
                elif user["role"] in {"assessor", "admin"}:
                    connection.execute(
                        "INSERT INTO assessors(id, display_name) VALUES (%s, %s) ON DUPLICATE KEY UPDATE display_name = VALUES(display_name)",
                        (user["id"], user["name"]),
                    )
        return user

    def require_previous_pass(self, connection, learner_id, craft_id, level_id, lesson_index):
        if lesson_index == 0:
            return
        previous = connection.execute(
            "SELECT completed, passed FROM lesson_progress WHERE learner_id = %s AND craft_id = %s AND level_id = %s AND lesson_index = %s",
            (learner_id, craft_id, level_id, lesson_index - 1),
        ).fetchone()
        if previous is None or not previous["completed"] or not previous["passed"]:
            raise PermissionError("Pass the previous lesson quiz first")

    def require_level_access(self, connection, learner_id, craft_id, level_id):
        level_index = next(index for index, level in enumerate(LEVELS) if level["id"] == level_id)
        if level_index == 0:
            return
        previous_level = LEVELS[level_index - 1]["id"]
        approval = connection.execute(
            "SELECT id FROM project_submissions WHERE learner_id = %s AND craft_id = %s AND level_id = %s AND status = 'approved' LIMIT 1",
            (learner_id, craft_id, previous_level),
        ).fetchone()
        if approval is None:
            raise PermissionError("The previous level project must be approved first")

    def complete_lesson(self, payload):
        craft_id, level_id, lesson_index = self.require_course_input(payload)
        user = self.require_identity({"learner"})
        if not user:
            return
        learner_id = user["id"]
        with connect() as connection:
            self.require_level_access(connection, learner_id, craft_id, level_id)
            self.require_previous_pass(connection, learner_id, craft_id, level_id, lesson_index)
            connection.execute(
                """INSERT INTO lesson_progress(learner_id, craft_id, level_id, lesson_index, completed, updated_at)
                   VALUES (%s, %s, %s, %s, 1, %s)
                   ON DUPLICATE KEY UPDATE completed = 1, updated_at = VALUES(updated_at)""",
                (learner_id, craft_id, level_id, lesson_index, utc_now()),
            )
        self.send_json(200, {"ok": True, "completed": True, "lessonIndex": lesson_index})

    def submit_quiz(self, payload):
        craft_id, level_id, lesson_index = self.require_course_input(payload)
        user = self.require_identity({"learner"})
        if not user:
            return
        learner_id = user["id"]
        answers = payload.get("answers")
        if not isinstance(answers, dict) or set(answers) != {str(index) for index in range(len(QUIZ_QUESTIONS))}:
            raise ValueError("Answer all four questions")
        try:
            normalized = [int(answers[str(index)]) for index in range(len(QUIZ_QUESTIONS))]
        except (TypeError, ValueError):
            raise ValueError("Quiz answers must be option numbers") from None
        if any(answer not in range(4) for answer in normalized):
            raise ValueError("Quiz option is out of range")
        with connect() as connection:
            questions = connection.execute(
                "SELECT correct_option FROM quiz_questions WHERE course_id = %s AND lesson_index = %s ORDER BY sort_order",
                (f"{craft_id}-{level_id}", lesson_index),
            ).fetchall()
            if len(questions) != len(QUIZ_QUESTIONS):
                raise LookupError("Quiz questions are not configured for this lesson")
            correct = sum(answer == question["correct_option"] for answer, question in zip(normalized, questions))
            score = round(correct / len(questions) * 100)
            passed = score >= 70
            self.require_level_access(connection, learner_id, craft_id, level_id)
            progress_row = connection.execute(
                "SELECT completed FROM lesson_progress WHERE learner_id = %s AND craft_id = %s AND level_id = %s AND lesson_index = %s",
                (learner_id, craft_id, level_id, lesson_index),
            ).fetchone()
            if progress_row is None or not progress_row["completed"]:
                raise PermissionError("Complete this lesson before taking its quiz")
            connection.execute(
                "INSERT INTO quiz_attempts(learner_id, craft_id, level_id, lesson_index, answers_json, score, passed, created_at) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)",
                (learner_id, craft_id, level_id, lesson_index, json.dumps(normalized), score, int(passed), utc_now()),
            )
            connection.execute(
                """UPDATE lesson_progress SET passed = GREATEST(passed, %s), latest_score = %s, updated_at = %s
                   WHERE learner_id = %s AND craft_id = %s AND level_id = %s AND lesson_index = %s""",
                (int(passed), score, utc_now(), learner_id, craft_id, level_id, lesson_index),
            )
        self.send_json(200, {"score": score, "passed": passed, "passScore": 70})

    def submit_project(self, payload):
        craft_id = payload.get("craftId")
        level_id = payload.get("levelId", "beginner")
        user = self.require_identity({"learner"})
        if not user:
            return
        learner_id = user["id"]
        if not valid_craft(craft_id) or level_id not in {level["id"] for level in LEVELS}:
            raise ValueError("Unknown craft or level")
        image_data = payload.get("imageData", "")
        header, separator, encoded = image_data.partition(",")
        mime_type = header[5:].split(";", 1)[0] if separator and header.startswith("data:") else ""
        extension = IMAGE_TYPES.get(mime_type)
        if not extension:
            raise ValueError("Upload a JPG, PNG, or WebP project photo")
        try:
            image = base64.b64decode(encoded, validate=True)
        except (ValueError, base64.binascii.Error):
            raise ValueError("Project photo is not valid base64 data") from None
        if not image or len(image) > 5 * 1024 * 1024:
            raise ValueError("Project photo must be between 1 byte and 5 MB")
        with connect() as connection:
            self.require_level_access(connection, learner_id, craft_id, level_id)
            passed_count = connection.execute(
                "SELECT COUNT(*) AS total FROM lesson_progress WHERE learner_id = %s AND craft_id = %s AND level_id = %s AND completed = 1 AND passed = 1",
                (learner_id, craft_id, level_id),
            ).fetchone()["total"]
            if passed_count < 3:
                raise PermissionError("Pass all three lesson quizzes before submitting a project")
            filename = f"{uuid4().hex}{extension}"
            (UPLOADS / filename).write_bytes(image)
            cursor = connection.execute(
                "INSERT INTO project_submissions(learner_id, craft_id, level_id, photo_filename, note, created_at) VALUES (%s, %s, %s, %s, %s, %s)",
                (learner_id, craft_id, level_id, filename, str(payload.get("note", ""))[:400], utc_now()),
            )
            submission_id = cursor.lastrowid
        self.send_json(201, {"id": submission_id, "status": "pending", "imageUrl": f"/api/uploads/{filename}"})

    def review_project(self, payload):
        match = re.fullmatch(r"/api/projects/(\d+)/review", self.path)
        submission_id = int(match.group(1))
        user = self.require_identity({"assessor", "admin"})
        if not user:
            return
        status = payload.get("status")
        if status not in {"approved", "revision"}:
            raise ValueError("Review status must be approved or revision")
        reviewer_id = user["id"]
        with connect() as connection:
            submission = connection.execute("SELECT * FROM project_submissions WHERE id = %s", (submission_id,)).fetchone()
            if submission is None:
                raise LookupError("Submission not found")
            if submission["status"] != "pending":
                raise PermissionError("This submission has already been reviewed")
            assessor = connection.execute("SELECT id FROM assessors WHERE id = %s", (reviewer_id,)).fetchone()
            if assessor is None:
                raise ValueError("Unknown project assessor")
            reviewer_note = str(payload.get("note", ""))[:400]
            connection.execute(
                "UPDATE project_submissions SET status = %s, reviewer_id = %s, reviewer_note = %s, reviewed_at = %s WHERE id = %s",
                (status, reviewer_id, reviewer_note, utc_now(), submission_id),
            )
        self.send_json(200, {"id": submission_id, "status": status, "nextUnlocked": status == "approved", "reviewerNote": reviewer_note})

    def get_project(self, submission_id):
        user = self.require_identity({"learner", "assessor", "admin"})
        if not user:
            return
        with connect() as connection:
            submission = connection.execute("SELECT * FROM project_submissions WHERE id = %s", (submission_id,)).fetchone()
        if submission is None:
            self.send_json(404, {"error": "Submission not found"})
            return
        if user["role"] == "learner" and submission["learner_id"] != user["id"]:
            self.send_json(403, {"error": "You cannot view another learner's submission"})
            return
        self.send_json(200, {
            "id": submission["id"],
            "status": submission["status"],
            "note": submission["note"],
            "reviewerNote": submission["reviewer_note"],
            "reviewerId": submission["reviewer_id"],
            "imageUrl": f"/api/uploads/{submission['photo_filename']}",
        })

    def get_summary(self):
        from urllib.parse import parse_qs, urlparse

        user = self.require_identity({"learner"})
        if not user:
            return
        query = parse_qs(urlparse(self.path).query)
        learner_id = user["id"]
        with connect() as connection:
            rows = connection.execute(
                "SELECT craft_id, level_id, lesson_index, completed, passed, latest_score FROM lesson_progress WHERE learner_id = %s",
                (learner_id,),
            ).fetchall()
            projects = connection.execute(
                "SELECT id, craft_id, level_id, status, note, photo_filename FROM project_submissions WHERE learner_id = %s ORDER BY created_at ASC",
                (learner_id,),
            ).fetchall()
        self.send_json(200, {
            "progress": [dict(row) for row in rows],
            "submissions": [{**dict(row), "imageUrl": f"/api/uploads/{row['photo_filename']}"} for row in projects],
        })

    def get_courses(self, craft_id=None):
        if craft_id is not None and not valid_craft(craft_id):
            self.send_json(400, {"error": "Unknown craft category"})
            return
        query = """SELECT courses.id, courses.craft_id, crafts.name_bn AS craft_name,
                          courses.level_id, courses.title_bn, COUNT(lessons.id) AS lesson_count
                   FROM courses JOIN crafts ON crafts.id = courses.craft_id
                   LEFT JOIN lessons ON lessons.course_id = courses.id"""
        params = ()
        if craft_id:
            query += " WHERE courses.craft_id = %s"
            params = (craft_id,)
        query += " GROUP BY courses.id, courses.craft_id, crafts.name_bn, courses.level_id, courses.title_bn"
        with connect() as connection:
            courses = connection.execute(query, params).fetchall()
        level_order = {level["id"]: index for index, level in enumerate(LEVELS)}
        courses.sort(key=lambda course: (CRAFTS.index(next(craft for craft in CRAFTS if craft["id"] == course["craft_id"])), level_order[course["level_id"]]))
        self.send_json(200, {"courses": courses})

    def get_course_lessons(self, craft_id, level_id):
        if not valid_craft(craft_id) or level_id not in {level["id"] for level in LEVELS}:
            self.send_json(400, {"error": "Unknown craft or level"})
            return
        with connect() as connection:
            rows = connection.execute(
                "SELECT lesson_index, title_bn, detail_bn, duration_minutes, content_bn FROM lessons WHERE course_id = %s ORDER BY lesson_index",
                (f"{craft_id}-{level_id}",),
            ).fetchall()
        if len(rows) != len(LESSON_TITLES):
            self.send_json(404, {"error": "Course lessons not found"})
            return
        lessons = [{
            "index": row["lesson_index"],
            "title": row["title_bn"],
            "detail": row["detail_bn"],
            "duration": row["duration_minutes"],
            "body": row["content_bn"],
        } for row in rows]
        self.send_json(200, {"craftId": craft_id, "levelId": level_id, "lessons": lessons})

    def get_quiz(self, craft_id, level_id, lesson_index):
        if not valid_craft(craft_id) or level_id not in {level["id"] for level in LEVELS} or lesson_index not in range(3):
            self.send_json(400, {"error": "Unknown craft, level, or lesson"})
            return
        with connect() as connection:
            rows = connection.execute(
                "SELECT question_bn, options_json, sort_order FROM quiz_questions WHERE course_id = %s AND lesson_index = %s ORDER BY sort_order",
                (f"{craft_id}-{level_id}", lesson_index),
            ).fetchall()
        if len(rows) != len(QUIZ_QUESTIONS):
            self.send_json(404, {"error": "Quiz questions not found"})
            return
        questions = [{
            "question": row["question_bn"],
            "options": json.loads(row["options_json"]),
            "index": row["sort_order"],
        } for row in rows]
        self.send_json(200, {"craftId": craft_id, "levelId": level_id, "lessonIndex": lesson_index, "questions": questions})

    def get_qualification(self, learner_id):
        user = self.require_identity({"artisan", "admin"})
        if not user:
            return
        with connect() as connection:
            progress_rows = connection.execute(
                "SELECT craft_id, level_id, SUM(completed = 1 AND passed = 1) AS passed_lessons, COUNT(*) AS started_lessons FROM lesson_progress WHERE learner_id = %s GROUP BY craft_id, level_id",
                (learner_id,),
            ).fetchall()
            approvals = connection.execute(
                "SELECT craft_id, level_id FROM project_submissions WHERE learner_id = %s AND status = 'approved'",
                (learner_id,),
            ).fetchall()
        approved_by_craft = {}
        for approval in approvals:
            approved_by_craft.setdefault(approval["craft_id"], set()).add(approval["level_id"])
        progress_by_craft = {}
        for row in progress_rows:
            progress_by_craft.setdefault(row["craft_id"], {})[row["level_id"]] = row
        qualifications = []
        for craft in CRAFTS:
            approved_levels = [level["id"] for level in LEVELS if level["id"] in approved_by_craft.get(craft["id"], set())]
            levels = progress_by_craft.get(craft["id"], {})
            qualifications.append({
                "craftId": craft["id"],
                "craftName": craft["name"],
                "completedLevels": [level["id"] for level in LEVELS if levels.get(level["id"], {}).get("passed_lessons", 0) >= 3],
                "approvedLevels": approved_levels,
                "highestApprovedLevel": approved_levels[-1] if approved_levels else None,
            })
        self.send_json(200, {"learnerId": learner_id, "crafts": qualifications})

    def send_upload(self, filename):
        image_path = UPLOADS / filename
        if not image_path.is_file():
            self.send_json(404, {"error": "Image not found"})
            return
        mime_type = {".jpg": "image/jpeg", ".png": "image/png", ".webp": "image/webp"}[image_path.suffix]
        body = image_path.read_bytes()
        self.send_response(200)
        self.send_header("Content-Type", mime_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "private, max-age=3600")
        self.end_headers()
        self.wfile.write(body)

    def learning_feedback(self, payload):
        user = self.require_identity({"learner"})
        if not user:
            return
        provider_url = os.getenv("AI_FEEDBACK_URL")
        if provider_url:
            request_body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
            headers = {"Content-Type": "application/json"}
            token = os.getenv("AI_FEEDBACK_TOKEN")
            if token:
                headers["Authorization"] = f"Bearer {token}"
            request = urllib.request.Request(provider_url, data=request_body, headers=headers, method="POST")
            try:
                with urllib.request.urlopen(request, timeout=8) as response:
                    result = json.loads(response.read(256 * 1024))
                feedback = result.get("feedback") if isinstance(result, dict) else None
                if isinstance(feedback, str) and feedback.strip():
                    self.send_json(200, {"feedback": feedback[:1000], "source": "member-3-provider"})
                    return
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
                pass
        completion_feedback = request_ai_completion([
            {"role": "system", "content": "আপনি বাংলাভাষী কারুশিল্প শেখার সহায়ক। সংক্ষেপে, সদয়ভাবে এবং শিক্ষার্থীর স্তর অনুযায়ী একটি ব্যবহারিক পরামর্শ দিন।"},
            {"role": "user", "content": json.dumps({"learnerName": user["name"], **payload}, ensure_ascii=False)},
        ], max_tokens=250)
        if completion_feedback:
            self.send_json(200, {"feedback": completion_feedback, "source": "member-3-chat-completions"})
            return
        try:
            completed = min(3, max(0, int(payload.get("completedLessons", 0))))
        except (TypeError, ValueError):
            completed = 0
        feedback = (
            "এবার নিজের শেখা তিনটি ধাপ মিলিয়ে একটি ছোট নমুনা তৈরি করুন।"
            if completed >= 3
            else "আজকের শেখা থেকে একটি ছোট নমুনা বানিয়ে দেখুন। সমান টান ও পরিষ্কার প্রান্তের দিকে খেয়াল রাখুন।"
        )
        self.send_json(200, {"feedback": feedback, "source": "local-guidance"})

    def lesson_tutor(self, payload):
        user = self.require_identity({"learner"})
        if not user:
            return
        craft_id, level_id, lesson_index = self.require_course_input(payload)
        question = str(payload.get("question", "")).strip()
        if not question or len(question) > 1000:
            raise ValueError("Ask a lesson question of 1 to 1000 characters")
        with connect() as connection:
            lesson = connection.execute(
                "SELECT title_bn, content_bn FROM lessons WHERE course_id = %s AND lesson_index = %s",
                (f"{craft_id}-{level_id}", lesson_index),
            ).fetchone()
        if lesson is None:
            raise LookupError("Lesson not found")
        craft = next(item for item in CRAFTS if item["id"] == craft_id)
        provider_payload = {
            "learnerId": user["id"],
            "language": "bn",
            "question": question,
            "craft": {"id": craft_id, "name": craft["name"]},
            "levelId": level_id,
            "lesson": {"index": lesson_index, "title": lesson["title_bn"], "content": lesson["content_bn"]},
            "instruction": "Answer in Bangla using only the supplied lesson context. Explain craft steps clearly and do not invent unsafe techniques.",
        }
        if AI_TUTOR_URL:
            headers = {"Content-Type": "application/json"}
            if AI_TUTOR_TOKEN:
                headers["Authorization"] = f"Bearer {AI_TUTOR_TOKEN}"
            request = urllib.request.Request(
                AI_TUTOR_URL,
                data=json.dumps(provider_payload, ensure_ascii=False).encode("utf-8"),
                headers=headers,
                method="POST",
            )
            try:
                with urllib.request.urlopen(request, timeout=15) as response:
                    result = json.loads(response.read(256 * 1024))
                answer = result.get("answer") if isinstance(result, dict) else None
                if isinstance(answer, str) and answer.strip():
                    self.send_json(200, {"answer": answer.strip()[:2000], "source": "member-3-tutor"})
                    return
            except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
                pass
        completion_answer = request_ai_completion([
            {"role": "system", "content": provider_payload["instruction"]},
            {"role": "user", "content": json.dumps({
                "learnerName": user["name"],
                "craft": provider_payload["craft"],
                "levelId": level_id,
                "lesson": provider_payload["lesson"],
                "question": question,
            }, ensure_ascii=False)},
        ], max_tokens=600)
        if completion_answer:
            self.send_json(200, {"answer": completion_answer, "source": "member-3-chat-completions"})
            return
        self.send_json(200, {
            "answer": f"এই পাঠের মূল কথা: {lesson['content_bn']} আপনার প্রশ্নের নির্দিষ্ট ধাপটি বললে সেটি আরও ভেঙে বুঝিয়ে দেব।",
            "source": "lesson-context",
        })

    def log_message(self, format_string, *args):
        print(f"{self.log_date_time_string()} {format_string % args}")


if __name__ == "__main__":
    initialize_database()
    print(f"ShilpoSikha API running at http://{HOST}:{PORT}")
    ThreadingHTTPServer((HOST, PORT), LearningHandler).serve_forever()