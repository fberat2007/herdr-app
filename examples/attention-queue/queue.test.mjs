import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue } from './queue.js';

const pane = (id, parent = null, status = 'blocked') => ({ id, parent, status });
const active = id => pane(id, null, 'working');
const roots = groups => groups.map(group => group.root);
const member = (observe, now) => observe([pane('t1')], now)[0].members[0];

test('an empty snapshot and non-blocked panes produce no queue', () => {
  const observe = createQueue();
  assert.deepEqual(observe([], 0), []);
  assert.deepEqual(observe([active('a'), pane('b', 'a', 'idle'), pane('c', 'b', 'done')], 1), []);
});

test('first observation starts the wait at zero, even with a nonzero clock', () => {
  assert.deepEqual(createQueue()([pane('t1')], 47821), [{
    root: 't1', waitMs: 0, overdue: false,
    members: [{ id: 't1', waitMs: 0, hits: 1, repeat: false }],
  }]);
});

test('polling a continuously blocked pane does not count more entries', () => {
  const observe = createQueue();
  for (const time of [0, 10, 10, 500, 2100]) {
    assert.deepEqual(member(observe, time), {
      id: 't1', waitMs: time, hits: 1, repeat: false,
    });
  }
});

test('re-entering blocked resets only the continuous wait', () => {
  const observe = createQueue();
  member(observe, 0);
  assert.deepEqual(observe([active('t1')], 100), []);
  member(observe, 200);
  assert.deepEqual(member(observe, 250), {
    id: 't1', waitMs: 50, hits: 2, repeat: false,
  });
});

test('third entry exactly 120 seconds after first is a repeat, then expires', () => {
  const observe = createQueue();
  member(observe, 0);
  observe([active('t1')], 1000);
  member(observe, 2000);
  observe([active('t1')], 3000);
  assert.deepEqual(member(observe, 120000), {
    id: 't1', waitMs: 0, hits: 3, repeat: true,
  });
  assert.deepEqual(member(observe, 120001), {
    id: 't1', waitMs: 1, hits: 2, repeat: false,
  });
});

test('a removed pane cannot pass its wait or entry history to a reused ID', () => {
  const observe = createQueue();
  observe([pane('t1'), pane('keep')], 0);
  observe([pane('keep')], 50);
  const groups = observe([pane('t1'), pane('keep')], 100);
  assert.deepEqual(roots(groups), ['keep', 't1']);
  assert.equal(groups[0].waitMs, 100);
  assert.deepEqual(groups[1].members[0], { id: 't1', waitMs: 0, hits: 1, repeat: false });
});

test('siblings and nested descendants share a working root, excluding unblocked members', () => {
  const groups = createQueue()([
    pane('z', 'middle'), pane('middle', 'root', 'idle'), pane('a', 'root'), active('root'),
  ], 0);
  assert.deepEqual(roots(groups), ['root']);
  assert.deepEqual(groups[0].members.map(m => m.id), ['a', 'z']);
});

test('a blocked root and its child both count, oldest member determines group age', () => {
  const observe = createQueue();
  observe([active('a'), pane('z', 'a')], 100);
  const groups = observe([pane('a'), pane('z', 'a')], 400);
  assert.deepEqual(roots(groups), ['a']);
  assert.equal(groups[0].waitMs, 300);
  assert.deepEqual(groups[0].members.map(m => [m.id, m.waitMs]), [['z', 300], ['a', 0]]);
});

test('a missing parent does not merge unrelated visible branches', () => {
  const groups = createQueue()([
    pane('left', 'gone'), pane('right', 'gone'), pane('leaf', 'right'),
  ], 0);
  assert.deepEqual(roots(groups), ['right', 'left']);
});

test('cycle root is the smallest ID in the cycle, ignoring smaller descendants', () => {
  const rows = [pane('a', 'z'), pane('z', 'm'), pane('m', 'x'), pane('x', 'z')];
  for (const input of [rows, [...rows].reverse()]) {
    const groups = createQueue()(input, 0);
    assert.deepEqual(roots(groups), ['m']);
    assert.deepEqual(groups[0].members.map(m => m.id), ['a', 'm', 'x', 'z']);
  }
});

test('a self-parent is a single root and does not duplicate the pane', () => {
  const groups = createQueue()([pane('self', 'self')], 0);
  assert.deepEqual(roots(groups), ['self']);
  assert.equal(groups[0].members.length, 1);
});

test('at five minutes an older singleton outranks a larger recent group', () => {
  const observe = createQueue();
  observe([pane('old')], 0);
  const rows = [pane('old'), pane('new'), pane('child', 'new')];
  const before = observe(rows, 299999);
  assert.deepEqual(roots(before), ['new', 'old']);
  assert.equal(before[1].overdue, false);
  const at = observe(rows, 300000);
  assert.deepEqual(roots(at), ['old', 'new']);
  assert.equal(at[0].overdue, true);
  assert.equal(at[1].overdue, false);
});

test('among overdue groups, longest wait wins even with fewer members', () => {
  const observe = createQueue();
  observe([pane('z')], 0);
  const rows = [pane('z'), pane('a'), pane('b', 'a')];
  observe(rows, 10);
  const groups = observe(rows, 300010);
  assert.ok(groups.every(group => group.overdue));
  assert.deepEqual(roots(groups), ['z', 'a']);
});

test('equal counts are ordered by wait then root ID, independent of input order', () => {
  const observe = createQueue();
  observe([pane('z')], 5);
  const rows = [pane('b'), pane('a'), pane('z')];
  assert.deepEqual(roots(observe(rows, 10)), ['z', 'a', 'b']);
  assert.deepEqual(roots(observe([...rows].reverse(), 20)), ['z', 'a', 'b']);
});

test('reparenting moves an uninterrupted wait without inventing another entry', () => {
  const observe = createQueue();
  observe([active('old'), pane('t1', 'old')], 0);
  const groups = observe([active('new'), pane('t1', 'new')], 125);
  assert.deepEqual(roots(groups), ['new']);
  assert.deepEqual(groups[0].members[0], { id: 't1', waitMs: 125, hits: 1, repeat: false });
});

import { snapshot } from './queue.js';

test('live pane-less error is actionable, closed terminals are excluded', () => {
  const rows = snapshot([
    {address:'t1', state:'live', status:'working'},
    {address:'t2', parent:'t1', state:'live', status:'error'},
    {address:'t3', state:'dead', status:'blocked'}
  ], []);
  assert.equal(rows.length, 2);
  const groups = createQueue()(rows, 0);
  assert.equal(groups[0].root, 't1');
  assert.equal(groups[0].members[0].id, 't2');
});

test('listed status takes precedence and remote addresses stay distinct', () => {
  const rows = snapshot(['t1','dev:t1'].map(address =>
    ({address, state:'live', status:'blocked'})), [{address:'t1', status:'idle'}]);
  assert.deepEqual(roots(createQueue()(rows, 0)), ['dev:t1']);
});

test('a clock correction does not yield a negative wait', () => {
  const observe = createQueue();
  member(observe, 9000);
  assert.equal(member(observe, 5000).waitMs, 0);
});
