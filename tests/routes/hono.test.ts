import { describe, it, expect } from 'vitest';
import { extractHonoRoutes, extractHonoBasePath } from '../../src/routes/hono.js';

describe('extractHonoRoutes', () => {
  it('should extract app.get route', () => {
    const source = `app.get('/users', (c) => c.json([]));`;
    const routes = extractHonoRoutes(source, 'index.ts');
    expect(routes).toHaveLength(1);
    expect(routes[0].method).toBe('get');
    expect(routes[0].path).toBe('/users');
  });

  it('should extract multiple routes', () => {
    const source = [
      `app.get('/users', listUsers);`,
      `app.post('/users', createUser);`,
      `app.get('/users/:id', getUser);`,
    ].join('\n');
    const routes = extractHonoRoutes(source, 'index.ts');
    expect(routes).toHaveLength(3);
  });

  it('should extract path params', () => {
    const source = `app.get('/users/:id', handler);`;
    const routes = extractHonoRoutes(source, 'index.ts');
    expect(routes[0].params).toEqual(['id']);
  });

  it('should handle api variable name', () => {
    const source = `api.get('/items', handler);`;
    const routes = extractHonoRoutes(source, 'index.ts');
    expect(routes).toHaveLength(1);
  });

  it('should return empty for no routes', () => {
    const source = 'const x = 42;';
    const routes = extractHonoRoutes(source, 'index.ts');
    expect(routes).toHaveLength(0);
  });
});

describe('extractHonoBasePath', () => {
  it('should extract basePath', () => {
    const source = `const app = new Hono().basePath('/api/v1');`;
    const basePath = extractHonoBasePath(source);
    expect(basePath).toBe('/api/v1');
  });

  it('should return undefined when no basePath', () => {
    const source = `const app = new Hono();`;
    const basePath = extractHonoBasePath(source);
    expect(basePath).toBeUndefined();
  });
});
