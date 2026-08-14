import { Button } from "@/components/ui/button";
import { plainAxios } from "@/core/axios";
import { API_ENDPOINTS } from "@/utils/api.constants";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

export default function VerifyRecoveryEmailPage() {
  const [params] = useSearchParams();
  const [state, setState] = useState("pending");

  useEffect(() => {
    const token = params.get("token");
    if (!token) return setState("error");
    plainAxios
      .post(API_ENDPOINTS.AUTH.VERIFY_RECOVERY_EMAIL, { token })
      .then(() => setState("verified"))
      .catch(() => setState("error"));
  }, [params]);

  return (
    <main className="student-canvas flex min-h-screen items-center justify-center px-4 py-24">
      <section className="w-full max-w-md rounded-2xl border bg-[#fffaf4] p-7 text-center shadow-lg">
        <h1 className="text-2xl font-semibold">
          {state === "pending" ? "Verifying your email..." : state === "verified" ? "Recovery email verified" : "Verification link unavailable"}
        </h1>
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {state === "pending" ? "Please wait." : state === "verified" ? "You can now use this email if you forget your password." : "The link is incomplete, expired, or already used."}
        </p>
        {state !== "pending" ? <Button asChild className="mt-5"><Link to="/login">Continue to sign in</Link></Button> : null}
      </section>
    </main>
  );
}
