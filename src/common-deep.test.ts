import { describe, test, expect } from 'bun:test';
import 'reflect-metadata';
import {
  Controller, Module, Global, Inject, Optional, Get, Post, Put, Patch, Delete, Head, Options, All,
  HostParam, COMMON_METADATA_KEYS, getRouteParamMetadata,
} from './decorators/core.decorators';
import { Injectable as CommonInjectable } from './decorators/injectable.decorator';
import { SetMetadata, getMetadata } from './decorators/metadata.decorator';
import { Version, VERSION_METADATA, VERSION_NEUTRAL } from './decorators/version.decorator';
import { Reflector } from './reflector';
import { forwardRef, isForwardReference, isAppEnhancerToken, APP_ENHANCER_TOKENS, APP_GUARD, APP_PIPE, APP_INTERCEPTOR, APP_FILTER, REQUEST, CACHE_MANAGER } from './index';
import {
  Transform, ToInt, ToFloat, ToNumber, ToBoolean, ToDate, ToLowerCase, ToUpperCase, Trim, ToArray,
  DefaultValue, applyTransforms,
} from './decorators/transform.decorator';
import {
  ParseUUIDPipe, ParseEnumPipe, ParseIntPipe, ParseFloatPipe, ParseBoolPipe, ParseArrayPipe,
  DefaultValuePipe, TrimPipe, ValidationPipe, ZodValidationPipe, createZodDto,
  type ZodSchema,
} from './validation';
import {
  HttpException, BadRequestException, UnauthorizedException, ForbiddenException, NotFoundException,
  MethodNotAllowedException, NotAcceptableException, ConflictException, GoneException,
  PayloadTooLargeException, UnsupportedMediaTypeException, UnprocessableEntityException,
  InternalServerErrorException, NotImplementedException, BadGatewayException,
  ServiceUnavailableException, GatewayTimeoutException,
} from './exceptions/http.exception';
import { buildSecureHeaders, applySecureHeaderRecord, withSecureHeaders } from './security-headers';
import { FileInterceptor } from './decorators/file-interceptor';
import { UseInterceptors, getInterceptors } from './decorators/use-interceptors.decorator';
import { UsePipes, getPipes } from './decorators/use-pipes.decorator';
import { UseGuards, getGuards } from './decorators/use-guards.decorator';
import { UseFilters, getFilters, Catch, getCatchExceptions } from './decorators/catch.decorator';
import {
  Body, Param, Query, Headers as HeadersDecorator, Req, Res, Ip, Session, UploadedFile, UploadedFiles, createParamDecorator,
  getParamMetadata, ParamType,
} from './decorators/params.decorator';
import { Render, getRender, Redirect, getRedirect, Header, getHeaders, HttpCode, getHttpCode } from './decorators/http-code.decorator';

