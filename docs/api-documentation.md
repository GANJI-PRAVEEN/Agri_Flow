# HTTP API

The base path is /api. JSON responses use objects for individual resources, arrays for lists and an items envelope for paged quotes. Inspect /v3/api-docs or /swagger-ui/index.html on the backend. Use Authorization with the Bearer scheme and the returned JWT. Browser logout clears session storage. A token already issued remains valid for up to four hours.

| Method and path | Access and contract |
| --- | --- |
| POST /auth/register | Public. Supply email, password (8–72 UTF-8 bytes subject to 8 character minimum), profile object. Returns 201 with token, email and role |
| POST /auth/login | Public. Email and password. Same response |
| GET, PUT /farmer/profile | Signed in. Profile contains name, phone (10 digits), village, district, state and pincode (6 digits). PUT replaces all fields |
| GET /commodities, /commodities/{id}, /markets, /markets/{id} | Public active catalogue |
| GET /markets/nearby | Signed in. Required location and optional roundKm maximum, default 100. Returns routable markets ordered by round trip |
| GET /prices, /prices/history | Public observations, newest date first |
| GET /prices/trend | Public. Required commodity id, optional market id and period (Daily, Weekly or Monthly). Returns mean modal price, report count, observed date bounds, source and import timestamp per period |
| GET /prices/latest, /prices/compare | Public latest per market, commodity and variety |
| POST /recommendations/analyze | Signed in. Returns id and snapshot. Automatically stores nonempty comparisons. Empty results have id 0 and warnings |
| GET /recommendations/{id}, /recommendations/history | Owner only. History defaults to 20 per page |
| GET /admin/dashboard, /admin/ingestion-logs | Admin statistics, catalogue, events and paged import logs |
| POST /admin/markets, /admin/commodities | Admin. Supply name and active. Include id to update. Markets also require district, state, minimum and optional paired lat/lon |
| POST /admin/prices/import | Admin. Atomic JSON batch, 1–5000 items in INR/kg. Returns changed count |

Prices support exact state, district, commodity (id), market (id), date (ISO), from (inclusive ISO), page (zero-based) and size (1–500, default 100). Each item includes low, high, modal, price_date, source, demo and updated_at. Pages include total, today, demo and maxAge. An empty page reports zero. Filters precede latest selection.

Example analysis body (substitute an actual catalogue id and variety).

```json
{"location":"508001","commodity":1,"variety":"Standard","quantity":1000,"vehicle":"Mini truck","rate":15,"loading":200,"unloading":200,"other":100}
```

Always specify variety when possible. Omitting it selects the latest observation across varieties per market. Vehicle is descriptive. The entered rate controls costs. Revenue and round-trip transport are individually rounded half-up to paise. Expenses include transport, loading, unloading and other charges. Net per kg uses the original quantity. Zero and negative outcomes remain visible. A tie is reported explicitly.

Import envelope below is schema notation. Replace every field with verified source values.

```text
{"source":"<publisher and dataset>","items":[{"commodity":"<name>","market":"<name>","district":"<district>","state":"<state>","variety":"<variety>","date":"YYYY-MM-DD","low":<number>,"high":<number>,"modal":<number>}]}
```

Invalid inputs return 400, invalid credentials 401, forbidden roles 403, missing records 404, duplicates 409, rate limits 429 and unavailable geocoding 503. Application validation errors include a message. Security filters may return an empty response. Limits are per remote address per instance, 20 heavy requests or 300 ordinary requests per minute. Configure trusted ingress rate limits before scaling. Reverse proxies may share an address.
