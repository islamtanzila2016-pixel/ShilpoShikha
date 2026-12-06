"""Writes database/mysql_schema.sql: the MySQL/MariaDB schema generated from the SQLAlchemy models,
plus the seven default craft categories.

    python -m backend.export_mysql_schema

The backend also creates and upgrades these tables itself on startup (init_db), so running the
script is optional; it is for setting a database up by hand or reviewing the structure.
"""

from pathlib import Path

from sqlalchemy.dialects import mysql
from sqlalchemy.schema import CreateTable

from backend import marketplace
from backend.main import Base, use_utf8mb4

OUTPUT = Path(__file__).resolve().parent.parent / "database" / "mysql_schema.sql"
HEADER = """-- ShilpoShikha database schema for MySQL 5.7.7+/8 or MariaDB 10.3+ (utf8mb4 for Bangla text).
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
"""


def build() -> str:
    use_utf8mb4()  # sets the utf8mb4 table options (no database connection needed for that part)
    dialect = mysql.dialect()
    parts = [HEADER]
    for table in Base.metadata.sorted_tables:
        ddl = str(CreateTable(table, if_not_exists=True).compile(dialect=dialect)).strip()
        # Indexes go inside CREATE TABLE: MySQL 8 has no CREATE INDEX IF NOT EXISTS, and this keeps the file re-runnable.
        keys = []
        for index in sorted(table.indexes, key=lambda item: item.name or ""):
            columns = ", ".join(f"`{column.name}`" for column in index.columns)
            keys.append(f"\t{'UNIQUE ' if index.unique else ''}KEY `{index.name}` ({columns})")
        if keys:
            body_end = ddl.rindex("\n)")
            ddl = ddl[:body_end].rstrip() + ", \n" + ", \n".join(keys) + ddl[body_end:]
        parts.append(f"-- {table.name}\n{ddl};\n")
    parts.append("-- default craft categories (skipped if the slug already exists)")
    for slug, name, name_bn, description in marketplace.DEFAULT_CATEGORIES:
        values = ", ".join("'" + value.replace("'", "''") + "'" for value in (slug, name, name_bn, description))
        parts.append(f"INSERT IGNORE INTO product_categories (slug, name, name_bn, description) VALUES ({values});")
    return "\n".join(parts) + "\n"


if __name__ == "__main__":
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT.write_text(build(), encoding="utf-8")
    print(f"Wrote {OUTPUT}")