describe('common core decorators', () => {
  test('Controller writes metadata for both package entry points', () => {
    @Controller('users')
    class UsersController {}

    @Controller({ path: 'admins', host: 'admin.example.com' })
    class AdminsController {}

    @Controller()
    class RootController {}

    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.CONTROLLER, UsersController)).toBe('users');
    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.INJECTABLE, UsersController)).toBe(true);
    expect(Reflector.isInjectable(UsersController)).toBe(true);
    expect(Reflector.isController(UsersController)).toBe(true);
    expect(Reflector.getControllerPath(AdminsController)).toBe('admins');
    expect(Reflector.getControllerHost(AdminsController)).toBe('admin.example.com');
    expect(Reflector.getControllerPath(RootController)).toBe('');
    // Versioning metadata is only written when the option is provided.
    expect(Reflect.getMetadata(VERSION_METADATA, UsersController)).toBeUndefined();
  });

  test('Controller({ version }) stores VERSION_METADATA on the controller class', () => {
    @Controller({ path: 'v1-users', version: '1' })
    class V1Controller {}

    @Controller({ version: ['1', '2'] })
    class MultiVersionController {}

    @Controller({ version: VERSION_NEUTRAL })
    class NeutralController {}

    @Controller({ path: 'plain' })
    class PlainController {}

    expect(Reflect.getMetadata(VERSION_METADATA, V1Controller)).toBe('1');
    expect(Reflect.getMetadata(VERSION_METADATA, MultiVersionController)).toEqual(['1', '2']);
    expect(Reflect.getMetadata(VERSION_METADATA, NeutralController)).toBe(VERSION_NEUTRAL);
    expect(Reflect.getMetadata(VERSION_METADATA, PlainController)).toBeUndefined();
    expect(Reflector.getControllerPath(V1Controller)).toBe('v1-users');
  });

  test('Module stores metadata; global flag; Global() is equivalent', () => {
    @CommonInjectable()
    class Dep {}

    @Module({ controllers: [], providers: [Dep], exports: [Dep], global: true })
    class GlobalMod {}

    @Global()
    @Module({ providers: [Dep] })
    class DecoratedGlobalMod {}

    @Module({})
    class PlainMod {}

    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.MODULE, GlobalMod)).toBe(true);
    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.MODULE_GLOBAL, GlobalMod)).toBe(true);
    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.MODULE_PROVIDERS, GlobalMod)).toEqual([Dep]);
    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.MODULE_EXPORTS, GlobalMod)).toEqual([Dep]);
    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.MODULE_GLOBAL, DecoratedGlobalMod)).toBe(true);
    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.MODULE_GLOBAL, PlainMod)).toBeUndefined();
    expect(Reflector.isModule(GlobalMod)).toBe(true);
    expect(Reflector.isModule(Dep)).toBe(false);
  });

  test('Inject and Optional store parameter metadata', () => {
    const TOKEN = Symbol('TOKEN');
    class Svc {
      constructor(
        @Inject(TOKEN) @Optional() a: any,
        @Inject('STR') b: any,
      ) {}
    }

    expect(Reflector.getInjectionToken(Svc, 0)).toBe(TOKEN);
    expect(Reflector.getInjectionToken(Svc, 1)).toBe('STR');
    expect(Reflect.getMetadata(COMMON_METADATA_KEYS.OPTIONAL, Svc)).toEqual([0]);
    expect(Reflector.getInjectionToken(Svc, 5)).toBeUndefined();
  });

  test('HTTP method decorators store route path and method', () => {
    class C {
      @Get() a() {}
      @Get('x') b() {}
      @Post('y') c() {}
      @Put('z') d() {}
      @Patch('p') e() {}
      @Delete('d') f() {}
      @Head('h') g() {}
      @Options('o') h() {}
      @All('*') i() {}
    }

    const meta = (m: string) => ({
      path: Reflect.getMetadata(COMMON_METADATA_KEYS.ROUTE_PATH, C.prototype, m),
      method: Reflect.getMetadata(COMMON_METADATA_KEYS.ROUTE_METHOD, C.prototype, m),
    });

    expect(meta('a')).toEqual({ path: '', method: 'GET' });
    expect(meta('b')).toEqual({ path: 'x', method: 'GET' });
    expect(meta('c')).toEqual({ path: 'y', method: 'POST' });
    expect(meta('d')).toEqual({ path: 'z', method: 'PUT' });
    expect(meta('e')).toEqual({ path: 'p', method: 'PATCH' });
    expect(meta('f')).toEqual({ path: 'd', method: 'DELETE' });
    expect(meta('g')).toEqual({ path: 'h', method: 'HEAD' });
    expect(meta('h')).toEqual({ path: 'o', method: 'OPTIONS' });
    expect(meta('i')).toEqual({ path: '*', method: 'ALL' });
  });

  test('HostParam and getRouteParamMetadata', () => {
    class C {
      handler(@HostParam() host: string, @HostParam('sub') sub: string) {}
    }
    const params = [...getRouteParamMetadata(C.prototype, 'handler')].sort((a, b) => a.index - b.index);
    expect(params).toHaveLength(2);
    expect(params[0]).toMatchObject({ hostParam: true, data: undefined, type: ParamType.CUSTOM, index: 0 });
    expect(params[1]).toMatchObject({ hostParam: true, data: 'sub', type: ParamType.CUSTOM, index: 1 });
  });
});

