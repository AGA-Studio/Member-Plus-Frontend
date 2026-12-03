export type PasswordChangeValues = {
  currentPassword: string;
  newPassword: string;
  newPasswordConfirmation: string;
};

export type PasswordChangeErrors = {
  currentPassword?: "currentPasswordRequired" | "currentPasswordInvalid";
  newPassword?: "newPasswordRequired" | "newPasswordInvalid";
  newPasswordConfirmation?: "newPasswordConfirmationRequired" | "newPasswordMismatch";
};

export type PasswordUpdateResult =
  | { ok: true }
  | { ok: false; kind: "fields"; errors: PasswordChangeErrors }
  | { ok: false; kind: "locked"; retryAfterSeconds: number }
  | { ok: false; kind: "sessionExpired" }
  | { ok: false; kind: "unavailable" };

export const passwordMinLength = 8;
export const passwordMaxLength = 128;

const lockFallbackSeconds = 15 * 60;

function lengthOf(value: string): number {
  return [...value].length;
}

export function validatePasswordChange(values: PasswordChangeValues): PasswordChangeErrors {
  const errors: PasswordChangeErrors = {};

  if (!values.currentPassword) errors.currentPassword = "currentPasswordRequired";

  if (!values.newPassword) {
    errors.newPassword = "newPasswordRequired";
  } else {
    const length = lengthOf(values.newPassword);
    if (length < passwordMinLength || length > passwordMaxLength) {
      errors.newPassword = "newPasswordInvalid";
    }
  }

  if (!values.newPasswordConfirmation) {
    errors.newPasswordConfirmation = "newPasswordConfirmationRequired";
  } else if (values.newPasswordConfirmation !== values.newPassword) {
    errors.newPasswordConfirmation = "newPasswordMismatch";
  }

  return errors;
}

export function toPasswordUpdateResult(
  status: number,
  code: string | null,
  retryAfter: string | null,
): PasswordUpdateResult {
  if (status === 200) return { ok: true };
  if (status === 400 && code === "current_password_invalid") {
    return { ok: false, kind: "fields", errors: { currentPassword: "currentPasswordInvalid" } };
  }
  if (status === 429 && code === "login_locked") {
    const seconds = Number(retryAfter);
    const retryAfterSeconds = Number.isFinite(seconds) && seconds > 0
      ? Math.ceil(seconds)
      : lockFallbackSeconds;

    return { ok: false, kind: "locked", retryAfterSeconds };
  }
  if (status === 401) return { ok: false, kind: "sessionExpired" };
  if (status === 422) {
    return { ok: false, kind: "fields", errors: { newPassword: "newPasswordInvalid" } };
  }

  return { ok: false, kind: "unavailable" };
}
