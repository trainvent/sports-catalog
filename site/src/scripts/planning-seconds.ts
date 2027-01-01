// These fields belong to the page link only. They are not variant or preset identifiers.
export function bindPlanningSeconds(root: HTMLElement, onChange: () => void) {
  const inputs = [...root.querySelectorAll<HTMLInputElement>('[data-planning-seconds]')];
  const valid = (seconds: number) => Number.isFinite(seconds) && seconds > 0;
  const restore = () => {
    const query = new URLSearchParams(location.search);
    for (const input of inputs) {
      const seconds = Number(query.get(input.name));
      input.value = valid(seconds) ? String(seconds) : input.defaultValue;
      input.removeAttribute('aria-invalid');
    }
  };
  for (const input of inputs) {
    input.addEventListener('input', () => {
      input.setAttribute('aria-invalid', String(input.validity.badInput || (input.value !== '' && !valid(input.valueAsNumber))));
      onChange();
    });
    input.addEventListener('blur', () => {
      if (!valid(input.valueAsNumber)) {
        input.value = input.defaultValue;
        input.removeAttribute('aria-invalid');
      }
    });
  }
  if (inputs.length) {
    restore();
    window.addEventListener('popstate', restore);
  }
  return (query: URLSearchParams) => {
    for (const input of inputs) {
      const seconds = input.valueAsNumber;
      if (!input.closest('[hidden]') && valid(seconds) && seconds !== Number(input.defaultValue)) query.set(input.name, String(seconds));
      else query.delete(input.name);
    }
  };
}