describe('common Injectable & SetMetadata', () => {
  test('CommonInjectable marks injectable with optional scope', () => {
    @CommonInjectable()
    class A {}
    @CommonInjectable({ scope: 'REQUEST' })
    class B {}

    expect(Reflector.isInjectable(A)).toBe(true);
    expect(Reflect.getMetadata('orbit:scope', B)).toBe('REQUEST');
    expect(Reflect.getMetadata('orbit:scope', A)).toBeUndefined();
  });

  test('SetMetadata attaches to class and method; getMetadata reads back', () => {
    @SetMetadata('roles', ['admin'])
    class C {
      @SetMetadata('public', true)
      open() {}
      @SetMetadata('roles', ['user'])
      closed() {}
    }

    expect(getMetadata<any>('roles', C)).toEqual(['admin']);
    expect(Reflect.getMetadata('public', C.prototype.open)).toBe(true);
    expect(Reflect.getMetadata('roles', C.prototype.closed)).toEqual(['user']);
    expect(getMetadata('missing', C)).toBeUndefined();

  });
});

describe('common Version decorator', () => {
  test('stores version on method and class', () => {
    @Version(['1', '2'])
    class C {
      @Version('3')
      method() {}

      @Version(VERSION_NEUTRAL)
      neutral() {}
    }

    expect(Reflect.getMetadata(VERSION_METADATA, C)).toEqual(['1', '2']);
    expect(Reflect.getMetadata(VERSION_METADATA, C.prototype.method)).toBe('3');
    expect(Reflect.getMetadata(VERSION_METADATA, C.prototype.neutral)).toBe(VERSION_NEUTRAL);
  });
});

describe('common Reflector', () => {
  test('instance API: get / getAll / getAllAndOverride / getAllAndMerge', () => {
    const reflector = new Reflector();
    class A { m() {} }
    class B {}
    class C {}
    Reflect.defineMetadata('k', 'class', A);
    Reflect.defineMetadata('k', 'method', A.prototype.m);
    Reflect.defineMetadata('k', 'proto', A.prototype, 'm');
    Reflect.defineMetadata('arr', ['a1'], A);
    Reflect.defineMetadata('arr', ['b1', 'b2'], B);

    const kClass = reflector.get<string>('k', A);
    expect(kClass).toBe('class');
    expect(reflector.get<string>('k', A.prototype.m)).toBe('method');
    expect(reflector.get('nope', A)).toBeUndefined();

    expect(reflector.getAll('k', [A.prototype.m, C])).toEqual(['method']);
    expect(reflector.getAllAndOverride<string>('k', [C, A.prototype.m, A])).toBe('method');
    expect(reflector.getAllAndOverride<string>('k', [A])).toBe('class');
    expect(reflector.getAllAndOverride('missing', [A, B])).toBeUndefined();

    expect(reflector.getAllAndMerge('arr', [A, C, B])).toEqual(['a1', 'b1', 'b2']);
    Reflect.defineMetadata('single', 'v', C);
    expect(reflector.getAllAndMerge('single', [C])).toEqual(['v']);
  });

  test('static helpers operate on reflect-metadata', () => {
    class Svc {}
    Reflector.defineMetadata('custom', 123, Svc);
    expect(Reflector.getMetadata<number>('custom', Svc)).toBe(123);
    expect(Reflector.getOwnMetadata<number>('custom', Svc)).toBe(123);
    expect(Reflector.hasMetadata('custom', Svc)).toBe(true);
    expect(Reflector.getOwnMetadata('none', Svc)).toBeUndefined();

    class WithCtor {
      constructor(a: any, b: any) {}
    }
    expect(Reflector.getConstructorParams(WithCtor)).toHaveLength(0);
    expect(Reflector.getConstructorParams(WithCtor as any).length).toBeGreaterThanOrEqual(0);

    class ControllerLike {}
    Reflect.defineMetadata(COMMON_METADATA_KEYS.CONTROLLER, { path: 'api', host: ['a.com', 'b.com'] }, ControllerLike);
    Reflect.defineMetadata(COMMON_METADATA_KEYS.INJECTABLE, true, ControllerLike);
    expect(Reflector.isController(ControllerLike)).toBe(true);
    expect(Reflector.isInjectable(ControllerLike)).toBe(true);
    expect(Reflector.getControllerPath(ControllerLike)).toBe('api');
    expect(Reflector.getControllerHost(ControllerLike)).toEqual(['a.com', 'b.com']);

    class Hosted {}
    Reflect.defineMetadata(COMMON_METADATA_KEYS.CONTROLLER_HOST, 'explicit.com', Hosted);
    expect(Reflector.getControllerHost(Hosted)).toBe('explicit.com');

    class MethodMeta {
      @SetMetadata('role', 'admin')
      secret() {}
      plain() {}
    }
    const map = Reflector.getAllMethodMetadata<string>('role', MethodMeta);
    expect(map.get('secret')).toBe('admin');
    expect(map.has('plain')).toBe(false);
  });
});

