# AgriFlow architecture and delivery plan

1. Version the relational catalogue and observation model with Flyway.
2. Build the stateless API, route adapter, eligibility rules and immutable analysis history.
3. Share the database import contract with the Python collector and scheduled worker.
4. Connect the React client, then verify calculations, authorization, imports and the local stack.

The browser talks only to Spring. Public endpoints expose catalogue data and prices. JWT identity scopes saved analyses. Administrator privileges come from server provisioning. The worker uses its own database connection. Both import paths use the same PostgreSQL function. Only enable demo seeding in a separate development database.

Normalize all quotes to INR/kg. Rank one latest eligible quote per market. Exclude stale prices, missing routes and minimum lot violations. Market modal prices assume the entire lot sells. No demand or yield forecast is implied. OSRM uses OSM roads. Fixture routes are explicitly illustrative. Keep routing outside write transactions. Save input, route and quote values together to preserve results across updates.
