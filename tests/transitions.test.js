import test from 'node:test';
import assert from 'node:assert/strict';
import { compareVersions, transitionChain } from '../src/model/transitions.js';

// the names in EnergyPlus 25.1's PreProcess/IDFVersionUpdater
const FILES = ['IDFVersionUpdater.exe', 'Transition-V9-6-0-to-V22-1-0.exe', 'Transition-V22-1-0-to-V22-2-0.exe', 'Transition-V22-2-0-to-V23-1-0.exe',
  'Transition-V23-1-0-to-V23-2-0.exe', 'Transition-V23-2-0-to-V24-1-0.exe', 'Transition-V24-1-0-to-V24-2-0.exe', 'Transition-V24-2-0-to-V25-1-0.exe',
  'V23-1-0-Energy+.idd', 'Report Variables 23-1-0 to 23-2-0.csv'];

test('versions compare as numbers', () => {
  assert.ok(compareVersions('9.6', '22.1') < 0);
  assert.ok(compareVersions('23.2', '23.1') > 0);
  assert.equal(compareVersions('25.1', '25.1'), 0);
});

test('the transitions from 23.1 to 25.1, in order', () => {
  assert.deepEqual(transitionChain(FILES, '23.1', '25.1'), ['Transition-V23-1-0-to-V23-2-0.exe', 'Transition-V23-2-0-to-V24-1-0.exe',
    'Transition-V24-1-0-to-V24-2-0.exe', 'Transition-V24-2-0-to-V25-1-0.exe']);
  assert.deepEqual(transitionChain(FILES, '23.1', '23.1'), []);
});

test('no chain: a gap, a version older than the model, or beyond the programs', () => {
  assert.equal(transitionChain(FILES.filter((f) => !f.includes('V24-1-0-to')), '23.1', '25.1'), null);
  assert.equal(transitionChain(FILES, '23.1', '22.2'), null);
  assert.equal(transitionChain(FILES, '23.1', '26.1'), null);
});
