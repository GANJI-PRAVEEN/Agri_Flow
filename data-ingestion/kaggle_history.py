"""Load a verified release of the Kaggle AGMARKNET archive, one state at a time."""
import argparse
import hashlib
import io
from pathlib import Path
from zipfile import ZipFile

import pandas as pd
import requests

from database.store import run
from processors.clean import clean

SLUG = "adrianmcmahon/india-onion-tomato-potato-mandi-prices"
SOURCE = "AGMARKNET · Kaggle (Adrian McMahon v1)"
SHA256 = "b3c9aec161d3b4e363255009651cefbf8ec58c17d6c0e176864625a100b02d64"


def normalize(frame):
    rows = frame.loc[frame.flag.isna()].copy()
    rows["variety"] = (rows.variety.fillna("").str.strip() + " · Grade " +
                       rows.grade.fillna("unspecified").str.strip())
    rows["arrival_date"] = rows.arrival_date.dt.strftime("%Y-%m-%d")
    rows = rows.drop_duplicates(["state", "district", "market", "commodity",
                                 "variety", "arrival_date", "min_price", "max_price", "modal_price"])
    # Neither report can be preferred if the same market key has conflicting prices.
    ambiguous = rows.duplicated(["state", "district", "market", "commodity",
                                 "variety", "arrival_date"], keep=False)
    print(f"{len(frame)} reports, {frame.flag.notna().sum()} flagged, "
          f"{ambiguous.sum()} conflicting reports excluded")
    return clean(rows.loc[~ambiguous], "quintal")


def collect(state, archive):
    if archive:
        raw = archive.read_bytes()
    else:
        response = requests.get(f"https://www.kaggle.com/api/v1/datasets/download/{SLUG}",
                                params={"datasetVersionNumber": 1}, timeout=(10, 120))
        response.raise_for_status()
        raw = response.content
    if hashlib.sha256(raw).hexdigest() != SHA256:
        raise ValueError("Unexpected Kaggle release. Check the archive before importing.")
    with ZipFile(io.BytesIO(raw)) as bundle:
        data = bundle.read("mandi_prices_2023_2026.parquet")
    return normalize(pd.read_parquet(io.BytesIO(data), filters=[("state", "=", state)]))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--state", default="Telangana")
    parser.add_argument("--archive", type=Path)
    args = parser.parse_args()
    run(SOURCE, lambda: collect(args.state, args.archive))
