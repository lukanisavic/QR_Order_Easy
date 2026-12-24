export const PATTERN: RegExp;
export const BODY_ERROR_MARKERS: string[];
export const DEV_ERROR_PATTERN: RegExp;
export function scanBody(body: string): string[];
export function scanOutput(out: string): { prerender: string[]; errors: string[] };
export function portInUse(port: number, hosts?: string[]): Promise<boolean>;
