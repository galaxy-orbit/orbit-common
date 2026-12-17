import type { ArgumentMetadata, PipeTransform } from './decorators/use-pipes.decorator';
import { BadRequestException } from './exceptions/http.exception';

export class ParseIntPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const val = typeof value === 'number' ? value : parseInt(value, 10);
    if (isNaN(val)) {
      throw new BadRequestException(`Validation failed (numeric string is expected for ${metadata.data || 'value'})`);
    }
    return val;
  }
}

export class ParseFloatPipe implements PipeTransform<string, number> {
  transform(value: string, metadata: ArgumentMetadata): number {
    const val = typeof value === 'number' ? value : parseFloat(value);
    if (isNaN(val)) {
      throw new BadRequestException(`Validation failed (numeric string is expected for ${metadata.data || 'value'})`);
    }
    return val;
  }
}

export class ParseBoolPipe implements PipeTransform<string | boolean, boolean> {
  transform(value: string | boolean, metadata: ArgumentMetadata): boolean {
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    throw new BadRequestException(`Validation failed (boolean string is expected for ${metadata.data || 'value'})`);
  }
}

export class ParseArrayPipe implements PipeTransform<string | any[], any[]> {
  constructor(private separator: string = ',') {}

  transform(value: string | any[], _metadata: ArgumentMetadata): any[] {
    if (Array.isArray(value)) return value;
    if (!value) return [];
    return value.split(this.separator).map(item => item.trim());
  }
}

export class DefaultValuePipe<T = any> implements PipeTransform<T | undefined, T> {
  constructor(private defaultValue: T) {}

  transform(value: T | undefined, _metadata: ArgumentMetadata): T {
    return value ?? this.defaultValue;
  }
}

export class TrimPipe implements PipeTransform<string, string> {
  transform(value: string, _metadata: ArgumentMetadata): string {
    return typeof value === 'string' ? value.trim() : value;
  }
}

export class ParseUUIDPipe implements PipeTransform<string, string> {
  private readonly uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  constructor(private readonly version?: '3' | '4' | '5' | '7') {}

  transform(value: string, metadata: ArgumentMetadata): string {
    const valid = typeof value === 'string' && this.uuidRegex.test(value)
      && (!this.version || value[14] === this.version);
    if (!valid) {
      throw new BadRequestException(`Validation failed (UUID${this.version ? ` v${this.version}` : ''} is expected for ${metadata.data || 'value'})`);
    }
    return value;
  }
}

export class ParseEnumPipe<T extends Record<string, any>> implements PipeTransform<string, string | number> {
  private readonly allowedValues: Set<string | number>;

  constructor(private readonly enumType: T) {
    this.allowedValues = new Set<string | number>(
      Object.values(enumType).filter(
        (v): v is string | number => typeof v === 'string' || typeof v === 'number',
      ),
    );
  }

  transform(value: string, metadata: ArgumentMetadata): string | number {
    if (this.allowedValues.has(value)) return value;
    // Numeric enums: accept the string form of a numeric value ('1' -> 1).
    const asNumber = typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
    if (!Number.isNaN(asNumber) && this.allowedValues.has(asNumber)) return asNumber;
    const values = Array.from(this.allowedValues).join(', ');
    throw new BadRequestException(`Validation failed (one of ${values} is expected for ${metadata.data || 'value'})`);
  }
}

export interface ZodSchema {
  /** Optional: ValidationPipe/ZodValidationPipe only require safeParse. */
  parse?(data: unknown): unknown;
  safeParse(data: unknown): { success: boolean; data?: unknown; error?: any };
}

/**
 * Argument kind a validation pipe applies to. @UsePipes() runs a pipe for EVERY
 * parameter of the method, so validating a body against a schema also throws for
 * @Param('id') / @Query() values. Scope the pipe when the handler mixes parameters.
 */
export type ValidationScope = 'body' | 'query' | 'param' | 'custom';

function matchesScope(
  scope: ValidationScope | ValidationScope[] | undefined,
  type: ArgumentMetadata['type'] | undefined
): boolean {
  if (!scope) return true;
  const wanted = Array.isArray(scope) ? scope : [scope];
  return wanted.includes((type ?? 'custom') as ValidationScope);
}

export interface ValidationPipeOptions {
  transform?: boolean;
  whitelist?: boolean;
  forbidNonWhitelisted?: boolean;
  disableErrorMessages?: boolean;
  errorHttpStatusCode?: number;
  exceptionFactory?: (errors: string[]) => any;
  schema?: ZodSchema;
  /** Restrict validation to these argument kinds; every argument is validated when omitted. */
  scope?: ValidationScope | ValidationScope[];
}

function formatZodErrors(error: any): string[] {
  // Zod v4 renamed `error.errors` to `error.issues`; support both.
  const issues = error?.issues ?? error?.errors;
  if (!Array.isArray(issues)) return ['Validation failed'];
  return issues.map((err: any) => `${err.path?.join('.') || 'value'}: ${err.message}`);
}

export class ValidationPipe implements PipeTransform {
  private readonly options: ValidationPipeOptions;

  constructor(options: ValidationPipeOptions = {}) {
    this.options = {
      transform: true,
      whitelist: false,
      forbidNonWhitelisted: false,
      disableErrorMessages: false,
      ...options,
    };
  }

  async transform(value: any, metadata: ArgumentMetadata): Promise<any> {
    if (!matchesScope(this.options.scope, metadata.type)) return value;
    if (!value) return value;

    const schema = this.options.schema || (metadata.metatype as any)?.schema;
    if (!schema) return value;

    const result = schema.safeParse(value);
    if (!result.success) {
      const errors = formatZodErrors(result.error);
      if (this.options.exceptionFactory) throw this.options.exceptionFactory(errors);
      const message = this.options.disableErrorMessages ? 'Validation failed' : errors.join('; ');
      throw new BadRequestException(message);
    }
    return this.options.transform ? result.data : value;
  }
}

export class ZodValidationPipe implements PipeTransform {
  constructor(
    private schema: ZodSchema,
    /** Restrict validation to these argument kinds; every argument is validated when omitted. */
    private scope?: ValidationScope | ValidationScope[]
  ) {}

  transform(value: any, metadata: ArgumentMetadata): any {
    if (!matchesScope(this.scope, metadata.type)) return value;
    if (value === undefined) return value;

    const result = this.schema.safeParse(value);
    if (!result.success) {
      const issues = result.error?.issues ?? result.error?.errors ?? [];
      const errors = issues
        .map((e: any) => `${e.path?.join('.') || 'value'}: ${e.message}`)
        .join('; ');
      throw new BadRequestException(`Validation failed: ${errors}`);
    }
    return result.data;
  }
}

export function createZodDto<T extends ZodSchema>(schema: T) {
  class ZodDto {
    static schema = schema;

    constructor(data?: any) {
      if (data) {
        if (typeof schema.parse === 'function') {
          Object.assign(this, schema.parse(data));
        } else {
          const result = schema.safeParse(data);
          if (result.success && result.data && typeof result.data === 'object') {
            Object.assign(this, result.data);
          }
        }
      }
    }
  }

  return ZodDto as { new (data?: any): any; schema: T };
}
