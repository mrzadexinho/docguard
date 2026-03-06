import type { DriftResult, DriftFinding } from './types.js';

const SEVERITY_ICONS: Record<string, string> = {
  error: '[ERROR]',
  warning: '[WARNING]',
  info: '[INFO]',
};

export function formatDriftReport(result: DriftResult): string {
  const lines: string[] = [];

  lines.push('# API Documentation Drift Report');
  lines.push('');

  if (result.summary.inSync) {
    lines.push(`Spec and code are in sync. ${result.specRouteCount} spec routes, ${result.codeRouteCount} code routes — all matched.`);
    return lines.join('\n');
  }

  lines.push(`**${result.specRouteCount} spec routes, ${result.codeRouteCount} code routes, ${result.summary.total} drift issue(s):**`);
  if (result.summary.missingFromSpec > 0) lines.push(`- ${result.summary.missingFromSpec} route(s) in code but missing from spec`);
  if (result.summary.missingFromCode > 0) lines.push(`- ${result.summary.missingFromCode} route(s) in spec but missing from code (stale docs)`);
  if (result.summary.paramMismatches > 0) lines.push(`- ${result.summary.paramMismatches} parameter mismatch(es)`);
  lines.push('');

  // Group by type
  const missingFromSpec = result.findings.filter(f => f.type === 'missing_from_spec');
  const missingFromCode = result.findings.filter(f => f.type === 'missing_from_code');
  const paramMismatches = result.findings.filter(f => f.type === 'param_mismatch');

  if (missingFromSpec.length > 0) {
    lines.push('## Undocumented Routes (in code, not in spec)');
    lines.push('');
    for (const f of missingFromSpec) {
      lines.push(formatFinding(f));
    }
    lines.push('');
  }

  if (missingFromCode.length > 0) {
    lines.push('## Stale Documentation (in spec, not in code)');
    lines.push('');
    for (const f of missingFromCode) {
      lines.push(formatFinding(f));
    }
    lines.push('');
  }

  if (paramMismatches.length > 0) {
    lines.push('## Parameter Mismatches');
    lines.push('');
    for (const f of paramMismatches) {
      lines.push(formatFinding(f));
    }
    lines.push('');
  }

  return lines.join('\n');
}

function formatFinding(f: DriftFinding): string {
  const parts = [`${SEVERITY_ICONS[f.severity]} ${f.message}`];
  if (f.specDetail) parts.push(`  Spec: ${f.specDetail}`);
  if (f.codeDetail) parts.push(`  Code: ${f.codeDetail}`);
  return parts.join('\n');
}
