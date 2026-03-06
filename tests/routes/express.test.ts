import { describe, it, expect } from 'vitest';
import { extractExpressRoutes, extractExpressPrefixes } from '../../src/routes/express.js';

describe('extractExpressRoutes', () => {
  it('should extract app.get route', () => {
    const source = `app.get('/users', (req, res) => { res.json([]); });`;
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes).toHaveLength(1);
    expect(routes[0].method).toBe('get');
    expect(routes[0].path).toBe('/users');
    expect(routes[0].line).toBe(1);
  });

  it('should extract router.post route', () => {
    const source = `router.post('/users', createUser);`;
    const routes = extractExpressRoutes(source, 'routes.ts');
    expect(routes).toHaveLength(1);
    expect(routes[0].method).toBe('post');
    expect(routes[0].path).toBe('/users');
  });

  it('should extract multiple routes', () => {
    const source = [
      `app.get('/users', listUsers);`,
      `app.post('/users', createUser);`,
      `app.get('/users/:id', getUser);`,
      `app.put('/users/:id', updateUser);`,
      `app.delete('/users/:id', deleteUser);`,
    ].join('\n');
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes).toHaveLength(5);
  });

  it('should extract path params', () => {
    const source = `app.get('/users/:id/posts/:postId', handler);`;
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes[0].params).toEqual(['id', 'postId']);
  });

  it('should handle double-quoted paths', () => {
    const source = `app.get("/users", handler);`;
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes).toHaveLength(1);
    expect(routes[0].path).toBe('/users');
  });

  it('should handle backtick paths', () => {
    const source = "app.get(`/users`, handler);";
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes).toHaveLength(1);
  });

  it('should handle server.get', () => {
    const source = `server.get('/health', handler);`;
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes).toHaveLength(1);
  });

  it('should track correct line numbers', () => {
    const source = [
      '// comment',
      '',
      `app.get('/users', handler);`,
      '',
      `app.post('/users', handler);`,
    ].join('\n');
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes[0].line).toBe(3);
    expect(routes[1].line).toBe(5);
  });

  it('should return empty for no routes', () => {
    const source = `const x = 42; console.log(x);`;
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes).toHaveLength(0);
  });

  it('should extract all HTTP methods', () => {
    const source = [
      `app.get('/a', h);`,
      `app.post('/b', h);`,
      `app.put('/c', h);`,
      `app.patch('/d', h);`,
      `app.delete('/e', h);`,
      `app.options('/f', h);`,
      `app.head('/g', h);`,
    ].join('\n');
    const routes = extractExpressRoutes(source, 'app.ts');
    expect(routes).toHaveLength(7);
    expect(routes.map(r => r.method)).toEqual(['get', 'post', 'put', 'patch', 'delete', 'options', 'head']);
  });
});

describe('extractExpressPrefixes', () => {
  it('should extract app.use prefix', () => {
    const source = `app.use('/api/v1', userRouter);`;
    const prefixes = extractExpressPrefixes(source);
    expect(prefixes.get('userRouter')).toBe('/api/v1');
  });

  it('should extract multiple prefixes', () => {
    const source = [
      `app.use('/api/users', userRouter);`,
      `app.use('/api/posts', postRouter);`,
    ].join('\n');
    const prefixes = extractExpressPrefixes(source);
    expect(prefixes.get('userRouter')).toBe('/api/users');
    expect(prefixes.get('postRouter')).toBe('/api/posts');
  });

  it('should return empty for no prefixes', () => {
    const source = `app.get('/users', handler);`;
    const prefixes = extractExpressPrefixes(source);
    expect(prefixes.size).toBe(0);
  });
});
