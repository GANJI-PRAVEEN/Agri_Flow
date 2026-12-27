"""Build the deployment fixture exclusively from the verified public archive."""
import gzip
import json
import sys
from pathlib import Path

from kaggle_history import collect


if __name__ == "__main__":
    frame = collect("Telangana", Path(sys.argv[1]) if len(sys.argv) > 1 else None)
    if len(frame) != 44606:
        raise ValueError("Unexpected number of public records")
    target = Path(__file__).resolve().parents[1] / "backend/src/main/resources/telangana.jsonl.gz"
    with gzip.GzipFile(filename=str(target), mode="wb", mtime=0) as out:
        for row in frame.itertuples(index=False, name=None):
            out.write((json.dumps(row, default=str, ensure_ascii=False) + "\n").encode())
