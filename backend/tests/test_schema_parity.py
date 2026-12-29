import os
import pathlib
import subprocess
import sys
import uuid
from urllib.parse import urlsplit, urlunsplit

import asyncpg

REQUIRED_INDEXES = {
    "ix_users_email",
    "ix_households_owner_id",
    "ix_household_members_household_id",
    "ix_household_members_user_id",
    "ix_subscriptions_owner_id",
    "ix_subscriptions_household_id",
    "ix_subscriptions_next_billing_date",
    "ix_subscriptions_trial_end_date",
    "ix_warranties_owner_id",
    "ix_warranties_household_id",
    "ix_warranties_warranty_expiry_date",
    "ix_documents_owner_id",
    "ix_documents_household_id",
    "ix_documents_expiry_date",
    "ix_alert_logs_user_id",
    "ix_refresh_tokens_user_id",
}


def _swap_db_url(raw_url: str, db_name: str, *, asyncpg_driver: bool) -> str:
    scheme = "postgresql+asyncpg" if asyncpg_driver else "postgresql"
    parts = urlsplit(raw_url)
    return urlunsplit((scheme, parts.netloc, f"/{db_name}", parts.query, parts.fragment))


async def _introspect(conn: asyncpg.Connection) -> dict[str, set]:
    tables = await conn.fetch(
        "SELECT table_name FROM information_schema.tables "
        "WHERE table_schema = 'public' AND table_type = 'BASE TABLE'"
    )
    columns = await conn.fetch(
        "SELECT table_name, column_name, data_type, udt_name, character_maximum_length, "
        "is_nullable, column_default "
        "FROM information_schema.columns WHERE table_schema = 'public'"
    )
    constraints = await conn.fetch(
        "SELECT rel.relname AS table_name, c.conname AS constraint_name, "
        "c.contype::text AS constraint_type, pg_get_constraintdef(c.oid) AS definition "
        "FROM pg_constraint c "
        "JOIN pg_class rel ON rel.oid = c.conrelid "
        "JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace "
        "WHERE nsp.nspname = 'public'"
    )
    indexes = await conn.fetch(
        "SELECT tablename, indexname, indexdef FROM pg_indexes WHERE schemaname = 'public'"
    )
    return {
        "tables": {r["table_name"] for r in tables},
        "columns": {tuple(r) for r in columns},
        "constraints": {tuple(r) for r in constraints},
        "indexes": {tuple(r) for r in indexes},
        "index_names": {r["indexname"] for r in indexes},
    }


async def test_schema_sql_matches_alembic_head():
    repo_root = pathlib.Path(__file__).resolve().parents[2]
    backend_root = repo_root / "backend"
    schema_sql = (repo_root / "database" / "schema.sql").read_text(encoding="utf-8")

    base_url = os.environ["DATABASE_URL"]
    admin_dsn = urlunsplit(("postgresql",) + urlsplit(base_url)[1:])
    suffix = uuid.uuid4().hex[:10]
    db_sql = f"cl_parity_sql_{suffix}"
    db_alembic = f"cl_parity_alembic_{suffix}"

    admin_conn = await asyncpg.connect(admin_dsn)
    try:
        await admin_conn.execute(f'CREATE DATABASE "{db_sql}"')
        await admin_conn.execute(f'CREATE DATABASE "{db_alembic}"')

        conn_sql = await asyncpg.connect(_swap_db_url(base_url, db_sql, asyncpg_driver=False))
        try:
            await conn_sql.execute(schema_sql)
            sql_meta = await _introspect(conn_sql)
        finally:
            await conn_sql.close()

        alembic_env = {
            **os.environ,
            "DATABASE_URL": _swap_db_url(base_url, db_alembic, asyncpg_driver=True),
        }
        res = subprocess.run(
            [sys.executable, "-m", "alembic", "upgrade", "head"],
            cwd=backend_root,
            env=alembic_env,
            capture_output=True,
            text=True,
        )
        assert res.returncode == 0, f"Alembic upgrade failed:\n{res.stdout}\n{res.stderr}"

        conn_alembic = await asyncpg.connect(
            _swap_db_url(base_url, db_alembic, asyncpg_driver=False)
        )
        try:
            alembic_meta = await _introspect(conn_alembic)
        finally:
            await conn_alembic.close()

        assert len(alembic_meta["tables"]) == 11
        assert sql_meta["tables"] == alembic_meta["tables"]
        assert sql_meta["columns"] == alembic_meta["columns"]
        assert sql_meta["constraints"] == alembic_meta["constraints"]
        assert sql_meta["indexes"] == alembic_meta["indexes"]

        missing_indexes = REQUIRED_INDEXES - alembic_meta["index_names"]
        assert not missing_indexes, f"Missing required indexes: {sorted(missing_indexes)}"
    finally:
        await admin_conn.execute(f'DROP DATABASE IF EXISTS "{db_sql}" WITH (FORCE)')
        await admin_conn.execute(f'DROP DATABASE IF EXISTS "{db_alembic}" WITH (FORCE)')
        await admin_conn.close()
