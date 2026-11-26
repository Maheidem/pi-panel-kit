/** Types of @maheidem/pi-panel-kit/testing (see index.mjs). */
export declare const TEST_ENV_ALLOWLIST: readonly string[];
export declare const DEFAULT_FILE_TIMEOUT_MS: number;
export declare function isolatedEnv(home: string, source?: NodeJS.ProcessEnv): Record<string, string>;
export declare function runTests(options: { root: string | URL; argv?: string[] }): number;
export declare function importSpecifiers(source: string): string[];
export declare function packedFiles(root: string | URL): string[];
export declare function tarballTests(root: string | URL): Promise<void>;
