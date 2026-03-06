import type { HttpMethod } from '../spec/types.js';
import type { CodeRoute } from './types.js';

// Matches: app.get('/path', ...), router.post('/path', ...), etc.
const ROUTE_PATTERN = /(?:app|router|server)\.(get|post|put|patch|delete|options|head)\s*\(\s*['"`]([^'"`]+)['"`]/gi;

// Matches: app.use('/prefix', router) or app.use('/prefix', someRouter)
const USE_PATTERN = /(?:app|server)\.(use)\s*\(\s*['"`]([^'"`]+)['"`]\s*,\s*(\w+)/gi;

export function extractExpressRoutes(source: string, filePath: string): CodeRoute[] {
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
        path: normalizeExpressPath(path),
        method,
        filePath,
        line: i + 1,
        params,
      });
    }
  }

  return routes;
}

export function extractExpressPrefixes(source: string): Map<string, string> {
  const prefixes = new Map<string, string>();
  let match: RegExpExecArray | null;

  USE_PATTERN.lastIndex = 0;
  while ((match = USE_PATTERN.exec(source)) !== null) {
    const prefix = match[2];
    const routerVar = match[3];
    prefixes.set(routerVar, prefix);
  }

  return prefixes;
}

function normalizeExpressPath(path: string): string {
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
