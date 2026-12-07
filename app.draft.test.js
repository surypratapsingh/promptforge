// Runs the real app.js against a tiny fake DOM (no dependencies) to check draft saving.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeSpec } from './forge.js';

class El {
  constructor(tag = 'div') { Object.assign(this, { tagName: tag.toUpperCase(), children: [], dataset: {}, value: '', textContent: '', hidden: false, checked: false, listeners: {} }); }
  append(...k) { this.children.push(...k); }
  replaceChildren(...k) { this.children = k; }
  setAttribute() {}
  addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); }
  fire(type, target = this) { for (const fn of this.listeners[type] ?? []) fn({ target }); }
}
const byId = new Map();
const radio = new El('input');
radio.value = 'tags';
radio.checked = true;
const textareas = (el) => [...(el.tagName === 'TEXTAREA' ? [el] : []), ...el.children.flatMap((c) => (c instanceof El ? textareas(c) : []))];
const store = new Map();

globalThis.document = {
  createElement: (tag) => new El(tag),
  querySelector: (sel) => {
    if (sel.startsWith('input[name=style]')) return radio;
    if (!byId.has(sel)) byId.set(sel, new El());
    return byId.get(sel);
  },
  querySelectorAll: (sel) => (sel === '#form textarea' ? textareas(document.querySelector('#form')) : sel === 'input[name=style]' ? [radio] : []),
};
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)) };
globalThis.location = { hash: '', pathname: '/', origin: 'http://localhost' };
globalThis.history = { replaceState() {} };
globalThis.confirm = () => true;

test('opening a share link keeps the saved draft until the user edits', async () => {
  store.set('promptforge.draft', JSON.stringify({ spec: { task: 'my own draft task' }, style: 'tags', values: {} }));
  location.hash = '#p=' + encodeSpec({ task: 'a shared task from a link' });
  await import('./app.js');
  const form = document.querySelector('#form');
  const task = textareas(form).find((t) => t.dataset.key === 'task');
  assert.equal(task.value, 'a shared task from a link');
  assert.equal(JSON.parse(store.get('promptforge.draft')).spec.task, 'my own draft task');

  task.value = 'a shared task, now edited';
  form.fire('input', task);
  assert.equal(JSON.parse(store.get('promptforge.draft')).spec.task, 'a shared task, now edited');
});
