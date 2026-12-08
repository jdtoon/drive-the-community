import { describe, expect, it } from "vitest";
import { APP_ERROR_WIRE_MARKER, AppError, tryParseAppError } from "../src/index.js";

describe("AppError details prototype-pollution regression", () => {
  it("strips __proto__, constructor, and prototype keys from AppError details without mutating Object prototype chain", () => {
    const maliciousDetails = JSON.parse(
      '{"__proto__":{"polluted":true,"toString":"broken"},"constructor":{"prototype":{"polluted":true}},"prototype":{"x":1},"field":"category"}',
    ) as Record<string, unknown>;

    const appErr = new AppError({
      code: "VALIDATION_ERROR",
      humanMessage: "Invalid input",
      details: maliciousDetails,
    });

    expect(appErr.details).toEqual({ field: "category" });
    expect(Object.getPrototypeOf(appErr.details)).toBe(Object.prototype);
    expect((appErr.details as Record<string, unknown>).polluted).toBeUndefined();
    expect(() => String(appErr.details)).not.toThrow();
  });

  it("strips __proto__ from nested details reconstructed via tryParseAppError", () => {
    const wirePayload = JSON.stringify({
      code: "VALIDATION_ERROR",
      status: 400,
      humanMessage: "Invalid input",
      details: JSON.parse(
        '{"nested":{"__proto__":{"polluted":true,"toString":"broken"},"ok":1}}',
      ) as Record<string, unknown>,
    });

    const parsed = tryParseAppError(
      new Error(`Invalid input${APP_ERROR_WIRE_MARKER}${wirePayload}`),
    );
    expect(parsed).not.toBeNull();
    const nested = parsed?.details?.nested as Record<string, unknown>;
    expect(nested).toEqual({ ok: 1 });
    expect(Object.getPrototypeOf(nested)).toBe(Object.prototype);
    expect(nested.polluted).toBeUndefined();
    expect(() => String(nested)).not.toThrow();
  });
});