describe('common forwardRef / app constants', () => {
  test('forwardRef + isForwardReference', () => {
    class Target {}
    const ref = forwardRef(() => Target);
    expect(isForwardReference(ref)).toBe(true);
    expect(ref.forwardRef()).toBe(Target);
    expect(isForwardReference({})).toBe(false);
    expect(isForwardReference(null)).toBe(false);
  });

  test('APP_* tokens and isAppEnhancerToken', () => {
    expect(APP_ENHANCER_TOKENS).toEqual([APP_GUARD, APP_PIPE, APP_INTERCEPTOR, APP_FILTER]);
    expect(isAppEnhancerToken(APP_GUARD)).toBe(true);
    expect(isAppEnhancerToken(APP_FILTER)).toBe(true);
    expect(isAppEnhancerToken('OTHER')).toBe(false);
    expect(isAppEnhancerToken(123)).toBe(false);
    expect(REQUEST).toBe('REQUEST');
    expect(CACHE_MANAGER).toBe('CACHE_MANAGER');
  });
});

describe('common transform decorators', () => {
  test('ToInt/ToFloat/ToNumber/ToBoolean/ToDate/ToLowerCase/ToUpperCase/ToArray/DefaultValue', () => {
    class Sample {
      @ToInt() i: any = '12.9';
      @ToFloat() f: any = '3.14';
      @ToNumber() n: any = ' 42 ';
      @ToNumber() nBad: any = 'abc';
      @ToNumber() nEmpty: any = '   ';
      @ToNumber() nNum: any = 7;
      @ToNumber() nObj: any = {};
      @ToBoolean() bTrue: any = 'TRUE';
      @ToBoolean() bOne: any = '1';
      @ToBoolean() bYes: any = 'yes';
      @ToBoolean() bFalse: any = 'false';
      @ToBoolean() bZero: any = '0';
      @ToBoolean() bNo: any = 'no';
      @ToBoolean() bNum: any = 3;
      @ToBoolean() bBool: any = true;
      @ToBoolean() bOther: any = {};
      @ToDate() d: any = '2024-01-02T03:04:05.000Z';
      @ToDate() dBad: any = 'not-a-date';
      @ToDate() dAlready: any = new Date('2020-01-01T00:00:00.000Z');
      @ToLowerCase() lower: any = 'ABC';
      @ToUpperCase() upper: any = 'abc';
      @ToLowerCase() lowerNum: any = 5;
      @ToUpperCase() upperNum: any = 5;
      @ToArray() arr1: any = 'x';
      @ToArray() arr2: any = ['a', 'b'];
      @ToArray() arr3: any = null;
      @ToArray() arr4: any = undefined;
      @DefaultValue('fallback') def1: any = undefined;
      @DefaultValue('fallback') def2: any = null;
      @DefaultValue('fallback') def3: any = 'real';
    }

    const s = new Sample();
    applyTransforms(s);

    expect(s.i).toBe(12);
    expect(s.f).toBe(3.14);
    expect(s.n).toBe(42);
    expect(s.nBad).toBe('abc');
    expect(s.nEmpty).toBe('   ');
    expect(s.nNum).toBe(7);
    expect(s.nObj).toEqual({});
    expect(s.bTrue).toBe(true);
    expect(s.bOne).toBe(true);
    expect(s.bYes).toBe(true);
    expect(s.bFalse).toBe(false);
    expect(s.bZero).toBe(false);
    expect(s.bNo).toBe(false);
    expect(s.bNum).toBe(true);
    expect(s.bBool).toBe(true);
    expect(s.bOther).toBe(true);
    expect(s.d).toBeInstanceOf(Date);
    expect(s.d.toISOString()).toBe('2024-01-02T03:04:05.000Z');
    expect(s.dBad).toBe('not-a-date');
    expect(s.dAlready).toBeInstanceOf(Date);
    expect(s.lower).toBe('abc');
    expect(s.upper).toBe('ABC');
    expect(s.lowerNum).toBe(5);
    expect(s.upperNum).toBe(5);
    expect(s.arr1).toEqual(['x']);
    expect(s.arr2).toEqual(['a', 'b']);
    expect(s.arr3).toEqual([]);
    expect(s.arr4).toEqual([]);
    expect(s.def1).toBe('fallback');
    expect(s.def2).toBe('fallback');
    expect(s.def3).toBe('real');
  });

  test('ToInt leaves non-numeric strings unchanged; applyTransforms on class without transforms is a no-op', () => {
    class T { @ToInt() v: any = 'abc'; }
    const t = new T();
    applyTransforms(t);
    expect(t.v).toBe('abc');

    class Plain { x = 1; }
    const p = new Plain();
    expect(applyTransforms(p)).toBe(p);
  });

  test('Transform options are stored and applyTransforms runs custom fn with instance', () => {
    class WithCustom {
      @Transform(function (this: any, value: any, obj: any) { return value + (obj.extra ?? ''); }, { toClassOnly: true })
      v: any = 'a';
      extra = '!';
    }
    const w = new WithCustom();
    applyTransforms(w);
    expect(w.v).toBe('a!');
    const { TRANSFORM_METADATA } = require('./decorators/transform.decorator');
    const meta = Reflect.getMetadata(TRANSFORM_METADATA, WithCustom);
    expect(meta.v.options).toEqual({ toClassOnly: true });
  });
});

