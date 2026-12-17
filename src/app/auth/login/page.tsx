"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { authService } from "@/services/authService";
import { primeUserCache } from "@/hooks/useUser";
import { useRouter } from "next/navigation";

type FormData = {
  email: string;
  password: string;
};

export default function Login() {
  const { register, handleSubmit, formState: { errors } } = useForm<FormData>({
    mode: "onTouched"
  });
  const router = useRouter();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const onSubmit = async (data: FormData) => {
    setLoading(true);
    setError(null);

    try {
      const { user } = await authService.signIn(data.email, data.password);

      if (!user) {
        setError("Invalid login credentials.");
        setLoading(false);
        return;
      }

      const profile = await authService.getProfile(user.id);

      if (!profile) {
        setError("User profile not found.");
        setLoading(false);
        return;
      }

      /* ─────────────────────────────────────────────────────────
         CRITICAL: prime the module-level cache BEFORE pushing
         to the new route.

         Pass the full `user` object (not just the ID) so that
         primeUserCache can write cachedAuthUser directly.
         The Navbar checks `authUser` (not `profile`) to decide
         whether to render the logged-in state, so both must be
         set before router.push().
      ───────────────────────────────────────────────────────── */
      await primeUserCache(user);

      if (profile.role === "admin" || profile.role === "super_admin") {
        router.push("/admin");
      } else {
        router.push("/");
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Login failed. Please try again.";
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-[100dvh] w-full bg-[var(--bg)] text-[var(--text)]">

      {/* ── LEFT BRANDING PANEL ── */}
      <div className="relative hidden min-h-[100dvh] w-1/2 flex-col justify-center overflow-hidden border-r border-[var(--border)] bg-[var(--surface-alt)] px-12 lg:flex xl:px-24">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(201,138,75,0.14),transparent_55%),linear-gradient(135deg,rgba(255,253,249,0.55),transparent_65%)]" />
        <div className="pointer-events-none absolute -bottom-32 -left-24 h-96 w-96 rounded-full bg-[var(--surface-caramel)]/45 blur-3xl" />

        <div className="relative max-w-lg">
          <p className="mb-3 text-[10px] font-black uppercase tracking-[0.3em] text-[var(--primary)]">
            Furniture for your home
          </p>
          <h1 className="mb-6 font-[var(--font-heading)] text-4xl font-bold tracking-tight text-[var(--text)] xl:text-5xl">
            WoodForge
          </h1>

          <p className="mb-10 text-sm leading-relaxed text-[var(--text-muted)] xl:mb-12">
            Browse furniture, customize your design, and preview it in 3D.
          </p>

          <div className="space-y-5 xl:space-y-6">
            <div className="flex gap-3 xl:gap-4 items-start">
              <span className="mt-0.5 text-sm text-[var(--primary)]">✧</span>
              <div>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text)]">
                  Customize your furniture
                </h3>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  Choose the dimensions, finishes, and details you want.
                </p>
              </div>
            </div>

            <div className="flex gap-3 xl:gap-4 items-start">
              <span className="mt-0.5 text-sm text-[var(--primary)]">✧</span>
              <div>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text)]">
                  Preview in 3D
                </h3>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  Preview your design before placing an order.
                </p>
              </div>
            </div>

            <div className="flex gap-3 xl:gap-4 items-start">
              <span className="mt-0.5 text-sm text-[var(--primary)]">✧</span>
              <div>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text)]">
                  Track your order
                </h3>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  Check your order status and delivery updates.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT ENTRY FORM SIDE ── */}
      <div className="flex min-h-[100dvh] w-full items-center justify-center px-4 py-8 sm:px-6 lg:w-1/2 lg:px-8">
        <div className="relative flex max-h-[calc(100dvh-2rem)] w-full max-w-sm flex-col justify-between overflow-y-auto rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 shadow-[0_24px_64px_rgba(59,40,27,0.12)] sm:max-w-md sm:p-6 md:p-8">
          <div className="absolute left-0 top-0 h-[3px] w-full bg-gradient-to-r from-transparent via-[var(--accent)]/70 to-transparent" />

          <div>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mb-4 self-start text-[10px] text-[var(--text-muted)] transition hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              ← Home
            </button>
            <div className="mb-4 sm:mb-5">
              <h2 className="text-xl font-bold tracking-tight text-[var(--text)] sm:text-2xl">
                Sign in
              </h2>
              <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                Enter your email and password to continue.
              </p>
            </div>
          </div>

            {/* RESERVED CONTAINER FOR MAIN SYSTEM ERRORS */}
            <div className="min-h-[44px] mb-2 flex items-center">
              {error ? (
                <div role="alert" className="flex w-full items-center gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-4 py-2 text-xs text-[var(--danger)]">
                  <span className="shrink-0 text-sm">⚠️</span>
                  <p className="truncate">{error}</p>
                </div>
              ) : (
                <div className="w-full h-[40px] border border-transparent" />
              )}
            </div>

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-y-3 sm:gap-y-3">
              {/* EMAIL FIELD */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Email Address
                </label>
                <input
                  type="email"
                  {...register("email", {
                    required: "Email is required."
                  })}
                  placeholder="you@example.com"
                  className={`
                    w-full rounded-xl border bg-[var(--surface-alt)] px-3 py-2.5 text-xs text-[var(--text)]
                    outline-none transition placeholder:text-[var(--text-muted)]/70 sm:px-4 sm:py-3 sm:text-sm
                    ${errors.email ? 'border-[var(--danger)] focus:ring-2 focus:ring-[var(--danger)]/20' : 'border-[var(--border)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20'}
                  `}
                />
                <div className="min-h-[16px] flex items-center">
                  {errors.email && (
                    <p className="pl-1 text-[10px] tracking-wide text-[var(--danger)]" role="alert">✕ {errors.email.message}</p>
                  )}
                </div>
              </div>

              {/* PASSWORD FIELD */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Password
                </label>
                <div className="relative flex items-center">
                  <input
                    type={showPassword ? "text" : "password"}
                    {...register("password", {
                      required: "Password is required."
                    })}
                    placeholder="Enter your password"
                    className={`
                      w-full rounded-xl border bg-[var(--surface-alt)] py-2.5 pl-3 pr-11 text-xs text-[var(--text)]
                      outline-none transition placeholder:text-[var(--text-muted)]/70 sm:py-3 sm:pl-4 sm:text-sm
                      ${errors.password ? 'border-[var(--danger)] focus:ring-2 focus:ring-[var(--danger)]/20' : 'border-[var(--border)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20'}
                    `}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2 rounded p-1 text-[10px] font-black uppercase tracking-wider text-[var(--text-muted)] transition hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:right-3 sm:text-[11px]"
                  >
                    {showPassword ? "Hide" : "Show"}
                  </button>
                </div>
                <div className="min-h-[16px] flex items-center">
                  {errors.password && (
                    <p className="pl-1 text-[10px] tracking-wide text-[var(--danger)]" role="alert">✕ {errors.password.message}</p>
                  )}
                </div>
              </div>

              {/* SUBMIT CTA */}
              <button
                type="submit"
                disabled={loading}
                className="
                  mt-2 h-11 w-full rounded-xl bg-[var(--primary)] text-[10px] font-black uppercase tracking-[0.15em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition hover:bg-[var(--primary-hover)] active:scale-[0.99] disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 sm:h-12 sm:text-[11px]
                "
              >
                {loading ? "Signing in..." : "Sign in"}
              </button>
            </form>


          <p className="mt-4 text-center text-xs text-[var(--text-muted)] sm:mt-5 sm:text-sm">
            {`Don't have an account?`}{" "}
            <button
              type="button"
              onClick={() => router.push("/auth/register")}
              className="font-bold text-[var(--primary)] underline underline-offset-4 transition hover:text-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Sign up
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}