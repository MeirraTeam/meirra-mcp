#!/usr/bin/env node
// Entry point: the Meirra MCP server over stdio (one JSON-RPC message per line).
// Reads the API key from MEIRRA_API_KEY. Logs go to stderr only; stdout carries protocol messages.

import { createServer, ERROR, errorResponse } from './server.js';
import type { FetchLike } from './types.js';

/** A line longer than this is refused, and the rest of it skipped, rather than buffered without limit. */
const MAX_LINE_CHARS = 4_000_000;

const server = createServer({ credential: process.env.MEIRRA_API_KEY, fetch: globalThis.fetch as unknown as FetchLike });
/** Calls still running, by request id, so a notifications/cancelled can stop one. */
const inFlight = new Map<string | number, AbortController>();
const running = new Set<Promise<void>>();
let buffer = '';
let skipping = false;

function send(message: object): void {
  process.stdout.write(`${JSON.stringify(message)}\n`);
}

function cancel(message: unknown): void {
  const params = (message as { params?: { requestId?: unknown } }).params;
  const id = params && params.requestId;
  if (typeof id === 'string' || typeof id === 'number') inFlight.get(id)?.abort();
}

function processLine(line: string): void {
  if (!line.trim()) return;
  let message: unknown;
  try {
    message = JSON.parse(line);
  } catch {
    send(errorResponse(null, ERROR.parse, 'Parse error.'));
    return;
  }
  const method = (message as { method?: unknown } | null)?.method;
  if (method === 'notifications/cancelled') {
    cancel(message);
    return;
  }
  // Requests run concurrently, so a slow tool call never holds up ping or another call.
  const id = (message as { id?: unknown } | null)?.id;
  const controller = new AbortController();
  const tracked = typeof id === 'string' || typeof id === 'number' ? id : undefined;
  if (tracked !== undefined) inFlight.set(tracked, controller);
  const task = server
    .handle(message, controller.signal)
    .then((response) => {
      // A cancelled request gets no response (MCP cancellation).
      if (response && !controller.signal.aborted) send(response);
    })
    .catch(() => {
      process.stderr.write('meirra-mcp: a request failed unexpectedly\n');
    })
    .finally(() => {
      if (tracked !== undefined && inFlight.get(tracked) === controller) inFlight.delete(tracked);
      running.delete(task);
    });
  running.add(task);
}

process.stdin.setEncoding('utf8');
process.stdin.on('data', (chunk: string) => {
  buffer += chunk;
  let newline = buffer.indexOf('\n');
  while (newline !== -1) {
    if (skipping) skipping = false;
    else processLine(buffer.slice(0, newline));
    buffer = buffer.slice(newline + 1);
    newline = buffer.indexOf('\n');
  }
  if (buffer.length > MAX_LINE_CHARS) {
    // Refuse the oversized message once and drop the rest of it up to the next newline.
    if (!skipping) send(errorResponse(null, ERROR.invalidRequest, 'Message too large.'));
    skipping = true;
    buffer = '';
  }
});
process.stdin.on('end', () => {
  if (!skipping) processLine(buffer);
  void Promise.allSettled([...running]).then(() => process.exit(0));
});

process.stderr.write(`meirra-mcp: ready${process.env.MEIRRA_API_KEY ? '' : ' (no MEIRRA_API_KEY set: tools/list works, tool calls will ask for a key)'}\n`);
