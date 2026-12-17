import type { OrbitInterceptor, CallHandler } from './use-interceptors.decorator';
import type { ExecutionContext } from '../interfaces/execution-context.interface';
import type { Type } from '../interfaces/type.interface';

/**
 * Multipart/form-data interceptor. Orbit parses form bodies lazily inside
 * `@UploadedFile()` / `@UploadedFiles()`, so the interceptor mainly exists for
 * NestJS API parity: it remembers the expected field name on the request.
 *
 * ```ts
 * @Post('upload')
 * @UseInterceptors(FileInterceptor('file'))
 * upload(@UploadedFile() file: File) { ... }
 * ```
 */
export function FileInterceptor(fieldName: string = 'file'): Type<OrbitInterceptor> {
  class MixinFileInterceptor implements OrbitInterceptor {
    async intercept(context: ExecutionContext, next: CallHandler): Promise<any> {
      const request = context.switchToHttp().getRequest<any>();
      if (request && typeof request === 'object') {
        try {
          request.__orbitFileField = fieldName;
        } catch {
          // frozen request objects are fine — the decorator falls back to 'file'
        }
      }
      return next.handle();
    }
  }

  Object.defineProperty(MixinFileInterceptor, 'name', { value: `FileInterceptor(${fieldName})` });
  return MixinFileInterceptor;
}
