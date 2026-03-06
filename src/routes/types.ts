import type { HttpMethod } from '../spec/types.js';

export type FrameworkType = 'express' | 'fastapi' | 'hono' | 'unknown';

export interface CodeRoute {
  path: string;
  method: HttpMethod;
  filePath: string;
  line: number;
  handler?: string;
  params: string[];
}

export interface ExtractionResult {
  framework: FrameworkType;
  routes: CodeRoute[];
  prefix?: string;
}
