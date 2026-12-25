// client/src/Pages/VerifyEmail.jsx

import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { authService } from '@/services/authService';
import styles from './Login.module.scss';

export default function VerifyEmail() {
  const { token } = useParams();
  const [status, setStatus] = useState('verifying'); // verifying | success | error

  useEffect(() => {
    let cancelled = false;
    authService
      .verifyEmail(token)
      .then(() => {
        if (!cancelled) setStatus('success');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.header}>
          <h1>Email Verification</h1>
          {status === 'verifying' && <p>Checking your verification link…</p>}
          {status === 'success' && <p>Your email has been verified. You can now log in.</p>}
          {status === 'error' && (
            <p>
              This verification link is invalid or has expired.{' '}
              <Link to="/login">Back to login</Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
