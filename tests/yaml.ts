import { parseAllDocuments } from 'yaml';

export type Yaml =
  | string
  | number
  | boolean
  | null
  | Yaml[]
  | { [key: string]: Yaml };

export function parseYaml(source: string): { [key: string]: Yaml } {
  const maps = parseAllDocuments(source, { schema: 'core' })
    .map((document) => document.toJS())
    .filter(isMap);
  if (maps.length === 0) throw new Error('YAML 顶层不是映射');
  return maps[maps.length - 1] ?? {};
}

function isMap(value: unknown): value is { [key: string]: Yaml } {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
