export type MotorRequest = { id: number; command: string; args: Record<string, unknown> };

export type MotorMessage =
  | { type: "waiting" }
  | { type: "ready" }
  | { type: "failed"; reason: string }
  | { type: "result"; id: number; value: unknown }
  | { type: "file"; id: number; name: string; bytes: Uint8Array<ArrayBuffer> }
  | { type: "error"; id: number; error: unknown };
