#!/usr/bin/env node

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerDriftTools } from './tools/drift-tools.js';
import { registerRouteTools } from './tools/route-tools.js';

async function main() {
  const server = new McpServer({
    name: 'docguard',
    version: '0.1.0',
  });

  registerDriftTools(server);
  registerRouteTools(server);

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('docguard MCP server running');
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
