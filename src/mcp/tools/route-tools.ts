import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { readFileSync } from 'fs';
import { extractRoutes } from '../../routes/detector.js';
import type { FrameworkType } from '../../routes/types.js';

export function registerRouteTools(server: McpServer): void {
  server.tool(
    'extract_routes',
    'Scan a code file and extract API routes with methods, paths, and parameters. Auto-detects Express, FastAPI, or Hono.',
    {
      file: z.string().describe('Path to code file containing routes'),
      framework: z.enum(['express', 'fastapi', 'hono']).optional().describe('Framework (auto-detected if not specified)'),
    },
    async ({ file, framework }) => {
      try {
        const content = readFileSync(file, 'utf-8');
        const result = extractRoutes(content, file, framework as FrameworkType | undefined);

        if (result.routes.length === 0) {
          return {
            content: [{
              type: 'text' as const,
              text: `No routes found in ${file}. Detected framework: ${result.framework}`,
            }],
          };
        }

        const lines = [
          `# Routes in ${file}`,
          '',
          `**Framework:** ${result.framework}`,
          result.prefix ? `**Prefix:** ${result.prefix}` : '',
          `**Routes:** ${result.routes.length}`,
          '',
          '| Method | Path | Line | Params |',
          '|--------|------|------|--------|',
        ].filter(Boolean);

        for (const r of result.routes) {
          const params = r.params.length > 0 ? r.params.join(', ') : '-';
          lines.push(`| ${r.method.toUpperCase()} | ${r.path} | ${r.line} | ${params} |`);
        }

        return {
          content: [{ type: 'text' as const, text: lines.join('\n') }],
        };
      } catch (err) {
        return {
          content: [{
            type: 'text' as const,
            text: `Error reading file: ${err instanceof Error ? err.message : String(err)}`,
          }],
          isError: true,
        };
      }
    }
  );
}
