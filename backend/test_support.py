"""Test database selection.

By default every test uses a fresh in-memory SQLite database. Set TEST_DATABASE_URL to run the same
tests against MySQL/MariaDB, e.g.
    TEST_DATABASE_URL="mysql+pymysql://user:password@127.0.0.1:3306/shilpo_test?charset=utf8mb4"
The database named there is emptied before each test, so never point it at real data.
"""

import os

from sqlalchemy import create_engine, inspect


def fresh_engine():
    url = os.getenv("TEST_DATABASE_URL")
    if not url:
        return create_engine("sqlite://")
    engine = create_engine(url, pool_pre_ping=True)
    tables = inspect(engine).get_table_names()
    with engine.begin() as connection:
        connection.exec_driver_sql("SET FOREIGN_KEY_CHECKS=0")
        for table in tables:
            connection.exec_driver_sql(f"DROP TABLE `{table}`")
        connection.exec_driver_sql("SET FOREIGN_KEY_CHECKS=1")
    return engine


def column_names(engine, table):
    return {column["name"] for column in inspect(engine).get_columns(table)}
