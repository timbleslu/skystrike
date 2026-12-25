/* A page where every element exists and does nothing, for tests of files that also paint, show or play something.
   Import it before those files. */
const blank = new Proxy(function () {}, {
  get: (_, key) => key === Symbol.toPrimitive ? () => 0
    : key === Symbol.iterator ? Array.prototype.values.bind([])
    : key === 'length' ? 0 : key === 'then' ? undefined : blank,
  set: () => true,
  apply: () => blank,
});
globalThis.document = blank;
