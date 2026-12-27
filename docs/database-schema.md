# Storage model

Flyway owns the schema in backend/src/main/resources/db/migration. Apply changes with new numbered migrations. Monetary observations use PostgreSQL NUMERIC in INR/kg. Dates refer to India. Import times are timestamptz.

| Relation | Identity and relationships |
| --- | --- |
| users | Generated id, unique normalized email, BCrypt hash, FARMER or ADMIN |
| farmer_profiles | One row per user_id with address and phone |
| commodities | Unique name, active flag |
| markets | Unique name/district/state, optional paired latitude/longitude, minimum kg, active flag |
| price_sources | Unique source name and demo marker |
| market_prices | One observation per market, crop, source, variety and date. Foreign keys to the three catalogues. Positive ordered price range |
| quotes | Read view joining prices with source and active catalogue entries |
| farmer_analyses | Owner FK and immutable JSONB input and result snapshot indexed by owner and descending id |
| demo_routes | Synthetic round-trip km keyed by market for the single demo origin |
| ingestion_logs | Import time, source, status, affected rows and safe diagnostic |

The ingest function creates missing catalogue entries and upserts changed quotes. Repeating identical input preserves the update timestamp. Last occurrence wins within a Python batch. Price indexes support date and crop scans. Analysis JSON embeds the original variety, coordinates, market name, route distance, rates, costs, price range and provenance. Reopening a snapshot never joins to mutable catalogue data. Account creation and profile insertion share a transaction. Deactivate records to retain history. Renaming an upstream market can cause future imports under its old name to create another record.

Keep demo and live databases separate. The price API restricts observations by mode, but catalogue tables are shared within a database. Back up before migrations and test restoration separately.
