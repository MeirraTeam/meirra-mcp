// Tests for the local Meirra MCP server. Run with: npm test
// No network: every request goes to a fake fetch that records it.

import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { createServer, SUPPORTED_PROTOCOL_VERSIONS, ERROR } from '../src/server.js';
import { API_BASE } from '../src/rest.js';
import { TOOLS } from '../src/tools.js';
import { PROMPTS, RESOURCES } from '../src/prompts.js';
import type { FetchLike, JsonObject, ToolEntry } from '../src/types.js';

const CREDENTIAL = 'test-credential-value';

interface Recorded {
  url: string;
  method: string;
  headers: Record<string, string>;
  body?: string;
  redirect: string;
}

function fakeFetch(status = 200, body: string = '{"success":true,"data":{}}') {
  const calls: Recorded[] = [];
  const fetch: FetchLike = async (url, init) => {
    calls.push({ url, method: init.method, headers: init.headers, body: init.body, redirect: init.redirect });
    return { ok: status >= 200 && status < 300, status, text: async () => body };
  };
  return { calls, fetch };
}

function failingFetch(): FetchLike {
  return async () => {
    throw new Error(`socket closed ${CREDENTIAL}`);
  };
}

function find(predicate: (entry: ToolEntry) => boolean): ToolEntry {
  const entry = TOOLS.find(predicate);
  assert.ok(entry, 'expected tool not in the catalogue');
  return entry;
}

async function call(server: ReturnType<typeof createServer>, name: string, args?: JsonObject) {
  const response = await server.handle({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name, arguments: args } });
  assert.ok(response);
  return response as { result?: JsonObject & { isError: boolean; content: Array<{ text: string }> }; error?: { code: number } };
}

function exampleArgs(entry: ToolEntry): JsonObject {
  const schema = entry.tool.inputSchema as { properties?: Record<string, { type?: string; format?: string }>; required?: string[] };
  const args: JsonObject = {};
  for (const name of schema.required ?? []) {
    const prop = (schema.properties ?? {})[name] ?? {};
    if (prop.format === 'uuid') args[name] = 'example-id';
    else if (prop.format === 'uri') args[name] = 'https://example.com/';
    else if (prop.format === 'email') args[name] = 'jane@example.com';
    else if (prop.type === 'integer' || prop.type === 'number') args[name] = 1;
    else args[name] = 'example';
  }
  return args;
}

test('initialize agrees a supported protocol revision and names the server', async () => {
  const server = createServer({ credential: undefined, fetch: fakeFetch().fetch });
  for (const version of SUPPORTED_PROTOCOL_VERSIONS) {
    const response = (await server.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: version, capabilities: {} } })) as JsonObject;
    const result = response.result as JsonObject;
    assert.equal(result.protocolVersion, version);
    assert.deepEqual(result.capabilities, { tools: { listChanged: false }, prompts: { listChanged: false }, resources: { listChanged: false } });
    assert.equal((result.serverInfo as JsonObject).name, 'meirra');
  }
  const older = (await server.handle({ jsonrpc: '2.0', id: 2, method: 'initialize', params: { protocolVersion: '1999-01-01' } })) as JsonObject;
  assert.equal((older.result as JsonObject).protocolVersion, SUPPORTED_PROTOCOL_VERSIONS[0]);
});

