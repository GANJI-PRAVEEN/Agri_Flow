# Run and deploy AgriFlow

## Environment

Copy .env.example to .env at the repository root. Compose reads this file. For native execution export the same variables in each terminal. Use different, randomly generated values for PGPASSWORD and JWT_SECRET. For example run `python -c "import secrets; print(secrets.token_hex(32))"` twice. Keep passwords, signing keys and the data.gov.in key outside source control. Set FRONTEND_URL to exact allowed origins separated by commas without spaces or trailing slashes. Do not put secrets in VITE variables.

For admin access set ADMIN_EMAIL to an unused email and ADMIN_PASSWORD to a random 12–72 byte password on first startup. Existing accounts are never promoted by this setting. Remove the bootstrap credentials from the environment after creation. Sign in normally, then open Admin Dashboard. A farmer creates a separate account from the website.

## Containers

Start Docker Desktop or Docker Engine with Compose v2. From the root run:

```sh
docker compose config --quiet
docker compose up -d --build
docker compose logs -f backend
```

Open http://localhost:5173 after the backend starts. API docs are at http://localhost:8080/swagger-ui/index.html. Nginx forwards /api. Stop with `docker compose down`. PostgreSQL data persists in a named volume. Demo fixtures are dated once at initial load, then age normally. For a fresh independent demo, stop the stack and use a new Compose project name such as `docker compose -p anotherdemo up -d --build`. Do not reuse a demo volume for real imports.

## Native development

Use Java 17 or 21, Maven 3.9+, Node 24, Python 3.12+ and PostgreSQL 17. Set JAVA_HOME to the JDK and check mvn -v. Create an empty database owned by a dedicated role using an administrator connection, for example in psql:

```sql
CREATE ROLE agriflow LOGIN;
\password agriflow
CREATE DATABASE agriflow OWNER agriflow;
```

Use the password assigned above as PGPASSWORD. In PowerShell 7, load the local file in each terminal from the root using the following snippet. This accepts plain unquoted values and skips comments.

```powershell
Get-Content .env | ForEach-Object {
  if ($_ -match '^([A-Z_]+)=(.*)$') {
    [Environment]::SetEnvironmentVariable($Matches[1], $Matches[2], 'Process')
  }
}
```

For a trusted shell-compatible file on Unix use `set -a; . ./.env; set +a`. Start these in separate terminals.

```sh
mvn -f backend/pom.xml spring-boot:run
```

```sh
cd frontend
npm ci
npm run dev -- --host 127.0.0.1 --port 5173
```

Vite proxies /api to localhost:8080. If changing PORT, set BACKEND_URL to the backend origin before starting Vite. Set VITE_API_URL only for direct browser-to-backend connections and include /api.

After migrations finish, prepare the worker in a third terminal.

```sh
cd data-ingestion
python -m venv .venv
# Windows PowerShell
.\.venv\Scripts\Activate.ps1
# On Unix use source .venv/bin/activate instead
python -m pip install -r requirements.txt
python -m pytest -q
```

## Import verified observations

For [Kaggle historical prices](kaggle.md), run `python kaggle_history.py` inside data-ingestion with the virtual environment and PostgreSQL variables active. The default mode is now DEMO_MODE=false. The demo browser test requires a separate instance started with DEMO_MODE=true.

Use a separate database and DEMO_MODE=false for these steps. The catalogue is populated on import. The dashboard does not silently switch to synthetic data if the API fails. For a manual CSV use the header in data-ingestion/template.csv, UTF-8, a single unit, ISO dates or DD/MM/YYYY, and unformatted numeric rupee amounts. Variety is optional. Supply a meaningful source including dataset and publisher. The importer rejects the entire batch on invalid rows and records failure. The same quote imported twice counts as zero changes on the second run.

```sh
# In data-ingestion with the virtual environment active
python main.py --csv /path/verified.csv --unit quintal --source "Publisher and dataset"
# Or from the root after putting the file in imports/
docker compose --profile live run --rm ingestion --csv /imports/verified.csv --unit kg --source "Publisher and dataset"
```

Set DATA_GOV_KEY from the [government portal](https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi). The collector requests the current daily market price resource, interprets the feed as INR/quintal and divides by 100. Confirm the resource id, units and access terms before enabling it. PRICE_STATE limits the collection to a state. Leave it empty for all states. No scraping is performed.

Run `python main.py` once or `python main.py --schedule` for repeated collection (INTERVAL_SECONDS defaults to 21600, minimum 300). With Docker, first start the database and backend, wait for Flyway to finish, then run `docker compose --profile live up -d --build ingestion`. Run only one scheduler. Review status and row counts in the admin screen. A failed fetch preserves earlier quotes. The scheduler retries on the next interval.

## Road distances

Enter verified market latitude and longitude in Admin Dashboard. Set GEOCODER_URL to a Nominatim-compatible base serving /search and OSRM_URL to a driving router base serving /route/v1/driving. Use self-hosted or authorized services, no trailing slash, and set GEO_USER_AGENT to an identifying application name and contact. Farmer-entered locations are sent to the configured geocoder and coordinates to the router. Obtain appropriate consent and display provider attribution. Verify the returned place before acting on the recommendation. Ambiguous names resolve to the first Indian result. Unroutable markets are excluded. Straight-line distance is never substituted.

The default cutoff MAX_PRICE_AGE_DAYS=3 is inclusive and uses India calendar dates. Change it to reflect your freshness policy. Rates are supplied by the farmer. Demand, actual quantity sold, production costs and future prices are not predicted.

## Tests

Use an isolated disposable PostgreSQL database. TEST_POSTGRES=true enables database tests which seed demo records. Never point these tests at production.

```sh
mvn -f backend/pom.xml test
cd data-ingestion
python -m pytest -q
cd ../frontend
npm ci
npm test
npm run build
# With Chrome installed and demo services running on 127.0.0.1:5173
npx playwright test
```

Set the flag in PowerShell with `$env:TEST_POSTGRES='true'` or on Unix with `export TEST_POSTGRES=true`. Without it database tests skip. The browser test creates a random farmer and a saved comparison. The Python integration test uses a temporary schema and needs database CREATE privilege.

## Hosted deployment

1. Provision managed PostgreSQL, require TLS and verify certificates. Use a fresh database and backups. Configure JDBC_URL with the PostgreSQL JDBC format and PGUSER/PGPASSWORD on Render. Set the worker's PGHOST, PGPORT, PGDATABASE, PGUSER, PGPASSWORD and PGSSLMODE separately. Prefer a restricted worker role with only the needed table, sequence and function permissions.
2. On Render create a Docker web service rooted at backend. Set JWT_SECRET, FRONTEND_URL, DEMO_MODE=false, freshness and routing settings. The app reads PORT. Verify /api/markets and migrations before enabling imports. Disable public documentation via SPRINGDOC_API_DOCS_ENABLED=false and SPRINGDOC_SWAGGER_UI_ENABLED=false if required.
3. Deploy frontend on Vercel with the Vite preset, npm ci, npm run build and dist. Set VITE_API_URL to the public HTTPS backend URL ending in /api before building. Configure the final Vercel origin on the backend and redeploy. vercel.json handles history navigation.
4. Deploy data-ingestion as a Render Docker background worker with the live API configuration after schema setup. Monitor failed jobs and quote age, and verify source prices and road distances against known samples.
5. Before public traffic, load-test your region, configure TLS and trusted proxy limits, audit dependencies, establish retention policies and validate backup recovery. Current routing is sequential and historical charts fetch pages client-side. Large national datasets will need server-side aggregation and batched routing. The browser request timeout is 60 seconds. No hosted services are provisioned by this repository.
