import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import axiosInstance from "@/core/axios";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { MailCheck, ShieldCheck } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";

export default function RecoveryEmailSetupPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState("");
  const [error, setError] = useState("");
  const [configuredEmail, setConfiguredEmail] = useState("");

  useEffect(() => {
    let active = true;
    axiosInstance
      .get(API_ENDPOINTS.AUTH.RECOVERY_EMAIL)
      .then((response) => {
        if (active && response.data?.data?.configured) {
          setConfiguredEmail(response.data.data.maskedEmail || "your verified email");
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const submit = async (event) => {
    event.preventDefault();
    setPending(true);
    setError("");
    try {
      const response = await axiosInstance.post(API_ENDPOINTS.AUTH.RECOVERY_EMAIL, { email: email.trim() });
      setSentTo(response.data?.data?.maskedEmail || "your email");
    } catch (caught) {
      setError(caught?.response?.data?.message || "Verification email could not be sent");
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="p-4 sm:p-6">
      <section className="mx-auto max-w-xl rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 shadow-sm sm:p-8">
        <span className="flex size-12 items-center justify-center rounded-xl bg-emerald-200 text-emerald-800"><ShieldCheck aria-hidden="true" /></span>
        <h1 className="mt-4 text-2xl font-semibold">Protect your account</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">If you have your own private email, verify it for password recovery. This is optional; your school can always help you reset access.</p>
        {configuredEmail ? (
          <p className="mt-4 rounded-xl border border-emerald-300 bg-white px-4 py-3 text-sm text-emerald-900">
            Recovery is active with {configuredEmail}. You can enter a new email below to replace it.
          </p>
        ) : null}
        {sentTo ? (
          <div className="mt-5 rounded-xl border bg-white p-5">
            <p className="flex items-center gap-2 font-medium"><MailCheck aria-hidden="true" /> Verification sent to {sentTo}</p>
            <p className="mt-2 text-sm text-muted-foreground">Open the link in that email within one hour.</p>
            <Button className="mt-5 w-full" onClick={() => navigate("/dashboard/profile/setup", { replace: true })}>Continue profile setup</Button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-5 space-y-4">
            <div><label htmlFor="recovery-email" className="text-sm font-medium">Private recovery email</label><Input id="recovery-email" className="mt-1.5 bg-white" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="student@example.com" autoComplete="email" required /></div>
            {error ? <p role="alert" className="text-sm text-red-700">{error}</p> : null}
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button type="submit" className="flex-1" disabled={pending}>{pending ? "Sending..." : "Send verification link"}</Button>
              <Button type="button" variant="outline" className="flex-1" onClick={() => navigate("/dashboard/profile/setup", { replace: true })}>Skip for now</Button>
            </div>
          </form>
        )}
      </section>
    </main>
  );
}
