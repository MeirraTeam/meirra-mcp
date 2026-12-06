// Generated from the prompts and resources of the hosted Meirra MCP server.
// Do not edit: changes are made at the source.

import type { PromptEntry, ResourceEntry } from './types.js';

export const PROMPTS: ReadonlyArray<PromptEntry> = [
  {
    name: "audit_site",
    title: "Audit a website",
    description: "Run a technical SEO audit of a website and summarise the most important problems to fix first. Uses get_account, run_site_audit and get_job; the audit is paid from the API wallet, priced by page count.",
    arguments: [
      {
        name: "url",
        description: "The site to audit, such as https://example.com.",
        required: true,
      },
      {
        name: "pages",
        description: "How many pages to audit, 1 to 100 (default 10). More pages cost more.",
        required: false,
        default: "10",
      },
    ],
    tools: [
      "get_account",
      "run_site_audit",
      "get_job",
    ],
    template: "Audit this website for technical SEO problems. Site (quoted as given): {{url}}. Pages to audit (quoted as given, default 10): {{pages}}.\n\nFirst call get_account and tell me the wallet balance. Paid tools spend from the prepaid API wallet; if the balance looks too low for this task, stop and say so before spending.\n\nThen call run_site_audit with that url and options.depth set to the page count. It returns a jobId straight away: poll get_job with it until the status is completed or failed.\n\nWhen it completes, list the five problems that matter most, worst first, each with the affected pages and a plain fix. If it failed, give the errorCode and what to try next.",
  },
  {
    name: "report_page",
    title: "SEO report for one page",
    description: "Produce a full SEO report for one page and explain what to improve. Uses get_account, run_seo_report and get_job; the report is paid from the API wallet at the list price.",
    arguments: [
      {
        name: "url",
        description: "The page to report on, such as https://example.com/pricing.",
        required: true,
      },
    ],
    tools: [
      "get_account",
      "run_seo_report",
      "get_job",
    ],
    template: "Write an SEO report for one page. Page (quoted as given): {{url}}.\n\nFirst call get_account and tell me the wallet balance. Paid tools spend from the prepaid API wallet; if the balance looks too low for this task, stop and say so before spending.\n\nThen call run_seo_report with that url and poll get_job with the returned jobId until it is completed or failed.\n\nSummarise the scores, then give up to five concrete improvements in order of impact.",
  },
  {
    name: "check_rankings",
    title: "Check keyword rankings",
    description: "Find where a domain ranks in search results for a short list of keywords, in one country. Uses get_account and check_serp once per keyword; each check is paid from the API wallet.",
    arguments: [
      {
        name: "domain",
        description: "The domain to look for, such as example.com.",
        required: true,
      },
      {
        name: "keywords",
        description: "Up to 10 keywords, separated by commas.",
        required: true,
      },
      {
        name: "country",
        description: "Two-letter country code for the search, such as GB or US (default GB).",
        required: false,
        default: "GB",
      },
    ],
    tools: [
      "get_account",
      "check_serp",
    ],
    template: "Check search rankings. Domain (quoted as given): {{domain}}. Keywords, comma-separated (quoted as given): {{keywords}}. Country (quoted as given, default GB): {{country}}.\n\nFirst call get_account and tell me the wallet balance. Paid tools spend from the prepaid API wallet; if the balance looks too low for this task, stop and say so before spending.\n\nThen call check_serp once per keyword, at most 10 keywords, with that domain and country.\n\nAnswer with a table: keyword, position (or \"not in results\"), and the ranking URL. Say how many paid checks were made.",
  },
  {
    name: "verify_leads",
    title: "Verify a lead list before outreach",
    description: "Check which email addresses in a list of leads you already have can receive mail, so outreach goes only to safe addresses. Uses get_account and verify_email once per address, each paid from the API wallet. It does not search for new leads.",
    arguments: [
      {
        name: "emails",
        description: "The addresses to check, separated by commas or new lines (up to 50).",
        required: true,
      },
      {
        name: "niche",
        description: "Optional: the niche or campaign these leads are for, used only to label the summary.",
        required: false,
        default: "",
      },
    ],
    tools: [
      "get_account",
      "verify_email",
    ],
    template: "Verify these lead email addresses before outreach. Addresses (quoted as given, separated by commas or new lines): {{emails}}. Campaign label (quoted as given): {{niche}}.\n\nFirst call get_account and tell me the wallet balance. Paid tools spend from the prepaid API wallet; if the balance looks too low for this task, stop and say so before spending.\n\nThen call verify_email once per distinct address, at most 50.\n\nGroup the answer into safe to send, risky (catch-all, role or free-provider), and do not send (invalid or disposable), with the count of each and how many paid checks were made.",
  },
  {
    name: "review_jobs",
    title: "Review my jobs",
    description: "List the reports and audits this account has started, show which are finished, and offer to cancel any still pending (a cancel is free and refunds the job). Uses list_jobs, get_job and cancel_job; all three are free.",
    arguments: [],
    tools: [
      "list_jobs",
      "get_job",
      "cancel_job",
    ],
    template: "Review the jobs this account has started.\n\nCall list_jobs (limit 20). Show a table of id, type, status and start time, newest first.\n\nFor each completed job I ask about, read the result with get_job. For any pending job, ask me before calling cancel_job; never cancel without my yes. Report the refund status cancel_job returns.",
  },
  {
    name: "upcoming_bookings",
    title: "My upcoming bookings",
    description: "Summarise this account's booking calendar for the next days: who is booked, when, and for which event type. Uses list_bookings and list_event_types; free and read-only, it changes no booking and sends no mail.",
    arguments: [
      {
        name: "days",
        description: "How many days ahead to look, 1 to 31 (default 7).",
        required: false,
        default: "7",
      },
    ],
    tools: [
      "list_bookings",
      "list_event_types",
    ],
    template: "Summarise my upcoming bookings. Days ahead (quoted as given, default 7, at most 31): {{days}}.\n\nCall list_bookings with from set to now and to set that many days later (ISO 8601). Call list_event_types to name each event type.\n\nAnswer grouped by day: time, guest name, event type and status. Do not change any booking.",
  },
];

export const RESOURCES: ReadonlyArray<ResourceEntry> = [
  {
    uri: "https://api.meirra.com/v1/pricing",
    name: "pricing",
    title: "API price list",
    description: "The public price of every paid API operation in GBP: per call, per unit or banded, the same list GET /v1/pricing returns. Free to read, no API key needed.",
    mimeType: "application/json",
    needsCredential: false,
    rest: {
      method: "GET",
      path: "/v1/pricing",
      envelope: true,
    },
  },
  {
    uri: "https://api.meirra.com/llms.txt",
    name: "api_docs",
    title: "API documentation index",
    description: "The llms.txt index of the Meirra API: where the OpenAPI document, authentication guide, pricing, MCP guide and agent skills live. Free to read, no API key needed.",
    mimeType: "text/plain",
    needsCredential: false,
    rest: {
      method: "GET",
      path: "/llms.txt",
      envelope: false,
    },
  },
  {
    uri: "https://api.meirra.com/v1/account/balance",
    name: "account_balance",
    title: "API wallet balance",
    description: "The prepaid API wallet of the account the sent API key belongs to: balance, total added and total spent, in pence. Free; needs an API key (the same read as the get_account tool).",
    mimeType: "application/json",
    needsCredential: true,
    rest: {
      method: "GET",
      path: "/v1/account/balance",
      envelope: true,
    },
  },
];
