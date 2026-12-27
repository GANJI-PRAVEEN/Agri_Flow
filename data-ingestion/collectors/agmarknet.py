import os
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

URL = "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"


def records(payload):
    if not isinstance(payload, dict) or not isinstance(payload.get("records"), list):
        raise ValueError("Invalid data.gov.in response")
    if any(not isinstance(row, dict) for row in payload["records"]):
        raise ValueError("Invalid record")
    return payload["records"]


def fetch():
    key = os.environ["DATA_GOV_KEY"]
    if not key:
        raise ValueError("Missing key")
    with requests.Session() as session:
        retry = Retry(total=3, backoff_factor=1, status_forcelist=[429, 502, 503, 504])
        session.mount("https://", HTTPAdapter(max_retries=retry))
        offset = 0
        for _ in range(500):
            params = {"api-key": key, "format": "json", "limit": 500, "offset": offset}
            if os.getenv("PRICE_STATE"):
                params["filters[state]"] = os.environ["PRICE_STATE"]
            response = session.get(URL, params=params, timeout=(5, 40))
            response.raise_for_status()
            payload = response.json()
            batch = records(payload)
            if not batch:
                if offset < int(payload.get("total", 0)):
                    raise ValueError("Incomplete collection")
                return
            yield from batch
            offset += len(batch)
            if "total" in payload and offset >= int(payload["total"]):
                return
        raise ValueError("Collection exceeds safety limit")
