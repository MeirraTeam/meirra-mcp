---
name: seo-report
description: Run an SEO report on one web page or a technical SEO audit of a whole site with the Meirra connector, then explain what to fix first. Use when the user asks to check, audit or review the SEO of a URL or website, or asks why a page is not ranking.
license: MIT
---

# SEO report and site audit

Use the Meirra connector to check one page or a whole site, then turn the result into a short list of fixes.

## Pick the tool

- One page (a landing page, a blog post, the home page): `run_seo_report` with `url`.
- A whole site, or "audit my site": `run_site_audit` with `url` and `options.depth`, the number of pages to crawl (default 10, at most 100). Ask the user how many pages they want before you go above the default, because the cost depends on the page count.

## Steps

1. Check the URL is complete, with `https://`. Ask if the user gave only a brand name.
2. Call `get_account` (free) to read the wallet balance. If it cannot cover the run, tell the user and stop; do not retry.
3. Start the run once. Pass an `idempotency_key` you make up for this request, and reuse the same key if you have to retry, so a retry is not billed twice.
4. The tool returns a `jobId` straight away. Call `get_job` with it until the status is `complete` or `failed`. Wait a few seconds between calls; an audit of many pages takes longer.
5. Report what the run cost: the result states `cost_pence` and `balance_after`.

## How to report the result

- Lead with the three to five issues that matter most for search visibility, most important first, each with the page it affects and the concrete fix.
- Group the rest by theme (titles and descriptions, headings, links, speed, indexing) instead of listing every check.
- Say plainly what is already good, briefly.
- Do not invent numbers that are not in the result. If the job failed, say so and give the reason the result states.
