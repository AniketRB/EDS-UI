import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { plainAxios } from "@/core/axios";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { ArrowLeft, KeyRound } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

export default function ForgotPasswordPage() {
  const [username, setUsername] = useState("");
  const [pending, setPending] = useState(false);
  const [complete, setComplete] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    if (username.trim().length < 3) return;
    setPending(true);
    try {
      await plainAxios.post(API_ENDPOINTS.AUTH.FORGOT_PASSWORD, {
        username: username.trim(),
      });
    } catch {
      // The recovery response is intentionally identical for unknown usernames
      // and delivery failures, preventing account discovery.
    } finally {
      setPending(false);
      setComplete(true);
    }
  };

  return (
    <main className="student-canvas flex min-h-screen items-center justify-center px-4 py-24">
      <section className="w-full max-w-md rounded-2xl border bg-[#fffaf4] p-7 shadow-lg">
        <KeyRound className="size-10 text-primary" aria-hidden="true" />
        <h1 className="mt-4 text-2xl font-semibold">Recover your password</h1>
        {complete ? (
          <div className="mt-4 space-y-4 text-sm leading-6 text-muted-foreground">
            <p>
              If a verified recovery email is configured, a reset link has been sent.
              Otherwise, ask an authorised school user to rotate your password.
            </p>
            <Button asChild className="w-full"><Link to="/login">Return to sign in</Link></Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="recovery-username" className="text-sm font-medium">Username</label>
              <Input
                id="recovery-username"
                className="mt-1.5"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                placeholder="RKV-KITE-4827"
                autoComplete="username"
                required
              />
            </div>
            <Button type="submit" className="w-full" disabled={pending || username.trim().length < 3}>
              {pending ? "Checking recovery options..." : "Continue"}
            </Button>
            <Button asChild variant="ghost" className="w-full">
              <Link to="/login"><ArrowLeft aria-hidden="true" /> Back to sign in</Link>
            </Button>
          </form>
        )}
      </section>
    </main>
  );
}
