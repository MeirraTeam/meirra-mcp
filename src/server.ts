// The MCP protocol handler: initialize, ping, tools, prompts and resources over JSON-RPC 2.0.
// Transport-free, so it can be tested directly; index.ts connects it to stdio.

import { callTool, readResource } from './rest.js';
import { PROMPTS, RESOURCES } from './prompts.js';
import { SERVER_VERSION, TOOLS } from './tools.js';
import type { FetchLike, JsonObject, PromptEntry, ToolEntry } from './types.js';

/** MCP revisions this server speaks, newest first. */
export const SUPPORTED_PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'] as const;

export const SERVER_INFO = { name: 'meirra', title: 'Meirra', version: SERVER_VERSION } as const;

export const INSTRUCTIONS = [
  'Meirra runs SEO reports, site audits, search ranking checks and email verification, and reads your booking calendar.',
  'Call get_account first to check the connection and your prepaid balance.',
  'run_seo_report and run_site_audit return a jobId at once: poll get_job with it until the status is complete or failed.',
  'Paid tools spend credits from your prepaid API wallet; send an idempotency_key to retry one without paying twice.',
  'Use search_docs to look up any endpoint, limit or price. list_jobs lists your jobs; cancel_job stops a pending one free and refunds it.',
  'prompts/list gives ready task recipes; resources/list gives the price list, the docs index and, with a key, the wallet balance.',
].join(' ');

export const ERROR = { parse: -32700, invalidRequest: -32600, methodNotFound: -32601, invalidParams: -32602, serverError: -32603, resourceNotFound: -32002 } as const;

/** Longest prompt argument accepted, as on the hosted server. */
export const PROMPT_ARGUMENT_MAX_LENGTH = 500;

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

/** The prompt text with each {{name}} replaced by its argument (or default) as a JSON string. */
export function fillPrompt(prompt: PromptEntry, raw: unknown): { text: string } | { problem: string } {
  const given = raw === undefined || raw === null ? {} : raw;
  if (!isPlainObject(given)) return { problem: 'arguments must be an object of strings.' };
  const declared = new Map(prompt.arguments.map((a) => [a.name, a]));
  const values: Record<string, string> = {};
  for (const [key, value] of Object.entries(given)) {
    if (!declared.has(key)) return { problem: `${prompt.name} takes no argument ${key.slice(0, 64)}.` };
    if (typeof value !== 'string' || value.length > PROMPT_ARGUMENT_MAX_LENGTH) return { problem: `argument ${key} must be a string of at most ${PROMPT_ARGUMENT_MAX_LENGTH} characters.` };
    if (value.trim() !== '') values[key] = value;
  }
  for (const a of prompt.arguments) if (a.required && values[a.name] === undefined) return { problem: `${prompt.name} needs the argument ${a.name}.` };
  const text = prompt.template.replace(/\{\{([a-z_]+)\}\}/g, (_m, name: string) => JSON.stringify(values[name] ?? declared.get(name)?.default ?? ''));
  return { text };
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
        return { protocolVersion, capabilities: { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } }, serverInfo: { ...SERVER_INFO }, instructions: INSTRUCTIONS };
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
      case 'prompts/list':
        return {
          prompts: PROMPTS.map((p) => ({ name: p.name, title: p.title, description: p.description, arguments: p.arguments.map(({ name, description, required }) => ({ name, description, required })) })),
        };
      case 'prompts/get': {
        const prompt = typeof params.name === 'string' ? PROMPTS.find((p) => p.name === params.name) : undefined;
        if (!prompt) return { error: [ERROR.invalidParams, 'Unknown prompt.'] };
        const filled = fillPrompt(prompt, params.arguments);
        if ('problem' in filled) return { error: [ERROR.invalidParams, filled.problem] };
        return { description: prompt.description, messages: [{ role: 'user', content: { type: 'text', text: filled.text } }] };
      }
      case 'resources/list':
        return { resources: RESOURCES.map(({ uri, name, title, description, mimeType }) => ({ uri, name, title, description, mimeType })) };
      case 'resources/templates/list':
        return { resourceTemplates: [] };
      case 'resources/read': {
        const resource = typeof params.uri === 'string' ? RESOURCES.find((r) => r.uri === params.uri) : undefined;
        if (!resource) return { error: [ERROR.resourceNotFound, 'Resource not found'] };
        const read = await readResource(resource, { credential: options.credential, fetch: options.fetch, signal });
        if ('problem' in read) return { error: [ERROR.serverError, read.problem] };
        return { contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: read.text }] };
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
