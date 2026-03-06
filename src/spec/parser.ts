import { parse as parseYaml } from 'yaml';
import type { ParsedSpec, SpecRoute, SpecParam, SpecResponse, HttpMethod } from './types.js';
import { HTTP_METHODS } from './types.js';

export function parseSpec(content: string): ParsedSpec {
  let doc: Record<string, unknown>;

  try {
    doc = JSON.parse(content);
  } catch {
    doc = parseYaml(content) as Record<string, unknown>;
  }

  if (!doc || typeof doc !== 'object') {
    throw new Error('Invalid OpenAPI spec: not a valid object');
  }

  const openapi = (doc as Record<string, string>).openapi;
  const swagger = (doc as Record<string, string>).swagger;

  if (!openapi && !swagger) {
    throw new Error('Invalid OpenAPI spec: missing "openapi" or "swagger" field');
  }

  const info = (doc.info ?? {}) as Record<string, string>;
  const title = info.title ?? 'Untitled API';
  const version = info.version ?? '0.0.0';

  const basePath = extractBasePath(doc);
  const routes = extractRoutes(doc);

  return { title, version, basePath, routes, raw: doc };
}

function extractBasePath(doc: Record<string, unknown>): string {
  // OpenAPI 3.x: servers[0].url
  const servers = doc.servers as Array<{ url: string }> | undefined;
  if (servers && servers.length > 0) {
    try {
      const url = new URL(servers[0].url);
      return url.pathname.replace(/\/$/, '') || '';
    } catch {
      // Relative URL
      return servers[0].url.replace(/\/$/, '') || '';
    }
  }

  // Swagger 2.0: basePath
  const basePath = (doc as Record<string, string>).basePath;
  if (basePath) {
    return basePath.replace(/\/$/, '');
  }

  return '';
}

function extractRoutes(doc: Record<string, unknown>): SpecRoute[] {
  const paths = doc.paths as Record<string, Record<string, unknown>> | undefined;
  if (!paths) return [];

  const routes: SpecRoute[] = [];

  for (const [path, pathItem] of Object.entries(paths)) {
    if (!pathItem || typeof pathItem !== 'object') continue;

    // Path-level parameters
    const pathParams = extractParams(pathItem.parameters);

    for (const method of HTTP_METHODS) {
      const operation = pathItem[method] as Record<string, unknown> | undefined;
      if (!operation) continue;

      const operationParams = extractParams(operation.parameters);
      const allParams = mergeParams(pathParams, operationParams);

      const responses = extractResponses(operation.responses);
      const requestBody = !!operation.requestBody;

      routes.push({
        path: normalizePath(path),
        method,
        operationId: operation.operationId as string | undefined,
        summary: operation.summary as string | undefined,
        parameters: allParams,
        responses,
        requestBody,
      });
    }
  }

  return routes;
}

function extractParams(params: unknown): SpecParam[] {
  if (!Array.isArray(params)) return [];

  return params
    .filter((p): p is Record<string, unknown> => p && typeof p === 'object' && !('$ref' in p))
    .map(p => ({
      name: String(p.name ?? ''),
      in: (p.in as SpecParam['in']) ?? 'query',
      required: Boolean(p.required),
      type: extractParamType(p),
    }));
}

function extractParamType(param: Record<string, unknown>): string | undefined {
  // OpenAPI 3.x: schema.type
  const schema = param.schema as Record<string, unknown> | undefined;
  if (schema?.type) return String(schema.type);

  // Swagger 2.0: type directly
  if (param.type) return String(param.type);

  return undefined;
}

function extractResponses(responses: unknown): SpecResponse[] {
  if (!responses || typeof responses !== 'object') return [];

  return Object.entries(responses as Record<string, unknown>).map(([code, resp]) => ({
    statusCode: String(code),
    description: (resp as Record<string, unknown>)?.description as string | undefined,
  }));
}

function mergeParams(pathLevel: SpecParam[], operationLevel: SpecParam[]): SpecParam[] {
  const map = new Map<string, SpecParam>();
  for (const p of pathLevel) map.set(`${p.in}:${p.name}`, p);
  for (const p of operationLevel) map.set(`${p.in}:${p.name}`, p);
  return [...map.values()];
}

export function normalizePath(path: string): string {
  // Normalize OpenAPI {param} to :param for comparison
  return path.replace(/\{([^}]+)\}/g, ':$1');
}

export function specPathToPattern(path: string): string {
  // Convert /users/:id to regex-friendly pattern
  return path.replace(/:[\w]+/g, '[^/]+');
}
