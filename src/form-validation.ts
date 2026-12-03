export function validateForm(form: HTMLFormElement): string {
  const controls = form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement>(
    'input, textarea, select, [data-required-field]'
  );
  const values = new FormData(form);
  for (const control of controls) {
    let message = '';
    const field = control.dataset.fieldLabel ||
      control.labels?.[0]?.firstChild?.textContent?.replace(/\s*\*\s*$/, '');
    const label = field || '입력값';
    const picker = control.dataset.requiredField;
    if (picker && !String(values.get(picker) ?? '').trim()) {
      message = `${label} 항목을 선택해 주세요.`;
    } else if (control.willValidate) {
      const validity = control.validity;
      if (validity.valueMissing || ('required' in control && control.required && !control.value.trim() && !validity.badInput)) {
        message = `${label} 항목을 입력해 주세요.`;
      } else if (validity.typeMismatch && control instanceof HTMLInputElement && control.type==='email') {
        message = '이메일 주소 형식을 확인해 주세요.';
      } else if (validity.tooShort && control instanceof HTMLInputElement) {
        message = `${label} 항목을 ${control.minLength}자 이상 입력해 주세요.`;
      } else if (!validity.valid) {
        message = control.title ? `${label} 형식을 확인해 주세요. ${control.title}` : `${label} 항목의 입력값을 확인해 주세요.`;
      }
    }
    if (message) {
      control.focus();
      return message;
    }
  }
  return '';
}
