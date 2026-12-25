// validators.js — Lightweight client-side form validators.
// Server still validates everything via Joi — this is for UX only.

export const validators = {
  email: (value) => {
    if (!value) return 'Email is required';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Invalid email format';
    return '';
  },

  password: (value, { minLength = 8 } = {}) => {
    if (!value) return 'Password is required';
    if (value.length < minLength) return `Password must be at least ${minLength} characters`;
    return '';
  },

  // Server requires: 1 uppercase, 1 lowercase, 1 number, 1 special char
  strongPassword: (value) => {
    if (!value) return 'Password is required';
    if (value.length < 8) return 'Password must be at least 8 characters';
    if (!/[A-Z]/.test(value)) return 'Must contain an uppercase letter';
    if (!/[a-z]/.test(value)) return 'Must contain a lowercase letter';
    if (!/[0-9]/.test(value)) return 'Must contain a number';
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(value)) return 'Must contain a special character';
    return '';
  },

  name: (value) => {
    if (!value) return 'Name is required';
    if (value.trim().length < 2) return 'Name must be at least 2 characters';
    if (value.trim().length > 80) return 'Name must be less than 80 characters';
    return '';
  },

  required: (value, label = 'Field') => {
    if (!value || (typeof value === 'string' && !value.trim())) return `${label} is required`;
    return '';
  },
};

// Run multiple validators on a form object — returns { fieldName: errorMessage }
export function validateForm(values, rules) {
  const errors = {};
  Object.keys(rules).forEach((field) => {
    const validator = rules[field];
    const error = validator(values[field]);
    if (error) errors[field] = error;
  });
  return errors;
}