// \client\src\Pages\Login.jsx

import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiEye, FiEyeOff, FiAlertCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '@/store/AuthContext';
import { validators, validateForm } from '@/utils/validators';
import styles from './Login.module.scss';

export default function Login() {
  const [values,     setValues]     = useState({ email: '', password: '' });
  const [errors,     setErrors]     = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showPass,   setShowPass]   = useState(false);

  const { login }  = useAuth();
  const navigate   = useNavigate();
  const location   = useLocation();

  const redirectTo = location.state?.from?.pathname || '/';

  // Safety net: if submitting stays true for >15s, force reset
  useEffect(() => {
    if (!submitting) return;
    const timeout = setTimeout(() => {
      setSubmitting(false);
      toast.error('Request timed out. Please try again.');
    }, 15000);
    return () => clearTimeout(timeout);
  }, [submitting]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return; // prevent double submit

    const fieldErrors = validateForm(values, {
      email:    validators.email,
      password: (v) => validators.required(v, 'Password'),
    });

    if (Object.keys(fieldErrors).length) {
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);

    try {
      const data = await login(values.email, values.password);
      // Success — don't reset submitting because we navigate away
      toast.success(`Welcome back, ${data.user.name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      // Always reset on error
      setSubmitting(false);

      const status  = err?.response?.status;
      const message = err?.response?.data?.message;

      if (status === 423) {
        toast.error(message || 'Account locked. Try again later.');
      } else if (status === 429) {
        toast.error('Too many attempts. Please wait 15 minutes.');
      } else if (status === 401) {
        toast.error('Invalid email or password.');
        setErrors({ password: 'Invalid email or password' });
      } else if (status === 403) {
        toast.error(message || 'Account is deactivated.');
      } else if (!err?.response) {
        toast.error('Cannot reach server. Is the backend running?');
      } else {
        toast.error(message || 'Login failed. Please try again.');
      }
    }
  };

  return (
    <div className={styles.wrapper}>
      <motion.div
        className={styles.card}
        initial={{ opacity: 0, y: 32, scale: 0.97 }}
        animate={{ opacity: 1, y: 0,  scale: 1 }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className={styles.brand}>
          <Link to="/" className={styles.brandLogo}>
            Pro <span>Riddler</span>
          </Link>
          <h1 className={styles.title}>Welcome Back</h1>
          <p className={styles.subtitle}>Log in to continue your quiz journey</p>
        </div>

        <form onSubmit={handleSubmit} noValidate>

          {/* Email */}
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>Email</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={values.email}
              onChange={handleChange}
              className={`${styles.input} ${errors.email ? styles.inputError : ''}`}
              disabled={submitting}
              placeholder="you@example.com"
            />
            {errors.email && (
              <span className={styles.errorMsg}>
                <FiAlertCircle /> {errors.email}
              </span>
            )}
          </div>

          {/* Password */}
          <div className={styles.field}>
            <label htmlFor="password" className={styles.label}>Password</label>
            <div className={styles.passwordWrap}>
              <input
                id="password"
                name="password"
                type={showPass ? 'text' : 'password'}
                autoComplete="current-password"
                value={values.password}
                onChange={handleChange}
                className={`${styles.input} ${styles.passwordInput} ${errors.password ? styles.inputError : ''}`}
                disabled={submitting}
                placeholder="Your password"
              />
              <button
                type="button"
                className={styles.showHideBtn}
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                tabIndex={-1}
              >
                {showPass ? <FiEyeOff /> : <FiEye />}
              </button>
            </div>
            {errors.password && (
              <span className={styles.errorMsg}>
                <FiAlertCircle /> {errors.password}
              </span>
            )}
          </div>

          {/* Submit */}
          <button
            type="submit"
            className={styles.submitBtn}
            disabled={submitting}
          >
            {submitting ? (
              <>
                <span className={styles.btnSpinner} />
                Logging in…
              </>
            ) : (
              'Log In'
            )}
          </button>
        </form>

        <p className={styles.footer}>
          Don't have an account?{' '}
          <Link to="/signup" className={styles.link}>Sign up free</Link>
        </p>

        <p className={styles.footer} style={{ marginTop: '12px' }}>
          Are you from a college?{' '}
          <Link to="/college-login" className={styles.link}>College Login</Link>
        </p>

        <p className={styles.footer} style={{ marginTop: '12px', textAlign: 'center' }}>
          <Link to="/forgot-password" className={styles.link}>Forgot password?</Link>
        </p>
      </motion.div>

      <Link to="/" className={styles.backHome}>
        ← Back to Home
      </Link>
    </div>
  );
}