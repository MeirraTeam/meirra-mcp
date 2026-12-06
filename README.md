# Meirra API MCP server

[![mcptry](https://mcptry.com/badge/com.meirra/api)](https://mcptry.com/servers/com.meirra/api) [![Glama](https://glama.ai/mcp/servers/MeirraTeam/meirra-mcp/badge)](https://glama.ai/mcp/servers/MeirraTeam/meirra-mcp)

SEO reports, site audits, SERP checks and email verification, paid from a prepaid API wallet.

This repository holds the public connection details for the hosted MCP server `com.meirra/api` at `https://api.meirra.com/mcp` (Streamable HTTP), and a small open-source local server that offers the same tools over stdio. The local server has no dependencies at run time and calls only the public Meirra REST API at `https://api.meirra.com` with your own API key. Everything here is generated from the official MCP Registry entry, the server's own `tools/list` and the public API description, so it always matches what is served.

- Registry entry: `com.meirra/api` version 1.11.0
- Documentation: https://www.meirra.com/help/api/mcp
- Get an API key: https://www.meirra.com/developers

## Quick start

1. Get an API key at https://www.meirra.com/developers and export it as `MEIRRA_API_KEY`.
2. Add the server to your MCP client by URL:

```json
{
  "mcpServers": {
    "meirra": {
      "url": "https://api.meirra.com/mcp",
      "headers": {
        "Authorization": "Bearer ${env:MEIRRA_API_KEY}"
      }
    }
  }
}
```

3. Ask your assistant to call `get_account` to check the connection and your balance.

## Connect

- Claude Code: see [examples/claude-code.sh](examples/claude-code.sh).
- Cursor: add [examples/cursor-mcp.json](examples/cursor-mcp.json) to `~/.cursor/mcp.json`; the key is read from the `MEIRRA_API_KEY` environment variable.
- VS Code: add [examples/vscode-mcp.json](examples/vscode-mcp.json) to your MCP configuration.
- Any other MCP client: point it at the URL above with the same header, or run the local server below.

## Run it locally (stdio)

The local server in [src](src) offers the same 12 tools over stdio. It needs Node.js 20 or later, has no dependencies at run time, and sends each call to the matching public REST endpoint at `https://api.meirra.com` with your key; it contacts nothing else.

```sh
npm install
npm test
node dist/src/index.js   # reads MEIRRA_API_KEY from the environment
```

Or build and run the [Dockerfile](Dockerfile), which also runs the tests:

```sh
docker build -t meirra-mcp .
docker run -i --rm -e MEIRRA_API_KEY meirra-mcp
```

To start it from an MCP client, use the command form:

```json
{
  "mcpServers": {
    "meirra": {
      "command": "docker",
      "args": [
        "run",
        "-i",
        "--rm",
        "-e",
        "MEIRRA_API_KEY",
        "meirra-mcp"
      ]
    }
  }
}
```

Without a key, `initialize` and `tools/list` still work, and each tool answers with a message saying how to set `MEIRRA_API_KEY` instead of calling the API.

## Authentication

Every tool call, free or paid, needs a Meirra API key, sent as `Authorization: Bearer <key>` (or `x-api-key: <key>`). `initialize` and `tools/list` work without a key, so a client can list the tools first. Keep the key in an environment variable; never put it in a shared configuration file.

## Pricing

Paid tools spend credits from a prepaid API wallet at the same price as the matching REST call. Through the hosted server every result states `cost_pence` and `balance_after`; the local server returns the REST answer, so call `get_account` there to see the balance. An optional `idempotency_key` makes a retry safe: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Read-only tools are free.

## Claude plugin

[plugins/meirra](plugins/meirra) is a Claude plugin: the same server by URL, plus skills that teach Claude when and how to use each tool. In Claude Code, install it with `/plugin install meirra --marketplace MeirraTeam/meirra-mcp`.

## Tools

The descriptions below are the hosted server's. The local server offers the same tools and arguments; where a description says a result states `cost_pence` and `balance_after`, the local server says to call `get_account` for the balance instead.

| Tool | What it does | Read-only | Idempotent |
| --- | --- | --- | --- |
| `get_account` | Get account balance | yes | yes |
| `run_seo_report` | Run SEO report | no | no |
| `run_site_audit` | Run site audit | no | no |
| `get_job` | Get job result | yes | yes |
| `list_jobs` | List my jobs | yes | yes |
| `cancel_job` | Cancel a pending job | no | yes |
| `check_serp` | Check search ranking | no | no |
| `verify_email` | Verify email address | no | no |
| `search_docs` | Search the API docs | yes | yes |
| `list_event_types` | List my event types | yes | yes |
| `get_availability` | Get bookable slots | yes | yes |
| `list_bookings` | List my bookings | yes | yes |

### `get_account`: Get account balance

Read the prepaid API wallet of the account this API key belongs to: the balance, the total added and spent, in pence. Free. Call it before a paid tool to check the balance covers it.

### `run_seo_report`: Run SEO report

Start an SEO report for one URL. Returns a jobId straight away; call get_job with it for the report. To find where a domain ranks for one keyword, use check_serp instead. Spends credits from the prepaid API wallet at the same price as the REST call; the result states `cost_pence` and `balance_after`.

Arguments:

  - `url` (required): The full URL of the page to report on, including https://.
  - `idempotency_key`: Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.

### `run_site_audit`: Run site audit

Start a site audit of up to options.depth pages (default 10, at most 100) of one site; the price depends on the page count. Returns a jobId straight away; call get_job with it for the audit. Spends credits from the prepaid API wallet at the same price as the REST call; the result states `cost_pence` and `balance_after`.

Arguments:

  - `url` (required): The full URL of the site to audit, including https://; the audit starts from this page.
  - `options`: Optional audit settings.
  - `options.depth`: How many pages to scan, 1 to 100 (default 10). The price depends on this page count.
  - `idempotency_key`: Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.

### `get_job`: Get job result

Read the status and, once complete, the result of a report or audit started by run_seo_report or run_site_audit. Free. Poll until the status is complete or failed.

Arguments:

  - `jobId` (required): The `jobId` returned by run_seo_report or run_site_audit.

### `list_jobs`: List my jobs

List the async jobs this account started (SEO reports, site audits, page fetches, AI batches), newest first: id, status, type, start and finish times. Optionally only one status (pending, queued, running, completed, failed, cancelled); page with limit and offset. Free and read-only, no result bodies. Use it to find a lost jobId or see what is still pending; read a result with get_job, stop a pending job with cancel_job.

Arguments:

  - `status`: Only jobs in this status. Omit for every status.
  - `limit`: How many jobs to return, newest first (1 to 100, default 20). `hasMore` says when more exist.
  - `offset`: How many of the newest jobs to skip, for the next page (default 0).

### `cancel_job`: Cancel a pending job

Cancel a report or audit that is still pending, before a worker picks it up. Free: a cancel never charges, and the charge taken when the job started goes back to the wallet; `refund` in the result says what happened (an AI batch is billed per success, so nothing was taken). A queued, running, completed or failed job cannot be cancelled. Repeating it on a cancelled job changes nothing.

Arguments:

  - `jobId` (required): The `jobId` of a pending job, as returned by run_seo_report, run_site_audit or list_jobs.

### `check_serp`: Check search ranking

Find where a domain ranks in search results for one keyword, in a country (default GB) and language (default en); the answer comes back in this call. For a full SEO report on one page, use run_seo_report instead. Spends credits from the prepaid API wallet at the same price as the REST call; the result states `cost_pence` and `balance_after`.

Arguments:

  - `keyword` (required): The search phrase to look up, exactly as a searcher would type it.
  - `domain` (required): The domain to find in the results, without https:// or a path, such as "example.com".
  - `country`: The country to search from, as an ISO 3166 code such as "GB" or "US" (default GB).
  - `language`: The search language, as a language code such as "en" or "de" (default en).
  - `idempotency_key`: Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.

### `verify_email`: Verify email address

Check whether one email address can receive mail: valid, risky, role, free-provider and disposable flags. Spends credits from the prepaid API wallet at the same price as the REST call; the result states `cost_pence` and `balance_after`.

Arguments:

  - `email` (required): The one email address to check, such as "jane@example.com".
  - `idempotency_key`: Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.

### `search_docs`: Search the API docs

Search the Meirra API documentation in plain language: every operation, authentication (auth.md), llms.txt and the agent skills. Returns the best matching sections, each with the URL to read it in full. Free. Use it to find which tool or endpoint does a task, or how keys, limits and billing work.

Arguments:

  - `query` (required): A question or a few words, in plain language, such as "how do I send my API key".
  - `limit`: How many results to return, best first (1 to 10, default 5).

### `list_event_types`: List my event types

List the active event types of this account's booking calendar: id, name, description, duration in minutes, and whether a booking needs your confirmation or is paid by the guest. Free and read-only. Use an id with get_availability. The calendar tools only read: guests book through your booking page, and no MCP tool creates or changes a booking.

### `get_availability`: Get bookable slots

Read the slots a guest could book for one of your active event types, from a date for up to 14 days, in a time zone (default UTC); slot times are UTC. Free and read-only: it books nothing.

Arguments:

  - `eventTypeId` (required): The `id` of one of your active event types, from GET /v1/calendar/event-types (MCP list_event_types).
  - `from` (required): The first day to read, as YYYY-MM-DD in `timeZone`.
  - `days`: How many days to read from `from` (1 to 14, default 7).
  - `timeZone`: The IANA time zone the days are read in (default UTC). Slot times are always returned in UTC.

### `list_bookings`: List my bookings

List this account's bookings that start in a window of up to 31 days, earliest first: time, event type, status, and the guest's name and email. Free and read-only: it changes no booking and sends no mail.

Arguments:

  - `from` (required): Window start (inclusive), an ISO 8601 date-time. A booking is in the window when it starts inside it.
  - `to` (required): Window end (inclusive), an ISO 8601 date-time, at most 31 days after `from`.
  - `status`: Only bookings with this status. Omit for every status, cancellations included.
  - `limit`: How many bookings to return, earliest first (1 to 100, default 50). `truncated` says when more exist.

## Contributing

This repository is generated, so changes are made at the source and published here. See [CONTRIBUTING.md](CONTRIBUTING.md) and the [code of conduct](CODE_OF_CONDUCT.md).

## License

MIT. See [LICENSE](LICENSE).

## Support

Questions and security reports: hello@meirra.com. See [SECURITY.md](SECURITY.md).
