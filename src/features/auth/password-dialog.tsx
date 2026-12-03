"use client";

import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState, type FormEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast-provider";
import {
  passwordMaxLength,
  passwordMinLength,
  validatePasswordChange,
  type PasswordChangeErrors,
} from "@/lib/password";
import { signedOutEvent, updatePasswordWithBackend } from "./auth-client";

type PasswordDialogProps = {
  open: boolean;
  onClose: () => void;
};

type PasswordFormFailure =
  | { kind: "locked"; retryAfterSeconds: number }
  | { kind: "unavailable" };

export function PasswordDialog({ open, onClose }: PasswordDialogProps) {
  const t = useTranslations("common.password");
  const common = useTranslations("common");
  const toasts = useTranslations("toasts");
  const router = useRouter();
  const { show } = useToast();
  const formRef = useRef<HTMLFormElement>(null);
  const currentPasswordRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const newPasswordConfirmationRef = useRef<HTMLInputElement>(null);
  const submittingRef = useRef(false);
  const [errors, setErrors] = useState<PasswordChangeErrors>({});
  const [failure, setFailure] = useState<PasswordFormFailure | null>(null);
  const [pending, setPending] = useState(false);

  function resetForm() {
    formRef.current?.reset();
    setErrors({});
    setFailure(null);
  }

  function close() {
    resetForm();
    onClose();
  }

  function clearError(field: keyof PasswordChangeErrors) {
    setErrors((current) => {
      if (!current[field]) return current;

      const next = { ...current };
      delete next[field];
      return next;
    });
  }

  function focusFirstError(nextErrors: PasswordChangeErrors) {
    const target = nextErrors.currentPassword
      ? currentPasswordRef.current
      : nextErrors.newPassword
        ? newPasswordRef.current
        : newPasswordConfirmationRef.current;

    target?.focus();
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submittingRef.current) return;

    const formData = new FormData(event.currentTarget);
    const values = {
      currentPassword: String(formData.get("currentPassword") ?? ""),
      newPassword: String(formData.get("newPassword") ?? ""),
      newPasswordConfirmation: String(formData.get("newPasswordConfirmation") ?? ""),
    };
    const nextErrors = validatePasswordChange(values);

    setFailure(null);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      focusFirstError(nextErrors);
      return;
    }

    submittingRef.current = true;
    setPending(true);

    try {
      const result = await updatePasswordWithBackend(values.currentPassword, values.newPassword);

      if (result.ok) {
        resetForm();
        onClose();
        show("success", toasts("passwordChanged"));
        return;
      }

      if (result.kind === "fields") {
        setErrors(result.errors);
        focusFirstError(result.errors);
        return;
      }

      if (result.kind === "sessionExpired") {
        resetForm();
        onClose();
        window.dispatchEvent(new Event(signedOutEvent));
        router.replace("/login?toast=sessionExpired");
        router.refresh();
        return;
      }

      setFailure(result);
    } finally {
      submittingRef.current = false;
      setPending(false);
    }
  }

  const failureMessage = failure?.kind === "locked"
    ? failure.retryAfterSeconds < 60
      ? t("errors.lockedSeconds", { count: failure.retryAfterSeconds })
      : t("errors.lockedMinutes", { count: Math.ceil(failure.retryAfterSeconds / 60) })
    : failure?.kind === "unavailable"
      ? t("errors.unavailable")
      : null;
  const dialogDismissal = pending
    ? { dismissible: false as const }
    : { onClose: close };

  return (
    <Dialog open={open} title={t("title")} {...dialogDismissal}>
      <form key={open ? "open" : "closed"} ref={formRef} onSubmit={submit} noValidate className="flex flex-col gap-5">
        <p className="text-base text-muted">
          {t("description", { min: passwordMinLength, max: passwordMaxLength })}
        </p>
        {failureMessage ? <Alert tone="danger">{failureMessage}</Alert> : null}
        <div className="flex flex-col gap-5">
          <TextField
            ref={currentPasswordRef}
            name="currentPassword"
            type="password"
            label={t("currentPassword")}
            autoComplete="current-password"
            autoFocus
            maxLength={passwordMaxLength}
            readOnly={pending}
            onChange={() => clearError("currentPassword")}
            error={errors.currentPassword ? t(`errors.${errors.currentPassword}`) : undefined}
          />
          <TextField
            ref={newPasswordRef}
            name="newPassword"
            type="password"
            label={t("newPassword")}
            autoComplete="new-password"
            maxLength={passwordMaxLength}
            readOnly={pending}
            onChange={() => clearError("newPassword")}
            error={errors.newPassword ? t(`errors.${errors.newPassword}`, { min: passwordMinLength, max: passwordMaxLength }) : undefined}
          />
          <TextField
            ref={newPasswordConfirmationRef}
            name="newPasswordConfirmation"
            type="password"
            label={t("newPasswordConfirmation")}
            autoComplete="new-password"
            maxLength={passwordMaxLength}
            readOnly={pending}
            onChange={() => clearError("newPasswordConfirmation")}
            error={errors.newPasswordConfirmation ? t(`errors.${errors.newPasswordConfirmation}`) : undefined}
          />
        </div>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" className="w-full sm:w-auto" disabled={pending} onClick={close}>
            {common("cancel")}
          </Button>
          <Button type="submit" className="w-full sm:w-auto" loading={pending}>
            {pending ? t("submitting") : t("submit")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
