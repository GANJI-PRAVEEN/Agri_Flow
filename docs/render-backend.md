# Render backend preview

Use the repository root render.yaml on the deploy-backend branch. The Blueprint creates an API and private PostgreSQL 17 database in Singapore. No frontend or scheduled worker is included. Automatic deployments are off. Review subsequent changes before deploying.

The free database expires after 30 days. Use a durable plan and configure backups before collecting real user information. See [Render free service limits](https://render.com/docs/free).

The deployment imports the public [Telangana archive](kaggle.md) once in a transaction. Regenerate the compressed resource with `python data-ingestion/export_history.py` in the ingestion environment. The archive is derived solely from the pinned public Kaggle release. The import never reads local accounts, trip history or credentials. The database stores the successful release marker in ingestion_logs.

Render injects PGHOST, PGPORT, PGDATABASE, PGUSER and PGPASSWORD and generates JWT_SECRET. The service binds to PORT. Keep DEMO_MODE false and IMPORT_TELANGANA_HISTORY true. Swagger is disabled. Set FRONTEND_URL to the eventual Vercel HTTPS origin before testing cross-origin browser requests. Current recommendations also require recent non-archived rates, market coordinates and routing configuration.

Verify GET /health returns UP, GET /api/prices/history?size=1 reports 44606 observations on initial deployment and GET /api/admin/dashboard rejects anonymous requests. The service can take time to wake after inactivity.
