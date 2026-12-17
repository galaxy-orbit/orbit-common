/**
 * Provider lifetime. The values match `@galaxy-stack/orbit-core`'s `Scope`
 * enum so decorators imported from either package are interchangeable.
 */
export enum Scope {
  DEFAULT = 'DEFAULT',
  REQUEST = 'REQUEST',
  TRANSIENT = 'TRANSIENT',
}
