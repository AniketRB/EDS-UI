import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { plainAxios } from "@/core/axios";
import { strongPasswordSchema } from "@/schemas/auth.schemas";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

export default function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    const parsed = strongPasswordSchema.safeParse(password);
    if (!parsed.success) return setError(parsed.error.issues[0]?.message || "Choose a stronger password");
    if (password !== confirmation) return setError("Password confirmation does not match");
    if (!token) return setError("This reset link is incomplete");
    setPending(true);
    setError("");
    try {
      await plainAxios.post(API_ENDPOINTS.AUTH.RESET_PASSWORD, { token, newPassword: password });
      setComplete(true);
    } catch (caught) {
      setError(caught?.response?.data?.message || "Reset link is invalid or expired");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="student-canvas flex min-h-screen items-center justify-center px-4 py-24">
      <section className="w-full max-w-md rounded-2xl border bg-[#fffaf4] p-7 shadow-lg">
        <h1 className="text-2xl font-semibold">Create a new password</h1>
        {complete ? (
          <div className="mt-4 space-y-4">
            <p className="text-sm text-muted-foreground">Your password has been reset and previous sessions were signed out.</p>
            <Button asChild className="w-full"><Link to="/login">Sign in</Link></Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <p className="text-sm text-muted-foreground">Use at least 8 characters. Choose something private and easy for you to remember.</p>
            <div><label htmlFor="new-password" className="text-sm font-medium">New password</label><Input id="new-password" className="mt-1.5" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required /></div>
            <div><label htmlFor="confirm-password" className="text-sm font-medium">Confirm password</label><Input id="confirm-password" className="mt-1.5" type="password" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="new-password" required /></div>
            {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
            <Button type="submit" className="w-full" disabled={pending}>{pending ? "Resetting..." : "Reset password"}</Button>
          </form>
        )}
      </section>
    </main>
  );
}
