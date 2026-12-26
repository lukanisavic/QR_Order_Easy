export function randomPassword(): string;
export function remoteDbRefusal(url: string | undefined, allowRemote: boolean): string | null;
export interface TestData {
  createVenue(row: Record<string, unknown>): Promise<string>;
  createAccount(account: { email: string; password: string; profile: Record<string, unknown> }): Promise<void>;
  remove(): Promise<string[]>;
}
export function createTestData(admin: unknown): TestData;
export function cleanupFailureMessage(failures: string[]): string;
export function createStopper(options: {
  current: () => { data?: TestData; closers?: (() => unknown)[] };
  exit?: (code: number) => unknown;
  log?: (message: string) => void;
}): { stop: (signal: string) => Promise<void>; running: () => Promise<void> | null };
