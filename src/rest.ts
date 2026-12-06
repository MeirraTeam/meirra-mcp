// Runs one tool by calling the public Meirra REST API with the caller's own API key.
// Nothing else is contacted, and the key is sent only to the API base below.

import { SERVER_VERSION } from './tools.js';
import type { FetchLike, JsonObject, ResourceEntry, ToolEntry, ToolResult } from './types.js';

export const API_BASE = 'https://api.meirra.com';
export const DEVELOPERS_PAGE = 'https://www.meirra.com/developers';
/** Long enough for a site audit to be accepted; the audit itself runs as a job. */
export const REQUEST_TIMEOUT_MS = 120_000;
/** A response larger than this is cut, so one call cannot flood the client. */
export const MAX_RESPONSE_CHARS = 1_000_000;

export interface CallOptions {
  /** The caller's Meirra API key, or undefined when none is set. */
  credential: string | undefined;
  fetch: FetchLike;
  /** Aborts the request when the client cancels the call. */
  signal?: AbortSignal;
}

function textResult(text: string, isError: boolean, structuredContent?: JsonObject): ToolResult {
  return structuredContent ? { content: [{ type: 'text', text }], structuredContent, isError } : { content: [{ type: 'text', text }], isError };
}

function errorResult(message: string): ToolResult {
  return textResult(JSON.stringify({ error: { message } }), true);
}

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Builds the request URL, filling path placeholders and, for GET, the query string. */
export function buildUrl(entry: ToolEntry, args: JsonObject): { url: string; rest: JsonObject } | { problem: string } {
  const rest: JsonObject = { ...args };
  let path = entry.route.path;
  for (const [placeholder, argument] of Object.entries(entry.route.pathParams)) {
    const value = rest[argument];
    if (typeof value !== 'string' || value.length === 0) return { problem: `Argument "${argument}" is required.` };
    // Letters, digits, '-' and '_' only, so a value can never change the path it fills.
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) return { problem: `Argument "${argument}" is not a valid id.` };
    delete rest[argument];
    path = path.replace(`{${placeholder}}`, encodeURIComponent(value));
  }
  const url = new URL(path, API_BASE);
  if (url.origin !== API_BASE) return { problem: 'The request URL left the API base.' };
  if (entry.route.method === 'GET') {
    for (const [name, value] of Object.entries(rest)) {
      if (value === undefined || value === null) continue;
      if (typeof value === 'object') return { problem: `Argument "${name}" must be a single value.` };
      url.searchParams.set(name, String(value));
    }
    return { url: url.toString(), rest: {} };
  }
  return { url: url.toString(), rest };
}

