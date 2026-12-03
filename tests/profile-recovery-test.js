'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

function player() {
  const store = new Map(), name = '12345678901234567890';
  let blocked, allow = true, questions = 0;
  const c = vm.createContext({
    removeUnit() {}, logEvent() {}, startGame() {}, smAction() {},
    document: { getElementById() { return {}; }, querySelector() { return null; } },
    confirm() { questions++; return allow; },
    localStorage: {
      get length() { return store.size; }, key: i => [...store.keys()][i] ?? null,
      getItem: key => store.get(key) ?? null,
      setItem(key, value) { if (key === blocked) throw Error('QuotaExceededError'); store.set(key, String(value)); },
      removeItem: key => store.delete(key),
    },
    FileReader: class { readAsText(file) { this.result = file; this.onload(); } },
    window: { addEventListener() {} },
  });
  const run = script => vm.runInContext(script, c, { timeout: 500 });
  for (const file of ['save', 'profile']) run(fs.readFileSync(path.join(__dirname, '../js', file + '.js'), 'utf8'));
  run('profLoad(); profRefresh = () => {}; profCur().name = "' + name + '"; profSave()');
  // This fixture isolates the storage transaction; validation of real saves is covered by save-test.js.
  run("saveCheckText = raw => raw === 'valid' ? null : 'битый слот'");
  const add = (slots = {}) => { c.file = JSON.stringify({ feodProfile: 1, profile: {name}, slots }); run('profImport(file)'); };
  return { run, store, add, denyWrites(key) { blocked = key; }, cancel() { allow = false; }, questions: () => questions };
}

test('importing the same long name repeatedly terminates and preserves every profile', () => {
  const p = player(); p.add(); p.add(); p.add();
  const names = JSON.parse(p.run('JSON.stringify(Object.values(Prof.list).map(p => p.name))'));
  assert.equal(new Set(names).size, 4);
  assert.ok(names.every(name => name.length <= 20));
});

test('failed imports leave existing profiles and slots intact, including after reload', () => {
  for (const key of ['feod.save.p2_2','feod.profiles', null]) {
    const p = player(), before = [...p.store]; p.denyWrites(key);
    p.add({1:{data:'valid'},2:{data:key ? 'valid' : 'invalid'}});
    assert.deepEqual([...p.store], before);
    assert.equal(p.run('Object.keys(Prof.list).length'), 1);
    assert.equal(p.run('profLoad(); Prof.cur'), 'p1');
  }
});

test('the delete action clears only the selected slot and its recovery copies after confirmation', () => {
  const p = player(), stem = 'feod.save.p1_1';
  for (const suffix of ['', '.meta', '.bak', '.bak.meta', '.pre', '.pre.meta', '.broken', '.broken.meta']) p.store.set(stem + suffix, 'previous');
  p.store.set('feod.save.p1_2', 'other');
  p.run('profAction("del","p1_1")');
  assert.equal([...p.store.keys()].filter(k => k.startsWith(stem)).length, 0);
  assert.equal(p.store.get('feod.save.p1_2'), 'other');
  p.cancel(); p.run('profAction("del","p1_2")');
  assert.equal(p.store.get('feod.save.p1_2'), 'other');
});

test('import keeps an orphaned recovery slot and its contents available', () => {
  const p = player(); p.store.set('feod.save.p2_3.pre', 'rescue');
  p.add({1:{data:'valid'}});
  assert.equal(p.run('Prof.cur'), 'p3');
  assert.equal(p.store.get('feod.save.p2_3.pre'), 'rescue');
  assert.equal(p.store.get('feod.save.p3_1'), 'valid');
});

test('saving still succeeds when only the slot label exceeds quota', () => {
  const p = player();
  p.run('globalThis.Game = {time: 12, units: [{}]}; serializeGame = () => ({time: Game.time, units: Game.units});');
  p.store.set('feod.save.manual.meta', JSON.stringify({time: 2}));
  p.denyWrites('feod.save.manual.meta');
  assert.equal(p.run('saveGame("manual")'), true);
  assert.equal(p.run('saveAvailableMeta("manual").time'), 12);
});
