import argparse
import os
import time
import pandas as pd
from collectors.agmarknet import fetch
from processors.clean import clean
from database.store import run


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--csv")
    parser.add_argument("--unit", choices=["kg", "quintal"])
    parser.add_argument("--source")
    parser.add_argument("--schedule", action="store_true")
    args = parser.parse_args()
    if args.csv and not (args.source and args.unit):
        parser.error("CSV requires --source and --unit")
    while True:
        try:
            if args.csv:
                run(args.source, lambda: clean(pd.read_csv(args.csv, dtype=str), args.unit))
            else:
                run("AGMARKNET via data.gov.in", lambda: clean(pd.DataFrame(fetch()), "quintal"))
        except Exception as exc:
            # Requests exceptions may contain the API key in their URL.
            print(f"Import failed ({type(exc).__name__}). Check configuration and data.", flush=True)
            if not args.schedule:
                raise SystemExit(1) from None
        if not args.schedule:
            break
        time.sleep(max(300, int(os.getenv("INTERVAL_SECONDS", "21600"))))


if __name__ == "__main__":
    main()
