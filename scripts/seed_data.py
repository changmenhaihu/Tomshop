#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""用 data.sql 初始化 / 重置 tomshop 的演示数据。

机器上没装 mysql 命令行客户端时用这个脚本，效果与
`mysql -u root -p tomshop < data.sql` 一致：
data.sql 开头是按依赖顺序的 DELETE，所以可以反复执行。

用法：
    python scripts/seed_data.py                       # 默认 root@127.0.0.1/tomshop，会提示输密码
    python scripts/seed_data.py -p 你的密码
    python scripts/seed_data.py -p 密码 --check-only   # 只跑一遍校验再回滚，不落库

依赖：pip install pymysql sqlparse
"""

from __future__ import annotations

import argparse
import getpass
import sys
from pathlib import Path

import pymysql
import sqlparse

DB_DIR = Path(__file__).resolve().parent.parent / "src" / "main" / "resources" / "db"


def statements(sql: str) -> list[str]:
    """按分号切成单条语句，跳过注释与空行。"""
    result: list[str] = []
    for raw in sqlparse.split(sql):
        stmt = sqlparse.format(raw, strip_comments=True).strip()
        if not stmt or stmt in (";",):
            continue
        if stmt.upper().startswith("DELIMITER"):
            raise SystemExit("data.sql 里出现了 DELIMITER，这个脚本不支持存储过程，请改用 mysql 客户端")
        result.append(stmt.rstrip(";"))
    return result


def main() -> int:
    parser = argparse.ArgumentParser(description="导入 data.sql")
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=3306)
    parser.add_argument("-u", "--user", default="root")
    parser.add_argument("-p", "--password", default=None, help="不传则交互输入")
    parser.add_argument("--database", default="tomshop")
    parser.add_argument("--file", default=str(DB_DIR / "data.sql"))
    parser.add_argument("--check-only", action="store_true", help="执行后回滚，用于校验 SQL 语法")
    args = parser.parse_args()

    password = args.password if args.password is not None else getpass.getpass("MySQL 密码: ")
    sql_file = Path(args.file)
    if not sql_file.exists():
        raise SystemExit(f"找不到 SQL 文件：{sql_file}")

    stmt_list = statements(sql_file.read_text(encoding="utf-8"))
    print(f"{sql_file.name}：解析出 {len(stmt_list)} 条语句")

    conn = pymysql.connect(
        host=args.host,
        port=args.port,
        user=args.user,
        password=password,
        database=args.database,
        charset="utf8mb4",
        autocommit=False,
    )
    try:
        with conn.cursor() as cur:
            for index, stmt in enumerate(stmt_list, start=1):
                cur.execute(stmt)
                head = " ".join(stmt.split())[:60]
                print(f"  [{index:02d}/{len(stmt_list)}] {head} …")

            cur.execute("SELECT COUNT(*) FROM product_spu")
            spu = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM product_sku")
            sku = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM sys_user")
            users = cur.fetchone()[0]
            cur.execute("SELECT COUNT(*) FROM order_info")
            orders = cur.fetchone()[0]

        if args.check_only:
            conn.rollback()
            print(f"校验通过（已回滚）：SPU {spu} / SKU {sku} / 用户 {users} / 订单 {orders}")
        else:
            conn.commit()
            print(f"导入完成：SPU {spu} / SKU {sku} / 用户 {users} / 订单 {orders}")
            print("演示账号：admin/admin123，lihao/123456")
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()
    return 0


if __name__ == "__main__":
    sys.exit(main())
