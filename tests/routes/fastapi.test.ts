import { describe, it, expect } from 'vitest';
import { extractFastApiRoutes, extractFastApiPrefix } from '../../src/routes/fastapi.js';

describe('extractFastApiRoutes', () => {
  it('should extract @app.get decorator', () => {
    const source = [
      '@app.get("/users")',
      'async def get_users():',
      '    return []',
    ].join('\n');
    const routes = extractFastApiRoutes(source, 'main.py');
    expect(routes).toHaveLength(1);
    expect(routes[0].method).toBe('get');
    expect(routes[0].path).toBe('/users');
    expect(routes[0].handler).toBe('get_users');
  });

  it('should extract @router.post decorator', () => {
    const source = [
      '@router.post("/users")',
      'async def create_user(user: UserCreate):',
      '    pass',
    ].join('\n');
    const routes = extractFastApiRoutes(source, 'routes.py');
    expect(routes).toHaveLength(1);
    expect(routes[0].method).toBe('post');
  });

  it('should extract path params in {param} format', () => {
    const source = [
      '@app.get("/users/{user_id}/posts/{post_id}")',
      'async def get_post(user_id: int, post_id: int):',
      '    pass',
    ].join('\n');
    const routes = extractFastApiRoutes(source, 'main.py');
    expect(routes[0].params).toEqual(['user_id', 'post_id']);
    expect(routes[0].path).toBe('/users/:user_id/posts/:post_id');
  });

  it('should extract multiple routes', () => {
    const source = [
      '@app.get("/users")',
      'async def list_users():',
      '    pass',
      '',
      '@app.post("/users")',
      'async def create_user():',
      '    pass',
      '',
      '@app.delete("/users/{id}")',
      'def delete_user(id: int):',
      '    pass',
    ].join('\n');
    const routes = extractFastApiRoutes(source, 'main.py');
    expect(routes).toHaveLength(3);
  });

  it('should handle non-async def', () => {
    const source = [
      '@app.get("/health")',
      'def health_check():',
      '    return {"status": "ok"}',
    ].join('\n');
    const routes = extractFastApiRoutes(source, 'main.py');
    expect(routes[0].handler).toBe('health_check');
  });

  it('should handle single-quoted paths', () => {
    const source = [
      "@app.get('/users')",
      'async def get_users():',
      '    pass',
    ].join('\n');
    const routes = extractFastApiRoutes(source, 'main.py');
    expect(routes).toHaveLength(1);
  });

  it('should return empty for no routes', () => {
    const source = 'def helper(): pass';
    const routes = extractFastApiRoutes(source, 'utils.py');
    expect(routes).toHaveLength(0);
  });

  it('should track line numbers', () => {
    const source = [
      '# imports',
      '',
      '@app.get("/users")',
      'async def get_users():',
      '    pass',
    ].join('\n');
    const routes = extractFastApiRoutes(source, 'main.py');
    expect(routes[0].line).toBe(3);
  });
});

describe('extractFastApiPrefix', () => {
  it('should extract APIRouter prefix', () => {
    const source = `router = APIRouter(prefix="/api/v1")`;
    const prefix = extractFastApiPrefix(source);
    expect(prefix).toBe('/api/v1');
  });

  it('should return undefined when no prefix', () => {
    const source = `router = APIRouter()`;
    const prefix = extractFastApiPrefix(source);
    expect(prefix).toBeUndefined();
  });
});
