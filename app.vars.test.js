// Page checks for the variable boxes in app.js. The page runs in Node against a small fake DOM,
// so it needs no dependency: the stubs below cover only the calls app.js makes.
import { test } from 'node:test';
import assert from 'node:assert/strict';

const elements = [];
function makeEl(tag = 'div', props = {}) {
  const listeners = {};
  const node = {
    tagName: tag.toUpperCase(), children: [], dataset: {}, attrs: {}, listeners,
    value: '', textContent: '', hidden: false, checked: false, id: '', className: '',
    append(...kids) { this.children.push(...kids); },
    replaceChildren(...kids) { this.children = [...kids]; },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    dispatch(type, ev = {}) { for (const f of listeners[type] || []) f({ target: this, ...ev }); },
  };
  Object.assign(node, props);
  elements.push(node);
  return node;
}
const radios = { tags: makeEl('input', { checked: true }), markdown: makeEl('input') };

globalThis.document = {
  createElement: (tag) => makeEl(tag),
  querySelector(sel) {
    if (sel === 'input[name=style]:checked') return radios.tags;
    const m = sel.match(/^input\[name=style\]\[value=(\w+)\]$/);
    if (m) return radios[m[1]];
    if (sel.startsWith('#')) return elements.find((e) => e.id === sel.slice(1)) ?? makeEl('div', { id: sel.slice(1) });
    throw new Error(`unexpected selector ${sel}`);
  },
  querySelectorAll(sel) {
    if (sel === 'input[name=style]') return [radios.tags, radios.markdown];
    if (sel === '#form textarea') return elements.filter((e) => e.tagName === 'TEXTAREA' && e.dataset.key);
    throw new Error(`unexpected selector ${sel}`);
  },
};
const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', { value: { getItem: (k) => (storage.has(k) ? storage.get(k) : null), setItem: (k, v) => storage.set(k, String(v)) }, configurable: true });
Object.defineProperty(globalThis, 'history', { value: { replaceState() {} }, configurable: true });
Object.defineProperty(globalThis, 'location', { value: { hash: '', origin: 'http://x', pathname: '/' }, configurable: true });
Object.defineProperty(globalThis, 'navigator', { value: { clipboard: { writeText: async () => {} } }, configurable: true });
globalThis.confirm = () => true;
await import('./app.js');

const el$ = (id) => document.querySelector('#' + id);
// Variable boxes are rebuilt when the variable set changes, so the newest one with that name is the live one.
const boxFor = (name) => elements.findLast((e) => e.id === `v-${name}`);
const loadTemplate = (index) => el$('template').dispatch('change', { target: { value: index } });

test('a variable named like an Object.prototype key starts with an empty box', () => {
  el$('f-task').value = 'Explain {{constructor}} in one line.';
  el$('form').dispatch('input', {});
  assert.equal(boxFor('constructor').value, '');
});

test('loading the same template again clears the variable boxes too', () => {
  loadTemplate('2'); // Reply to an email: uses {{sender}}
  boxFor('sender').value = 'Ravi';
  el$('vars').dispatch('input', { target: boxFor('sender') });
  assert.match(el$('preview').textContent, /from Ravi\./);

  loadTemplate('2');
  assert.equal(boxFor('sender').value, '');
  assert.doesNotMatch(el$('preview').textContent, /Ravi/);
});
