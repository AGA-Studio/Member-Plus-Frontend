import { describe, expect, it } from "vitest";
import {
  passwordMaxLength,
  passwordMinLength,
  toPasswordUpdateResult,
  validatePasswordChange,
} from "./password";

describe("validatePasswordChange", () => {
  it("accepts valid values", () => {
    expect(
      validatePasswordChange({
        currentPassword: "current-password",
        newPassword: "new-password",
        newPasswordConfirmation: "new-password",
      }),
    ).toEqual({});
  });

  it("requires every field", () => {
    expect(
      validatePasswordChange({
        currentPassword: "",
        newPassword: "",
        newPasswordConfirmation: "",
      }),
    ).toEqual({
      currentPassword: "currentPasswordRequired",
      newPassword: "newPasswordRequired",
      newPasswordConfirmation: "newPasswordConfirmationRequired",
    });
  });

  it("enforces new password length and confirmation", () => {
    expect(
      validatePasswordChange({
        currentPassword: "current-password",
        newPassword: "a".repeat(passwordMinLength - 1),
        newPasswordConfirmation: "different-password",
      }),
    ).toEqual({
      newPassword: "newPasswordInvalid",
      newPasswordConfirmation: "newPasswordMismatch",
    });

    expect(
      validatePasswordChange({
        currentPassword: "current-password",
        newPassword: "a".repeat(passwordMaxLength + 1),
        newPasswordConfirmation: "a".repeat(passwordMaxLength + 1),
      }),
    ).toEqual({ newPassword: "newPasswordInvalid" });
  });

  it("counts Unicode characters", () => {
    const password = "🔐".repeat(passwordMinLength);

    expect(
      validatePasswordChange({
        currentPassword: "current-password",
        newPassword: password,
        newPasswordConfirmation: password,
      }),
    ).toEqual({});
  });
});

describe("toPasswordUpdateResult", () => {
  it.each([
    [200, null, { ok: true }],
    [400, "current_password_invalid", { ok: false, kind: "fields", errors: { currentPassword: "currentPasswordInvalid" } }],
    [401, null, { ok: false, kind: "sessionExpired" }],
    [422, null, { ok: false, kind: "fields", errors: { newPassword: "newPasswordInvalid" } }],
  ])("maps status %i", (status, code, result) => {
    expect(toPasswordUpdateResult(status, code, null)).toEqual(result);
  });

  it("reads Retry-After for a locked login", () => {
    expect(toPasswordUpdateResult(429, "login_locked", "125.2")).toEqual({
      ok: false,
      kind: "locked",
      retryAfterSeconds: 126,
    });
    expect(toPasswordUpdateResult(429, "login_locked", null)).toEqual({
      ok: false,
      kind: "locked",
      retryAfterSeconds: 900,
    });
  });

  it("maps unexpected responses to unavailable", () => {
    expect(toPasswordUpdateResult(400, "other", null)).toEqual({ ok: false, kind: "unavailable" });
    expect(toPasswordUpdateResult(429, "other", "30")).toEqual({ ok: false, kind: "unavailable" });
    expect(toPasswordUpdateResult(500, null, null)).toEqual({ ok: false, kind: "unavailable" });
  });
});
