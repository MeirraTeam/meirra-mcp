---
name: check-ranking
description: Find where a website ranks in search results for one or more keywords with the Meirra connector, in a chosen country and language. Use when the user asks where they rank, what position a domain holds for a search term, or how they compare for a keyword.
license: MIT
---

# Check search ranking

Use `check_serp` to find the position of one domain for one keyword. Each keyword is one paid call.

## Steps

1. Get the domain without `https://` or a path (for example `example.com`), the keywords, and the market. The defaults are country `GB` and language `en`; ask before you assume them when the user's market is unclear.
2. For more than five keywords, say how many paid calls that is and confirm before you start.
3. Call `get_account` (free) first when there are several keywords, to check the balance covers them all.
4. Call `check_serp` once per keyword, with `keyword`, `domain`, `country` and `language`. Give each call its own `idempotency_key` and reuse it only to retry that same call.

## How to report the result

- A short table: keyword, position (or "not in the results checked"), and the ranking URL when there is one.
- Then two or three observations, such as keywords just outside the first page that are worth working on.
- State the total cost from the `cost_pence` of each result.
- A position is a snapshot for that country and language today; say so if the user treats it as fixed.
