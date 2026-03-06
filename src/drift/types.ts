import type { HttpMethod } from '../spec/types.js';

export type DriftType =
  | 'missing_from_spec'    // Route in code but not in spec
  | 'missing_from_code'    // Route in spec but not in code
  | 'method_mismatch'      // Path exists but methods differ
  | 'param_mismatch'       // Path params differ between spec and code
  ;

export type DriftSeverity = 'error' | 'warning' | 'info';

export interface DriftFinding {
  type: DriftType;
  severity: DriftSeverity;
  path: string;
  method?: HttpMethod;
  message: string;
  specDetail?: string;
  codeDetail?: string;
}

export interface DriftResult {
  findings: DriftFinding[];
  summary: DriftSummary;
  specRouteCount: number;
  codeRouteCount: number;
}

export interface DriftSummary {
  missingFromSpec: number;
  missingFromCode: number;
  paramMismatches: number;
  total: number;
  inSync: boolean;
}
