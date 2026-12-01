# Meirra API MCP server

[![mcptry](https://mcptry.com/badge/com.meirra/api)](https://mcptry.com/servers/com.meirra/api)

SEO reports, site audits, SERP checks and email verification, paid from a prepaid API wallet.

This repository holds the public connection details for the hosted, remote MCP server `com.meirra/api`. It contains no server code: the server runs at `https://api.meirra.com/mcp` (Streamable HTTP). It is generated from the official MCP Registry entry and the server's own `tools/list`, so it always matches what is served.

- Registry entry: `com.meirra/api` version 1.7.1
- Documentation: https://www.meirra.com/help/api/mcp
- Get an API key: https://www.meirra.com/developers

## Connect

Every call needs a Meirra API key, sent as `Authorization: Bearer <key>`. `initialize`, `tools/list` and `search_docs` work before sign-in.

- Claude Code: see [examples/claude-code.sh](examples/claude-code.sh).
- Cursor: add [examples/cursor-mcp.json](examples/cursor-mcp.json) to `~/.cursor/mcp.json`; the key is read from the `MEIRRA_API_KEY` environment variable.
- VS Code: add [examples/vscode-mcp.json](examples/vscode-mcp.json) to your MCP configuration.
- Any other MCP client: point it at the URL above with the same header.

## Claude plugin

[plugins/meirra](plugins/meirra) is a Claude plugin: the same server by URL, plus skills that teach Claude when and how to use each tool. In Claude Code, install it with `/plugin install meirra --marketplace MeirraTeam/meirra-mcp`.

## Tools

### `get_account`: Get account balance

Read the prepaid API wallet of the account this API key belongs to: the balance, the total added and spent, in pence. Free. Call it before a paid tool to check the balance covers it.

### `run_seo_report`: Run SEO report

Start an SEO report for one URL. Returns a jobId straight away; call get_job with it for the report. Spends credits from the prepaid API wallet at the same price as the REST call; the result states `cost_pence` and `balance_after`.

Arguments:

  - `url` (required)
  - `idempotency_key`: Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.

### `run_site_audit`: Run site audit

Start a site audit of up to options.depth pages (default 10, at most 100) of one site; the price depends on the page count. Returns a jobId straight away; call get_job with it for the audit. Spends credits from the prepaid API wallet at the same price as the REST call; the result states `cost_pence` and `balance_after`.

Arguments:

  - `url` (required)
  - `options`
  - `options.depth`
  - `idempotency_key`: Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.

### `get_job`: Get job result

Read the status and, once complete, the result of a report or audit started by run_seo_report or run_site_audit. Free. Poll until the status is complete or failed.

Arguments:

  - `jobId` (required): The `jobId` returned by run_seo_report or run_site_audit.

### `check_serp`: Check search ranking

Find where a domain ranks in search results for one keyword, in a country (default GB) and language (default en). Spends credits from the prepaid API wallet at the same price as the REST call; the result states `cost_pence` and `balance_after`.

Arguments:

  - `keyword` (required)
  - `domain` (required)
  - `country`
  - `language`
  - `idempotency_key`: Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.

### `verify_email`: Verify email address

Check whether one email address can receive mail: valid, risky, role, free-provider and disposable flags. Spends credits from the prepaid API wallet at the same price as the REST call; the result states `cost_pence` and `balance_after`.

Arguments:

  - `email` (required)
  - `idempotency_key`: Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.

### `search_docs`: Search the API docs

Search the Meirra API documentation in plain language: every operation, authentication (auth.md), llms.txt and the agent skills. Returns the best matching sections, each with the URL to read it in full. Free. Use it to find which tool or endpoint does a task, or how keys, limits and billing work.

Arguments:

  - `query` (required): A question or a few words, in plain language, such as "how do I send my API key".
  - `limit`: How many results to return, best first (1 to 10, default 5).

## Support

Questions and security reports: hello@meirra.com. See [SECURITY.md](SECURITY.md).
