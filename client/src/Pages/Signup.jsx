// Signup.jsx — Registration form.
// role defaults to 'student'. Teacher toggle changes to 'teacher'.
// Server only allows student/teacher self-signup.
// Password strength meter gives live visual feedback.

import { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { FiEye, FiEyeOff, FiAlertCircle } from 'react-icons/fi';
import toast from 'react-hot-toast';
import { useAuth } from '@/store/AuthContext';
import { validators, validateForm } from '@/utils/validators';
import styles from './Signup.module.scss';

/* ─── Password strength calculator ───────────────────────── */
function getStrength(password) {
  if (!password) return { score: 0, label: '', cls: '' };

  let score = 0;
  if (password.length >= 8)                          score++;
  if (/[A-Z]/.test(password))                        score++;
  if (/[a-z]/.test(password))                        score++;
  if (/[0-9]/.test(password))                        score++;
  if (/[!@#$%^&*(),.?":{}|<>]/.test(password))       score++;

  if (score <= 1) return { score, label: 'Weak',   cls: 'Weak'   };
  if (score === 2) return { score, label: 'Fair',   cls: 'Fair'   };
  if (score === 3) return { score, label: 'Good',   cls: 'Good'   };
  return            { score, label: 'Strong', cls: 'Strong' };
}

/* ─── Strength bar ────────────────────────────────────────── */
function StrengthBar({ password }) {
  const { score, label, cls } = getStrength(password);
  if (!password) return null;

  return (
    <>
      <div className={styles.strengthBar}>
        {[1, 2, 3, 4].map((seg) => (
          <div
            key={seg}
            className={[
              styles.strengthSegment,
              score >= seg ? styles[`seg${cls}`] : '',
            ].filter(Boolean).join(' ')}
          />
        ))}
      </div>
      {label && (
        <span className={`${styles.strengthLabel} ${styles[`label${cls}`]}`}>
          {label} password
        </span>
      )}
    </>
  );
}

/* ─── Main component ──────────────────────────────────────── */
export default function Signup() {
  const [values, setValues] = useState({
    name:     '',
    email:    '',
    password: '',
    role:     'student',
  });
  const [errors,     setErrors]     = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [showPass,   setShowPass]   = useState(false);

  const { signup } = useAuth();
  const navigate   = useNavigate();

  /* ── Handlers ───────────────────────────────────────────── */
  const handleChange = (e) => {
    const { name, value } = e.target;
    setValues((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: '' }));
  };

  const handleRoleToggle = (e) => {
    setValues((prev) => ({
      ...prev,
      role: e.target.checked ? 'teacher' : 'student',
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const fieldErrors = validateForm(values, {
      name:     validators.name,
      email:    validators.email,
      password: validators.strongPassword,
    });

    if (Object.keys(fieldErrors).length) {
      setErrors(fieldErrors);
      return;
    }

    setSubmitting(true);
    try {
      const data = await signup(values.name, values.email, values.password, values.role);
      toast.success(`Welcome, ${data.user.name}! Your account is ready.`);
      navigate('/', { replace: true });
    } catch (err) {
      const status     = err.response?.status;
      const message    = err.response?.data?.message;
      const serverErrs = err.response?.data?.errors || [];

      if (status === 409) {
        toast.error('Email already in use.');
        setErrors({ email: 'This email is already registered' });
      } else if (status === 400 && serverErrs.length) {
        const fieldMap = {};
        serverErrs.forEach((e) => { fieldMap[e.field] = e.message; });
        setErrors(fieldMap);
        toast.error('Please fix the errors below.');
      } else if (status === 429) {
        toast.error('Too many signup attempts. Please wait.');
      } else {
        toast.error(message || 'Signup failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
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
        {/* Brand */}
        <div className={styles.brand}>
          <Link to="/" className={styles.brandLogo}>
            Pro <span>Riddler</span>
          </Link>
          <h1 className={styles.title}>Create Account</h1>
          <p className={styles.subtitle}>
            Start taking quizzes and tracking your progress
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate>

          {/* Name */}
          <div className={styles.field}>
            <label htmlFor="name" className={styles.label}>Full Name</label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              value={values.name}
              onChange={handleChange}
              className={`${styles.input} ${errors.name ? styles.inputError : ''}`}
              disabled={submitting}
              placeholder="Your full name"
            />
            {errors.name && (
              <span className={styles.errorMsg}>
                <FiAlertCircle /> {errors.name}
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

          {/* Password + strength */}
          <div className={styles.field}>
            <label htmlFor="password" className={styles.label}>Password</label>
            <div className={styles.passwordWrap}>
              <input
                id="password"
                name="password"
                type={showPass ? 'text' : 'password'}
                autoComplete="new-password"
                value={values.password}
                onChange={handleChange}
                className={`${styles.input} ${styles.passwordInput} ${errors.password ? styles.inputError : ''}`}
                disabled={submitting}
                placeholder="Create a strong password"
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

            {/* Strength bar — shown when typing, hidden when error */}
            {!errors.password && values.password && (
              <StrengthBar password={values.password} />
            )}

            {errors.password ? (
              <span className={styles.errorMsg}>
                <FiAlertCircle /> {errors.password}
              </span>
            ) : !values.password && (
              <span className={styles.hint}>
                8+ chars · uppercase · lowercase · number · special character
              </span>
            )}
          </div>

          {/* Role toggle */}
          <div className={styles.roleToggle}>
            <label className={styles.roleToggleInner}>
              <div className={styles.roleToggleText}>
                <span className={styles.roleToggleTitle}>
                  {values.role === 'teacher' ? '👨‍🏫 Registering as Teacher' : '🎓 Registering as Student'}
                </span>
                <span className={styles.roleToggleSub}>
                  {values.role === 'teacher'
                    ? 'Teachers can create and manage quiz questions'
                    : 'Toggle if you are a teacher'}
                </span>
              </div>
              <div className={styles.toggle}>
                <input
                  type="checkbox"
                  checked={values.role === 'teacher'}
                  onChange={handleRoleToggle}
                  disabled={submitting}
                />
                <span className={styles.toggleSlider} />
              </div>
            </label>
          </div>

          {/* Submit */}
          <button
            type="submit"
            className={styles.submitBtn}
            disabled={submitting}
          >
            {submitting ? 'Creating account…' : 'Create Account'}
          </button>
        </form>

        {/* Footer */}
        <p className={styles.footer}>
          Already have an account?{' '}
          <Link to="/login" className={styles.link}>Log in</Link>
        </p>
      </motion.div>

      {/* Back to home */}
      <Link to="/" className={styles.backHome}>
        ← Back to Home
      </Link>
    </div>
  );
}