import { zodResolver } from '@hookform/resolvers/zod';
import { Boxes, Loader2, Shield, UserCheck, Eye } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { ApiError } from '../../api/client';
import type { UserRole } from '../../api/types';
import { useAuth } from '../../auth/authContextStore';
import { ProblemBanner } from '../../components/ProblemBanner';
import { getDemoAccounts, type DemoAccount } from '../../config/demoAccounts';
import { COPY } from '../../copy/id';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const loginSchema = z.object({
  username: z.string().trim().min(1, COPY.auth.usernameRequired),
  password: z.string().min(1, COPY.auth.passwordRequired),
});

type LoginFormValues = z.infer<typeof loginSchema>;

interface RedirectLocationState {
  from?: {
    pathname?: string;
    search?: string;
  };
}

function DemoRoleIcon({ role }: { role: UserRole }) {
  if (role === 'ADMIN') {
    return <Shield className="h-4 w-4 shrink-0 text-teal-700" strokeWidth={1.75} aria-hidden="true" />;
  }
  if (role === 'STAFF') {
    return (
      <UserCheck className="h-4 w-4 shrink-0 text-amber-700" strokeWidth={1.75} aria-hidden="true" />
    );
  }
  return <Eye className="h-4 w-4 shrink-0 text-stone-600" strokeWidth={1.75} aria-hidden="true" />;
}

export function LoginPage() {
  useDocumentTitle('Sign In · Takaar');
  const { isAuthenticated, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [submitError, setSubmitError] = useState<unknown>(null);
  const [activeDemoRole, setActiveDemoRole] = useState<UserRole | null>(null);
  const [wakingUp, setWakingUp] = useState(false);
  const wakeTimerRef = useRef<number | null>(null);

  const demoAccounts = getDemoAccounts();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: '',
    },
  });

  useEffect(() => {
    return () => {
      if (wakeTimerRef.current !== null) {
        window.clearTimeout(wakeTimerRef.current);
      }
    };
  }, []);

  if (isAuthenticated) {
    return <Navigate to="/app" replace />;
  }

  const state = location.state as RedirectLocationState | null;
  const redirectPath =
    state?.from?.pathname && state.from.pathname !== '/'
      ? `${state.from.pathname}${state.from.search ?? ''}`
      : '/app';

  const startWakeTimer = () => {
    setWakingUp(false);
    if (wakeTimerRef.current !== null) {
      window.clearTimeout(wakeTimerRef.current);
    }
    wakeTimerRef.current = window.setTimeout(() => {
      setWakingUp(true);
    }, 2500);
  };

  const clearWakeTimer = () => {
    if (wakeTimerRef.current !== null) {
      window.clearTimeout(wakeTimerRef.current);
      wakeTimerRef.current = null;
    }
    setWakingUp(false);
  };

  const onSubmit = async (values: LoginFormValues) => {
    setSubmitError(null);
    startWakeTimer();
    try {
      await login({
        username: values.username,
        password: values.password,
      });
      void navigate(redirectPath, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.errors.length > 0) {
        for (const fieldError of error.errors) {
          if (fieldError.field === 'username' || fieldError.field === 'password') {
            setError(fieldError.field, { message: fieldError.message });
          }
        }
      }
      setSubmitError(error);
    } finally {
      clearWakeTimer();
    }
  };

  const handleDemoLogin = async (account: DemoAccount) => {
    setSubmitError(null);
    setActiveDemoRole(account.role);
    startWakeTimer();
    try {
      await login({
        username: account.username,
        password: account.password,
      });
      void navigate(redirectPath, { replace: true });
    } catch (error) {
      setSubmitError(error);
    } finally {
      setActiveDemoRole(null);
      clearWakeTimer();
    }
  };

  const isBusy = isSubmitting || activeDemoRole !== null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-stone-50 px-4 py-12">
      <div className="w-full max-w-md rounded-lg border border-stone-200 bg-white p-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-md bg-teal-700 text-white">
              <Boxes className="h-5 w-5" strokeWidth={1.75} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-base font-semibold tracking-tight text-stone-900">
                {COPY.brand.name}
              </h1>
              <p className="text-xs text-stone-500">{COPY.auth.subtitle}</p>
            </div>
          </div>
          <Link to="/" className="text-xs font-medium text-stone-500 hover:text-stone-900">
            Overview
          </Link>
        </div>

        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} className="mt-6 space-y-4" noValidate>
          <ProblemBanner error={submitError} />

          {wakingUp ? (
            <div
              role="status"
              className="flex items-center gap-2 rounded-md border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-900"
            >
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>Waking up server...</span>
            </div>
          ) : null}

          <div>
            <label htmlFor="username" className="block text-sm font-medium text-stone-700">
              {COPY.auth.usernameLabel}
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              disabled={isBusy}
              {...register('username')}
              aria-invalid={Boolean(errors.username)}
              className="mt-1 block min-h-11 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none disabled:bg-stone-50 sm:text-sm"
            />
            {errors.username ? (
              <p className="mt-1 text-xs text-rose-600">{errors.username.message}</p>
            ) : null}
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-stone-700">
              {COPY.auth.passwordLabel}
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              disabled={isBusy}
              {...register('password')}
              aria-invalid={Boolean(errors.password)}
              className="mt-1 block min-h-11 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-base text-stone-900 placeholder:text-stone-400 focus:border-teal-700 focus:ring-2 focus:ring-teal-700/20 focus:outline-none disabled:bg-stone-50 sm:text-sm"
            />
            {errors.password ? (
              <p className="mt-1 text-xs text-rose-600">{errors.password.message}</p>
            ) : null}
          </div>

          <button
            type="submit"
            disabled={isBusy}
            className="min-h-11 w-full rounded-md bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? COPY.auth.submitting : COPY.auth.submit}
          </button>
        </form>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1 bg-stone-200" />
          <span className="text-xs font-medium text-stone-500">
            Or explore with a demo account
          </span>
          <div className="h-px flex-1 bg-stone-200" />
        </div>

        <section aria-label="Quick Demo Access" className="space-y-2">
          {demoAccounts.map((account) => {
            const isLoadingThis = activeDemoRole === account.role;
            return (
              <button
                key={account.role}
                type="button"
                disabled={isBusy}
                onClick={() => {
                  void handleDemoLogin(account);
                }}
                className="flex min-h-12 w-full items-center justify-between gap-3 rounded-md border border-stone-200 bg-stone-50/70 px-3.5 py-2.5 text-left transition-colors hover:border-teal-700 hover:bg-teal-50/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="flex min-w-0 items-start gap-2.5">
                  <div className="mt-0.5">
                    {isLoadingThis ? (
                      <Loader2
                        className="h-4 w-4 animate-spin text-teal-700"
                        aria-hidden="true"
                      />
                    ) : (
                      <DemoRoleIcon role={account.role} />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-stone-900">
                      {account.label}
                    </span>
                    <span className="block text-xs text-stone-600">{account.summary}</span>
                  </div>
                </div>
                <span className="shrink-0 font-mono text-[11px] font-medium text-teal-800">
                  {isLoadingThis ? 'Signing in...' : account.role}
                </span>
              </button>
            );
          })}
        </section>
      </div>
    </div>
  );
}
