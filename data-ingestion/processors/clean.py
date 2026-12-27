from decimal import Decimal
from datetime import datetime
from zoneinfo import ZoneInfo
import pandas as pd

NAMES = ["commodity", "market", "district", "state", "variety"]
PRICES = ["min_price", "max_price", "modal_price"]


def clean(frame, unit):
    if frame.empty or unit not in ("kg", "quintal"):
        raise ValueError("No records or unknown unit")
    frame = frame.copy()
    frame.columns = frame.columns.str.strip().str.lower()
    if "variety" not in frame:
        frame["variety"] = ""
    for key in NAMES:
        frame[key] = frame[key].fillna("").astype(str).str.split().str.join(" ")
        if key != "variety" and frame[key].eq("").any():
            raise ValueError("Missing name")
    if "unit" in frame and not frame.unit.str.lower().eq(unit).all():
        raise ValueError("Unexpected units")
    today = datetime.now(ZoneInfo("Asia/Kolkata")).date()

    def date(raw):
        s = str(raw).strip()
        result = datetime.strptime(s, "%d/%m/%Y" if "/" in s else "%Y-%m-%d").date()
        if result > today or result.year < 1900:
            raise ValueError("Invalid date")
        return result

    frame["arrival_date"] = frame.arrival_date.map(date)
    for key in PRICES:
        frame[key] = frame[key].map(lambda x: Decimal(str(x)) / (100 if unit == "quintal" else 1))
        if not frame[key].map(lambda x: x.is_finite() and 0 < x < 100000000).all():
            raise ValueError("Invalid price")
    if not ((frame.min_price <= frame.modal_price) & (frame.modal_price <= frame.max_price)).all():
        raise ValueError("Invalid price range")
    identity = NAMES + ["arrival_date"]
    return frame[identity + PRICES].drop_duplicates(identity, keep="last")
