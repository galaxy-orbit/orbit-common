import 'reflect-metadata';

/**
 * Attach arbitrary metadata to a class or method. Read it back with
 * `Reflector.get` / `Reflector.getAllAndOverride`.
 *
 * Method metadata is stored on the handler function itself (like NestJS), so
 * guards receive it through `context.getHandler()`.
 */
export function SetMetadata<K = string, V = any>(metadataKey: K, metadataValue: V): ClassDecorator & MethodDecorator {
  return ((target: any, propertyKey?: string | symbol, descriptor?: PropertyDescriptor) => {
    if (propertyKey && descriptor?.value) {
      Reflect.defineMetadata(metadataKey as any, metadataValue, descriptor.value);
      return descriptor;
    }
    Reflect.defineMetadata(metadataKey as any, metadataValue, target);
    return descriptor;
  }) as ClassDecorator & MethodDecorator;
}

/** Read metadata previously attached with `SetMetadata`. */
export function getMetadata<T = any>(metadataKey: any, target: any): T | undefined {
  return Reflect.getMetadata(metadataKey, target);
}
