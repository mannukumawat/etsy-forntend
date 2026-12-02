import { Navigate } from 'react-router-dom';

/** Reached from the link sent by the "forgot password" flow (?token=...). New capability — the mock
 *  never modelled a confirm step since it had no real password storage to reset. */
export default function ResetPasswordPage() {
  return <Navigate to="/forgot-password" replace />;
}
