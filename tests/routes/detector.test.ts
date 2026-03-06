import { describe, it, expect } from 'vitest';
import { detectFramework, extractRoutes, extractRoutesFromMultipleFiles } from '../../src/routes/detector.js';

describe('detectFramework', () => {
  it('should detect Express from require', () => {
    expect(detectFramework("const express = require('express');")).toBe('express');
  });

  it('should detect Express from import', () => {
    expect(detectFramework("import express from 'express';")).toBe('express');
  });

  it('should detect Express from Router()', () => {
    expect(detectFramework('const router = express.Router();')).toBe('express');
  });

  it('should detect FastAPI', () => {
    expect(detectFramework('from fastapi import FastAPI')).toBe('fastapi');
  });

  it('should detect FastAPI from APIRouter', () => {
    expect(detectFramework('router = APIRouter()')).toBe('fastapi');
  });

  it('should detect Hono from import', () => {
    expect(detectFramework("import { Hono } from 'hono';")).toBe('hono');
  });

  it('should detect Hono from constructor', () => {
    expect(detectFramework('const app = new Hono();')).toBe('hono');
  });

  it('should return unknown for unrecognized code', () => {
    expect(detectFramework('console.log("hello");')).toBe('unknown');
  });
});

describe('extractRoutes', () => {
  it('should auto-detect and extract Express routes', () => {
    const source = [
      "const express = require('express');",
      "const app = express();",
      "app.get('/users', handler);",
    ].join('\n');
    const result = extractRoutes(source, 'app.js');
    expect(result.framework).toBe('express');
    expect(result.routes).toHaveLength(1);
  });

  it('should auto-detect and extract FastAPI routes', () => {
    const source = [
      'from fastapi import FastAPI',
      'app = FastAPI()',
      '@app.get("/users")',
      'async def get_users():',
      '    pass',
    ].join('\n');
    const result = extractRoutes(source, 'main.py');
    expect(result.framework).toBe('fastapi');
    expect(result.routes).toHaveLength(1);
  });

  it('should respect forced framework', () => {
    const source = `app.get('/users', handler);`;
    const result = extractRoutes(source, 'app.ts', 'hono');
    expect(result.framework).toBe('hono');
    expect(result.routes).toHaveLength(1);
  });

  it('should apply prefix to routes', () => {
    const source = [
      'from fastapi import APIRouter',
      'router = APIRouter(prefix="/api/v1")',
      '@router.get("/users")',
      'async def get_users():',
      '    pass',
    ].join('\n');
    const result = extractRoutes(source, 'routes.py');
    expect(result.routes[0].path).toBe('/api/v1/users');
  });
});

describe('extractRoutesFromMultipleFiles', () => {
  it('should combine routes from multiple files', () => {
    const files = [
      {
        path: 'users.ts',
        content: [
          "import express from 'express';",
          "const router = express.Router();",
          "router.get('/users', handler);",
        ].join('\n'),
      },
      {
        path: 'posts.ts',
        content: "const router = express.Router();\nrouter.get('/posts', handler);",
      },
    ];
    const result = extractRoutesFromMultipleFiles(files);
    expect(result.routes).toHaveLength(2);
    expect(result.framework).toBe('express');
  });

  it('should return empty for no files', () => {
    const result = extractRoutesFromMultipleFiles([]);
    expect(result.routes).toHaveLength(0);
  });
});
