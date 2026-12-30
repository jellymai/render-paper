/* Markdown -> { meta, title, blocks, notes }.
   markdown-it handles syntax; numbering, citations and cross-references are
   resolved afterwards on the DOM, so forward references just work. */
(function () {
  const { esc } = Bib;
  const THM = { theorem: "Theorem", lemma: "Lemma", proposition: "Proposition", corollary: "Corollary", definition: "Definition", remark: "Remark", example: "Example", proof: "Proof" };
  const XREF = /^(fig|tbl|tab|eq|sec|thm|lem|prop|cor|def|rem|ex|app):/;
  const KEY = "[A-Za-z0-9][\\w]*(?:[-:./+]+\\w+)*";
  let macros = {};

  const tex = (s, displayMode) => katex.renderToString(s, { displayMode, throwOnError: false, macros: { ...macros }, errorColor: "#b00020" });

  const md = markdownit({ html: true, linkify: true, typographer: true }).use(markdownitFootnote);

  /* $inline$ (same rules as Pandoc, so "$5 and $10" stays text) */
  md.inline.ruler.after("escape", "math", (st, silent) => {
    const s = st.src, p = st.pos;
    if (s[p] !== "$" || !s[p + 1] || /[\s$]/.test(s[p + 1])) return false;
    let e = p + 1;
    for (;;) {
      e = s.indexOf("$", e);
      if (e < 0 || e >= st.posMax) return false;
      let b = 0; while (s[e - 1 - b] === "\\") b++;
      if (b % 2 === 0) break;
      e++;
    }
    if (/\s/.test(s[e - 1]) || /\d/.test(s[e + 1] || "")) return false;
    if (!silent) st.push("math_inline", "", 0).content = s.slice(p + 1, e);
    st.pos = e + 1;
    return true;
  });
  md.renderer.rules.math_inline = (t, i) => tex(t[i].content, false);

  /* $$ display $$ {#eq:label} */
  md.block.ruler.before("fence", "math_block", (st, start, end, silent) => {
    const line = n => st.src.slice(st.bMarks[n] + st.tShift[n], st.eMarks[n]);
    if (!line(start).startsWith("$$")) return false;
    let buf = line(start).slice(2), n = start, m;
    const close = /^([\s\S]*?)\$\$\s*(?:\{#([\w:.-]+)\})?\s*$/;
    while (!(m = close.exec(buf))) {
      if (++n >= end) return false;
      buf += "\n" + line(n);
    }
    if (silent) return true;
    const t = st.push("math_block", "", 0);
    t.content = m[1]; t.meta = m[2]; t.map = [start, n + 1]; t.block = true;
    st.line = n + 1;
    return true;
  }, { alt: ["paragraph", "blockquote", "list"] });
  md.renderer.rules.math_block = (t, i) => {
    const next = t[i + 1], tight = next && next.type === "paragraph_open" && next.map[0] === t[i].map[1];
    return `<div class="eq${tight ? " tight" : ""}"${t[i].meta ? ` id="${esc(t[i].meta)}"` : ""}><div class="m">${tex(t[i].content, true)}</div></div>\n`;
  };

  /* ::: theorem {#thm:x} Optional name ... ::: */
  md.block.ruler.before("fence", "container", (st, start, end, silent) => {
    const line = n => st.src.slice(st.bMarks[n] + st.tShift[n], st.eMarks[n]).trim();
    const m = /^:::\s*(\w+)\s*(?:\{#([\w:.-]+)\})?\s*(.*)$/.exec(line(start));
    if (!m || !THM[m[1].toLowerCase()]) return false;
    if (silent) return true;
    let n = start + 1, depth = 1;
    for (; n < end; n++) {
      if (/^:::\s*\w/.test(line(n))) depth++;
      else if (/^:::$/.test(line(n)) && --depth === 0) break;
    }
    const o = st.push("thm_open", "div", 1); o.meta = { kind: m[1].toLowerCase(), id: m[2], name: m[3] };
    const max = st.lineMax; st.lineMax = n;
    st.md.block.tokenize(st, start + 1, n);
    st.lineMax = max;
    st.push("thm_close", "div", -1);
    st.line = Math.min(n + 1, end);
    return true;
  }, { alt: ["paragraph"] });
  md.renderer.rules.thm_open = (t, i) => {
    const { kind, id, name } = t[i].meta;
    return `<div class="thm" data-kind="${kind}"${id ? ` id="${esc(id)}"` : ""} data-name="${esc(name ? md.renderInline(name) : "")}">`;
  };

  /* [@key, p. 3; @other], @key and @fig:label */
  md.inline.ruler.before("link", "cite", (st, silent) => {
    const m = /^\[([^\[\]]*@[^\[\]]+)\](?!\()/.exec(st.src.slice(st.pos, st.posMax));
    if (!m) return false;
    const items = [];
    for (const part of m[1].split(";")) {
      const k = new RegExp(`^\\s*(.*?)\\s*(-?)@(${KEY})\\s*,?\\s*(.*?)\\s*$`).exec(part);
      if (!k || /\w$/.test(k[1] && !k[2] && part[part.indexOf("@") - 1] || "")) return false;
      items.push({ pre: k[1], noAuthor: !!k[2], key: k[3], post: k[4] });
    }
    if (!silent) st.push("cite", "", 0).meta = { items };
    st.pos += m[0].length;
    return true;
  });
  md.inline.ruler.push("at", (st, silent) => {
    if (st.src[st.pos] !== "@" || /[\w.]/.test(st.src[st.pos - 1] || "")) return false;
    const m = new RegExp(`^@(${KEY})`).exec(st.src.slice(st.pos, st.posMax));
    if (!m || !(XREF.test(m[1]) || st.env.bib.has(m[1]))) return false;
    if (!silent) st.push("cite", "", 0).meta = { bare: true, items: [{ key: m[1], pre: "", post: "" }] };
    st.pos += m[0].length;
    return true;
  });
  md.renderer.rules.cite = (t, i) => `<span class="cite" data-c="${esc(JSON.stringify(t[i].meta))}"></span>`;

  md.renderer.rules.image = (t, i, o, env, self) => {
    const cap = self.renderInline(t[i].children, o, env), alt = self.renderInlineAsText(t[i].children, o, env);
    return `<img src="${esc(t[i].attrGet("src"))}" alt="${esc(alt)}" data-cap="${esc(cap)}">`;
  };

  /* One element per line, so long listings can break across columns. */
  function code(src, lang) {
    let h = lang && hljs.getLanguage(lang) ? hljs.highlight(src, { language: lang }).value : esc(src);
    let open = [];
    return "<pre>" + h.replace(/\n$/, "").split("\n").map(l => {
      const pre = open.join("");
      for (const m of l.matchAll(/<span[^>]*>|<\/span>/g)) m[0][1] === "/" ? open.pop() : open.push(m[0]);
      return `<div class="ln">${pre}${l}${"</span>".repeat(open.length)}</div>`;
    }).join("") + "</pre>\n";
  }
  md.renderer.rules.fence = (t, i) => code(t[i].content, t[i].info.trim().split(/\s+/)[0]);
  md.renderer.rules.code_block = (t, i) => code(t[i].content);

  /* Read and strip a trailing {#id .class key=value} from an element. */
  function attrs(el) {
    const n = el.lastChild;
    if (!n || n.nodeType !== 3) return {};
    const m = /\s*\{([^{}]*)\}\s*$/.exec(n.data);
    if (!m || !/^\s*[#.\w]/.test(m[1])) return {};
    n.data = n.data.slice(0, m.index);
    const a = { cls: [] };
    for (const w of m[1].trim().split(/\s+/)) {
      if (w[0] === "#") a.id = w.slice(1);
      else if (w[0] === ".") a.cls.push(w.slice(1));
      else { const [k, v] = w.split("="); a[k] = (v || "").replace(/["'“”]/g, ""); }
    }
    return a;
  }

  function frontMatter(src) {
    const m = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n(?:---|\.\.\.)[ \t]*(?:\r?\n|$)/.exec(src);
    if (!m) return [{}, src];
    return [jsyaml.load(m[1]) || {}, src.slice(m[0].length)];
  }

  const arr = x => (x == null ? [] : Array.isArray(x) ? x : [x]);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };

  function titleBlock(meta, env) {
    const t = el("header", "titleblock");
    if (meta.title) t.append(el("h1", "", md.renderInline(String(meta.title), { bib: env.bib })));
    const authors = arr(meta.authors || meta.author).map(a => (typeof a === "string" ? { name: a } : a));
    const aff = [];
    const names = authors.map(a => {
      const marks = arr(a.affiliation).map(x => { let i = aff.indexOf(x); if (i < 0) i = aff.push(x) - 1; return i + 1; });
      return [a, marks];
    });
    if (names.length) {
      const box = t.appendChild(el("div", "authors"));
      for (const [a, marks] of names) {
        const n = a.url && /^https?:/.test(a.url) ? `<a href="${esc(a.url)}">${esc(a.name)}</a>` : esc(a.name || "");
        box.append(el("span", "", n + (aff.length > 1 && marks.length ? `<sup>${marks.join(",")}</sup>` : "")));
      }
    }
    if (aff.length) t.append(el("div", "affils", aff.map((x, i) => (aff.length > 1 ? `<sup>${i + 1}</sup> ` : "") + esc(x)).join("<br>")));
    const mails = authors.map(a => a.email).filter(Boolean);
    if (mails.length) t.append(el("div", "emails", mails.map(esc).join(", ")));
    if (meta.date) t.append(el("div", "date", esc(meta.date instanceof Date ? meta.date.toLocaleDateString("en", { dateStyle: "long", timeZone: "UTC" }) : meta.date)));
    return { t, names: authors.map(a => a.name || "") };
  }

  function render(src, bibSrc, base) {
    let [meta, body] = frontMatter(src);
    const bib = Bib.parse(bibSrc || ""), env = { bib };
    macros = meta.macros || {};
    const ay = meta.citations === "author-year";
    const root = el("div", "", md.render(body, env));

    /* Plain Markdown with no front matter: a lone leading "# Heading" is the title. */
    const h1s = [...root.querySelectorAll("h1")];
    let shift = 1;
    if (!meta.title && h1s.length === 1 && root.firstElementChild === h1s[0]) {
      meta.title = h1s[0].textContent; h1s[0].remove(); shift = 0;
    }
    const { t: title, names } = titleBlock(meta, env);
    if (meta.abstract) {
      const a = el("section", "abstract", "<h2>Abstract</h2>" + md.render(String(meta.abstract), { bib }));
      a.querySelectorAll("p").forEach((p, i) => i || p.classList.add("noindent"));
      if (meta.keywords) a.append(el("p", "keywords", `<b>Keywords:</b> ${arr(meta.keywords).map(esc).join(", ")}`));
      root.prepend(a);
    }

    /* Footnotes */
    const notes = new Map();
    root.querySelectorAll("section.footnotes li").forEach(li => {
      li.querySelectorAll(".footnote-backref").forEach(b => b.remove());
      notes.set(li.id, li.innerHTML.trim());
    });
    root.querySelectorAll("section.footnotes, hr.footnotes-sep").forEach(e => e.remove());
    root.querySelectorAll(".footnote-ref").forEach(s => {
      const a = s.querySelector("a"); s.dataset.fn = a.getAttribute("href").slice(1);
      a.textContent = s.dataset.fn.slice(2);
    });

    const labels = new Map();
    const count = {};
    const next = k => (count[k] = (count[k] || 0) + 1);

    /* Headings */
    const sec = [0, 0, 0, 0]; let appendix = false;
    root.querySelectorAll("h1,h2,h3,h4,h5,h6").forEach(h => {
      if (h.closest(".abstract")) return;
      const lvl = Math.min(+h.tagName[1] - 1 + (shift - 1), 3), a = attrs(h);
      const n = el("h" + (Math.max(lvl, 0) + 2)); n.append(...h.childNodes); h.replaceWith(n);
      const L = Math.max(lvl, 0), cls = a.cls || [];
      n.id = a.id || n.textContent.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, "-");
      if (cls.includes("appendix") && !appendix) { appendix = true; sec.fill(0); }
      if (meta.numbering === false || cls.includes("unnumbered")) return labels.set(n.id, "“" + n.textContent + "”");
      sec[L]++; sec.fill(0, L + 1);
      const num = [appendix ? String.fromCharCode(64 + sec[0]) : sec[0], ...sec.slice(1, L + 1)].join(".");
      labels.set(n.id, (appendix ? "Appendix " : "Section ") + num);
      n.prepend(el("span", "secnum", num));
    });

    /* Figures: a paragraph holding only an image */
    root.querySelectorAll("p > img:first-child").forEach(img => {
      const p = img.parentNode, a = attrs(p);
      if ([...p.childNodes].some(c => c !== img && (c.nodeType !== 3 || c.data.trim())) || !img.dataset.cap) return;
      const f = el("figure", (a.cls || []).join(" ")), n = next("fig");
      if (a.id) { f.id = a.id; labels.set(a.id, "Figure " + n); }
      if (/^[\d.]+(%|mm|cm|in|px|pt|em)$/.test(a.width || "")) img.style.width = a.width;
      f.append(img, el("figcaption", "", `<b>Figure ${n}.</b> ${img.dataset.cap}`));
      p.replaceWith(f);
    });
    root.querySelectorAll("img").forEach(img => {
      delete img.dataset.cap;
      const s = img.getAttribute("src") || "";
      if (!/^([a-z]+:|\/|#)/i.test(s)) img.src = base + s;
    });

    /* Tables: caption is a paragraph "Table: ..." directly before or after */
    root.querySelectorAll("table").forEach(t => {
      const cap = [t.previousElementSibling, t.nextElementSibling].find(p => p && p.tagName === "P" && /^Table:\s/.test(p.textContent));
      if (!cap) return;
      const a = attrs(cap), n = next("tbl"), f = el("figure", "tbl " + (a.cls || []).join(" "));
      cap.firstChild.data = cap.firstChild.data.replace(/^Table:\s*/, "");
      if (a.id) { f.id = a.id; labels.set(a.id, "Table " + n); }
      f.append(el("figcaption", "", `<b>Table ${n}.</b> ${cap.innerHTML}`));
      cap.remove(); t.replaceWith(f); f.append(t);
    });

    /* Equations are numbered when they carry a label */
    root.querySelectorAll(".eq[id]").forEach(e => {
      const n = next("eq"); labels.set(e.id, `Equation ${n}`);
      e.append(el("span", "", `(${n})`));
    });

    /* Theorem-like blocks */
    root.querySelectorAll(".thm").forEach(d => {
      const k = d.dataset.kind, name = d.dataset.name;
      let p = d.firstElementChild;
      if (!p || p.tagName !== "P") { p = el("p"); d.prepend(p); }
      if (/^(proof|remark|example|definition)$/.test(k)) d.classList.add("plain");
      if (k === "proof") {
        p.prepend(el("span", "head it", (name || "Proof") + "."));
        const last = d.lastElementChild;
        (last.tagName === "P" ? last : d.appendChild(el("p", "noindent"))).append(el("span", "qed", "∎"));
      } else {
        const n = next(k);
        if (d.id) labels.set(d.id, `${THM[k]} ${n}`);
        p.prepend(el("span", "head", `${THM[k]} ${n}${name ? ` (${name})` : ""}.`));
      }
    });

    /* Citations and cross-references, in reading order */
    const cited = new Map(), missing = new Set();
    const cites = [...root.querySelectorAll(".cite")];
    const noteDivs = new Map();
    notes.forEach((h, k) => { const d = el("div", "", h); noteDivs.set(k, d); cites.push(...d.querySelectorAll(".cite")); });
    title.querySelectorAll(".cite").forEach(c => cites.unshift(c));
    const data = c => JSON.parse(c.dataset.c);
    for (const c of cites) for (const it of data(c).items) {
      if (XREF.test(it.key) || labels.has(it.key)) continue;
      if (bib.has(it.key)) { if (!cited.has(it.key)) cited.set(it.key, { n: cited.size + 1, e: bib.get(it.key) }); }
    }
    let order = [...cited.values()];
    if (ay) {
      const sk = r => Bib.short(r.e) + " " + Bib.year(r.e);
      order.sort((a, b) => sk(a).localeCompare(sk(b)));
      const g = {}; order.forEach(r => (g[sk(r)] ||= []).push(r));
      Object.values(g).forEach(rs => rs.length > 1 && rs.forEach((r, i) => (r.s = String.fromCharCode(97 + i))));
    }
    const bad = k => { missing.add(k); return `<span class="missing">${esc(k)}?</span>`; };
    const inl = s => (s ? md.renderInline(s, { bib: new Map() }) : "");
    for (const c of cites) {
      const { items, bare } = data(c);
      const link = (id, t) => `<a href="#${esc(id)}">${t}</a>`;
      if (items.every(i => XREF.test(i.key) || labels.has(i.key))) {
        c.innerHTML = items.map(i => (labels.has(i.key) ? link(i.key, esc(labels.get(i.key)).replace(/ (?=[\w.]+$)/, "\u00a0")) : bad(i.key))).join(", ");
        continue;
      }
      const one = i => {
        const r = cited.get(i.key);
        if (!r) return bad(i.key);
        const id = "ref-" + i.key, y = esc(Bib.year(r.e)) + (r.s || "");
        if (bare) return `${esc(Bib.short(r.e))} ` + (ay ? `(${link(id, y)})` : `[${link(id, r.n)}]`);
        return (i.pre ? inl(i.pre) + " " : "") + link(id, ay ? (i.noAuthor ? "" : esc(Bib.short(r.e)) + ", ") + y : r.n) + (i.post ? ", " + inl(i.post) : "");
      };
      const s = items.map(one).join(ay ? "; " : ", ");
      c.innerHTML = bare ? s : ay ? `(${s})` : `[${s}]`;
    }
    noteDivs.forEach((d, k) => notes.set(k, d.innerHTML));

    if (order.length) {
      const h = el("h2", "", "References"); h.id = "references";
      const ol = el("ol", "refs " + (ay ? "ay" : "num"));
      for (const r of order) {
        const li = el("li", "", (ay ? "" : `<span class="lab">[${r.n}]</span>`) + Bib.format(r.e, ay, r.s));
        li.id = "ref-" + r.e.key; ol.append(li);
      }
      const app = [...root.children].find(e => /^Appendix /.test(labels.get(e.id) || "") && e.tagName === "H2");
      app ? app.before(h, ol) : root.append(h, ol);
    }

    /* First paragraph after a heading is not indented */
    root.querySelectorAll("p").forEach(p => {
      const b = p.previousElementSibling;
      if (!b || /^H\d$/.test(b.tagName) || b.classList.contains("tight") || b.classList.contains("abstract")) p.classList.add("noindent");
    });
    return { meta, title, names, blocks: [...root.children], notes, missing: [...missing] };
  }
  /* Title, authors, date and front matter only, for the list of papers and navigation.
     The body is not rendered, so its images are not loaded. */
  render.info = src => {
    const [meta, body] = frontMatter(src);
    macros = meta.macros || {};
    if (!meta.title) {
      const h = /^\s*# +(.+?)[ \t]*(?:\{[^}\n]*\})?[ \t]*(?:\r?\n|$)/.exec(body);
      if (h) meta.title = h[1];
    }
    const { t, names } = titleBlock(meta, { bib: Bib.parse("") });
    return { meta, title: t.querySelector("h1")?.textContent || "", names, date: t.querySelector(".date")?.textContent || "" };
  };
  window.renderPaper = render;
})();
