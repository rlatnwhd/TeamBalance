export const passwordMin = 8;
export const passwordMax = 64;

export function passwordChecks(password) {
  return [
    { label: `길이 ${passwordMin}~${passwordMax}자`, passed: password.length >= passwordMin && password.length <= passwordMax },
    { label: '영문자 1개 이상', passed: /[A-Za-z]/.test(password) },
    { label: '숫자 1개 이상', passed: /[0-9]/.test(password) },
    { label: '특수문자 1개 이상', passed: /[\x21-\x2F\x3A-\x40\x5B-\x60\x7B-\x7E]/.test(password) }
  ];
}

export class SignupEmailError extends Error {}