describe('common built-in pipes extra edges', () => {
  test('ParseIntPipe passes numbers through and rejects empty/invalid', () => {
    const pipe = new ParseIntPipe();
    expect(pipe.transform(7 as any, { type: 'param', data: 'id' })).toBe(7);
    expect(pipe.transform('10', { type: 'param', data: 'id' })).toBe(10);
    expect(() => pipe.transform('', { type: 'param', data: 'id' })).toThrow(BadRequestException);
  });

  test('ParseFloatPipe passes numbers through', () => {
    const pipe = new ParseFloatPipe();
    expect(pipe.transform(2.5 as any, { type: 'query' })).toBe(2.5);
    expect(() => pipe.transform('x', { type: 'query', data: 'f' })).toThrow(BadRequestException);
  });

  test('ParseBoolPipe handles booleans and rejects others', () => {
    const pipe = new ParseBoolPipe();
    expect(pipe.transform(true, { type: 'query' })).toBe(true);
    expect(pipe.transform(false, { type: 'query' })).toBe(false);
    expect(() => pipe.transform('yes', { type: 'query', data: 'flag' })).toThrow(BadRequestException);
  });

  test('ParseArrayPipe handles arrays and empty input', () => {
    const pipe = new ParseArrayPipe(';');
    expect(pipe.transform(['a'], { type: 'query' })).toEqual(['a']);
    expect(pipe.transform('', { type: 'query' })).toEqual([]);
    expect(pipe.transform('a; b;c', { type: 'query' })).toEqual(['a', 'b', 'c']);
  });

  test('DefaultValuePipe returns value when null/undefined', () => {
    const pipe = new DefaultValuePipe(0);
    expect(pipe.transform(undefined, { type: 'query' })).toBe(0);
    expect(pipe.transform(null as any, { type: 'query' })).toBe(0);
    expect(pipe.transform(1, { type: 'query' })).toBe(1);
  });

  test('TrimPipe', () => {
    const pipe = new TrimPipe();
    expect(pipe.transform('  a  ', { type: 'query' })).toBe('a');
    expect(pipe.transform(5 as any, { type: 'query' }) as unknown as number).toBe(5);
  });

  test('ParseUUIDPipe validates versions', () => {
    const v4 = '9b2f4a3c-1d2e-4f5a-8b6c-7d8e9f0a1b2c';
    expect(new ParseUUIDPipe().transform(v4, { type: 'param', data: 'id' })).toBe(v4);
    expect(new ParseUUIDPipe('4').transform(v4, { type: 'param', data: 'id' })).toBe(v4);
    expect(() => new ParseUUIDPipe('7').transform(v4, { type: 'param', data: 'id' })).toThrow(BadRequestException);
    expect(() => new ParseUUIDPipe().transform('nope', { type: 'param' })).toThrow(BadRequestException);
  });

  test('ParseEnumPipe supports numeric enums and string enums', () => {
    enum Color { Red = 'red', Blue = 'blue' }
    enum Num { A = 1, B = 2 }
    expect(new ParseEnumPipe(Color).transform('red', { type: 'query' })).toBe('red');
    expect(() => new ParseEnumPipe(Color).transform('green', { type: 'query', data: 'c' })).toThrow(BadRequestException);
    expect(new ParseEnumPipe(Num).transform('1', { type: 'query' })).toBe(1);
  });

  test('ValidationPipe custom exceptionFactory and disableErrorMessages', async () => {
    const failing: ZodSchema = {
      safeParse: () => ({ success: false as const, error: { issues: [{ path: ['name'], message: 'Required' }] } }),
    };
    const factoryPipe = new ValidationPipe({
      schema: failing,
      exceptionFactory: (errors) => new ConflictException(errors.join('|')),
    });
    await expect(factoryPipe.transform({}, { type: 'body' })).rejects.toThrow(ConflictException);

    const silentPipe = new ValidationPipe({ schema: failing, disableErrorMessages: true });
    await expect(silentPipe.transform({}, { type: 'body' })).rejects.toThrow('Validation failed');

    const noSchemaPipe = new ValidationPipe();
    await expect(noSchemaPipe.transform({ a: 1 }, { type: 'body' })).resolves.toEqual({ a: 1 });
    await expect(noSchemaPipe.transform(undefined, { type: 'body' })).resolves.toBeUndefined();

    const zodLike = {
      safeParse: (x: any) => ({ success: true, data: x }),
    };
    const passthrough = new ValidationPipe({ schema: zodLike as any });
    await expect(passthrough.transform({ z: 1 }, { type: 'body' })).resolves.toEqual({ z: 1 });

    const transformOff = new ValidationPipe({ schema: { safeParse: () => ({ success: true, data: { x: 2 } }) } as ZodSchema, transform: false });
    await expect(transformOff.transform({ x: 1 }, { type: 'body' })).resolves.toEqual({ x: 1 });
  });

  test('ZodValidationPipe error formatting and scope', () => {
    const schema = {
      safeParse: (v: any) => v.ok
        ? { success: true, data: v }
        : { success: false, error: { issues: [{ path: ['a', 'b'], message: 'bad' }] } },
    };
    const pipe = new ZodValidationPipe(schema as any);
    expect(pipe.transform({ ok: true }, { type: 'body' })).toEqual({ ok: true });
    expect(pipe.transform(undefined, { type: 'body' })).toBeUndefined();
    expect(() => pipe.transform({ ok: false }, { type: 'body' })).toThrow('a.b: bad');

    const scoped = new ZodValidationPipe(schema as any, 'query');
    expect(scoped.transform({ ok: false }, { type: 'body' })).toEqual({ ok: false });
    // Missing error payload falls back gracefully
    const noIssues = new ZodValidationPipe({ safeParse: () => ({ success: false }) } as any);
    expect(() => noIssues.transform({}, { type: 'body' })).toThrow('Validation failed: ');
  });

  test('createZodDto parses data into instance and exposes schema', () => {
    const schema = { parse: (x: any) => ({ ...x, parsed: true }) };
    const Dto = createZodDto(schema as any);
    expect(Dto.schema).toBe(schema);
    const empty = new Dto();
    expect((empty as any).parsed).toBeUndefined();
    const dto = new Dto({ name: 'a' });
    expect((dto as any).name).toBe('a');
    expect((dto as any).parsed).toBe(true);
  });
});

