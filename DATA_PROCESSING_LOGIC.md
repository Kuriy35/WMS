# Data Processing Logic: Warehouse Management System

This document outlines the systematic processes for extracting, transforming, loading (ETL), and generating the mock and dynamic data for the Warehouse Management System.

---

## 1. Data Extraction & Fallback Architecture

### Primary Extraction: Open Food Facts API (Localized)
The initialization system dynamically fetches realistic manufacturing data from external API resources (`world.openfoodfacts.org`). The extraction pipeline is specifically tuned for the Ukrainian market:
- **Localization:** Requests are filtered using `cc=ua` (country code) and `lc=uk` (language code) to prioritize regional products.
- **Name Cleanup:** 
    - Products with names containing only numbers or technical symbols are automatically skipped.
    - Names are truncated to exactly **50 characters** for UI consistency.
    - The first letter of every product name is capitalized.
- **Resilience:** If valid records retrieved from the API are fewer than `300`, the system gracefully switches to the local fallback.

### Resilience & Failover: Embedded CSV
If the API fails or returns insufficient localized data:
- The system invokes an embedded resource payload (`fallback.csv`).
- This pre-fetched dataset ensures the system always has at least hundreds of valid records available for a fresh start.

---

## 2. Transformation Pipeline

### Category Simplification
Incoming heterogeneous category strings from the API are mapped into 6-8 simplified Ukrainian groups to maintain a clean warehouse taxonomy:
- **Напої** (Beverages, Water, Juice)
- **Молочні продукти** (Dairy, Cheese, Yogurt)
- **Кондитерські вироби** (Sweets, Snacks, Chocolate)
- **Бакалія** (Groceries, Grains - Default)
- **Хімія** (Cleaning, Chemicals)
- **Офісні товари** (Office supplies, Stationery)

### SKU & Metrical Integrity
- **SKU Generation:** Uses isolated prefix-mapped counters (e.g., `НАП-00001`) to prevent collisions across similar categories.
- **Unit Volume:** Calculated programmatically (`0.001` to `0.200` $m^3$) to power physical capacity validation.

---

## 3. Heuristic Generation Rules

### Idempotency
Data initialization triggers an ordered **TRUNCATE RESTART IDENTITY CASCADE** prior to the ETL process, ensuring fresh IDs and a clean slate for every run.

### Randomized Expiry Tiers
To populate Dashboard analytics accurately, `Batches` are injected using a tiered randomization:
- **Critical End-of-Life (20%):** Expiry within `< 30 days`.
- **Near-term Spoilage (30%):** Expiry within `30-90 days`.
- **Nominal Safe Baseline (50%):** Expiry spanning `>= 90 days`.

---

## 4. Operational Business Validations 

### Storage Integrity & Safety Margins
To prevent "Capacity Overflow" crashes and satisfy the database trigger `fn_update_stock()`, the generator applies strict bounds:
- **15% Safety Margin:** The software check blocks any inbound movement that would exceed **85%** of a cell's physical capacity.
- **Real-time Tracking:** The system tracks `pendingVolumes` during document generation to account for lines that are not yet committed to the database.
- **Resilient Loops:** If a cell is full, the system attempts to find an alternative cell in the same warehouse. If no space is found, the specific detail line is skipped using a `try-catch` block, allowing the overall process to complete successfully.

---

## 5. Domain Table Boundaries 

By architecture enforcement rule, heavy entities (`product`, `document`, and `app_user`) enforce a strict maximum limit of precisely **10 discrete fields**, normalizing metadata across the relational structure.
