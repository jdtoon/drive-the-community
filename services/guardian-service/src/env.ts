export interface WorkersAiRunner {
  run(
    model: string,
    inputs: Record<string, unknown>,
    options?: Record<string, unknown>,
  ): Promise<unknown>;
}

export interface GuardianServiceEnv {
  readonly DIRECTORY_AUDIT_DB?: D1Database;
  readonly AI?: WorkersAiRunner;
  readonly AI_MODE?: string;
}
