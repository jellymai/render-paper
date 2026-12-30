/* BibTeX parsing and reference formatting. */
(function () {
  const ACC = { "'": "\u0301", "`": "\u0300", "^": "\u0302", '"': "\u0308", "~": "\u0303", "=": "\u0304", ".": "\u0307", c: "\u0327", v: "\u030c", u: "\u0306", H: "\u030b", k: "\u0328", r: "\u030a" };
  const SYM = { ss: "ß", o: "ø", O: "Ø", l: "ł", L: "Ł", ae: "æ", AE: "Æ", oe: "œ", OE: "Œ", aa: "å", AA: "Å", i: "ı" };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function detex(s) {
    return s
      .replace(/\\(['`^"~=.])\s*\{?\\?([A-Za-z])\}?/g, (_, a, l) => (l + ACC[a]).normalize("NFC"))
      .replace(/\\([cvuHkr])(?:\s+|\s*\{)([A-Za-z])\}?/g, (_, a, l) => (l + ACC[a]).normalize("NFC"))
      .replace(/\\(ss|ae|AE|oe|OE|aa|AA|o|O|l|L|i)(?![A-Za-z])\s?/g, (_, k) => SYM[k])
      .replace(/\\([&%$#_])/g, "$1")
      .replace(/\\(?:emph|textit|textbf|texttt|url)\b/g, "")
      .replace(/---/g, "—").replace(/--/g, "–").replace(/``/g, "“").replace(/''/g, "”")
      .replace(/~/g, "\u00a0").replace(/[{}]/g, "").replace(/\s+/g, " ").trim();
  }

  function parse(src) {
    const out = new Map(), strings = {};
    "jan feb mar apr may jun jul aug sep oct nov dec".split(" ").forEach(m => (strings[m] = m[0].toUpperCase() + m.slice(1)));
    let i = 0;
    const ws = () => { while (/\s/.test(src[i] || "")) i++; };
    function value() {
      let v = "";
      for (;;) {
        ws();
        if (src[i] === "{" || src[i] === '"') {
          const q = src[i] === '"'; let d = 0; const s = ++i;
          for (; i < src.length; i++) {
            if (src[i] === "\\") { i++; continue; }
            if (q && src[i] === '"' && d === 0) break;
            if (src[i] === "{") d++;
            else if (src[i] === "}") { if (!q && d === 0) break; d--; }
          }
          v += src.slice(s, i++);
        } else {
          const m = /^[^\s,#}]+/.exec(src.slice(i));
          if (!m) return v;
          i += m[0].length; v += strings[m[0].toLowerCase()] ?? m[0];
        }
        ws();
        if (src[i] !== "#") return v;
        i++;
      }
    }
    while ((i = src.indexOf("@", i)) >= 0) {
      const m = /^@(\w+)\s*[{(]\s*/.exec(src.slice(i));
      if (!m) { i++; continue; }
      const type = m[1].toLowerCase(); i += m[0].length;
      if (type === "comment" || type === "preamble") continue;
      let key = null;
      if (type !== "string") {
        const k = /^[^,\s}]+/.exec(src.slice(i));
        if (!k) continue;
        key = k[0]; i += key.length;
      }
      const f = {};
      for (;;) {
        while (/[\s,]/.test(src[i] || "")) i++;
        const n = /^([\w-]+)\s*=/.exec(src.slice(i));
        if (!n) break;
        i += n[0].length; f[n[1].toLowerCase()] = value();
      }
      if (type === "string") Object.entries(f).forEach(([k, v]) => (strings[k] = v));
      else out.set(key, { key, type, f });
    }
    return out;
  }

  /* Split on " and " outside braces; braced names are organisations. */
  function names(s) {
    if (!s) return [];
    const parts = []; let d = 0, cur = "";
    for (const tok of s.split(/(\s+and\s+|[{}])/)) {
      if (tok === "{") d++; if (tok === "}") d--;
      if (d === 0 && /^\s+and\s+$/.test(tok)) { parts.push(cur); cur = ""; } else cur += tok;
    }
    parts.push(cur);
    return parts.map(p => {
      p = p.trim();
      if (p === "others") return { others: true };
      if (/^\{[^{}]*\}$/.test(p)) return { last: detex(p), first: "" };
      const c = detex(p).split(/\s*,\s*/);
      if (c.length > 1) return { last: c[0], first: c[c.length - 1] };
      const w = c[0].split(" ");
      let k = w.findIndex((x, j) => j > 0 && j < w.length - 1 && /^[a-z]/.test(x));
      if (k < 0) k = w.length - 1;
      return { last: w.slice(k).join(" "), first: w.slice(0, k).join(" ") };
    });
  }
  const initials = f => f.split(/\s+/).filter(Boolean).map(w => w.split("-").map(x => x[0] + ".").join("-")).join(" ");
  function list(ns, invert) {
    const a = ns.filter(n => !n.others).map(n => !n.first ? n.last : invert ? `${n.last}, ${initials(n.first)}` : `${initials(n.first)} ${n.last}`);
    if (ns.some(n => n.others)) return a.join(", ") + ", et al.";
    if (a.length < 2) return a.join("");
    return a.slice(0, -1).join(", ") + (a.length > 2 ? ", and " : " and ") + a[a.length - 1];
  }
  const people = e => { const a = names(e.f.author); return a.length ? a : names(e.f.editor); };
  function short(e) {
    const n = people(e);
    if (!n.length) return detex(e.f.title || e.key);
    if (n.length === 2 && !n[1].others) return `${n[0].last} and ${n[1].last}`;
    return n[0].last + (n.length > 1 ? " et al." : "");
  }
  const year = e => detex(e.f.year || (e.f.date || "").slice(0, 4) || "n.d.");

  function format(e, ay, suffix) {
    const f = {}; for (const k in e.f) f[k] = esc(detex(e.f[k]));
    const dot = s => (/[.?!]$/.test(s) ? s : s + ".");
    const who = esc(list(people(e), ay)), yr = esc(year(e)) + (suffix || "");
    const book = /^(book|phdthesis|mastersthesis|manual|proceedings)$/.test(e.type);
    const out = [];
    if (who) out.push(ay ? `${dot(who)} (${yr}).` : dot(who)); else if (ay) out.push(`(${yr}).`);
    if (f.title) out.push(book ? `<i>${dot(f.title)}</i>` : dot(f.title));
    const v = [];
    const venue = f.journal || f.journaltitle || f.booktitle;
    if (venue) {
      let s = (f.booktitle && !f.journal ? "In " : "") + `<i>${venue}</i>`;
      if (f.volume) s += ` ${f.volume}`;
      if (f.number) s += `(${f.number})`;
      v.push(s);
    }
    if (e.type === "phdthesis") v.push("PhD thesis");
    if (e.type === "mastersthesis") v.push("Master’s thesis");
    for (const k of ["edition", "publisher", "school", "institution", "howpublished"]) if (f[k]) v.push(k === "edition" ? f[k] + " edition" : f[k].replace(/^(https?:\S+)$/, '<a href="$1">$1</a>'));
    if (f.pages) v.push((/[–,]/.test(f.pages) || /\d-\d/.test(f.pages) ? "pp. " : "p. ") + f.pages.replace(/(\d)-(\d)/g, "$1–$2"));
    if (f.eprint && !venue) v.push(`arXiv:<a href="https://arxiv.org/abs/${f.eprint}">${f.eprint}</a>`);
    if (!ay) v.push(yr);
    if (v.length) out.push(dot(v.join(", ")));
    if (f.note) out.push(dot(f.note));
    const doi = f.doi && f.doi.replace(/^https?:\/\/(dx\.)?doi\.org\//, "");
    if (doi) out.push(`<a href="https://doi.org/${doi}">doi:${doi}</a>`);
    else if (/^https?:/.test(f.url || "")) out.push(`<a href="${f.url}">${f.url}</a>`);
    return out.join(" ");
  }
  window.Bib = { parse, format, short, year, esc };
})();
