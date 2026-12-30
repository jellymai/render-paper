/* Flow blocks into fixed-size pages. The same boxes are used on screen and in
   print, so the PDF matches what you see.

   Blocks are placed greedily. A block that overflows its column is split at a
   line (text) or child (lists, code, theorems) boundary; figures and tables
   that do not fit float to the top of the next column, or of the next page
   when marked .wide. */
(function () {
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
  const isHead = e => /^H\d$/.test(e.tagName);
  const FLOWS = "UL,OL,LI,BLOCKQUOTE,PRE,DIV,SECTION";
  const BLOCK = "p,ul,ol,pre,blockquote,div,table,figure,h2,h3,h4,h5";

  /* Positions where a line may start: words, and unbreakable inline boxes. */
  function breaks(p) {
    const out = []; let space = false;
    (function walk(n) {
      for (const c of n.childNodes) {
        if (c.nodeType === 3) {
          for (const m of c.data.matchAll(/\S+/g)) {
            if (m.index > 0 || space) out.push([c, m.index]);
          }
          if (c.data) space = /\s$/.test(c.data);
        } else if (c.nodeType === 1) {
          if (c.matches(".katex, img, .lab, .head, .footnote-ref, .qed, svg")) {
            if (space && !c.matches(".qed")) out.push([c, -1]);
            space = c.matches(".head");
          } else walk(c);
        }
      }
    })(p);
    return out;
  }
  function rectAt([n, o]) {
    if (o < 0) return n.getBoundingClientRect();
    const r = document.createRange(); r.setStart(n, o); r.setEnd(n, o + 1);
    return r.getBoundingClientRect();
  }

  function splitText(p, limit) {
    const lh = parseFloat(getComputedStyle(p).lineHeight), box = p.getBoundingClientRect();
    const b = breaks(p);
    if (!b.length || box.height < 3.5 * lh) return null;
    limit = Math.min(limit, box.bottom - 1.6 * lh);        // leave two lines for the next column
    if (limit - box.top < 1.9 * lh) return null;           // and keep two in this one
    let lo = 0, hi = b.length;                             // first break whose line falls below the limit
    while (lo < hi) { const m = (lo + hi) >> 1; rectAt(b[m]).bottom > limit + .5 ? (hi = m) : (lo = m + 1); }
    if (lo === 0 || lo === b.length) return null;
    const r = document.createRange(), [n, o] = b[lo];
    o < 0 ? r.setStartBefore(n) : r.setStart(n, o);
    r.setEnd(p, p.childNodes.length);
    const rest = p.cloneNode(false);
    rest.append(r.extractContents());
    rest.removeAttribute("id"); rest.querySelectorAll("[id]").forEach(x => p.querySelector("#" + CSS.escape(x.id)) && x.removeAttribute("id"));
    rest.classList.add("cont"); rest.classList.remove("split");
    p.classList.add("split");
    return rest;
  }

  /* Keep what fits above `limit` in `e`; return the remainder, or null. */
  function split(e, limit) {
    if (!e.querySelector(BLOCK)) return e.matches("p,li,blockquote") ? splitText(e, limit) : null;
    if (!e.matches(FLOWS) || e.matches(".eq,.ln") || [...e.childNodes].some(c => c.nodeType === 3 && c.data.trim())) return null;
    const cs = getComputedStyle(e);
    limit -= parseFloat(cs.paddingBottom) + parseFloat(cs.borderBottomWidth);
    const kids = [...e.children], i = kids.findIndex(k => k.getBoundingClientRect().bottom > limit + .5);
    if (i < 0) return null;
    const part = split(kids[i], limit);
    if (!part && (i === 0 || isHead(kids[i - 1]))) return null;
    const rest = e.cloneNode(false);
    rest.removeAttribute("id"); rest.classList.add("cont");
    if (e.tagName === "OL") rest.start = (e.start || 1) + i;
    rest.append(...(part ? [part] : [kids[i]]), ...kids.slice(i + 1));
    return rest;
  }

  function paginate(doc, host, opt) {
    const pages = [];
    let page, col, ci = 0, floats = [], wides = [];
    const seen = new Set();

    const last = c => c.body.lastElementChild;
    const used = c => (last(c) ? last(c).getBoundingClientRect().bottom - c.body.getBoundingClientRect().top : 0);
    const room = c => c.box.clientHeight - c.notes.offsetHeight;
    const over = () => used(col) > room(col) + 1;

    function newPage() {
      const p = el("section", "page"), top = p.appendChild(el("div", "top")), cols = p.appendChild(el("div", "cols"));
      host.append(p);
      page = { p, top, cols: [] };
      if (!pages.length) top.append(doc.title);
      else {
        while (wides.length) {
          const f = wides[0]; top.append(f); fitWide(f);
          if (top.offsetHeight > p.clientHeight * .6 && top.children.length > 1) { f.remove(); break; }
          wides.shift();
        }
      }
      for (let i = 0; i < opt.columns; i++) {
        const box = cols.appendChild(el("div", "col"));
        page.cols.push({ box, body: box.appendChild(el("div", "body")), notes: box.appendChild(el("div", "notes")) });
      }
      const f = p.appendChild(el("div", "folio")); f.textContent = pages.length + 1;
      if (pages.length && opt.running) {
        const h = p.appendChild(el("div", "runhead"));
        for (const t of opt.running) h.appendChild(el("span")).textContent = t;
      }
      pages.push(page); ci = 0; col = page.cols[0];
    }

    function newCol() {
      const pulled = [];
      if (col) while (last(col) && isHead(last(col))) { pulled.unshift(last(col)); last(col).remove(); }
      if (!page || ++ci >= opt.columns) newPage(); else col = page.cols[ci];
      while (floats.length) {
        const f = floats[0], empty = !last(col);
        col.body.append(f); fitWide(f);
        const n = addNotes(f);
        if (over()) { if (empty) shrink(f); else { f.remove(); dropNotes(n); break; } }
        floats.shift();
      }
      col.body.append(...pulled);
    }

    function addNotes(e) {
      const added = [];
      e.querySelectorAll(".footnote-ref").forEach(r => {
        const k = r.dataset.fn;
        if (seen.has(k) || !doc.notes.has(k)) return;
        const d = el("div", "note"); d.id = k;
        d.innerHTML = `<sup>${k.slice(2)}</sup>` + doc.notes.get(k);
        col.notes.append(d); seen.add(k); added.push(d);
      });
      return added;
    }
    const dropNotes = a => a.forEach(d => { seen.delete(d.id); d.remove(); });

    function shrink(e) {
      const h = e.getBoundingClientRect().height, avail = room(col) - (e.getBoundingClientRect().top - col.body.getBoundingClientRect().top);
      if (h > avail && avail > 40) e.style.zoom = avail / h * .98;
    }

    function place(e) {
      for (let guard = 0; e && guard < 500; guard++) {
        col.body.append(e); fitWide(e);
        let n = addNotes(e);
        if (!over()) return;
        const rest = split(e, col.body.getBoundingClientRect().top + room(col));
        dropNotes(n);
        if (rest) { addNotes(e); newCol(); e = rest; continue; }
        e.remove();
        if ([...col.body.children].every(isHead)) {        // taller than a whole column
          col.body.append(e); addNotes(e); shrink(e); return;
        }
        newCol();
      }
    }

    newPage();
    for (const b of doc.blocks) {
      if (b.tagName === "FIGURE") {
        if (b.classList.contains("wide") && opt.columns > 1) { wides.push(b); continue; }
        if (!floats.length) {
          col.body.append(b); fitWide(b);
          const n = addNotes(b);
          if (!over()) continue;
          b.remove(); dropNotes(n);
        }
        floats.push(b);
      } else place(b);
    }
    while (floats.length) newCol();
    while (wides.length) newPage();
    return pages.length;
  }

  /* Scale equations and tables that are wider than the column. */
  function fitWide(e) {
    const list = e.matches(".eq,table") ? [e] : e.querySelectorAll(".eq,table");
    for (const x of list) {
      const t = x.matches(".eq") ? x.querySelector(".katex-html") : x;
      if (!t || x.dataset.fit) continue;
      const box = x.matches(".eq") ? x.querySelector(".m") : x.parentElement;
      let w = t.getBoundingClientRect().width;
      if (x.matches(".eq")) { t.style.display = "inline-block"; w = t.getBoundingClientRect().width; t.style.display = ""; }
      const r = box.clientWidth / w;
      if (r < .995) { t.style.fontSize = Math.max(r * .98, .5) * (x.matches(".eq") ? 1 : .92) + "em"; x.dataset.fit = 1; }
    }
  }
  window.paginate = paginate;
})();
