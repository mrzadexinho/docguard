import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, extname } from 'path';
import { parseSpec } from '../../spec/parser.js';
import { extractRoutesFromMultipleFiles } from '../../routes/detector.js';
import { compareDrift } from '../../drift/comparator.js';
import { formatDriftReport } from '../../drift/reporter.js';
import type { FrameworkType } from '../../routes/types.js';

const CODE_EXTENSIONS = new Set(['.ts', '.js', '.mjs', '.py', '.tsx', '.jsx']);

export function registerDriftTools(server: McpServer): void {
  server.tool(
    'check_drift',
    'Compare OpenAPI spec against code routes to find documentation drift. Detects undocumented routes, stale docs, and parameter mismatches.',
    {
      spec_file: z.string().describe('Path to OpenAPI spec file (YAML or JSON)'),
      code_dir: z.string().describe('Directory containing route/controller files'),
      framework: z.enum(['express', 'fastapi', 'hono']).optional().describe('Framework (auto-detected if not specified)'),
    },
    async ({ spec_file, code_dir, framework }) => {
      try {
        // Parse spec
        const specContent = readFileSync(spec_file, 'utf-8');
        const spec = parseSpec(specContent);

        // Collect code files
        const codeFiles = collectCodeFiles(code_dir);
        if (codeFiles.length === 0) {
          return {
            content: [{ type: 'text' as const, text: `No code files found in ${code_dir}` }],
            isError: true,
          };
        }

        // Extract routes
        const extraction = extractRoutesFromMultipleFiles(
          codeFiles,
          framework as FrameworkType | undefined
        );

        if (extraction.routes.length === 0) {
          return {
            content: [{
              type: 'text' as const,
              text: `No routes found in ${code_dir}. Detected framework: ${extraction.framework}. Make sure the directory contains route/controller files.`,
            }],
            isError: true,
          };
        }

        // Compare
        const drift = compareDrift(spec.routes, extraction.routes);
        const report = formatDriftReport(drift);

        const header = `**API:** ${spec.title} v${spec.version}\n**Framework:** ${extraction.framework}\n**Files scanned:** ${codeFiles.length}\n\n`;

        return {
          content: [{ type: 'text' as const, text: header + report }],
        };
      } catch (err) {
        return {
          content: [{
            type: 'text' as const,
            text: `Error: ${err instanceof Error ? err.message : String(err)}`,
          }],
          isError: true,
        };
      }
    }
  );

  server.tool(
    'validate_spec',
    'Validate an OpenAPI spec file for structure and completeness. Checks for missing descriptions, undocumented responses, and empty paths.',
    {
      spec_file: z.string().describe('Path to OpenAPI spec file (YAML or JSON)'),
    },
    async ({ spec_file }) => {
      try {
        const content = readFileSync(spec_file, 'utf-8');
        const spec = parseSpec(content);
        const issues: string[] = [];

        // Check for routes without operationId
        const noOpId = spec.routes.filter(r => !r.operationId);
        if (noOpId.length > 0) {
          issues.push(`${noOpId.length} route(s) missing operationId: ${noOpId.map(r => `${r.method.toUpperCase()} ${r.path}`).join(', ')}`);
        }

        // Check for routes without summary
        const noSummary = spec.routes.filter(r => !r.summary);
        if (noSummary.length > 0) {
          issues.push(`${noSummary.length} route(s) missing summary`);
        }

        // Check for routes without responses
        const noResponses = spec.routes.filter(r => r.responses.length === 0);
        if (noResponses.length > 0) {
          issues.push(`${noResponses.length} route(s) with no documented responses`);
        }

        // Check for routes with only default response
        const onlyDefault = spec.routes.filter(r => r.responses.length === 1 && r.responses[0].statusCode === 'default');
        if (onlyDefault.length > 0) {
          issues.push(`${onlyDefault.length} route(s) with only a default response (no specific status codes)`);
        }

        const lines = [
          `# Spec Validation: ${spec.title} v${spec.version}`,
          '',
          `**Routes:** ${spec.routes.length}`,
          `**Base path:** ${spec.basePath || '/'}`,
          '',
        ];

        if (issues.length === 0) {
          lines.push('All checks passed. Spec looks complete.');
        } else {
          lines.push(`**${issues.length} issue(s) found:**`);
          lines.push('');
          for (const issue of issues) {
            lines.push(`- ${issue}`);
          }
        }

        return {
          content: [{ type: 'text' as const, text: lines.join('\n') }],
        };
      } catch (err) {
        return {
          content: [{
            type: 'text' as const,
            text: `Error parsing spec: ${err instanceof Error ? err.message : String(err)}`,
          }],
          isError: true,
        };
      }
    }
  );
}

function collectCodeFiles(dir: string): Array<{ path: string; content: string }> {
  const files: Array<{ path: string; content: string }> = [];

  function walk(currentDir: string): void {
    let entries: string[];
    try {
      entries = readdirSync(currentDir);
    } catch {
      return;
    }

    for (const entry of entries) {
      if (entry === 'node_modules' || entry === 'dist' || entry === '.git' || entry === '__pycache__' || entry === 'venv') continue;

      const fullPath = join(currentDir, entry);
      let stat;
      try {
        stat = statSync(fullPath);
      } catch {
        continue;
      }

      if (stat.isDirectory()) {
        walk(fullPath);
      } else if (CODE_EXTENSIONS.has(extname(entry))) {
        try {
          files.push({ path: fullPath, content: readFileSync(fullPath, 'utf-8') });
        } catch {
          // Skip unreadable files
        }
      }
    }
  }

  walk(dir);
  return files;
}
