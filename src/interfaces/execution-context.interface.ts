import type { Type } from './type.interface';

export interface HttpArgumentsHost {
  getRequest<T = any>(): T;
  getResponse<T = any>(): T;
  getNext<T = any>(): T;
}

export interface RpcArgumentsHost {
  getData<T = any>(): T;
  getContext<T = any>(): T;
}

export interface WsArgumentsHost {
  getData<T = any>(): T;
  getClient<T = any>(): T;
  getPattern<T = any>(): T;
}

export interface ArgumentsHost {
  getArgs<T extends any[] = any[]>(): T;
  getArgByIndex<T = any>(index: number): T;
  getType<T extends string = string>(): T;
  switchToHttp(): HttpArgumentsHost;
  switchToRpc?(): RpcArgumentsHost;
  switchToWs?(): WsArgumentsHost;
}

export interface ExecutionContext extends ArgumentsHost {
  getRequest<T = any>(): T;
  getResponse<T = any>(): T;
  getHandler(): Function;
  getClass<T = any>(): Type<T>;
  switchToHttp(): HttpArgumentsHost;
}
