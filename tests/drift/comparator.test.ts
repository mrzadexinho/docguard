import { describe, it, expect } from 'vitest';
import { compareDrift } from '../../src/drift/comparator.js';
import type { SpecRoute } from '../../src/spec/types.js';
import type { CodeRoute } from '../../src/routes/types.js';

function specRoute(method: string, path: string, params: string[] = []): SpecRoute {
  return {
    path,
    method: method as SpecRoute['method'],
    parameters: params.map(p => ({ name: p, in: 'path' as const, required: true })),
    responses: [{ statusCode: '200' }],
  };
}

function codeRoute(method: string, path: string, params: string[] = []): CodeRoute {
  return {
    path,
    method: method as CodeRoute['method'],
    filePath: 'app.ts',
    line: 1,
    params,
  };
}

describe('compareDrift', () => {
  it('should report in sync when routes match', () => {
    const spec = [specRoute('get', '/users'), specRoute('post', '/users')];
    const code = [codeRoute('get', '/users'), codeRoute('post', '/users')];
    const result = compareDrift(spec, code);
    expect(result.summary.inSync).toBe(true);
    expect(result.findings).toHaveLength(0);
  });

  it('should detect route missing from spec', () => {
    const spec = [specRoute('get', '/users')];
    const code = [codeRoute('get', '/users'), codeRoute('post', '/users')];
    const result = compareDrift(spec, code);
    expect(result.summary.missingFromSpec).toBe(1);
    const finding = result.findings.find(f => f.type === 'missing_from_spec');
    expect(finding?.method).toBe('post');
  });

  it('should detect route missing from code (stale docs)', () => {
    const spec = [specRoute('get', '/users'), specRoute('delete', '/users/:id')];
    const code = [codeRoute('get', '/users')];
    const result = compareDrift(spec, code);
    expect(result.summary.missingFromCode).toBe(1);
    const finding = result.findings.find(f => f.type === 'missing_from_code');
    expect(finding?.path).toBe('/users/:id');
  });

  it('should detect completely undocumented path', () => {
    const spec = [specRoute('get', '/users')];
    const code = [codeRoute('get', '/users'), codeRoute('get', '/health')];
    const result = compareDrift(spec, code);
    const finding = result.findings.find(f => f.path === '/health');
    expect(finding?.severity).toBe('error'); // Completely missing = error
  });

  it('should detect method mismatch as warning', () => {
    const spec = [specRoute('get', '/users')];
    const code = [codeRoute('post', '/users')];
    const result = compareDrift(spec, code);
    // Both missing_from_spec and missing_from_code for same path = method mismatch
    expect(result.findings.length).toBe(2);
    const missingFromSpec = result.findings.find(f => f.type === 'missing_from_spec');
    expect(missingFromSpec?.severity).toBe('warning'); // Path exists in spec, just different method
  });

  it('should detect parameter mismatch', () => {
    const spec = [specRoute('get', '/users/:id', ['id'])];
    const code = [codeRoute('get', '/users/:id', ['userId'])];
    const result = compareDrift(spec, code);
    expect(result.summary.paramMismatches).toBe(1);
    const finding = result.findings.find(f => f.type === 'param_mismatch');
    expect(finding?.specDetail).toContain('id');
    expect(finding?.codeDetail).toContain('userId');
  });

  it('should NOT flag matching params', () => {
    const spec = [specRoute('get', '/users/:id', ['id'])];
    const code = [codeRoute('get', '/users/:id', ['id'])];
    const result = compareDrift(spec, code);
    expect(result.summary.paramMismatches).toBe(0);
  });

  it('should handle empty spec', () => {
    const code = [codeRoute('get', '/users')];
    const result = compareDrift([], code);
    expect(result.summary.missingFromSpec).toBe(1);
    expect(result.specRouteCount).toBe(0);
    expect(result.codeRouteCount).toBe(1);
  });

  it('should handle empty code', () => {
    const spec = [specRoute('get', '/users')];
    const result = compareDrift(spec, []);
    expect(result.summary.missingFromCode).toBe(1);
  });

  it('should handle both empty', () => {
    const result = compareDrift([], []);
    expect(result.summary.inSync).toBe(true);
  });

  it('should sort findings with errors first', () => {
    const spec = [specRoute('get', '/users')];
    const code = [
      codeRoute('post', '/users'),
      codeRoute('get', '/health'),
      codeRoute('get', '/debug'),
    ];
    const result = compareDrift(spec, code);
    // Errors should come before warnings
    const severities = result.findings.map(f => f.severity);
    const firstWarning = severities.indexOf('warning');
    const lastError = severities.lastIndexOf('error');
    if (firstWarning !== -1 && lastError !== -1) {
      expect(lastError).toBeLessThan(firstWarning);
    }
  });

  it('should count totals correctly', () => {
    const spec = [
      specRoute('get', '/users'),
      specRoute('get', '/users/:id', ['id']),
      specRoute('delete', '/old-endpoint'),
    ];
    const code = [
      codeRoute('get', '/users'),
      codeRoute('get', '/users/:id', ['userId']),
      codeRoute('get', '/new-endpoint'),
    ];
    const result = compareDrift(spec, code);
    expect(result.specRouteCount).toBe(3);
    expect(result.codeRouteCount).toBe(3);
    expect(result.summary.total).toBeGreaterThan(0);
    expect(result.summary.inSync).toBe(false);
  });
});