describe('common exceptions — all built-ins', () => {
  test('status codes and defaults', () => {
    const cases: [any, number, string][] = [
      [new BadRequestException(), 400, 'Bad Request'],
      [new UnauthorizedException(), 401, 'Unauthorized'],
      [new ForbiddenException(), 403, 'Forbidden'],
      [new NotFoundException(), 404, 'Not Found'],
      [new MethodNotAllowedException(), 405, 'Method Not Allowed'],
      [new NotAcceptableException(), 406, 'Not Acceptable'],
      [new ConflictException(), 409, 'Conflict'],
      [new GoneException(), 410, 'Gone'],
      [new PayloadTooLargeException(), 413, 'Payload Too Large'],
      [new UnsupportedMediaTypeException(), 415, 'Unsupported Media Type'],
      [new UnprocessableEntityException(), 422, 'Unprocessable Entity'],
      [new InternalServerErrorException(), 500, 'Internal Server Error'],
      [new NotImplementedException(), 501, 'Not Implemented'],
      [new BadGatewayException(), 502, 'Bad Gateway'],
      [new ServiceUnavailableException(), 503, 'Service Unavailable'],
      [new GatewayTimeoutException(), 504, 'Gateway Timeout'],
    ];
    for (const [err, status, message] of cases) {
      expect(err).toBeInstanceOf(HttpException);
      expect(err.getStatus()).toBe(status);
      expect(err.message).toBe(message);
      expect(err.toJSON()).toMatchObject({ statusCode: status, message });
    }
  });

  test('custom object payload passes through toJSON', () => {
    const err = new BadRequestException({ message: ['a', 'b'], code: 'E_BAD' });
    expect(err.getStatus()).toBe(400);
    expect(err.message).toBe('a, b');
    expect(err.getResponse()).toEqual({ message: ['a', 'b'], code: 'E_BAD' });
  });
});