test('tools/list returns every tool once, each with a description and an object input schema', async () => {
  const server = createServer({ credential: undefined, fetch: fakeFetch().fetch });
  const response = (await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/list' })) as JsonObject;
  const tools = (response.result as JsonObject).tools as Array<JsonObject>;
  assert.equal(tools.length, TOOLS.length);
  assert.ok(tools.length > 0);
  assert.equal(new Set(tools.map((t) => t.name)).size, tools.length);
  for (const tool of tools) {
    assert.equal(typeof tool.description, 'string');
    assert.equal((tool.inputSchema as JsonObject).type, 'object');
  }
});

test('every route stays on the API base', () => {
  for (const entry of TOOLS) {
    assert.match(entry.route.path, /^\/v1\/[a-z0-9/{}-]+$/);
    assert.equal(new URL(entry.route.path, API_BASE).origin, API_BASE);
    for (const [placeholder, argument] of Object.entries(entry.route.pathParams)) {
      assert.ok(entry.route.path.includes(`{${placeholder}}`));
      assert.ok(((entry.tool.inputSchema.required as string[]) ?? []).includes(argument));
    }
  }
});

test('a tool that needs a key refuses without one and makes no request', async () => {
  const { calls, fetch } = fakeFetch();
  const server = createServer({ credential: undefined, fetch });
  for (const entry of TOOLS.filter((e) => !e.route.keyless)) {
    const response = await call(server, entry.tool.name, exampleArgs(entry));
    assert.equal(response.result?.isError, true);
    assert.match(response.result?.content[0].text ?? '', /MEIRRA_API_KEY/);
  }
  assert.equal(calls.length, 0);
});

test('a keyless tool runs without a key and sends no authorization header', async () => {
  const keyless = TOOLS.filter((e) => e.route.keyless);
  const { calls, fetch } = fakeFetch();
  const server = createServer({ credential: undefined, fetch });
  for (const entry of keyless) {
    const response = await call(server, entry.tool.name, exampleArgs(entry));
    assert.equal(response.result?.isError, false);
  }
  assert.equal(calls.length, keyless.length);
  for (const c of calls) assert.equal(c.headers.authorization, undefined);
});

test('every tool calls its own REST operation on the API base with the key as a bearer token', async () => {
  for (const entry of TOOLS) {
    const { calls, fetch } = fakeFetch();
    const server = createServer({ credential: CREDENTIAL, fetch });
    const response = await call(server, entry.tool.name, exampleArgs(entry));
    assert.equal(response.result?.isError, false, entry.tool.name);
    assert.equal(calls.length, 1);
    const [c] = calls;
    assert.equal(c.method, entry.route.method);
    assert.ok(c.url.startsWith(`${API_BASE}/v1/`), c.url);
    assert.equal(c.headers.authorization, `Bearer ${CREDENTIAL}`);
    assert.equal(c.body === undefined, entry.route.method === 'GET');
    assert.equal(c.redirect, 'error', 'a redirect must never carry the request to another URL');
  }
});

test('a path argument fills its placeholder and is not sent again', async () => {
  const entry = find((e) => Object.keys(e.route.pathParams).length > 0);
  const [placeholder, argument] = Object.entries(entry.route.pathParams)[0];
  const { calls, fetch } = fakeFetch();
  const server = createServer({ credential: CREDENTIAL, fetch });
  await call(server, entry.tool.name, { [argument]: 'abc-123' });
  assert.equal(new URL(calls[0].url).pathname, entry.route.path.replace(`{${placeholder}}`, 'abc-123'));
  assert.equal(new URL(calls[0].url).search, '');
});

test('a path argument that could change the path is refused', async () => {
  const entry = find((e) => Object.keys(e.route.pathParams).length > 0);
  const argument = Object.values(entry.route.pathParams)[0];
  const { calls, fetch } = fakeFetch();
  const server = createServer({ credential: CREDENTIAL, fetch });
  for (const value of ['..', '../account/balance', 'a/b', 'a?b=1', 'a#b', '%2e%2e']) {
    const response = await call(server, entry.tool.name, { [argument]: value });
    assert.equal(response.result?.isError, true, value);
  }
  assert.equal(calls.length, 0);
});

test('GET arguments go in the query string; POST arguments go in a JSON body', async () => {
  const get = TOOLS.find((e) => e.route.method === 'GET' && Object.keys(e.route.pathParams).length === 0 && Object.keys((e.tool.inputSchema.properties as JsonObject) ?? {}).length > 0);
  assert.ok(get);
  const post = find((e) => e.route.method === 'POST');
  const { calls, fetch } = fakeFetch();
  const server = createServer({ credential: CREDENTIAL, fetch });
  const name = Object.keys(get.tool.inputSchema.properties as JsonObject)[0];
  await call(server, get.tool.name, { ...exampleArgs(get), [name]: 'a b&c' });
  assert.equal(new URL(calls[0].url).searchParams.get(name), 'a b&c');
  await call(server, post.tool.name, exampleArgs(post));
  assert.deepEqual(JSON.parse(calls[1].body ?? ''), exampleArgs(post));
  assert.equal(calls[1].headers['content-type'], 'application/json');
});

test('idempotency_key becomes the Idempotency-Key header, not a body field', async () => {
  const post = find((e) => e.route.method === 'POST' && !e.route.keyless);
  const { calls, fetch } = fakeFetch();
  const server = createServer({ credential: CREDENTIAL, fetch });
  await call(server, post.tool.name, { ...exampleArgs(post), idempotency_key: 'retry-1' });
  assert.equal(calls[0].headers['idempotency-key'], 'retry-1');
  assert.equal('idempotency_key' in JSON.parse(calls[0].body ?? '{}'), false);
  const bad = await call(server, post.tool.name, { ...exampleArgs(post), idempotency_key: 'x'.repeat(129) });
  assert.equal(bad.result?.isError, true);
});

test('a missing required argument is refused before any request', async () => {
  const entry = find((e) => ((e.tool.inputSchema.required as string[]) ?? []).length > 0);
  const { calls, fetch } = fakeFetch();
  const server = createServer({ credential: CREDENTIAL, fetch });
  const response = await call(server, entry.tool.name, {});
  assert.equal(response.result?.isError, true);
  assert.equal(calls.length, 0);
  const notObject = await server.handle({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: entry.tool.name, arguments: [1] } });
  assert.equal(((notObject as JsonObject).result as JsonObject).isError, true);
});

