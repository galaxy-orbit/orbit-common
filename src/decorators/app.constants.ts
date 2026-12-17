/**
 * Built-in injection tokens (NestJS-compatible string tokens).
 *
 * A provider registered under one of the `APP_*` tokens becomes a global
 * enhancer. Orbit collects every `APP_*` provider from every module and wires
 * it into the execution pipeline.
 */
export const APP_GUARD = 'APP_GUARD';
export const APP_PIPE = 'APP_PIPE';
export const APP_INTERCEPTOR = 'APP_INTERCEPTOR';
export const APP_FILTER = 'APP_FILTER';

/** Cache service token shared with `@galaxy-stack/orbit-cache`. */
export const CACHE_MANAGER = 'CACHE_MANAGER';

/** Injection token carrying the current HTTP `Request` inside a request scope. */
export const REQUEST = 'REQUEST';

export type AppEnhancerToken =
  | typeof APP_GUARD
  | typeof APP_PIPE
  | typeof APP_INTERCEPTOR
  | typeof APP_FILTER;

export const APP_ENHANCER_TOKENS: readonly AppEnhancerToken[] = [
  APP_GUARD,
  APP_PIPE,
  APP_INTERCEPTOR,
  APP_FILTER,
] as const;

export function isAppEnhancerToken(token: unknown): token is AppEnhancerToken {
  return typeof token === 'string' && (APP_ENHANCER_TOKENS as readonly string[]).includes(token);
}
