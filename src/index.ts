// Spec parsing
export { parseSpec, normalizePath } from './spec/index.js';
export type { ParsedSpec, SpecRoute, SpecParam, SpecResponse, HttpMethod } from './spec/index.js';

// Route extraction
export { detectFramework, extractRoutes, extractRoutesFromMultipleFiles } from './routes/index.js';
export { extractExpressRoutes } from './routes/index.js';
export { extractFastApiRoutes } from './routes/index.js';
export { extractHonoRoutes } from './routes/index.js';
export type { FrameworkType, CodeRoute, ExtractionResult } from './routes/index.js';

// Drift detection
export { compareDrift, formatDriftReport } from './drift/index.js';
export type { DriftFinding, DriftResult, DriftSummary, DriftType } from './drift/index.js';