/** Runs the tool's REST operation and turns the answer into an MCP tool result. */
export async function callTool(entry: ToolEntry, rawArgs: unknown, options: CallOptions): Promise<ToolResult> {
  if (rawArgs !== undefined && !isPlainObject(rawArgs)) return errorResult('The tool arguments must be a JSON object.');
  const args: JsonObject = { ...(rawArgs ?? {}) };
  // Only the arguments the tool declares are sent; anything else is refused, not forwarded.
  const properties = isPlainObject(entry.tool.inputSchema.properties) ? entry.tool.inputSchema.properties : {};
  for (const name of Object.keys(args)) {
    if (!Object.prototype.hasOwnProperty.call(properties, name)) return errorResult(`Unknown argument "${name}". This tool takes: ${Object.keys(properties).join(', ') || 'no arguments'}.`);
  }
  const required = Array.isArray(entry.tool.inputSchema.required) ? (entry.tool.inputSchema.required as unknown[]) : [];
  for (const name of required) {
    if (typeof name === 'string' && (args[name] === undefined || args[name] === null)) return errorResult(`Argument "${name}" is required.`);
  }
  const credential = options.credential && options.credential.trim() ? options.credential.trim() : undefined;
  if (!credential && !entry.route.keyless) {
    return errorResult(`This tool needs a Meirra API key. Set the MEIRRA_API_KEY environment variable to your key; create one at ${DEVELOPERS_PAGE}.`);
  }

  const headers: Record<string, string> = { accept: 'application/json', 'user-agent': `meirra-mcp/${SERVER_VERSION}` };
  if (credential) headers.authorization = `Bearer ${credential}`;
  const idempotency = args.idempotency_key;
  delete args.idempotency_key;
  if (idempotency !== undefined) {
    if (typeof idempotency !== 'string' || idempotency.length === 0 || idempotency.length > 128) {
      return errorResult('Argument "idempotency_key" must be a string of 1 to 128 characters.');
    }
    headers['idempotency-key'] = idempotency;
  }

  const built = buildUrl(entry, args);
  if ('problem' in built) return errorResult(built.problem);
  let body: string | undefined;
  if (entry.route.method === 'POST') {
    headers['content-type'] = 'application/json';
    body = JSON.stringify(built.rest);
  }

  let status: number;
  let ok: boolean;
  let text: string;
  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);
  const onCancel = () => controller.abort();
  options.signal?.addEventListener('abort', onCancel, { once: true });
  try {
    if (options.signal?.aborted) throw new Error('cancelled');
    // redirect 'error': the API never redirects, so nothing (body, headers or key) is ever sent to another URL.
    const response = await options.fetch(built.url, { method: entry.route.method, headers, body, redirect: 'error', signal: controller.signal });
    status = response.status;
    ok = response.ok;
    text = await response.text();
  } catch {
    const reason = timedOut ? 'timed out' : options.signal?.aborted ? 'was cancelled' : 'could not be completed';
    return errorResult(`The request to the Meirra API ${reason}. Check your network connection and try again.`);
  } finally {
    clearTimeout(timer);
    options.signal?.removeEventListener('abort', onCancel);
  }
  if (text.length > MAX_RESPONSE_CHARS) text = `${text.slice(0, MAX_RESPONSE_CHARS)}\n[response cut at ${MAX_RESPONSE_CHARS} characters]`;

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    parsed = undefined;
  }
  if (!ok) {
    const detail = isPlainObject(parsed) ? parsed : { error: { message: text || `HTTP ${status}` } };
    return textResult(JSON.stringify({ status, ...detail }), true);
  }
  return textResult(text, false, isPlainObject(parsed) ? parsed : undefined);
}

/**
 * Reads one resource from the public API: the `data` of a /v1 envelope as JSON, or the
 * plain text. The key is sent only when the resource needs it, and only to the API base.
 */
export async function readResource(entry: ResourceEntry, options: CallOptions): Promise<{ text: string } | { problem: string }> {
  const credential = options.credential && options.credential.trim() ? options.credential.trim() : undefined;
  if (entry.needsCredential && !credential) {
    return { problem: `This resource needs a Meirra API key. Set the MEIRRA_API_KEY environment variable to your key; create one at ${DEVELOPERS_PAGE}.` };
  }
  const url = new URL(entry.rest.path, API_BASE);
  if (url.origin !== API_BASE) return { problem: 'The request URL left the API base.' };
  const headers: Record<string, string> = { accept: entry.mimeType === 'application/json' ? 'application/json' : 'text/plain', 'user-agent': `meirra-mcp/${SERVER_VERSION}` };
  if (entry.needsCredential && credential) headers.authorization = `Bearer ${credential}`;
  let text: string;
  try {
    const response = await options.fetch(url.toString(), { method: 'GET', headers, redirect: 'error', signal: options.signal });
    text = await response.text();
    if (!response.ok) return { problem: `The Meirra API answered HTTP ${response.status} for this resource.` };
  } catch {
    return { problem: 'The request to the Meirra API could not be completed. Check your network connection and try again.' };
  }
  if (text.length > MAX_RESPONSE_CHARS) return { problem: 'The resource is larger than this server returns.' };
  if (!entry.rest.envelope) return { text };
  try {
    const parsed = JSON.parse(text) as { data?: unknown };
    return { text: JSON.stringify(parsed.data ?? null) };
  } catch {
    return { problem: 'The Meirra API answer was not JSON.' };
  }
}
