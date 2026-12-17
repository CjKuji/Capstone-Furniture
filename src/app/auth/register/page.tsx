"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { authService } from "@/services/authService";
import { useRouter } from "next/navigation";

type FormData = {
  email: string;
  password: string;
  firstName: string;
  middleInitial: string;
  lastName: string;
};

export default function Register() {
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

    // Format names to ensure correct capitalization before saving
    const formattedFirstName = data.firstName.trim()
      ? data.firstName.trim().charAt(0).toUpperCase() + data.firstName.trim().slice(1)
      : "";
      
    const formattedLastName = data.lastName.trim()
      ? data.lastName.trim().charAt(0).toUpperCase() + data.lastName.trim().slice(1)
      : "";

    const formattedMiddleInitial = data.middleInitial.trim()
      ? data.middleInitial.trim().charAt(0).toUpperCase()
      : "";

    try {
      const { user } = await authService.signUp(
        data.email,
        data.password,
        formattedFirstName,
        formattedMiddleInitial,
        formattedLastName
      );

      if (!user) {
        setError("Account creation failed. Please try again.");
        setLoading(false);
        return;
      }

      router.push("/auth/login");
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Registration failed. Please try again.";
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
            Create an account to browse furniture, customize designs, and track your orders.
          </p>

          <div className="space-y-5 xl:space-y-6">
            <div className="flex gap-3 xl:gap-4 items-start">
              <span className="mt-0.5 text-sm text-[var(--primary)]">✧</span>
              <div>
                <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[var(--text)]">
                  Customize your furniture
                </h3>
                <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                  Choose the dimensions, materials, and finishes you want.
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
                  Check your order status and updates.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── RIGHT ENTRY FORM SIDE ── */}
      <div className="flex min-h-[100dvh] w-full items-center justify-center px-3 py-3 sm:px-6 sm:py-6 lg:w-1/2 lg:px-8">
        <div className="relative w-full max-w-sm rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-[0_24px_64px_rgba(59,40,27,0.12)] sm:max-w-md sm:p-6 md:p-8">
          <div className="absolute left-0 top-0 h-[3px] w-full bg-gradient-to-r from-transparent via-[var(--accent)]/70 to-transparent" />

          <div>
            <button
              type="button"
              onClick={() => router.push("/")}
              className="mb-2 self-start text-[10px] text-[var(--text-muted)] transition hover:text-[var(--primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] sm:mb-3"
            >
              ← Home
            </button>
            <div className="mb-3 sm:mb-4">
              <p className="mb-0.5 text-[9px] font-black uppercase tracking-[0.22em] text-[var(--primary)]">
                WoodForge
              </p>
              <h2 className="text-lg font-bold tracking-tight text-[var(--text)] sm:text-2xl">
                Create your account
              </h2>
              <p className="mt-0.5 text-[11px] text-[var(--text-muted)] sm:text-xs">
                Sign up to save designs and track your orders.
              </p>
            </div>

            {/* RESERVED CONTAINER FOR MAIN SYSTEM ERRORS */}
            {error && (
              <div role="alert" className="mb-2 flex w-full items-center gap-2 rounded-xl border border-[var(--danger)]/30 bg-[var(--danger-tint)] px-3 py-2 text-xs text-[var(--danger)] sm:px-4">
                <span className="shrink-0 text-sm">⚠️</span>
                <p className="min-w-0">{error}</p>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-y-2 sm:gap-y-3">
              
              {/* NAME FIELDS ROW */}
              <div className="grid grid-cols-[minmax(0,1fr)_3.25rem_minmax(0,1fr)] gap-2 sm:grid-cols-3 sm:gap-3">
                {/* FIRST NAME */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
                    First Name
                  </label>
                  <input
                    type="text"
                    {...register("firstName", { 
                      required: "Required.",
                      validate: {
                        startsWithLetter: (v) => /^[A-Za-z]/.test(v) || "Must start with a letter.",
                        noNumbers: (v) => /^([^0-9]*)$/.test(v) || "No numbers allowed."
                      }
                    })}
                    placeholder="John"
                    className={`
                      w-full rounded-xl border bg-[var(--surface-alt)] px-2 py-2 text-xs capitalize text-[var(--text)] sm:px-3 sm:py-2.5
                      outline-none transition placeholder:text-[var(--text-muted)]/70 sm:text-sm
                      ${errors.firstName ? 'border-[var(--danger)] focus:ring-2 focus:ring-[var(--danger)]/20' : 'border-[var(--border)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20'}
                    `}
                  />
                  {errors.firstName && <p className="pl-1 text-[10px] leading-tight tracking-wide text-[var(--danger)]" role="alert">✕ {errors.firstName.message}</p>}
                </div>

                {/* MIDDLE INITIAL */}
                <div className="space-y-1.5">
                  <label className="block text-center text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
                    M.I.
                  </label>
                  <input
                    type="text"
                    maxLength={1}
                    {...register("middleInitial", {
                      validate: {
                        singleLetter: (v) => !v || /^[A-Za-z]$/.test(v) || "A-Z only."
                      }
                    })}
                    placeholder="E"
                    className={`
                      w-full rounded-xl border bg-[var(--surface-alt)] py-2 text-center text-xs uppercase text-[var(--text)] sm:py-2.5
                      outline-none transition placeholder:text-[var(--text-muted)]/70 sm:text-sm
                      ${errors.middleInitial ? 'border-[var(--danger)] focus:ring-2 focus:ring-[var(--danger)]/20' : 'border-[var(--border)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20'}
                    `}
                  />
                  {errors.middleInitial && <p className="text-center text-[9px] leading-tight tracking-wide text-[var(--danger)]" role="alert">✕ {errors.middleInitial.message}</p>}
                </div>

                {/* LAST NAME */}
                <div className="space-y-1.5">
                  <label className="block text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
                    Last Name
                  </label>
                  <input
                    type="text"
                    {...register("lastName", { 
                      required: "Required.",
                      validate: {
                        startsWithLetter: (v) => /^[A-Za-z]/.test(v) || "Must start with a letter.",
                        noNumbers: (v) => /^([^0-9]*)$/.test(v) || "No numbers allowed."
                      }
                    })}
                    placeholder="Doe"
                    className={`
                      w-full rounded-xl border bg-[var(--surface-alt)] px-2 py-2 text-xs capitalize text-[var(--text)] sm:px-3 sm:py-2.5
                      outline-none transition placeholder:text-[var(--text-muted)]/70 sm:text-sm
                      ${errors.lastName ? 'border-[var(--danger)] focus:ring-2 focus:ring-[var(--danger)]/20' : 'border-[var(--border)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20'}
                    `}
                  />
                  {errors.lastName && <p className="pl-1 text-[10px] leading-tight tracking-wide text-[var(--danger)]" role="alert">✕ {errors.lastName.message}</p>}
                </div>
              </div>

              {/* EMAIL FIELD */}
              <div className="space-y-1.5">
                <label className="block text-[10px] font-black uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Email Address
                </label>
                <input
                  type="email"
                  {...register("email", { 
                    required: "Email is required.",
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: "Invalid email format."
                    }
                  })}
                  placeholder="you@example.com"
                  className={`
                    w-full rounded-xl border bg-[var(--surface-alt)] px-3 py-2 text-xs text-[var(--text)]
                    outline-none transition placeholder:text-[var(--text-muted)]/70 sm:px-4 sm:py-3 sm:text-sm
                    ${errors.email ? 'border-[var(--danger)] focus:ring-2 focus:ring-[var(--danger)]/20' : 'border-[var(--border)] focus:border-[var(--accent)] focus:ring-2 focus:ring-[var(--accent)]/20'}
                  `}
                />
                {errors.email && <p className="pl-1 text-[10px] leading-tight tracking-wide text-[var(--danger)]" role="alert">✕ {errors.email.message}</p>}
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
                      required: "Password is required.",
                      minLength: {
                        value: 8,
                        message: "Must be at least 8 characters."
                      },
                      pattern: {
                        value: /(?=.*[!@#$%^&*(),.?":{}|<>])/,
                        message: "Requires 1 special character."
                      }
                    })}
                    placeholder="Enter a password"
                    className={`
                      w-full rounded-xl border bg-[var(--surface-alt)] py-2 pl-3 pr-11 text-xs text-[var(--text)]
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
                {errors.password && <p className="pl-1 text-[10px] leading-tight tracking-wide text-[var(--danger)]" role="alert">✕ {errors.password.message}</p>}
              </div>

              {/* SUBMIT CTA */}
              <button
                type="submit"
                disabled={loading}
                className="
                  mt-2 h-11 w-full rounded-xl bg-[var(--primary)] text-[10px] font-black uppercase tracking-[0.15em] text-[var(--primary-foreground)] shadow-[0_4px_12px_rgba(59,40,27,0.14)] transition hover:bg-[var(--primary-hover)] active:scale-[0.99] disabled:cursor-wait disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2 sm:h-12 sm:text-[11px]
                "
              >
                {loading ? "Creating account..." : "Create Account"}
              </button>
            </form>
          </div>

          <p className="mt-3 text-center text-xs text-[var(--text-muted)] sm:mt-5 sm:text-sm">
            {`Already have an account?`}{" "}
            <button
              type="button"
              onClick={() => router.push("/auth/login")}
              className="font-bold text-[var(--primary)] underline underline-offset-4 transition hover:text-[var(--primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
            >
              Sign in
            </button>
          </p>
      </div>
      </div>
    </main>
  );
}