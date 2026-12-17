import 'reflect-metadata';

/**
 * Marks a class as injectable. Kept metadata-compatible with
 * `@galaxy-stack/orbit-core`'s `@Injectable` so classes decorated from
 * either package participate in the same DI container.
 */
export function Injectable(options: { scope?: 'DEFAULT' | 'REQUEST' | 'TRANSIENT' | string } = {}): ClassDecorator {
  return (target: Function) => {
    Reflect.defineMetadata('orbit:injectable', true, target);
    if (options.scope) {
      Reflect.defineMetadata('orbit:scope', options.scope, target);
    }
  };
}
