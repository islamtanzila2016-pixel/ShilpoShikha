-- ShilpoShikha database schema for MySQL 5.7.7+/8 or MariaDB 10.3+ (utf8mb4 for Bangla text).
-- Generated from the backend models by: python -m backend.export_mysql_schema
--
-- 1. Create the database and an account (as the MySQL root user):
--      CREATE DATABASE shilposhikha CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
--      CREATE USER 'shilpo'@'localhost' IDENTIFIED BY 'choose-a-password';
--      GRANT ALL PRIVILEGES ON shilposhikha.* TO 'shilpo'@'localhost';
-- 2. Load this file:  mysql -u shilpo -p shilposhikha < database/mysql_schema.sql
-- 3. Start the backend with DATABASE_URL="mysql+pymysql://shilpo:PASSWORD@127.0.0.1:3306/shilposhikha"
--
-- Tables are created only if missing; existing data is never dropped.

SET NAMES utf8mb4;

-- product_categories
CREATE TABLE IF NOT EXISTS product_categories (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	slug VARCHAR(40), 
	name VARCHAR(80) NOT NULL, 
	name_bn VARCHAR(80) NOT NULL, 
	description VARCHAR(300) NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE (slug), 
	UNIQUE (name)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- users
CREATE TABLE IF NOT EXISTS users (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	name VARCHAR(120) NOT NULL, 
	email VARCHAR(190) NOT NULL, 
	password_hash VARCHAR(256) NOT NULL, 
	`role` VARCHAR(24) NOT NULL, 
	phone VARCHAR(40), 
	location VARCHAR(120), 
	verified BOOL NOT NULL, 
	PRIMARY KEY (id), 
	UNIQUE KEY `ix_users_email` (`email`)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- artisan_profiles
CREATE TABLE IF NOT EXISTS artisan_profiles (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	display_name VARCHAR(120) NOT NULL, 
	craft_specialty VARCHAR(120) NOT NULL, 
	bio VARCHAR(1000) NOT NULL, 
	district VARCHAR(80) NOT NULL, 
	years_experience INTEGER NOT NULL, 
	phone VARCHAR(40) NOT NULL, 
	capacity_note VARCHAR(120) NOT NULL, 
	seller_status VARCHAR(24) NOT NULL, 
	created_at DATETIME, 
	updated_at DATETIME, 
	PRIMARY KEY (id), 
	UNIQUE (user_id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- products
CREATE TABLE IF NOT EXISTS products (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	artisan_id INTEGER NOT NULL, 
	category_id INTEGER NOT NULL, 
	name VARCHAR(160) NOT NULL, 
	name_en VARCHAR(160) NOT NULL, 
	description VARCHAR(3000) NOT NULL, 
	material VARCHAR(200) NOT NULL, 
	dimensions VARCHAR(120) NOT NULL, 
	production_days INTEGER NOT NULL, 
	available_stock INTEGER NOT NULL, 
	production_capacity INTEGER NOT NULL, 
	min_order_quantity INTEGER NOT NULL, 
	unit_price INTEGER NOT NULL, 
	status VARCHAR(24) NOT NULL, 
	review_note VARCHAR(500) NOT NULL, 
	created_at DATETIME, 
	updated_at DATETIME, 
	submitted_at DATETIME, 
	reviewed_at DATETIME, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_products_moq CHECK (min_order_quantity >= 20), 
	CONSTRAINT ck_products_stock CHECK (available_stock >= 0 AND production_capacity >= 0), 
	CONSTRAINT ck_products_price CHECK (unit_price > 0), 
	CONSTRAINT ck_products_days CHECK (production_days >= 1), 
	FOREIGN KEY(artisan_id) REFERENCES users (id), 
	FOREIGN KEY(category_id) REFERENCES product_categories (id), 
	KEY `ix_products_artisan_id` (`artisan_id`), 
	KEY `ix_products_category_id` (`category_id`), 
	KEY `ix_products_status` (`status`)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- seller_activation_requests
CREATE TABLE IF NOT EXISTS seller_activation_requests (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	message VARCHAR(500) NOT NULL, 
	status VARCHAR(24) NOT NULL, 
	review_note VARCHAR(500) NOT NULL, 
	reviewed_by INTEGER, 
	submitted_at DATETIME, 
	reviewed_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id), 
	FOREIGN KEY(reviewed_by) REFERENCES users (id), 
	KEY `ix_seller_activation_requests_user_id` (`user_id`)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- user_sessions
CREATE TABLE IF NOT EXISTS user_sessions (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	token_hash VARCHAR(64) NOT NULL, 
	expires_at DATETIME NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id), 
	UNIQUE KEY `ix_user_sessions_token_hash` (`token_hash`)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- verifications
CREATE TABLE IF NOT EXISTS verifications (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	user_id INTEGER NOT NULL, 
	document_name VARCHAR(180) NOT NULL, 
	status VARCHAR(24) NOT NULL, 
	submitted_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(user_id) REFERENCES users (id)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- artisan_certificates
CREATE TABLE IF NOT EXISTS artisan_certificates (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	profile_id INTEGER NOT NULL, 
	title VARCHAR(160) NOT NULL, 
	issuer VARCHAR(160) NOT NULL, 
	issued_on DATE, 
	source VARCHAR(24) NOT NULL, 
	file_name VARCHAR(120), 
	content_type VARCHAR(60), 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(profile_id) REFERENCES artisan_profiles (id), 
	KEY `ix_artisan_certificates_profile_id` (`profile_id`)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- artisan_skills
CREATE TABLE IF NOT EXISTS artisan_skills (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	profile_id INTEGER NOT NULL, 
	name VARCHAR(80) NOT NULL, 
	level VARCHAR(24) NOT NULL, 
	PRIMARY KEY (id), 
	FOREIGN KEY(profile_id) REFERENCES artisan_profiles (id), 
	KEY `ix_artisan_skills_profile_id` (`profile_id`)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- orders
CREATE TABLE IF NOT EXISTS orders (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	buyer_id INTEGER NOT NULL, 
	artisan_id INTEGER, 
	product_id INTEGER, 
	product VARCHAR(180) NOT NULL, 
	delivery_address VARCHAR(300) NOT NULL, 
	buyer_phone VARCHAR(40) NOT NULL, 
	notes VARCHAR(1000) NOT NULL, 
	quantity INTEGER NOT NULL, 
	unit_price INTEGER NOT NULL, 
	subtotal INTEGER NOT NULL, 
	delivery_charge INTEGER NOT NULL, 
	advance_amount INTEGER NOT NULL, 
	balance_amount INTEGER NOT NULL, 
	zone VARCHAR(60) NOT NULL, 
	status VARCHAR(40) NOT NULL, 
	payment_status VARCHAR(40) NOT NULL, 
	delivery_status VARCHAR(40) NOT NULL, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_orders_moq CHECK (quantity >= 20), 
	CONSTRAINT ck_orders_price CHECK (unit_price > 0), 
	FOREIGN KEY(buyer_id) REFERENCES users (id), 
	FOREIGN KEY(artisan_id) REFERENCES users (id), 
	FOREIGN KEY(product_id) REFERENCES products (id)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- product_images
CREATE TABLE IF NOT EXISTS product_images (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	product_id INTEGER NOT NULL, 
	file_name VARCHAR(120) NOT NULL, 
	original_name VARCHAR(180) NOT NULL, 
	content_type VARCHAR(60) NOT NULL, 
	size_bytes INTEGER NOT NULL, 
	is_primary BOOL NOT NULL, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(product_id) REFERENCES products (id), 
	UNIQUE (file_name), 
	KEY `ix_product_images_product_id` (`product_id`)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- product_pricing
CREATE TABLE IF NOT EXISTS product_pricing (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	product_id INTEGER NOT NULL, 
	material_cost INTEGER NOT NULL, 
	labour_cost INTEGER NOT NULL, 
	labour_hours FLOAT, 
	hourly_wage INTEGER, 
	overhead_cost INTEGER NOT NULL, 
	packaging_cost INTEGER NOT NULL, 
	profit_percent INTEGER NOT NULL, 
	unit_cost INTEGER NOT NULL, 
	profit_amount INTEGER NOT NULL, 
	suggested_price INTEGER NOT NULL, 
	updated_at DATETIME, 
	PRIMARY KEY (id), 
	CONSTRAINT ck_pricing_non_negative CHECK (material_cost >= 0 AND labour_cost >= 0 AND overhead_cost >= 0 AND packaging_cost >= 0 AND profit_percent >= 0), 
	CONSTRAINT ck_pricing_suggested CHECK (suggested_price >= unit_cost), 
	UNIQUE (product_id), 
	FOREIGN KEY(product_id) REFERENCES products (id)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- payments
CREATE TABLE IF NOT EXISTS payments (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	order_id INTEGER NOT NULL, 
	amount INTEGER NOT NULL, 
	kind VARCHAR(16) NOT NULL, 
	method VARCHAR(40) NOT NULL, 
	status VARCHAR(24) NOT NULL, 
	reference VARCHAR(80) NOT NULL, 
	created_at DATETIME, 
	PRIMARY KEY (id), 
	FOREIGN KEY(order_id) REFERENCES orders (id), 
	UNIQUE (reference)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- shipments
CREATE TABLE IF NOT EXISTS shipments (
	id INTEGER NOT NULL AUTO_INCREMENT, 
	order_id INTEGER NOT NULL, 
	carrier VARCHAR(80) NOT NULL, 
	tracking_code VARCHAR(80) NOT NULL, 
	status VARCHAR(40) NOT NULL, 
	updated_at DATETIME, 
	PRIMARY KEY (id), 
	UNIQUE (order_id), 
	FOREIGN KEY(order_id) REFERENCES orders (id), 
	UNIQUE (tracking_code)
)CHARSET=utf8mb4 COLLATE utf8mb4_unicode_ci;

-- default craft categories (skipped if the slug already exists)
INSERT IGNORE INTO product_categories (slug, name, name_bn, description) VALUES ('hogla', 'Hogla Handicrafts', 'হোগলা পাতা হস্তশিল্প', 'Baskets, mats and decor woven from hogla leaf');
INSERT IGNORE INTO product_categories (slug, name, name_bn, description) VALUES ('jute', 'Jute Handicrafts', 'পাট হস্তশিল্প (সোনালী আঁশ)', 'Jute bags, baskets, rugs and decor');
INSERT IGNORE INTO product_categories (slug, name, name_bn, description) VALUES ('water_hyacinth', 'Water-Hyacinth Handicrafts', 'কচুরিপানা হস্তশিল্প', 'Products woven from dried water-hyacinth');
INSERT IGNORE INTO product_categories (slug, name, name_bn, description) VALUES ('bamboo', 'Bamboo Handicrafts', 'বাঁশ হস্তশিল্প', 'Bamboo baskets, furniture and decor');
INSERT IGNORE INTO product_categories (slug, name, name_bn, description) VALUES ('cane', 'Cane Handicrafts', 'বেত হস্তশিল্প', 'Cane furniture, baskets and decor');
INSERT IGNORE INTO product_categories (slug, name, name_bn, description) VALUES ('nakshi_kantha', 'Nakshi Kantha', 'নকশি কাঁথা', 'Hand-stitched quilts, wall pieces and covers');
INSERT IGNORE INTO product_categories (slug, name, name_bn, description) VALUES ('shataranji', 'Shataranji', 'শতরঞ্জি', 'Handloom flat-woven Shataranji rugs');
