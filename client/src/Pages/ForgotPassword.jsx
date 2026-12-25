// client/src/Pages/ForgotPassword.jsx

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { authService } from '@/services/authService';
import { toast } from 'react-hot-toast';
import styles from './Login.module.scss';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await authService.forgotPassword(email);
      setSent(true);
      toast.success('Reset link sent if account exists');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <motion.div
        className={styles.card}
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <div className={styles.brand}>
          <h1 className={styles.title}>Reset Password</h1>
          <p className={styles.subtitle}>No worries! We'll send you a link to get back into your account.</p>
        </div>

        {sent ? (
          <div className={styles.backHome} style={{ marginTop: '32px', textAlign: 'center' }}>
            <p style={{ marginBottom: '16px', color: '#555' }}>Check your email for a link to reset your password. If it doesn't appear within a few minutes, check your spam folder.</p>
            <Link to="/login" className={styles.link}>Back to Login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <div className={styles.field}>
              <label className={styles.label}>Email Address</label>
              <input
                type="email"
                required
                placeholder="name@example.com"
                className={styles.input}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className={styles.submitBtn}
              disabled={loading}
            >
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className={styles.btnSpinner}></span>
                  Sending...
                </span>
              ) : 'Send Reset Link'}
            </button>

            <div className={styles.backHome} style={{ textAlign: 'center' }}>
              <Link to="/login" className={styles.link}>Back to Login</Link>
            </div>
          </form>
        )}
      </motion.div>
    </div>
  );
}
