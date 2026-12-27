/* A page where every element exists and does nothing, and where no download ever arrives. For tests of files that
   also paint, show, play or load something. Import it before those files. */
const blank = new Proxy(function () {}, {
  get: (_, key) => key === Symbol.toPrimitive ? () => 0
    : key === Symbol.iterator ? Array.prototype.values.bind([])
    : key === 'length' ? 0 : key === 'then' ? undefined : blank,
  set: () => true,
  apply: () => blank,
});
globalThis.document = blank;
globalThis.Request = globalThis.Path2D = blank;
globalThis.fetch = () => new Promise(() => {});
