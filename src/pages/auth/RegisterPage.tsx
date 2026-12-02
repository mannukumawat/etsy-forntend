import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Notice, Spinner } from '@/components/ui/Feedback';
import { CheckboxField, TextField } from '@/components/ui/Form';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ApiError } from '@/services/api';
import { authService } from '@/services/authService';
import { useAuth } from '@/store/session';
import { useUi } from '@/store/ui';
import { registerSchema, type RegisterValues } from '@/utils/validation';
import { AuthShell, safeRedirect, usePasswordToggle } from '@/components/auth/AuthShell';

export default function RegisterPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('auth.registerTitle'));
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const redirect = safeRedirect(params.get('redirect'));
  const user = useAuth((s) => s.user);
  const isHydrated = useAuth((s) => s.isHydrated);
  const setUser = useAuth((s) => s.setUser);
  const toast = useUi((s) => s.toast);
  const pw = usePasswordToggle();
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, setPending] = useState<RegisterValues | null>(null);
  const [otp, setOtp] = useState('');
  const [otpBusy, setOtpBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { name: '', email: '', phone: '', password: '', confirmPassword: '', acceptTerms: false },
  });

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  if (!isHydrated) {
    return (
      <AuthShell title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      </AuthShell>
    );
  }

  if (user && !isSubmitting) return <Navigate to={redirect} replace />;

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);
    try {
      const result = await authService.requestRegistrationOtp(values.email);
      setPending(values);
      setResendIn(result.retryAfterSeconds);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'conflict') setFormError(t('auth.errors.email_taken'));
      else setFormError(error instanceof ApiError ? error.message : t('toast.error'));
    }
  };

  const verifyAndCreate = async () => {
    if (!pending || !/^\d{6}$/.test(otp)) {
      setFormError(t('auth.otpInvalid'));
      return;
    }
    setOtpBusy(true);
    setFormError(null);
    try {
      const created = await authService.register({ name: pending.name, email: pending.email, phone: pending.phone || undefined, password: pending.password, otp });
      setUser(created);
      toast(t('auth.welcome', { name: created.name }), 'success');
      navigate(redirect, { replace: true });
    } catch (error) {
      if (error instanceof ApiError && error.code === 'conflict') setFormError(t('auth.errors.email_taken'));
      else setFormError(error instanceof ApiError ? error.message : t('toast.error'));
    } finally {
      setOtpBusy(false);
    }
  };

  const resend = async () => {
    if (!pending || resendIn > 0) return;
    setOtpBusy(true);
    setFormError(null);
    try {
      const result = await authService.requestRegistrationOtp(pending.email);
      setResendIn(result.retryAfterSeconds);
      toast(t('auth.otpResent'), 'success');
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : t('toast.error'));
    } finally {
      setOtpBusy(false);
    }
  };

  return (
    <AuthShell title={t('auth.registerTitle')} subtitle={t('auth.registerSubtitle')}>
      {pending ? (
        <div className="space-y-5">
          {formError && <Notice tone="error" role="alert">{formError}</Notice>}
          <Notice tone="info" role="status">{t('auth.otpSent', { email: pending.email })}</Notice>
          <TextField id="reg-otp" label={t('auth.otpLabel')} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} required />
          <Button type="button" size="lg" fullWidth loading={otpBusy} onClick={() => void verifyAndCreate()}>{t('auth.verifyCreate')}</Button>
          <div className="flex items-center justify-between gap-3 text-sm">
            <button type="button" className="link disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50" disabled={otpBusy || resendIn > 0} onClick={() => void resend()}>
              {resendIn > 0 ? t('auth.resendIn', { seconds: resendIn }) : t('auth.resendOtp')}
            </button>
            <button type="button" className="link" onClick={() => { setPending(null); setOtp(''); setFormError(null); }}>{t('auth.changeEmail')}</button>
          </div>
        </div>
      ) : <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
        {formError && <Notice tone="error" role="alert">{formError}</Notice>}
        <TextField id="reg-name" label={t('auth.name')} autoComplete="name" required error={errors.name?.message} {...register('name')} />
        <TextField id="reg-email" type="email" label={t('auth.email')} autoComplete="email" required error={errors.email?.message} {...register('email')} />
        <TextField id="reg-phone" type="tel" inputMode="tel" label={t('account.phone', { defaultValue: 'Mobile number' })} autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
        <TextField id="reg-password" type={pw.type} label={t('auth.password')} autoComplete="new-password" required hint={t('auth.passwordHint')} error={errors.password?.message} trailing={pw.button} {...register('password')} />
        <TextField id="reg-confirm" type={pw.type} label={t('auth.confirmPassword')} autoComplete="new-password" required error={errors.confirmPassword?.message} {...register('confirmPassword')} />
        <CheckboxField id="reg-terms" label={<Trans i18nKey="auth.acceptTerms" components={{ terms: <Link to="/terms" className="link" target="_blank" />, privacy: <Link to="/privacy" className="link" target="_blank" /> }} />} error={errors.acceptTerms?.message} {...register('acceptTerms')} />
        <Button type="submit" size="lg" fullWidth loading={isSubmitting}>{isSubmitting ? t('auth.creating') : t('auth.submitRegister')}</Button>
      </form>}
      <p className="mt-6 text-center text-sm text-ink-muted">
        {t('auth.haveAccount')}{' '}
        <Link to={`/login${params.get('redirect') ? `?redirect=${encodeURIComponent(redirect)}` : ''}`} className="link">{t('auth.loginTitle')}</Link>
      </p>
    </AuthShell>
  );
}