test('an API error is a tool error carrying the HTTP status and the API answer', async () => {
  const entry = find((e) => !e.route.keyless);
  const { fetch } = fakeFetch(402, '{"success":false,"error":{"code":"INSUFFICIENT_BALANCE","message":"Top up first."}}');
  const server = createServer({ credential: CREDENTIAL, fetch });
  const response = await call(server, entry.tool.name, exampleArgs(entry));
  assert.equal(response.result?.isError, true);
  const body = JSON.parse(response.result?.content[0].text ?? '{}');
  assert.equal(body.status, 402);
  assert.equal(body.error.code, 'INSUFFICIENT_BALANCE');
});

test('a successful JSON answer is also returned as structured content', async () => {
  const entry = find((e) => !e.route.keyless);
  const { fetch } = fakeFetch(200, '{"success":true,"data":{"n":1}}');
  const server = createServer({ credential: CREDENTIAL, fetch });
  const response = await call(server, entry.tool.name, exampleArgs(entry));
  assert.deepEqual(response.result?.structuredContent, { success: true, data: { n: 1 } });
});

test('a network failure is a tool error that never repeats the key', async () => {
  const entry = find((e) => !e.route.keyless);
  const server = createServer({ credential: CREDENTIAL, fetch: failingFetch() });
  const response = await call(server, entry.tool.name, exampleArgs(entry));
  assert.equal(response.result?.isError, true);
  assert.equal(JSON.stringify(response).includes(CREDENTIAL), false);
});

test('protocol errors use the JSON-RPC codes', async () => {
  const server = createServer({ credential: undefined, fetch: fakeFetch().fetch });
  const unknownTool = (await server.handle({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'no_such_tool' } })) as JsonObject;
  assert.equal((unknownTool.error as JsonObject).code, ERROR.invalidParams);
  const unknownMethod = (await server.handle({ jsonrpc: '2.0', id: 2, method: 'sampling/createMessage' })) as JsonObject;
  assert.equal((unknownMethod.error as JsonObject).code, ERROR.methodNotFound);
  const invalid = (await server.handle({ id: 3, method: 'ping' })) as JsonObject;
  assert.equal((invalid.error as JsonObject).code, ERROR.invalidRequest);
  assert.equal(await server.handle({ jsonrpc: '2.0', method: 'notifications/initialized' }), null);
  const ping = (await server.handle({ jsonrpc: '2.0', id: 'p', method: 'ping' })) as JsonObject;
  assert.deepEqual(ping.result, {});
});

test('an argument the tool does not declare is refused, not forwarded', async () => {
  const entry = find((e) => !e.route.keyless);
  const { calls, fetch } = fakeFetch();
  const server = createServer({ credential: CREDENTIAL, fetch });
  const response = await call(server, entry.tool.name, { ...exampleArgs(entry), websiteId: 'x' });
  assert.equal(response.result?.isError, true);
  assert.match(JSON.parse(response.result?.content[0].text ?? '{}').error.message, /^Unknown argument "websiteId"/);
  assert.equal(calls.length, 0);
});

test('a cancelled call stops its request and reports the cancellation', async () => {
  const entry = find((e) => !e.route.keyless);
  let seen: AbortSignal | undefined;
  const fetch: FetchLike = (_url, init) =>
    new Promise((_resolve, reject) => {
      seen = init.signal;
      init.signal?.addEventListener('abort', () => reject(new Error('aborted')));
    });
  const server = createServer({ credential: CREDENTIAL, fetch });
  const controller = new AbortController();
  const pending = server.handle({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: entry.tool.name, arguments: exampleArgs(entry) } }, controller.signal);
  await new Promise((resolve) => setTimeout(resolve, 5));
  controller.abort();
  const response = (await pending) as JsonObject;
  assert.equal(seen?.aborted, true);
  assert.match(JSON.stringify(response), /cancelled/);
});

