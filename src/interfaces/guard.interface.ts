import type { ExecutionContext } from './execution-context.interface';

export interface CanActivate<TContext = ExecutionContext> {
  canActivate(context: TContext): boolean | Promise<boolean>;
}

export type GuardClass = new (...args: any[]) => CanActivate<any>;
