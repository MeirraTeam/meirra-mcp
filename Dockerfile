# Runs the hosted Meirra MCP server as a local stdio server, for MCP hosts
# and inspectors that start servers in a container. It holds no server code:
# it proxies every message to https://api.meirra.com/mcp.
# Pass MEIRRA_API_KEY for the paid tools; tools/list works without it.
FROM node:22-alpine
RUN npm install --global --no-fund --no-audit mcp-remote@0.16.6
USER node
ENTRYPOINT ["/bin/sh", "-c", "if [ -n \"$MEIRRA_API_KEY\" ]; then exec mcp-remote https://api.meirra.com/mcp --transport http-only --header \"Authorization:Bearer $MEIRRA_API_KEY\"; else exec mcp-remote https://api.meirra.com/mcp --transport http-only; fi"]