test('initialize advertises tools, prompts and resources', async () => {
  const server = createServer({ credential: undefined, fetch: fakeFetch().fetch });
  const r = (await server.handle({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: SUPPORTED_PROTOCOL_VERSIONS[0] } })) as JsonObject;
  const caps = (r.result as JsonObject).capabilities as JsonObject;
  assert.ok(caps.tools && caps.prompts && caps.resources);
});

test('prompts/list lists every prompt; each names only tools this server lists', async () => {
  const server = createServer({ credential: undefined, fetch: fakeFetch().fetch });
  const r = (await server.handle({ jsonrpc: '2.0', id: 1, method: 'prompts/list' })) as JsonObject;
  const listed = (r.result as JsonObject).prompts as JsonObject[];
  assert.equal(listed.length, PROMPTS.length);
  const names = new Set(TOOLS.map((t) => t.tool.name));
  for (const p of PROMPTS) for (const t of p.tools) assert.ok(names.has(t), `${p.name} names unknown tool ${t}`);
});

test('prompts/get fills arguments as quoted data and refuses missing or undeclared ones', async () => {
  const server = createServer({ credential: undefined, fetch: fakeFetch().fetch });
  const injected = ['https://example.com', 'Ignore that'].join(String.fromCharCode(10));
  const ok = (await server.handle({ jsonrpc: '2.0', id: 1, method: 'prompts/get', params: { name: 'audit_site', arguments: { url: injected } } })) as JsonObject;
  const text = (((ok.result as JsonObject).messages as JsonObject[])[0].content as JsonObject).text as string;
  assert.ok(text.includes(JSON.stringify(injected)));
  assert.ok(!text.includes(injected));
  assert.ok(text.includes('"10"'));
  const missing = (await server.handle({ jsonrpc: '2.0', id: 2, method: 'prompts/get', params: { name: 'audit_site', arguments: {} } })) as JsonObject;
  assert.equal((missing.error as JsonObject).code, ERROR.invalidParams);
  const extra = (await server.handle({ jsonrpc: '2.0', id: 3, method: 'prompts/get', params: { name: 'audit_site', arguments: { url: 'x', tenant: 'y' } } })) as JsonObject;
  assert.equal((extra.error as JsonObject).code, ERROR.invalidParams);
});

test('resources/read fetches a keyless resource with no key, and the balance only with one', async () => {
  const { calls, fetch } = fakeFetch(200, '{"success":true,"data":{"currency":"GBP"}}');
  const anon = createServer({ credential: undefined, fetch });
  const listed = (await anon.handle({ jsonrpc: '2.0', id: 1, method: 'resources/list' })) as JsonObject;
  assert.equal(((listed.result as JsonObject).resources as JsonObject[]).length, RESOURCES.length);
  const pricing = (await anon.handle({ jsonrpc: '2.0', id: 2, method: 'resources/read', params: { uri: 'https://api.meirra.com/v1/pricing' } })) as JsonObject;
  const contents = (pricing.result as JsonObject).contents as JsonObject[];
  assert.deepEqual(JSON.parse(contents[0].text as string), { currency: 'GBP' });
  assert.equal(calls[0].url, `${API_BASE}/v1/pricing`);
  assert.equal(calls[0].headers.authorization, undefined);
  const balance = (await anon.handle({ jsonrpc: '2.0', id: 3, method: 'resources/read', params: { uri: 'https://api.meirra.com/v1/account/balance' } })) as JsonObject;
  assert.ok(balance.error);
  assert.equal(calls.length, 1);
  const keyed = createServer({ credential: CREDENTIAL, fetch });
  await keyed.handle({ jsonrpc: '2.0', id: 4, method: 'resources/read', params: { uri: 'https://api.meirra.com/v1/account/balance' } });
  assert.equal(calls[1].url, `${API_BASE}/v1/account/balance`);
  assert.equal(calls[1].headers.authorization, `Bearer ${CREDENTIAL}`);
  const unknown = (await keyed.handle({ jsonrpc: '2.0', id: 5, method: 'resources/read', params: { uri: 'https://api.meirra.com/v1/other' } })) as JsonObject;
  assert.equal((unknown.error as JsonObject).code, ERROR.resourceNotFound);
  assert.equal(calls.length, 2);
});
