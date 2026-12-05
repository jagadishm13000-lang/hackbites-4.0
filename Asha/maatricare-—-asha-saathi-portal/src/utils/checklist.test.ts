import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addCustomChecklistItem,
  buildDefaultVisitChecklist,
  countChecklistCompletion,
  toggleChecklistItem,
} from './checklist';

test('buildDefaultVisitChecklist creates 7 customized steps per visit type', () => {
  const anc = buildDefaultVisitChecklist('Routine ANC', 'Antenatal');
  assert.equal(anc.length, 7);
  assert.ok(anc[1].labelEn.toLowerCase().includes('antenatal'));

  const pp = buildDefaultVisitChecklist('Postpartum Check', 'Postpartum');
  assert.equal(pp.length, 7);
  assert.ok(pp[1].labelEn.toLowerCase().includes('postpartum'));
});

test('toggleChecklistItem and addCustomChecklistItem update completion counts accurately', () => {
  let items = buildDefaultVisitChecklist('Urgent Follow-up', 'Antenatal');
  assert.equal(countChecklistCompletion(items).completed, 0);

  items = toggleChecklistItem(items, 'chk-identity');
  assert.equal(countChecklistCompletion(items).completed, 1);

  items = addCustomChecklistItem(items, 'Verify iron sucrose prescription slip');
  assert.equal(items.length, 8);
  assert.equal(items[7].isCustom, true);

  // Blank input should not add empty custom step
  const unchanged = addCustomChecklistItem(items, '   ');
  assert.equal(unchanged.length, 8);
});
