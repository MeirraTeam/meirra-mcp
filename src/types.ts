// Shared types of the local Meirra MCP server.

export type JsonObject = { [key: string]: unknown };

/** The public REST operation a tool runs on the Meirra API. */
export interface RestRoute {
  method: 'GET' | 'POST';
  /** Path under the API base, such as /v1/jobs/{id}. */
  path: string;
  /** The operationId of this path in the public OpenAPI document. */
  operationId: string;
  /** True when the operation answers without an API key. */
  keyless: boolean;
  /** Path placeholders and the tool argument that fills each one. */
  pathParams: Readonly<Record<string, string>>;
}

/** One MCP tool, exactly as the hosted server lists it, and the REST operation it runs. */
export interface ToolEntry {
  tool: JsonObject & { name: string; description: string; inputSchema: JsonObject };
  route: RestRoute;
}

/** The subset of fetch this server uses, so tests can pass a fake. */
export type FetchLike = (
  input: string,
  init: { method: string; headers: Record<string, string>; body?: string; redirect: 'error'; signal?: AbortSignal }
) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

/** The MCP result of one tool call. */
export interface ToolResult {
  content: Array<{ type: 'text'; text: string }>;
  structuredContent?: JsonObject;
  isError: boolean;
}

/** One MCP prompt: a fixed task recipe. `{{name}}` in the template is filled with the argument as a JSON string. */
export interface PromptEntry {
  name: string;
  title: string;
  description: string;
  arguments: ReadonlyArray<{ name: string; description: string; required: boolean; default?: string }>;
  tools: ReadonlyArray<string>;
  template: string;
}

/** One MCP resource and the public REST read behind it. */
export interface ResourceEntry {
  uri: string;
  name: string;
  title: string;
  description: string;
  mimeType: string;
  needsCredential: boolean;
  rest: { method: 'GET'; path: string; envelope: boolean };
}
