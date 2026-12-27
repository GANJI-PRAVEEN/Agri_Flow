# Kaggle market history

The Ministry of Agriculture and Farmers Welfare publishes the [AGMARKNET variety-wise daily market prices](https://data.gov.in/resource/variety-wise-daily-market-prices-data-commodity). Adrian McMahon compiled [India Onion, Tomato & Potato Mandi Prices, version 1](https://www.kaggle.com/datasets/adrianmcmahon/india-onion-tomato-potato-mandi-prices) from the government feed. Attribution and reuse terms are described in the [Government Open Data License – India](https://data.gov.in/government-open-data-license-india). The Kaggle publisher normalized market names and marked suspect observations. The archive ends on 3 December 2026.

## Reproduce the import

Start Spring first to apply both migrations. Use DEMO_MODE=false and the PostgreSQL connection variables in the [setup guide](setup-guide.md). From data-ingestion, install requirements and run:

```sh
python kaggle_history.py
```

Alternatively, use `python kaggle_history.py --archive /path/to/original.zip --state Telangana`. The importer verifies the exact SHA-256 of version 1 before reading the Parquet file. No Kaggle token was required for the tested public download. Other states can be imported individually using their published names. Repeat runs are idempotent. The data.gov.in scheduler runs separately for current prices.

## Telangana analysis

AgriFlow selected 44,798 Telangana reports. It excluded 58 reports flagged by the publisher, removed 92 duplicate observations after normalization, and excluded 42 conflicting reports that could not be distinguished by market, district, crop, variety, grade and date. The 44,606 retained observations span 1 January 2023 to 3 December 2026. There are 65 distinct market and district combinations. Some names may refer to the same physical mandi after renaming.

| Crop | Observations | Markets | Mean modal price on 3 Dec 2026 | Markets reporting that day |
| --- | ---: | ---: | ---: | ---: |
| Tomato | 20,501 | 59 | ₹19.16/kg | 22 |
| Potato | 13,223 | 46 | ₹19.31/kg | 15 |
| Onion | 10,882 | 44 | ₹38.08/kg | 11 |

Prices are divided by 100 to convert rupees per quintal to rupees per kg. Averages give every retained report equal weight. They do not account for volumes sold, and different markets and grades can contribute in each period. Tomato averaged ₹24.64/kg across 741 reports in October 2026 and ₹22.57/kg across 694 reports in November 2026. December is incomplete.

The dashboard compares markets for the selected crop on its latest recorded date. Price Trends can filter by market and aggregate by day, Monday-based week or month. Missing intervals have no imputed values. The original date is distinct from the database import timestamp. All rows from this archive are excluded from selling recommendations even if the freshness cutoff changes.

For the browser integration test run `npx playwright test history.spec.ts` from frontend with KAGGLE_TEST=1 against the Telangana-only archive and the local running services. The test checks the dashboard, Miryalguda market filter and all three intervals.
