// \client\src\Pages\CollegeLogin.jsx

import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiEye, FiEyeOff, FiAlertCircle, FiBook } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '@/store/AuthContext';
import { validators, validateForm } from '@/utils/validators';
import styles from './Login.module.scss'; // Reuse Login styles

export default function CollegeLogin() {
  const [values,     setValues]     = useState({ email: '', password: '', collegeCode: '' });
  const [errors,     setErrors]     = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showPass,   setShowPass]   = useState(false);

  const { collegeLogin } = useAuth();
  const navigate   = useNavigate();
  const location   = useLocation();

  const redirectTo = location.state?.from?.pathname || '/';

  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const fieldErrors = validateForm(values, {
      email:       validators.email,
      password:    (v) => validators.required(v, 'Password'),
      collegeCode: (v) => validators.required(v, 'College Code'),
    });

    if (Object.keys(fieldErrors).length) {
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);

    try {
      const data = await collegeLogin(values.email, values.password, values.collegeCode);
      toast.success(`Welcome back, ${data.user.name}!`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setSubmitting(false);

      const status  = err?.response?.status;
      const message = err?.response?.data?.message;

      if (status === 401) {
        toast.error('Invalid credentials.');
        setErrors({ password: 'Invalid email or password' });
      } else if (status === 403) {
        toast.error(message || 'Access denied.');
      } else if (status === 404) {
        toast.error('College code not found.');
        setErrors({ collegeCode: 'Invalid college code' });
      } else {
        toast.error(message || 'Login failed.');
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
          <h1 className={styles.title}>College Login</h1>
          <p className={styles.subtitle}>
            <FiBook size={14} style={{ marginRight: '6px' }} />
            Log in to your institutional account
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>

          {/* College Code */}
          <div className={styles.field}>
            <label htmlFor="collegeCode" className={styles.label}>College Code</label>
            <input
              id="collegeCode"
              name="collegeCode"
              type="text"
              value={values.collegeCode}
              onChange={handleChange}
              className={`${styles.input} ${errors.collegeCode ? styles.inputError : ''}`}
              disabled={submitting}
              placeholder="e.g., A-1234-56"
            />
            {errors.collegeCode && (
              <span className={styles.errorMsg}>
                <FiAlertCircle /> {errors.collegeCode}
              </span>
            )}
          </div>

          {/* Email */}
          <div className={styles.field}>
            <label htmlFor="email" className={styles.label}>Email</label>
            <input
              id="email"
              name="email"
              type="email"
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
            {submitting ? 'Logging in…' : 'Log In'}
          </button>
        </form>
      </motion.div>

      <Link to="/" className={styles.backHome}>
        ← Back to Home
      </Link>
    </div>
  );
}
