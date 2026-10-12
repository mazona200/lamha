"use client";

import { useActionState } from "react";
import type { LoginResult } from "@/app/(dash)/admin/actions";

// A form whose server action returns a message (and maybe a one-time password)
// to show in place, without putting anything in the URL.
export function ActionForm({
  action,
  children,
  className = "row",
}: {
  action: (prev: LoginResult | null, fd: FormData) => Promise<LoginResult>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, null);
  return (
    <form action={formAction} className="stack" style={{ gap: 8 }}>
      <fieldset disabled={pending} className={className} style={{ border: 0, padding: 0, margin: 0 }}>
        {children}
      </fieldset>
      {state && (
        <div className={`notice ${state.ok ? "ok" : "err"}`} role="status">
          {state.message}
          {state.password && (
            <div style={{ marginTop: 6 }}>
              Email: <code className="copy">{state.email}</code> · Password: <code className="copy">{state.password}</code>
            </div>
          )}
        </div>
      )}
    </form>
  );
}
