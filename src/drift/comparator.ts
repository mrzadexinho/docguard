import type { SpecRoute } from '../spec/types.js';
import type { CodeRoute } from '../routes/types.js';
import type { DriftFinding, DriftResult, DriftSummary } from './types.js';

export function compareDrift(specRoutes: SpecRoute[], codeRoutes: CodeRoute[]): DriftResult {
  const findings: DriftFinding[] = [];

  // Build lookup maps using method+path as key
  const specMap = new Map<string, SpecRoute>();
  for (const r of specRoutes) {
    specMap.set(routeKey(r.method, r.path), r);
  }

  const codeMap = new Map<string, CodeRoute>();
  for (const r of codeRoutes) {
    codeMap.set(routeKey(r.method, r.path), r);
  }

  // Find routes in code but not in spec
  for (const [key, codeRoute] of codeMap) {
    if (!specMap.has(key)) {
      // Check if path exists with different method
      const pathInSpec = specRoutes.some(s => s.path === codeRoute.path);

      if (pathInSpec) {
        const specMethods = specRoutes
          .filter(s => s.path === codeRoute.path)
          .map(s => s.method.toUpperCase());

        findings.push({
          type: 'missing_from_spec',
          severity: 'warning',
          path: codeRoute.path,
          method: codeRoute.method,
          message: `Method ${codeRoute.method.toUpperCase()} ${codeRoute.path} exists in code but not in spec`,
          codeDetail: `${codeRoute.filePath}:${codeRoute.line}`,
          specDetail: `Spec has: ${specMethods.join(', ')}`,
        });
      } else {
        findings.push({
          type: 'missing_from_spec',
          severity: 'error',
          path: codeRoute.path,
          method: codeRoute.method,
          message: `${codeRoute.method.toUpperCase()} ${codeRoute.path} exists in code but is completely missing from spec`,
          codeDetail: `${codeRoute.filePath}:${codeRoute.line}`,
        });
      }
    }
  }

  // Find routes in spec but not in code
  for (const [key, specRoute] of specMap) {
    if (!codeMap.has(key)) {
      const pathInCode = codeRoutes.some(c => c.path === specRoute.path);

      if (pathInCode) {
        const codeMethods = codeRoutes
          .filter(c => c.path === specRoute.path)
          .map(c => c.method.toUpperCase());

        findings.push({
          type: 'missing_from_code',
          severity: 'warning',
          path: specRoute.path,
          method: specRoute.method,
          message: `Method ${specRoute.method.toUpperCase()} ${specRoute.path} in spec but not found in code`,
          specDetail: specRoute.operationId ? `operationId: ${specRoute.operationId}` : undefined,
          codeDetail: `Code has: ${codeMethods.join(', ')}`,
        });
      } else {
        findings.push({
          type: 'missing_from_code',
          severity: 'error',
          path: specRoute.path,
          method: specRoute.method,
          message: `${specRoute.method.toUpperCase()} ${specRoute.path} documented in spec but not found in code (stale docs)`,
          specDetail: specRoute.operationId ? `operationId: ${specRoute.operationId}` : undefined,
        });
      }
    }
  }

  // Check parameter mismatches for matching routes
  for (const [key, specRoute] of specMap) {
    const codeRoute = codeMap.get(key);
    if (!codeRoute) continue;

    const specPathParams = specRoute.parameters
      .filter(p => p.in === 'path')
      .map(p => p.name)
      .sort();

    const codePathParams = [...codeRoute.params].sort();

    if (specPathParams.length !== codePathParams.length ||
        !specPathParams.every((p, i) => p === codePathParams[i])) {
      findings.push({
        type: 'param_mismatch',
        severity: 'warning',
        path: specRoute.path,
        method: specRoute.method,
        message: `Path parameter mismatch on ${specRoute.method.toUpperCase()} ${specRoute.path}`,
        specDetail: `Spec params: ${specPathParams.join(', ') || 'none'}`,
        codeDetail: `Code params: ${codePathParams.join(', ') || 'none'}`,
      });
    }
  }

  // Sort: errors first, then warnings, then info
  findings.sort((a, b) => {
    const order = { error: 0, warning: 1, info: 2 };
    return order[a.severity] - order[b.severity];
  });

  const summary = summarize(findings);

  return {
    findings,
    summary,
    specRouteCount: specRoutes.length,
    codeRouteCount: codeRoutes.length,
  };
}

function routeKey(method: string, path: string): string {
  return `${method.toLowerCase()}:${path}`;
}

function summarize(findings: DriftFinding[]): DriftSummary {
  const missingFromSpec = findings.filter(f => f.type === 'missing_from_spec').length;
  const missingFromCode = findings.filter(f => f.type === 'missing_from_code').length;
  const paramMismatches = findings.filter(f => f.type === 'param_mismatch').length;
  const total = findings.length;

  return {
    missingFromSpec,
    missingFromCode,
    paramMismatches,
    total,
    inSync: total === 0,
  };
}