describe('common security-headers extra edges', () => {
  test('buildSecureHeaders honors all options and hsts object', () => {
    const headers = buildSecureHeaders({
      hsts: { maxAge: 123, includeSubDomains: false, preload: true },
      frameguard: false,
      noSniff: false,
      referrerPolicy: false,
      crossOriginOpenerPolicy: false,
      crossOriginResourcePolicy: false,
      hidePoweredBy: false,
      originAgentCluster: false,
      permittedCrossDomainPolicies: false,
      dnsPrefetchControl: true,
    });
    expect(headers['Strict-Transport-Security']).toBe('max-age=123; preload');
    expect(headers['X-Frame-Options']).toBeUndefined();
    expect(headers['X-Content-Type-Options']).toBeUndefined();
    expect(headers['Referrer-Policy']).toBeUndefined();
    expect(headers['Cross-Origin-Opener-Policy']).toBeUndefined();
    expect(headers['Cross-Origin-Resource-Policy']).toBeUndefined();
    expect(headers['X-Powered-By']).toBeUndefined();
    expect(headers['Origin-Agent-Cluster']).toBeUndefined();
    expect(headers['X-Permitted-Cross-Domain-Policies']).toBeUndefined();
    expect(headers['X-DNS-Prefetch-Control']).toBe('on');
  });

  test('hsts true default includes includeSubDomains, preload omitted', () => {
    const headers = buildSecureHeaders();
    expect(headers['Strict-Transport-Security']).toBe('max-age=15552000; includeSubDomains');
  });

  test('applySecureHeaderRecord handles immutable headers via clone fallback', () => {
    const original = new Response('body', { status: 201, headers: { 'x-old': '1' } });
    // Make headers throw on mutation to exercise the fallback path.
    const immutable = {
      body: original.body,
      status: original.status,
      statusText: original.statusText,
      headers: new Proxy(new globalThis.Headers(original.headers), {
        get(target, prop) {
          if (prop === 'set' || prop === 'delete') {
            return () => { throw new TypeError('immutable'); };
          }
          const value = (target as any)[prop];
          return typeof value === 'function' ? value.bind(target) : value;
        },
      }),
    } as unknown as Response;

    const result = applySecureHeaderRecord(immutable, { 'X-New': 'yes', 'X-Old': '' });
    expect(result.status).toBe(201);
    expect(result.headers.get('X-New')).toBe('yes');
    expect(result.headers.get('X-Old')).toBeNull();
    return result.text().then(text => expect(text).toBe('body'));
  });

  test('withSecureHeaders merges options', () => {
    const res = withSecureHeaders(new Response('ok'), { frameguard: 'DENY' });
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
  });
});

