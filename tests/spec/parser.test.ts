import { describe, it, expect } from 'vitest';
import { parseSpec, normalizePath } from '../../src/spec/parser.js';

const MINIMAL_SPEC_JSON = JSON.stringify({
  openapi: '3.0.0',
  info: { title: 'Test API', version: '1.0.0' },
  paths: {
    '/users': {
      get: {
        operationId: 'getUsers',
        summary: 'Get all users',
        responses: { '200': { description: 'OK' } },
      },
      post: {
        operationId: 'createUser',
        responses: { '201': { description: 'Created' } },
      },
    },
    '/users/{id}': {
      get: {
        operationId: 'getUser',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } },
      },
    },
  },
});

const MINIMAL_SPEC_YAML = `
openapi: "3.0.0"
info:
  title: YAML API
  version: "2.0.0"
servers:
  - url: https://api.example.com/v1
paths:
  /items:
    get:
      operationId: listItems
      summary: List items
      responses:
        "200":
          description: OK
`;

describe('parseSpec', () => {
  it('should parse JSON OpenAPI 3.x spec', () => {
    const spec = parseSpec(MINIMAL_SPEC_JSON);
    expect(spec.title).toBe('Test API');
    expect(spec.version).toBe('1.0.0');
    expect(spec.routes).toHaveLength(3);
  });

  it('should parse YAML OpenAPI spec', () => {
    const spec = parseSpec(MINIMAL_SPEC_YAML);
    expect(spec.title).toBe('YAML API');
    expect(spec.version).toBe('2.0.0');
    expect(spec.routes).toHaveLength(1);
    expect(spec.basePath).toBe('/v1');
  });

  it('should extract routes with correct methods', () => {
    const spec = parseSpec(MINIMAL_SPEC_JSON);
    const methods = spec.routes.map(r => r.method);
    expect(methods).toContain('get');
    expect(methods).toContain('post');
  });

  it('should extract path parameters', () => {
    const spec = parseSpec(MINIMAL_SPEC_JSON);
    const userRoute = spec.routes.find(r => r.path === '/users/:id');
    expect(userRoute).toBeDefined();
    expect(userRoute?.parameters).toHaveLength(1);
    expect(userRoute?.parameters[0].name).toBe('id');
    expect(userRoute?.parameters[0].in).toBe('path');
  });

  it('should normalize {param} to :param in paths', () => {
    const spec = parseSpec(MINIMAL_SPEC_JSON);
    const paths = spec.routes.map(r => r.path);
    expect(paths).toContain('/users/:id');
    expect(paths).not.toContain('/users/{id}');
  });

  it('should extract responses', () => {
    const spec = parseSpec(MINIMAL_SPEC_JSON);
    const getUser = spec.routes.find(r => r.path === '/users/:id' && r.method === 'get');
    expect(getUser?.responses).toHaveLength(2);
    expect(getUser?.responses.map(r => r.statusCode)).toContain('200');
    expect(getUser?.responses.map(r => r.statusCode)).toContain('404');
  });

  it('should extract operationId', () => {
    const spec = parseSpec(MINIMAL_SPEC_JSON);
    const getUsers = spec.routes.find(r => r.path === '/users' && r.method === 'get');
    expect(getUsers?.operationId).toBe('getUsers');
  });

  it('should extract base path from servers', () => {
    const spec = parseSpec(MINIMAL_SPEC_YAML);
    expect(spec.basePath).toBe('/v1');
  });

  it('should handle Swagger 2.0', () => {
    const swagger = JSON.stringify({
      swagger: '2.0',
      info: { title: 'Legacy API', version: '1.0' },
      basePath: '/api',
      paths: {
        '/health': {
          get: { responses: { '200': { description: 'OK' } } },
        },
      },
    });
    const spec = parseSpec(swagger);
    expect(spec.title).toBe('Legacy API');
    expect(spec.basePath).toBe('/api');
    expect(spec.routes).toHaveLength(1);
  });

  it('should throw on invalid spec', () => {
    expect(() => parseSpec('not valid')).toThrow();
  });

  it('should throw on missing openapi/swagger field', () => {
    expect(() => parseSpec(JSON.stringify({ info: { title: 'Bad' } }))).toThrow('missing');
  });

  it('should handle empty paths', () => {
    const spec = parseSpec(JSON.stringify({
      openapi: '3.0.0',
      info: { title: 'Empty', version: '1.0' },
      paths: {},
    }));
    expect(spec.routes).toHaveLength(0);
  });

  it('should handle spec without paths', () => {
    const spec = parseSpec(JSON.stringify({
      openapi: '3.0.0',
      info: { title: 'No Paths', version: '1.0' },
    }));
    expect(spec.routes).toHaveLength(0);
  });
});

describe('normalizePath', () => {
  it('should convert {param} to :param', () => {
    expect(normalizePath('/users/{id}')).toBe('/users/:id');
  });

  it('should handle multiple params', () => {
    expect(normalizePath('/orgs/{orgId}/users/{userId}')).toBe('/orgs/:orgId/users/:userId');
  });

  it('should leave paths without params unchanged', () => {
    expect(normalizePath('/users')).toBe('/users');
  });
});
