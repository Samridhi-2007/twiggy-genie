#!/bin/sh
set -eu
if [ -z "${COMMERCE_API_URL:-}" ] && [ -n "${COMMERCE_HOSTPORT:-}" ]; then
  export COMMERCE_API_URL="http://${COMMERCE_HOSTPORT}"
fi
if [ -z "${MCP_SERVER_URL:-}" ] && [ -n "${MCP_HOSTPORT:-}" ]; then
  export MCP_SERVER_URL="http://${MCP_HOSTPORT}/mcp"
fi
: "${COMMERCE_API_URL:?Commerce URL is required}"
: "${MCP_SERVER_URL:?MCP URL is required}"
exec node src/server.js
