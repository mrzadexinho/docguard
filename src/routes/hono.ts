import type { HttpMethod } from '../spec/types.js';
import type { CodeRoute } from './types.js';

// Matches: app.get('/path', ...), app.post('/path', ...), etc.
const ROUTE_PATTERN = /(?:app|api|router)\.(get|post|put|patch|delete|options|head)\s*\(\s*['"`]([^'"`]+)['"`]/gi;

// Matches: app.basePath('/api/v1') or new Hono().basePath('/api')
const BASE_PATH_PATTERN = /\.basePath\s*\(\s*['"`]([^'"`]+)['"`]\s*\)/i;

export function extractHonoRoutes(source: string, filePath: string): CodeRoute[] {
  const routes: CodeRoute[] = [];
  const lines = source.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    let match: RegExpExecArray | null;

    ROUTE_PATTERN.lastIndex = 0;
    while ((match = ROUTE_PATTERN.exec(line)) !== null) {
      const method = match[1].toLowerCase() as HttpMethod;
      const path = match[2];
      const params = extractPathParams(path);

      routes.push({
        path: normalizeHonoPath(path),
        method,
        filePath,
        line: i + 1,
        params,
      });
    }
  }

  return routes;
}

export function extractHonoBasePath(source: string): string | undefined {
  const match = BASE_PATH_PATTERN.exec(source);
  return match ? match[1] : undefined;
}

function normalizeHonoPath(path: string): string {
  return path.startsWith('/') ? path : `/${path}`;
}

function extractPathParams(path: string): string[] {
  const params: string[] = [];
  const paramRegex = /:(\w+)/g;
  let match: RegExpExecArray | null;
  while ((match = paramRegex.exec(path)) !== null) {
    params.push(match[1]);
  }
  return params;
}
