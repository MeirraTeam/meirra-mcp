#!/bin/sh
# Adds the Meirra MCP server to Claude Code. Set MEIRRA_API_KEY first.
claude mcp add --transport http meirra https://api.meirra.com/mcp --header "Authorization: Bearer $MEIRRA_API_KEY"
