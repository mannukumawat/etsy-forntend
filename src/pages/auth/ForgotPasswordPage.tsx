import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { Notice } from '@/components/ui/Feedback';
import { TextField } from '@/components/ui/Form';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';
import { ApiError } from '@/services/api';
import { authService } from '@/services/authService';
import { useUi } from '@/store/ui';
import { forgotSchema, type ForgotValues } from '@/utils/validation';
import { AuthShell, usePasswordToggle } from '@/components/auth/AuthShell';

export default function ForgotPasswordPage() {
  const { t } = useTranslation();
  useDocumentTitle(t('auth.forgotTitle'));
  const toast = useUi((s) => s.toast);
  const navigate = useNavigate();
  const pw = usePasswordToggle();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [stepError, setStepError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resendIn, setResendIn] = useState(0);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotValues>({ resolver: zodResolver(forgotSchema), defaultValues: { email: '' } });

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setInterval(() => setResendIn((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [resendIn]);

  const onSubmit = async ({ email }: ForgotValues) => {
    try {
      const result = await authService.requestPasswordReset(email);
      setSentTo(email);
      setResendIn(result.retryAfterSeconds);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : t('toast.error'), 'error');
    }
  };

  const resetPassword = async () => {
    setStepError(null);
    if (!sentTo || !/^\d{6}$/.test(otp)) return setStepError(t('auth.otpInvalid'));
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return setStepError(t('auth.passwordHint'));
    if (password !== confirmPassword) return setStepError(t('validation.passwordMatch'));
    setBusy(true);
    try {
      await authService.confirmPasswordReset(sentTo, otp, password);
      toast(t('auth.resetSuccess'), 'success');
      navigate('/login', { replace: true });
    } catch (error) {
      setStepError(error instanceof ApiError ? error.message : t('toast.error'));
    } finally {
      setBusy(false);
    }
  };

  const resend = async () => {
    if (!sentTo || resendIn > 0) return;
    setBusy(true);
    setStepError(null);
    try {
      const result = await authService.requestPasswordReset(sentTo);
      setResendIn(result.retryAfterSeconds);
      toast(t('auth.otpResent'), 'success');
    } catch (error) {
      setStepError(error instanceof ApiError ? error.message : t('toast.error'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title={t('auth.forgotTitle')} subtitle={t('auth.forgotBody')}>
      {sentTo ? (
        <div className="space-y-4">
          <Notice tone="success" role="status">{t('auth.otpSent', { email: sentTo })}</Notice>
          {stepError && <Notice tone="error" role="alert">{stepError}</Notice>}
          <TextField id="forgot-otp" label={t('auth.otpLabel')} inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))} required />
          <TextField id="forgot-new-password" type={pw.type} label={t('auth.newPassword')} autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} hint={t('auth.passwordHint')} trailing={pw.button} required />
          <TextField id="forgot-confirm-password" type={pw.type} label={t('auth.confirmPassword')} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} required />
          <Button type="button" size="lg" fullWidth loading={busy} onClick={() => void resetPassword()}>{t('auth.submitReset')}</Button>
          <div className="flex items-center justify-between gap-3 text-sm">
            <button type="button" className="link disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50" disabled={busy || resendIn > 0} onClick={() => void resend()}>
              {resendIn > 0 ? t('auth.resendIn', { seconds: resendIn }) : t('auth.resendOtp')}
            </button>
            <button type="button" className="link" onClick={() => { setSentTo(null); setStepError(null); }}>{t('auth.changeEmail')}</button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
          <TextField id="forgot-email" type="email" label={t('auth.email')} autoComplete="email" required error={errors.email?.message} {...register('email')} />
          <Button type="submit" size="lg" fullWidth loading={isSubmitting}>
            {isSubmitting ? t('auth.sending') : t('auth.submitForgot')}
          </Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm">
        <Link to="/login" className="link">
          {t('auth.backToLogin')}
        </Link>
      </p>
    </AuthShell>
  );
}
