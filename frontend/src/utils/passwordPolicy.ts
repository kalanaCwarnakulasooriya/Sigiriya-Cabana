export interface PasswordStrengthChecks {
  minLength: boolean;
  hasUpper: boolean;
  hasLower: boolean;
  hasNumber: boolean;
  isValid: boolean;
}

export const checkPasswordStrength = (
  password: string
): PasswordStrengthChecks => {
  const minLength = password.length >= 8;
  const hasUpper = /[A-Z]/.test(password);
  const hasLower = /[a-z]/.test(password);
  const hasNumber = /[0-9]/.test(password);
  return {
    minLength,
    hasUpper,
    hasLower,
    hasNumber,
    isValid: minLength && hasUpper && hasLower && hasNumber,
  };
};

export const getPasswordPolicyError = (password: string): string | null => {
  const checks = checkPasswordStrength(password);
  if (!checks.minLength) {
    return 'Password must be at least 8 characters long.';
  }
  if (!checks.hasUpper) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!checks.hasLower) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!checks.hasNumber) {
    return 'Password must include at least one number.';
  }
  return null;
};
