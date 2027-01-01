// A page small enough to read: elements, innerHTML with attributes and text,
// ids, classes and simple selectors. The interface modules run on it
// unchanged, without a browser.
const VOID = new Set(["img", "input", "br", "hr", "path", "circle", "rect"]);
class Element {
  constructor(tag, page) {
    this.tagName = tag.toUpperCase(); this.page = page; this.children = []; this.attributes = {}; this.dataset = {}; this.style = {}; this.hidden = false; this.disabled = false; this.words = "";
    const classes = this.classes = new Set();
    this.classList = { add: (...xs) => xs.forEach((x) => classes.add(x)), remove: (...xs) => xs.forEach((x) => classes.delete(x)), contains: (x) => classes.has(x), toggle: (x, on = !classes.has(x)) => { if (on) classes.add(x); else classes.delete(x); return on; } };
  }
  set className(value) { this.classes.clear(); String(value).split(/\s+/).filter(Boolean).forEach((x) => this.classes.add(x)); }
  get className() { return [...this.classes].join(" "); }
  get isConnected() { for (let el = this; el; el = el.parentElement) if (el === this.page.body) return true; return false; }
  setAttribute(key, value) {
    this.attributes[key] = String(value); if (key === "id") this.id = String(value); if (key === "class") this.className = value; if (key === "hidden") this.hidden = true; if (key === "disabled") this.disabled = true;
    if (key.startsWith("data-")) this.dataset[key.slice(5).replace(/-(\w)/g, (_, c) => c.toUpperCase())] = String(value);
  }
  getAttribute(key) { return this.attributes[key] ?? null; }
  hasAttribute(key) { return Object.hasOwn(this.attributes, key); }
  append(...nodes) { for (const node of nodes) { node.remove(); node.parentElement = this; this.children.push(node); } }
  remove() { if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((x) => x !== this); this.parentElement = null; }
  contains(other) { for (let el = other; el; el = el.parentElement) if (el === this) return true; return false; }
  set innerHTML(html) {
    this.html = html; this.children = []; this.words = ""; const stack = [this];
    for (const [token] of html.matchAll(/<[^>]+>|[^<]+/g)) {
      if (!token.startsWith("<")) { stack.at(-1).words += token; continue; }
      if (token.startsWith("</")) { if (stack.length > 1) stack.pop(); continue; }
      const tag = /^<([\w-]+)/.exec(token)?.[1]; if (!tag) continue;
      const el = new Element(tag, this.page);
      for (const a of token.slice(tag.length + 1, -1).matchAll(/([\w-]+)(?:="([^"]*)")?/g)) el.setAttribute(a[1], a[2] ?? "");
      stack.at(-1).append(el); if (!VOID.has(tag) && !token.endsWith("/>")) stack.push(el);
    }
  }
  get innerHTML() { return this.html ?? ""; }
  set textContent(value) { this.words = String(value); this.children = []; this.html = undefined; }
  get textContent() { return this.words + this.children.map((c) => c.textContent).join(""); }
  matches(selector) {
    if (selector.includes(",")) return selector.split(",").some((s) => this.matches(s.trim()));
    if (selector.startsWith("#")) return this.id === selector.slice(1);
    if (selector.startsWith(".")) return this.classes.has(selector.slice(1));
    const attr = /^\[([^=\]]+)(?:="([^"]*)")?\]$/.exec(selector); if (attr) return this.hasAttribute(attr[1]) && (attr[2] === undefined || this.attributes[attr[1]] === attr[2]);
    return this.tagName === selector.toUpperCase();
  }
  querySelectorAll(selector) { return this.children.flatMap((c) => [...(c.matches(selector) ? [c] : []), ...c.querySelectorAll(selector)]); }
  querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
  focus() { this.page.activeElement = this; }
  click() { if (!this.disabled) this.onclick?.({ target: this }); }
}
// Swaps in a page for one test and puts the old globals back afterwards.
export function miniPage(t) {
  const page = { createElement: (tag) => new Element(tag, page), getElementById: (id) => page.body.querySelector("#" + id) }; page.body = new Element("body", page); page.activeElement = page.body;
  const had = Object.getOwnPropertyDescriptor(globalThis, "document"); Object.defineProperty(globalThis, "document", { configurable: true, writable: true, value: page });
  t.after(() => { if (had) Object.defineProperty(globalThis, "document", had); else delete globalThis.document; });
  return page;
}
