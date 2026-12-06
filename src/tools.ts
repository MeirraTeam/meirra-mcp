// Generated from the live tools/list of the hosted Meirra MCP server and the public
// OpenAPI document of the Meirra API. Do not edit: changes are made at the source.

import type { ToolEntry } from './types.js';

export const SERVER_VERSION = "1.11.0";

export const TOOLS: ReadonlyArray<ToolEntry> = [
  {
    tool: {
      name: "get_account",
      title: "Get account balance",
      description: "Read the prepaid API wallet of the account this API key belongs to: the balance, the total added and spent, in pence. Free. Call it before a paid tool to check the balance covers it.",
      inputSchema: {
        type: "object",
        properties: {},
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    route: {
      method: "GET",
      path: "/v1/account/balance",
      operationId: "getAccountBalance",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "run_seo_report",
      title: "Run SEO report",
      description: "Start an SEO report for one URL. Returns a jobId straight away; call get_job with it for the report. To find where a domain ranks for one keyword, use check_serp instead. Spends credits from the prepaid API wallet at the same price as the REST call; call get_account to see the balance.",
      inputSchema: {
        type: "object",
        properties: {
          url: {
            type: "string",
            format: "uri",
            description: "The full URL of the page to report on, including https://.",
          },
          idempotency_key: {
            description: "Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.",
            type: "string",
            minLength: 1,
            maxLength: 128,
          },
        },
        required: [
          "url",
        ],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    route: {
      method: "POST",
      path: "/v1/seo/report",
      operationId: "createSeoReport",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "run_site_audit",
      title: "Run site audit",
      description: "Start a site audit of up to options.depth pages (default 10, at most 100) of one site; the price depends on the page count. Returns a jobId straight away; call get_job with it for the audit. Spends credits from the prepaid API wallet at the same price as the REST call; call get_account to see the balance.",
      inputSchema: {
        type: "object",
        properties: {
          url: {
            type: "string",
            format: "uri",
            description: "The full URL of the site to audit, including https://; the audit starts from this page.",
          },
          options: {
            description: "Optional audit settings.",
            type: "object",
            properties: {
              depth: {
                description: "How many pages to scan, 1 to 100 (default 10). The price depends on this page count.",
                type: "integer",
                minimum: 1,
                maximum: 100,
              },
            },
          },
          idempotency_key: {
            description: "Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.",
            type: "string",
            minLength: 1,
            maxLength: 128,
          },
        },
        required: [
          "url",
        ],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    route: {
      method: "POST",
      path: "/v1/seo/audit",
      operationId: "createSeoAudit",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "get_job",
      title: "Get job result",
      description: "Read the status and, once complete, the result of a report or audit started by run_seo_report or run_site_audit. Free. Poll until the status is complete or failed.",
      inputSchema: {
        type: "object",
        properties: {
          jobId: {
            type: "string",
            format: "uuid",
            pattern: "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$",
            description: "The `jobId` returned by run_seo_report or run_site_audit.",
          },
        },
        required: [
          "jobId",
        ],
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    route: {
      method: "GET",
      path: "/v1/jobs/{id}",
      operationId: "getJob",
      keyless: false,
      pathParams: {
        id: "jobId",
      },
    },
  },
  {
    tool: {
      name: "list_jobs",
      title: "List my jobs",
      description: "List the async jobs this account started (SEO reports, site audits, page fetches, AI batches), newest first: id, status, type, start and finish times. Optionally only one status (pending, queued, running, completed, failed, cancelled); page with limit and offset. Free and read-only, no result bodies. Use it to find a lost jobId or see what is still pending; read a result with get_job, stop a pending job with cancel_job.",
      inputSchema: {
        type: "object",
        properties: {
          status: {
            description: "Only jobs in this status. Omit for every status.",
            type: "string",
            enum: [
              "pending",
              "queued",
              "running",
              "completed",
              "failed",
              "cancelled",
            ],
          },
          limit: {
            default: 20,
            description: "How many jobs to return, newest first (1 to 100, default 20). `hasMore` says when more exist.",
            type: "integer",
            minimum: 1,
            maximum: 100,
          },
          offset: {
            default: 0,
            description: "How many of the newest jobs to skip, for the next page (default 0).",
            type: "integer",
            minimum: 0,
            maximum: 10000,
          },
        },
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    route: {
      method: "GET",
      path: "/v1/jobs",
      operationId: "listJobs",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "cancel_job",
      title: "Cancel a pending job",
      description: "Cancel a report or audit that is still pending, before a worker picks it up. Free: a cancel never charges, and the charge taken when the job started goes back to the wallet; `refund` in the result says what happened (an AI batch is billed per success, so nothing was taken). A queued, running, completed or failed job cannot be cancelled. Repeating it on a cancelled job changes nothing.",
      inputSchema: {
        type: "object",
        properties: {
          jobId: {
            type: "string",
            format: "uuid",
            pattern: "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$",
            description: "The `jobId` of a pending job, as returned by run_seo_report, run_site_audit or list_jobs.",
          },
        },
        required: [
          "jobId",
        ],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: true,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    route: {
      method: "POST",
      path: "/v1/jobs/{id}/cancel",
      operationId: "cancelJob",
      keyless: false,
      pathParams: {
        id: "jobId",
      },
    },
  },
  {
    tool: {
      name: "check_serp",
      title: "Check search ranking",
      description: "Find where a domain ranks in search results for one keyword, in a country (default GB) and language (default en); the answer comes back in this call. For a full SEO report on one page, use run_seo_report instead. Spends credits from the prepaid API wallet at the same price as the REST call; call get_account to see the balance.",
      inputSchema: {
        type: "object",
        properties: {
          keyword: {
            type: "string",
            minLength: 1,
            description: "The search phrase to look up, exactly as a searcher would type it.",
          },
          domain: {
            type: "string",
            minLength: 3,
            pattern: /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z]{2,})+$/.source,
            description: "The domain to find in the results, without https:// or a path, such as \"example.com\".",
          },
          country: {
            default: "GB",
            description: "The country to search from, as an ISO 3166 code such as \"GB\" or \"US\" (default GB).",
            type: "string",
            minLength: 2,
            maxLength: 3,
          },
          language: {
            default: "en",
            description: "The search language, as a language code such as \"en\" or \"de\" (default en).",
            type: "string",
          },
          idempotency_key: {
            description: "Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.",
            type: "string",
            minLength: 1,
            maxLength: 128,
          },
        },
        required: [
          "keyword",
          "domain",
        ],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    route: {
      method: "POST",
      path: "/v1/seo/serp/track",
      operationId: "trackSerp",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "verify_email",
      title: "Verify email address",
      description: "Check whether one email address can receive mail: valid, risky, role, free-provider and disposable flags. Spends credits from the prepaid API wallet at the same price as the REST call; call get_account to see the balance.",
      inputSchema: {
        type: "object",
        properties: {
          email: {
            type: "string",
            format: "email",
            pattern: /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/.source,
            description: "The one email address to check, such as \"jane@example.com\".",
          },
          idempotency_key: {
            description: "Optional. Send the same key to retry this call safely: a repeat with the same key and arguments within 24 hours returns the first result and is not billed again. Without a key, every call is billed.",
            type: "string",
            minLength: 1,
            maxLength: 128,
          },
        },
        required: [
          "email",
        ],
      },
      annotations: {
        readOnlyHint: false,
        destructiveHint: false,
        idempotentHint: false,
        openWorldHint: true,
      },
    },
    route: {
      method: "POST",
      path: "/v1/email/verify",
      operationId: "verifyEmail",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "search_docs",
      title: "Search the API docs",
      description: "Search the Meirra API documentation in plain language: every operation, authentication (auth.md), llms.txt and the agent skills. Returns the best matching sections, each with the URL to read it in full. Free. Use it to find which tool or endpoint does a task, or how keys, limits and billing work.",
      inputSchema: {
        type: "object",
        properties: {
          query: {
            type: "string",
            minLength: 2,
            maxLength: 200,
            description: "A question or a few words, in plain language, such as \"how do I send my API key\".",
          },
          limit: {
            default: 5,
            description: "How many results to return, best first (1 to 10, default 5).",
            type: "integer",
            minimum: 1,
            maximum: 10,
          },
        },
        required: [
          "query",
        ],
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    route: {
      method: "POST",
      path: "/v1/docs/search",
      operationId: "searchDocs",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "list_event_types",
      title: "List my event types",
      description: "List the active event types of this account's booking calendar: id, name, description, duration in minutes, and whether a booking needs your confirmation or is paid by the guest. Free and read-only. Use an id with get_availability. The calendar tools only read: guests book through your booking page, and no MCP tool creates or changes a booking.",
      inputSchema: {
        type: "object",
        properties: {},
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    route: {
      method: "GET",
      path: "/v1/calendar/event-types",
      operationId: "listCalendarEventTypes",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "get_availability",
      title: "Get bookable slots",
      description: "Read the slots a guest could book for one of your active event types, from a date for up to 14 days, in a time zone (default UTC); slot times are UTC. Free and read-only: it books nothing.",
      inputSchema: {
        type: "object",
        properties: {
          eventTypeId: {
            type: "string",
            format: "uuid",
            pattern: "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$",
            description: "The `id` of one of your active event types, from GET /v1/calendar/event-types (MCP list_event_types).",
          },
          from: {
            type: "string",
            pattern: /^\d{4}-\d{2}-\d{2}$/.source,
            description: "The first day to read, as YYYY-MM-DD in `timeZone`.",
          },
          days: {
            default: 7,
            description: "How many days to read from `from` (1 to 14, default 7).",
            type: "integer",
            minimum: 1,
            maximum: 14,
          },
          timeZone: {
            default: "UTC",
            description: "The IANA time zone the days are read in (default UTC). Slot times are always returned in UTC.",
            type: "string",
            minLength: 1,
            maxLength: 64,
          },
        },
        required: [
          "eventTypeId",
          "from",
        ],
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    route: {
      method: "GET",
      path: "/v1/calendar/availability",
      operationId: "getCalendarAvailability",
      keyless: false,
      pathParams: {},
    },
  },
  {
    tool: {
      name: "list_bookings",
      title: "List my bookings",
      description: "List this account's bookings that start in a window of up to 31 days, earliest first: time, event type, status, and the guest's name and email. Free and read-only: it changes no booking and sends no mail.",
      inputSchema: {
        type: "object",
        properties: {
          from: {
            type: "string",
            format: "date-time",
            pattern: /^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$/.source,
            description: "Window start (inclusive), an ISO 8601 date-time. A booking is in the window when it starts inside it.",
          },
          to: {
            type: "string",
            format: "date-time",
            pattern: /^(?:(?:\d\d[2468][048]|\d\d[13579][26]|\d\d0[48]|[02468][048]00|[13579][26]00)-02-29|\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\d|30)|(?:02)-(?:0[1-9]|1\d|2[0-8])))T(?:(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d+)?(?:Z|([+-](?:[01]\d|2[0-3]):[0-5]\d)))$/.source,
            description: "Window end (inclusive), an ISO 8601 date-time, at most 31 days after `from`.",
          },
          status: {
            description: "Only bookings with this status. Omit for every status, cancellations included.",
            type: "string",
            enum: [
              "pending",
              "confirmed",
              "cancelled",
              "rescheduled",
              "completed",
              "no_show",
            ],
          },
          limit: {
            default: 50,
            description: "How many bookings to return, earliest first (1 to 100, default 50). `truncated` says when more exist.",
            type: "integer",
            minimum: 1,
            maximum: 100,
          },
        },
        required: [
          "from",
          "to",
        ],
      },
      annotations: {
        readOnlyHint: true,
        destructiveHint: false,
        idempotentHint: true,
        openWorldHint: false,
      },
    },
    route: {
      method: "GET",
      path: "/v1/calendar/bookings",
      operationId: "listCalendarBookings",
      keyless: false,
      pathParams: {},
    },
  },
];
