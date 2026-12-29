/** The part of the Workers runtime the news pipeline uses. */
declare module 'cloudflare:workers' {
  export interface StepOptions {
    retries?: { limit: number; delay: string; backoff?: 'constant' | 'linear' | 'exponential' }
    timeout?: string
  }
  export interface WorkflowStep {
    /** Runs once and keeps the result; a failed step is tried again. */
    do<T>(name: string, options: StepOptions, callback: () => Promise<T>): Promise<T>
  }
  export interface WorkflowEvent<T> {
    payload: T
    timestamp: Date
    instanceId: string
  }
  export abstract class WorkflowEntrypoint<Env, Params> {
    constructor(ctx: unknown, env: Env)
    protected ctx: { exports: unknown }
    protected env: Env
    abstract run(event: WorkflowEvent<Params>, step: WorkflowStep): Promise<unknown>
  }
}

declare module 'cloudflare:workflows' {
  /** Fails the step at once, without other tries. */
  export class NonRetryableError extends Error {}
}
