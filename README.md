# AgriFlow

A farmer can compare what remains after selling a lot at different mandis. Browse prices anonymously, register to analyze a trip, then reopen the saved quote and cost breakdown. Admins can manage markets, lot minimums, coordinates and commodities, import verified prices and inspect activity.

## Start locally

Copy `.env.example` to `.env`, set independent random values for PGPASSWORD and JWT_SECRET (at least 32 bytes for signing), and run the following from the repository root with Docker running.

```sh
docker compose up --build -d
docker compose logs -f backend
```

Open [AgriFlow](http://localhost:5173) after Spring starts. [Swagger UI](http://localhost:8080/swagger-ui/index.html) runs separately. For native Windows, macOS or Linux, follow the [setup guide](docs/setup-guide.md).

After Spring starts, run `docker compose --profile live run --build --rm --entrypoint python ingestion kaggle_history.py` and refresh the dashboard. This imports [Kaggle market history](docs/kaggle.md) for Telangana. The archive is for price analysis only. Selling recommendations require current data and routing. Set DEMO_MODE=true only for a separate synthetic test database.

## Included

- React, Vite, TypeScript, Tailwind, Recharts, Lucide, Router and Axios. Responsive overview, daily/weekly/monthly trends, filters, ranked recommendations, comparison and saved analyses.
- Java 17+ Spring Boot REST API with Spring Security, BCrypt, JWT, JPA accounts, parameterized JDBC reporting, validation, Flyway, OpenAPI and PostgreSQL.
- Pandas and Requests collector for the [government market price dataset](https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi), transactional CSV ingestion, scheduler, duplicate protection and status logs.
- Nominatim-compatible origin search and OSRM road routing using OpenStreetMap data. Production needs configured services and verified market coordinates.

See [setup, tests and deployment](docs/setup-guide.md), [architecture](docs/architecture.md), [schema](docs/database-schema.md), [API guide](docs/api-documentation.md) and [migration](backend/src/main/resources/db/migration/V1__schema.sql).
