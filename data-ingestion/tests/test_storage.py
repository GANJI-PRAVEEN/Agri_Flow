import os
from pathlib import Path
import uuid
import pandas as pd
import psycopg
import pytest
from database.store import run
from processors.clean import clean


@pytest.mark.skipif(os.getenv("TEST_POSTGRES") != "true", reason="Requires test PostgreSQL")
def test_csv_transaction(monkeypatch, tmp_path):
    schema = "test_" + uuid.uuid4().hex
    root = Path(__file__).resolve().parents[2]
    csv = tmp_path / "input.csv"
    header = (root / "data-ingestion/template.csv").read_text().strip()
    csv.write_text(header + "\nFixture,Market,D,S,Test,2024-01-01,1000,3000,2000\n")
    with psycopg.connect(autocommit=True) as db:
        db.execute(f"create schema {schema}")
        try:
            db.execute(f"set search_path to {schema}")
            db.execute((root / "backend/src/main/resources/db/migration/V1__schema.sql").read_text())
            monkeypatch.setenv("PGOPTIONS", f"-c search_path={schema}")
            for _ in range(2):
                run("Test only", lambda: clean(pd.read_csv(csv, dtype=str), "quintal"))
            assert db.execute("select modal from quotes").fetchall() == [(20,)]
            assert db.execute("select rows from ingestion_logs order by id").fetchall() == [(1,), (0,)]
            with pytest.raises(ValueError):
                run("Test only", lambda: clean(pd.DataFrame(), "kg"))
            assert db.execute("select count(*) from ingestion_logs where status='FAILED'").fetchone()[0] == 1
        finally:
            db.execute(f"drop schema {schema} cascade")