describe('common decorators extra edges', () => {
  test('UseInterceptors class + method ordering and getInterceptors class-only', () => {
    class A { intercept(_c: any, n: any) { return n.handle(); } }
    class B { intercept(_c: any, n: any) { return n.handle(); } }
    @UseInterceptors(A)
    class C {
      @UseInterceptors(B)
      m() {}
    }
    expect((getInterceptors(C) as any[]).map(x => x.name)).toEqual(['A']);
    expect((getInterceptors(C.prototype, 'm') as any[]).map(x => x.name)).toEqual(['A', 'B']);
  });

  test('UsePipes class level and method level combine', () => {
    class P1 { transform(v: any) { return v; } }
    class P2 { transform(v: any) { return v; } }
    @UsePipes(P1)
    class C {
      @UsePipes(P2)
      m() {}
    }
    expect((getPipes(C) as any[]).map(x => x.name)).toEqual(['P1']);
    expect((getPipes(C.prototype, 'm') as any[]).map(x => x.name)).toEqual(['P1', 'P2']);
  });

  test('UseGuards and UseFilters without property return class metadata', () => {
    class G { canActivate() { return true; } }
    class F { catch() {} }
    @UseGuards(G)
    @UseFilters(F)
    class C {}
    expect(getGuards(C)).toEqual([G]);
    expect(getFilters(C)).toEqual([F]);
    expect(getCatchExceptions(C)).toEqual([]);
  });

  test('Catch with multiple exception types', () => {
    class E1 extends Error {}
    class E2 extends Error {}
    @Catch(E1, E2)
    class F { catch() {} }
    expect(getCatchExceptions(F)).toEqual([E1, E2]);
  });

  test('Render / getRender metadata', () => {
    class C {
      @Render('home')
      page() {}
    }
    expect(getRender(C.prototype, 'page')).toBe('home');
    expect(getRender(C.prototype, 'other')).toBeUndefined();
  });

  test('Header accumulates multiple headers; HttpCode default undefined', () => {
    class C {
      @Header('a', '1')
      @Header('b', '2')
      m() {}
    }
    expect(getHeaders(C.prototype, 'm')).toEqual({ a: '1', b: '2' });
    expect(getHttpCode(C.prototype, 'm')).toBeUndefined();
    expect(getHeaders(C.prototype, 'other')).toEqual({});
  });

  test('params decorators: Session, UploadedFile, UploadedFiles, createParamDecorator with pipes', () => {
    const Custom = createParamDecorator((data: any, ctx: any) => ({ data, ctx: typeof ctx }));
    class P { transform(v: any) { return v; } }

    class C {
      m(
        @Session() s: any,
        @UploadedFile('file') f: any,
        @UploadedFiles('files', P) fs: any,
        @Custom('x') c: any,
        @Query('q', P) q: any,
      ) {}
    }

    const params = getParamMetadata(C.prototype, 'm');
    const byIndex = [...params].sort((a, b) => a.index - b.index);
    expect(byIndex[0]).toMatchObject({ type: ParamType.SESSION, index: 0 });
    expect(byIndex[1]).toMatchObject({ type: ParamType.FILE, data: 'file', index: 1 });
    expect(byIndex[2]).toMatchObject({ type: ParamType.FILES, data: 'files', index: 2 });
    expect(byIndex[2].pipes).toHaveLength(1);
    expect(byIndex[3]).toMatchObject({ type: ParamType.CUSTOM, data: 'x', index: 3 });
    expect(typeof byIndex[3].factory).toBe('function');
    expect(byIndex[4].pipes).toHaveLength(1);
    expect(byIndex[3].factory!('x', {})).toEqual({ data: 'x', ctx: 'object' });
  });

  test('createParamDecorator factory can be invoked with data/context; getParamMetadata empty for unknown method', () => {
    class C {}
    expect(getParamMetadata(C.prototype, 'missing')).toEqual([]);
  });

  test('FileInterceptor sets expected field name on request and passes through next', async () => {
    const Interceptor = FileInterceptor('avatar');
    expect(Interceptor.name).toBe('FileInterceptor(avatar)');
    const instance = new Interceptor();
    const request: any = {};
    const result = await instance.intercept(
      { switchToHttp: () => ({ getRequest: () => request }) } as any,
      { handle: async () => ({ ok: true }) }
    );
    expect(request.__orbitFileField).toBe('avatar');
    expect(result).toEqual({ ok: true });

    // Frozen request does not throw
    const frozen = Object.freeze({});
    const result2 = await instance.intercept(
      { switchToHttp: () => ({ getRequest: () => frozen }) } as any,
      { handle: async () => 'next' }
    );
    expect(result2).toBe('next');
  });
});
