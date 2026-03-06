import type { HttpMethod } from '../spec/types.js';
import type { CodeRoute } from './types.js';

// Matches: @app.get("/path"), @router.post("/path"), etc.
const DECORATOR_PATTERN = /^(\s*)@(?:app|router)\.(get|post|put|patch|delete|options|head)\s*\(\s*['"]([^'"]+)['"]/i;

// Matches: router = APIRouter(prefix="/api/v1")
const PREFIX_PATTERN = /\w+\s*=\s*APIRouter\s*\(\s*prefix\s*=\s*['"]([^'"]+)['"]/i;

export function extractFastApiRoutes(source: string, filePath: string): CodeRoute[] {
  const routes: CodeRoute[] = [];
  const lines = source.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const match = DECORATOR_PATTERN.exec(line);
    if (!match) continue;

    const method = match[2].toLowerCase() as HttpMethod;
    const path = match[3];
    const params = extractPathParams(path);

    // Look at next non-empty line for function name
    let handler: string | undefined;
    for (let j = i + 1; j < lines.length && j <= i + 3; j++) {
      const funcMatch = lines[j].match(/^\s*(?:async\s+)?def\s+(\w+)/);
      if (funcMatch) {
        handler = funcMatch[1];
        break;
      }
    }

    routes.push({
      path: normalizeFastApiPath(path),
      method,
      filePath,
      line: i + 1,
      handler,
      params,
    });
  }

  return routes;
}

export function extractFastApiPrefix(source: string): string | undefined {
  const match = PREFIX_PATTERN.exec(source);
  return match ? match[1] : undefined;
}

function normalizeFastApiPath(path: string): string {
  // FastAPI uses {param} format, convert to :param
  const normalized = path.replace(/\{(\w+)\}/g, ':$1');
  return normalized.startsWith('/') ? normalized : `/${normalized}`;
}

function extractPathParams(path: string): string[] {
  const params: string[] = [];
  const paramRegex = /\{(\w+)\}/g;
  let match: RegExpExecArray | null;
  while ((match = paramRegex.exec(path)) !== null) {
    params.push(match[1]);
  }
  return params;
}
