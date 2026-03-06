export interface SpecRoute {
  path: string;
  method: HttpMethod;
  operationId?: string;
  summary?: string;
  parameters: SpecParam[];
  responses: SpecResponse[];
  requestBody?: boolean;
}

export interface SpecParam {
  name: string;
  in: 'path' | 'query' | 'header' | 'cookie';
  required: boolean;
  type?: string;
}

export interface SpecResponse {
  statusCode: string;
  description?: string;
}

export type HttpMethod = 'get' | 'post' | 'put' | 'patch' | 'delete' | 'options' | 'head';

export const HTTP_METHODS: HttpMethod[] = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];

export interface ParsedSpec {
  title: string;
  version: string;
  basePath: string;
  routes: SpecRoute[];
  raw: Record<string, unknown>;
}
