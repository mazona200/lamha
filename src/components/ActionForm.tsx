"use client";

import { useActionState, useEffect, useRef } from "react";
import type { Result } from "@/app/app/actions";

// A form whose server action returns a message (and maybe a one-time password)
// to show in place, without putting anything in the URL.
export function ActionForm({
  action,
  children,
  className = "row",
  resetOnSuccess = false,
  encType,
}: {
  action: (prev: Result | null, fd: FormData) => Promise<Result>;
  children: React.ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  encType?: "multipart/form-data";
}) {
  const [state, formAction, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (resetOnSuccess && state?.ok) form.current?.reset();
  }, [state, resetOnSuccess]);

  return (
    <form ref={form} action={formAction} className="stack" style={{ gap: 10 }} encType={encType}>
      <fieldset disabled={pending} className={className} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }} aria-busy={pending}>
        {children}
      </fieldset>
      {state && (
        <div className={`notice ${state.ok ? "ok" : "err"}`} role="status" style={{ display: "block" }}>
          {state.message}
          {state.password && (
            <div style={{ marginTop: 6 }}>
              Email: <code className="copy">{state.email}</code> · Password: <code className="copy">{state.password}</code>
            </div>
          )}
          {state.details && state.details.length > 0 && (
            <ul style={{ margin: "6px 0 0", paddingLeft: 18 }}>
              {state.details.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
