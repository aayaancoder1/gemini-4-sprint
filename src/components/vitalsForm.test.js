import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateBp,
  validateWeight,
  validateGestational,
  validateSymptom,
  validateVitals,
} from './validateVitals.js';
import { renderVitalsFormMarkup } from './VitalsForm.js';

describe('validateBp', () => {
  it('accepts valid systolic/diastolic strings and trims spaces', () => {
    const res = validateBp(' 120 / 80 ');
    assert.equal(res.valid, true);
    assert.equal(res.value, '120/80');
    assert.equal(res.systolic, 120);
    assert.equal(res.diastolic, 80);
  });

  it('rejects empty and malformed blood pressure values', () => {
    assert.equal(validateBp('').valid, false);
    assert.equal(validateBp('120').valid, false);
    assert.equal(validateBp('abc/def').valid, false);
  });

  it('rejects out-of-range readings and systolic <= diastolic', () => {
    assert.equal(validateBp('50/30').valid, false);
    assert.equal(validateBp('270/100').valid, false);
    assert.equal(validateBp('120/20').valid, false);
    assert.equal(validateBp('200/170').valid, false);
    assert.equal(validateBp('100/100').valid, false);
    assert.equal(validateBp('90/110').valid, false);
  });
});

describe('validateWeight', () => {
  it('accepts clinically plausible weights including decimals', () => {
    assert.deepEqual(validateWeight('62.5'), { valid: true, value: 62.5 });
    assert.deepEqual(validateWeight(25), { valid: true, value: 25 });
    assert.deepEqual(validateWeight(250), { valid: true, value: 250 });
  });

  it('rejects missing, non-numeric, and out-of-range weights', () => {
    assert.equal(validateWeight('').valid, false);
    assert.equal(validateWeight(null).valid, false);
    assert.equal(validateWeight('abc').valid, false);
    assert.equal(validateWeight(24.9).valid, false);
    assert.equal(validateWeight(250.1).valid, false);
  });
});

describe('validateGestational', () => {
  it('accepts whole weeks 1 through 45', () => {
    assert.deepEqual(validateGestational('28'), { valid: true, value: 28 });
    assert.deepEqual(validateGestational(1), { valid: true, value: 1 });
    assert.deepEqual(validateGestational(45), { valid: true, value: 45 });
  });

  it('rejects missing, fractional, and out-of-range weeks', () => {
    assert.equal(validateGestational('').valid, false);
    assert.equal(validateGestational('28.5').valid, false);
    assert.equal(validateGestational(0).valid, false);
    assert.equal(validateGestational(46).valid, false);
  });
});

describe('validateSymptom', () => {
  it('accepts non-empty symptom text including explicit "none"', () => {
    assert.deepEqual(validateSymptom('  headache  '), { valid: true, value: 'headache' });
    assert.deepEqual(validateSymptom('none'), { valid: true, value: 'none' });
  });

  it('rejects empty, whitespace-only, and overlong symptom text', () => {
    assert.equal(validateSymptom('').valid, false);
    assert.equal(validateSymptom('   ').valid, false);
    assert.equal(validateSymptom('a'.repeat(501)).valid, false);
  });
});

describe('validateVitals', () => {
  it('returns normalized object when all fields are valid', () => {
    const res = validateVitals({
      bp: '140/90',
      weight: '71.2',
      gestational: '32',
      symptom: 'headache, swelling',
    });
    assert.equal(res.valid, true);
    assert.deepEqual(res.errors, {});
    assert.deepEqual(res.value, {
      bp: '140/90',
      systolic: 140,
      diastolic: 90,
      weight: 71.2,
      gestational: 32,
      symptom: 'headache, swelling',
    });
  });

  it('collects errors for every invalid field at once', () => {
    const res = validateVitals({ bp: '', weight: 10, gestational: 50, symptom: '' });
    assert.equal(res.valid, false);
    assert.equal(res.value, null);
    assert.deepEqual(Object.keys(res.errors).sort(), ['bp', 'gestational', 'symptom', 'weight']);
  });
});

describe('renderVitalsFormMarkup', () => {
  it('renders native required inputs for bp, weight, gestational, and symptom', () => {
    const html = renderVitalsFormMarkup();
    for (const field of ['bp', 'weight', 'gestational', 'symptom']) {
      assert.match(html, new RegExp(`name="${field}".*required`));
    }
  });
});
