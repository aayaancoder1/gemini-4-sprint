// Zero-dependency vitals input form (Ponytail rung 3: native HTML validation + standard JS).
// shortcut: unit toggles (lb/kg), i18n, and client-side draft persistence deferred until after MVP deploy.

import { VITALS_BOUNDS, validateVitals } from './validateVitals.js';

export function renderVitalsFormMarkup() {
  const { weightKg, gestationalWeek, symptomMaxLength } = VITALS_BOUNDS;
  return `
<form id="vitals-form" class="vitals-form" novalidate>
  <div class="field">
    <label for="vitals-bp">Blood pressure (mmHg, systolic/diastolic)</label>
    <input id="vitals-bp" name="bp" type="text" inputmode="numeric" placeholder="120/80" pattern="^\\s*\\d{2,3}\\s*/\\s*\\d{2,3}\\s*$" required aria-describedby="vitals-bp-error" />
    <span id="vitals-bp-error" class="field-error" role="alert" data-error-for="bp"></span>
  </div>

  <div class="field">
    <label for="vitals-weight">Weight (kg)</label>
    <input id="vitals-weight" name="weight" type="number" step="0.1" min="${weightKg.min}" max="${weightKg.max}" placeholder="62.5" required aria-describedby="vitals-weight-error" />
    <span id="vitals-weight-error" class="field-error" role="alert" data-error-for="weight"></span>
  </div>

  <div class="field">
    <label for="vitals-gestational">Gestational week</label>
    <input id="vitals-gestational" name="gestational" type="number" step="1" min="${gestationalWeek.min}" max="${gestationalWeek.max}" placeholder="28" required aria-describedby="vitals-gestational-error" />
    <span id="vitals-gestational-error" class="field-error" role="alert" data-error-for="gestational"></span>
  </div>

  <div class="field">
    <label for="vitals-symptom">Symptoms (enter "none" if asymptomatic)</label>
    <textarea id="vitals-symptom" name="symptom" rows="3" maxlength="${symptomMaxLength}" placeholder="e.g. headache, blurred vision, or none" required aria-describedby="vitals-symptom-error"></textarea>
    <span id="vitals-symptom-error" class="field-error" role="alert" data-error-for="symptom"></span>
  </div>

  <button type="submit">Assess Vitals</button>
</form>`.trim();
}

export function mountVitalsForm(container, { onSubmit } = {}) {
  if (!container) {
    throw new Error('mountVitalsForm requires a container element.');
  }
  container.innerHTML = renderVitalsFormMarkup();
  const form = container.querySelector('#vitals-form');

  const clearErrors = () => {
    for (const el of form.querySelectorAll('[data-error-for]')) {
      el.textContent = '';
    }
    for (const input of form.querySelectorAll('input, textarea')) {
      input.removeAttribute('aria-invalid');
    }
  };

  const showErrors = (errors) => {
    for (const [field, message] of Object.entries(errors)) {
      const errorEl = form.querySelector(`[data-error-for="${field}"]`);
      const inputEl = form.querySelector(`[name="${field}"]`);
      if (errorEl) errorEl.textContent = message;
      if (inputEl) inputEl.setAttribute('aria-invalid', 'true');
    }
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    clearErrors();

    const data = new FormData(form);
    const result = validateVitals({
      bp: data.get('bp'),
      weight: data.get('weight'),
      gestational: data.get('gestational'),
      symptom: data.get('symptom'),
    });

    if (!result.valid) {
      showErrors(result.errors);
      const firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }

    if (typeof onSubmit === 'function') {
      onSubmit(result.value);
    }
  });

  return form;
}
