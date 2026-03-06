import { describe, it, expect } from 'vitest';
import { compareDrift } from '../../src/drift/comparator.js';
import { formatDriftReport } from '../../src/drift/reporter.js';
import type { SpecRoute } from '../../src/spec/types.js';
import type { CodeRoute } from '../../src/routes/types.js';

function specRoute(method: string, path: string): SpecRoute {
  return {
    path,
    method: method as SpecRoute['method'],
    parameters: [],
    responses: [{ statusCode: '200' }],
  };
}

function codeRoute(method: string, path: string): CodeRoute {
  return { path, method: method as CodeRoute['method'], filePath: 'app.ts', line: 1, params: [] };
}

describe('formatDriftReport', () => {
  it('should report in sync', () => {
    const result = compareDrift(
      [specRoute('get', '/users')],
      [codeRoute('get', '/users')]
    );
    const report = formatDriftReport(result);
    expect(report).toContain('in sync');
  });

  it('should include undocumented routes section', () => {
    const result = compareDrift(
      [specRoute('get', '/users')],
      [codeRoute('get', '/users'), codeRoute('get', '/health')]
    );
    const report = formatDriftReport(result);
    expect(report).toContain('Undocumented Routes');
    expect(report).toContain('/health');
  });

  it('should include stale docs section', () => {
    const result = compareDrift(
      [specRoute('get', '/users'), specRoute('get', '/old')],
      [codeRoute('get', '/users')]
    );
    const report = formatDriftReport(result);
    expect(report).toContain('Stale Documentation');
    expect(report).toContain('/old');
  });

  it('should include parameter mismatches section', () => {
    const spec: SpecRoute[] = [{
      path: '/users/:id',
      method: 'get',
      parameters: [{ name: 'id', in: 'path', required: true }],
      responses: [],
    }];
    const code: CodeRoute[] = [{
      path: '/users/:id',
      method: 'get',
      filePath: 'app.ts',
      line: 5,
      params: ['userId'],
    }];
    const result = compareDrift(spec, code);
    const report = formatDriftReport(result);
    expect(report).toContain('Parameter Mismatches');
  });

  it('should include summary counts', () => {
    const result = compareDrift(
      [specRoute('get', '/a'), specRoute('get', '/b')],
      [codeRoute('get', '/a'), codeRoute('get', '/c')]
    );
    const report = formatDriftReport(result);
    expect(report).toContain('drift issue(s)');
    expect(report).toContain('spec routes');
    expect(report).toContain('code routes');
  });
});
