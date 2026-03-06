import type { FrameworkType, CodeRoute, ExtractionResult } from './types.js';
import { extractExpressRoutes, extractExpressPrefixes } from './express.js';
import { extractFastApiRoutes, extractFastApiPrefix } from './fastapi.js';
import { extractHonoRoutes, extractHonoBasePath } from './hono.js';

export function detectFramework(source: string): FrameworkType {
  // Express indicators
  if (/require\s*\(\s*['"]express['"]\s*\)/i.test(source) ||
      /from\s+['"]express['"]/i.test(source) ||
      /express\.Router\s*\(/i.test(source) ||
      /express\s*\(\s*\)/i.test(source)) {
    return 'express';
  }

  // FastAPI indicators
  if (/from\s+fastapi\s+import/i.test(source) ||
      /FastAPI\s*\(/i.test(source) ||
      /APIRouter\s*\(/i.test(source)) {
    return 'fastapi';
  }

  // Hono indicators
  if (/from\s+['"]hono['"]/i.test(source) ||
      /require\s*\(\s*['"]hono['"]\s*\)/i.test(source) ||
      /new\s+Hono\s*\(/i.test(source)) {
    return 'hono';
  }

  return 'unknown';
}

export function extractRoutes(source: string, filePath: string, framework?: FrameworkType): ExtractionResult {
  const detected = framework ?? detectFramework(source);

  switch (detected) {
    case 'express': {
      const routes = extractExpressRoutes(source, filePath);
      const prefixes = extractExpressPrefixes(source);
      // Apply first prefix found as global prefix
      const prefix = prefixes.size > 0 ? [...prefixes.values()][0] : undefined;
      return { framework: 'express', routes: applyPrefix(routes, prefix), prefix };
    }
    case 'fastapi': {
      const routes = extractFastApiRoutes(source, filePath);
      const prefix = extractFastApiPrefix(source);
      return { framework: 'fastapi', routes: applyPrefix(routes, prefix), prefix };
    }
    case 'hono': {
      const routes = extractHonoRoutes(source, filePath);
      const prefix = extractHonoBasePath(source);
      return { framework: 'hono', routes: applyPrefix(routes, prefix), prefix };
    }
    default:
      return { framework: 'unknown', routes: [] };
  }
}

function applyPrefix(routes: CodeRoute[], prefix?: string): CodeRoute[] {
  if (!prefix) return routes;
  const cleanPrefix = prefix.replace(/\/$/, '');
  return routes.map(r => ({
    ...r,
    path: `${cleanPrefix}${r.path}`,
  }));
}

export function extractRoutesFromMultipleFiles(
  files: Array<{ path: string; content: string }>,
  framework?: FrameworkType
): ExtractionResult {
  const allRoutes: CodeRoute[] = [];
  let detectedFramework: FrameworkType = 'unknown';

  for (const file of files) {
    const result = extractRoutes(file.content, file.path, framework);
    if (result.framework !== 'unknown') {
      detectedFramework = result.framework;
    }
    allRoutes.push(...result.routes);
  }

  return {
    framework: framework ?? detectedFramework,
    routes: allRoutes,
  };
}
