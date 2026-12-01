// The MCP protocol handler: initialize, ping, tools/list and tools/call over JSON-RPC 2.0.
// Transport-free, so it can be tested directly; index.ts connects it to stdio.

import { callTool } from './rest.js';
import { SERVER_VERSION, TOOLS } from './tools.js';
import type { FetchLike, JsonObject, ToolEntry } from './types.js';

/** MCP revisions this server speaks, newest first. */
export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;

export const SERVER_INFO = { name: 'meirra', title: 'Meirra', version: SERVER_VERSION } as const;

export const INSTRUCTIONS = [
  'Meirra runs SEO reports, site audits, search ranking checks and email verification, and reads your booking calendar.',
  'Call get_account first to check the connection and your prepaid balance.',
  'run_seo_report and run_site_audit return a jobId at once: poll get_job with it until the status is complete or failed.',
  'Paid tools spend credits from your prepaid API wallet; send an idempotency_key to retry one without paying twice.',
  'Use search_docs to look up any endpoint, limit or price.',
].join(' ');

export const ERROR = { parse: -32700, invalidRequest: -32600, methodNotFound: -32601, invalidParams: -32602 } as const;

type Id = string | number;

export interface ServerOptions {
  credential: string | undefined;
  fetch: FetchLike;
  tools?: ReadonlyArray<ToolEntry>;
}

function isPlainObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isId(value: unknown): value is Id {
  return typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));
}

export function errorResponse(id: Id | null, code: number, message: string): JsonObject {
  return { jsonrpc: '2.0', id, error: { code, message } };
}

export function createServer(options: ServerOptions) {
  const tools = options.tools ?? TOOLS;
  const byName = new Map(tools.map((entry) => [entry.tool.name, entry]));

  async function dispatch(method: string, params: JsonObject, signal?: AbortSignal): Promise<JsonObject | { error: [number, string] }> {
    switch (method) {
      case 'initialize': {
        const asked = params.protocolVersion;
        const protocolVersion =
          typeof asked === 'string' && (SUPPORTED_PROTOCOL_VERSIONS as ReadonlyArray<string>).includes(asked) ? asked : SUPPORTED_PROTOCOL_VERSIONS[0];
        return { protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo: { ...SERVER_INFO }, instructions: INSTRUCTIONS };
      }
      case 'ping':
        return {};
      case 'tools/list':
        return { tools: tools.map((entry) => entry.tool) };
      case 'tools/call': {
        const name = params.name;
        if (typeof name !== 'string') return { error: [ERROR.invalidParams, 'params.name must be a tool name.'] };
        const entry = byName.get(name);
        if (!entry) return { error: [ERROR.invalidParams, `Unknown tool: ${name}`] };
        const result = await callTool(entry, params.arguments, { credential: options.credential, fetch: options.fetch, signal });
        return { ...result };
      }
      default:
        return { error: [ERROR.methodNotFound, `Method not found: ${method}`] };
    }
  }

  /**
   * Handles one parsed JSON-RPC message. Returns the response, or null for a notification
   * or a response. `signal` aborts a tool call the client cancelled.
   */
  async function handle(message: unknown, signal?: AbortSignal): Promise<JsonObject | null> {
    if (!isPlainObject(message) || message.jsonrpc !== '2.0') return errorResponse(null, ERROR.invalidRequest, 'Invalid JSON-RPC 2.0 message.');
    const hasId = 'id' in message && message.id !== undefined;
    if (typeof message.method !== 'string') {
      // A response from the client (we send no requests) or a malformed message.
      return hasId && ('result' in message || 'error' in message) ? null : errorResponse(isId(message.id) ? message.id : null, ERROR.invalidRequest, 'Missing method.');
    }
    if (!hasId) return null; // Notifications (initialized, cancelled) need no answer.
    if (!isId(message.id)) return errorResponse(null, ERROR.invalidRequest, 'The id must be a string or a number.');
    const params = message.params === undefined ? {} : message.params;
    if (!isPlainObject(params)) return errorResponse(message.id, ERROR.invalidParams, 'params must be an object.');
    const outcome = await dispatch(message.method, params, signal);
    if ('error' in outcome && Array.isArray(outcome.error)) return errorResponse(message.id, outcome.error[0], outcome.error[1]);
    return { jsonrpc: '2.0', id: message.id, result: outcome };
  }

  return { handle };
}
