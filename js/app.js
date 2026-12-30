/* Loading, view switching and the editor. */
(async function () {
  const $ = id => document.getElementById(id);
  const view = $("view"), SIZES = { a4: ["210mm", "297mm"], letter: ["8.5in", "11in"] };
  const params = new URLSearchParams(location.search);
  /* The editor is an authoring aid: it exists only in a local preview, never on the published site. */
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  if (!local) { $("b-edit").remove(); $("editor").remove(); }
  let src = "", bib = "", base = "", tab = "md", dirty = false, run = 0;
  let mode = params.get("view") === "paper" ? "paper" : "web";
  const pager = document.createElement("nav");
  pager.id = "pager"; pager.hidden = true; pager.setAttribute("aria-label", "More papers");

  /* Notes beside the text or at the end: the reader's choice wins, then `notes:` in the front matter. */
  let notesPref = null, notesDefault = "side";
  try { notesPref = localStorage.getItem("notes"); } catch {}
  const wantSide = () => (notesPref || notesDefault) !== "bottom";

  const get = async (url, optional) => {
    const r = await fetch(url, { cache: "no-cache" });
    if (r.ok) return r.text();
    if (optional) return "";
    throw new Error(`Could not load ${url} (${r.status}).`);
  };
  function fail(e) {
    view.innerHTML = '<div class="index"><h1>This paper didn’t load</h1><p class="error"></p></div>';
    view.querySelector("p").textContent = e.message + (location.protocol === "file:"
      ? "\n\nBrowsers block file loading when index.html is opened directly. Run “python3 -m http.server” in this folder and open http://localhost:8000."
      : "\n\nCheck that the folder is listed in papers/papers.json and contains paper.md. On GitHub Pages, also check that the empty .nojekyll file is in the repository root.");
  }

  async function draw() {
    const id = ++run;
    let doc;
    try { doc = renderPaper(src, bib, base); }
    catch (e) { $("status").textContent = "Front matter error: " + e.message.split("\n")[0]; return; }
    const { meta } = doc;
    document.title = doc.title.querySelector("h1")?.textContent || "Paper";
    $("name").innerHTML = doc.title.querySelector("h1")?.innerHTML || "";
    $("name").title = document.title;
    document.documentElement.lang = meta.lang || "en";
    notesDefault = meta.notes === "bottom" ? "bottom" : "side";
    const [pw, ph] = SIZES[String(meta.paper || "a4").toLowerCase()] || SIZES.a4;
    const columns = +meta.columns === 1 ? 1 : 2;
    const out = document.createElement("div");
    out.className = "doc " + (mode === "web" ? "web" : "pages") + (columns === 1 ? " onecol" : "");
    out.style.setProperty("--pw", pw); out.style.setProperty("--ph", ph);
    if (meta.fontsize && mode !== "web") {
      const s = parseFloat(meta.fontsize);
      if (s >= 7 && s <= 14) { out.style.setProperty("--body-size", s + "pt"); out.style.setProperty("--leading", s * 1.24 + "pt"); }
    }
    $("page-size").textContent = mode === "web" ? "@page{margin:18mm}" : `@page{size:${pw} ${ph};margin:0}`;

    /* Lay out off screen, then swap, so editing does not flicker. */
    out.style.cssText += "position:absolute;visibility:hidden;left:0;top:0;width:" + (mode === "web" ? view.clientWidth + "px" : pw);
    view.append(out);
    out.append(doc.title, ...doc.blocks);
    await Promise.all([...out.querySelectorAll("img")].map(i => i.decode().catch(() => {})));
    await Promise.all(["400 10pt", "italic 400 10pt", "600 10pt", "italic 600 10pt"].map(f => document.fonts.load(f + ' "Libertinus Serif"')));
    await document.fonts.ready;
    if (id !== run) return out.remove();

    let note = "";
    if (mode === "web") {
      if (doc.notes.size) {
        const n = document.createElement("div"); n.className = "notes";
        doc.notes.forEach((h, k) => {
          const d = document.createElement("div"); d.className = "note"; d.id = k;
          d.innerHTML = `<sup><a href="#fnref${k.slice(2)}" title="Back to the text">${k.slice(2)}</a></sup>` + h; n.append(d);
        });
        out.append(n);
      }
    } else {
      out.replaceChildren();
      const a = doc.names, short = a.length > 2 ? a[0] + " et al." : a.join(" and ");
      const n = paginate(doc, out, { columns, running: [short, meta.running || document.title] });
      note = `${n} page${n > 1 ? "s" : ""}`;
    }
    out.querySelectorAll("figcaption").forEach(c => {
      const r = document.createRange(); r.selectNodeContents(c);
      c.classList.toggle("short", r.getBoundingClientRect().height < parseFloat(getComputedStyle(c).lineHeight) * 1.6);
    });
    const y = scrollY;
    [...view.children].forEach(c => c !== out && c.remove());
    out.style.position = out.style.visibility = out.style.width = out.style.left = out.style.top = "";
    mode === "web" ? out.append(pager) : view.append(pager);
    contents(out);
    fit(); scrollTo(0, y);
    $("status").textContent = [note, doc.missing.length && "Unresolved: " + doc.missing.join(", ")].filter(Boolean).join(" · ");
  }

  /* Contents: the paper's sections and subsections, rebuilt on every draw. On a wide
     screen they sit in a column on the left, open unless the reader closed it; on a
     narrow one they slide in over the text when asked for. */
  const wide = matchMedia("(min-width: 1100px)");
  let tocPref = null, tocOver = false, spy = [];
  try { tocPref = localStorage.getItem("toc"); } catch {}
  function contents(out) {
    const ol = $("toc").querySelector("ol"), seen = new Set();
    ol.replaceChildren(); spy = [];
    out.querySelectorAll("h2[id], h3[id]").forEach(h => {
      if (seen.has(h.id)) return;
      seen.add(h.id);
      const num = h.querySelector(".secnum")?.textContent || "";
      const li = document.createElement("li"), a = document.createElement("a");
      li.className = h.tagName === "H3" ? "sub" : "";
      a.href = "#" + encodeURIComponent(h.id);
      const n = document.createElement("span"); n.className = "n"; n.textContent = num;
      a.append(n, h.textContent.slice(num.length).trim());
      li.append(a); ol.append(li); spy.push([h, a]);
    });
    $("b-toc").hidden = seen.size < 2;
    showToc();
  }
  function showToc() {
    const panel = $("toc"), editing = $("editor") && !$("editor").hidden;
    const open = !$("b-toc").hidden && !editing && (wide.matches ? tocPref !== "closed" : tocOver);
    panel.style.setProperty("--bar", $("bar").offsetHeight + "px");
    const changed = panel.hidden === open;
    panel.hidden = !open;
    panel.classList.toggle("over", !wide.matches);
    $("b-toc").setAttribute("aria-pressed", open);
    if (open) track();
    return changed;
  }
  function toggleToc() {
    if (wide.matches) {
      tocPref = $("toc").hidden ? "open" : "closed";
      try { localStorage.setItem("toc", tocPref); } catch {}
    } else tocOver = $("toc").hidden;
    if (showToc()) fit();
    if (tocOver && !wide.matches) $("toc").querySelector("a")?.focus();
  }
  function closeOver() { if (tocOver) { tocOver = false; showToc(); } }
  /* Mark the section being read: the last heading above the top fifth of the window. */
  let ticking = false;
  function track() {
    if (ticking || $("toc").hidden) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      let cur = spy[0];
      for (const it of spy) if (it[0].getBoundingClientRect().top < innerHeight * 0.2 + 44) cur = it;
      for (const [, a] of spy) a === cur?.[1] ? a.setAttribute("aria-current", "location") : a.removeAttribute("aria-current");
      const panel = $("toc"), a = cur?.[1];
      if (a && (a.offsetTop < panel.scrollTop || a.offsetTop + a.offsetHeight > panel.scrollTop + panel.clientHeight))
        panel.scrollTop = a.offsetTop - panel.clientHeight / 3;
    });
  }

  /* Web view: set each note in the right margin beside its reference. When there
     is no room for a margin, notes stay in a list at the end. */
  function sideNotes() {
    const w = view.querySelector(".web"), notes = w ? [...w.querySelectorAll(".notes > .note")] : [];
    const room = notes.length > 0 && view.clientWidth >= 960;
    $("b-notes").hidden = !room;
    $("b-notes").setAttribute("aria-pressed", wantSide());
    if (!notes.length) return;
    w.style.minHeight = "";
    w.classList.toggle("side", room && wantSide());
    notes.forEach(n => (n.style.top = ""));
    if (!w.classList.contains("side")) return;
    const top = w.getBoundingClientRect().top;
    let y = 0;
    for (const n of notes) {
      const ref = w.querySelector(`.footnote-ref[data-fn="${CSS.escape(n.id)}"]`);
      if (ref) y = Math.max(y, ref.getBoundingClientRect().top - top - 4);
      n.style.top = y + "px";
      y += n.offsetHeight + 14;                            // never overlap the previous note
    }
    if (y + 40 > w.offsetHeight) w.style.minHeight = y + 40 + "px";
  }

  function fit() {
    sideNotes();
    const p = view.querySelector(".pages"), pg = p && p.querySelector(".page");
    if (!pg) return;
    p.style.zoom = 1;
    const z = Math.min((view.clientWidth - 24) / pg.offsetWidth, 1.25);
    p.style.zoom = z;
  }

  function press(on, off) { $(on).setAttribute("aria-pressed", "true"); $(off).setAttribute("aria-pressed", "false"); }
  function setMode(m) { mode = m; m === "web" ? press("v-web", "v-paper") : press("v-paper", "v-web"); return draw(); }
  const jump = () => { if (location.hash) document.getElementById(decodeURIComponent(location.hash.slice(1)))?.scrollIntoView({ block: "center" }); };

  function wire() {
    let timer;
    const show = () => { $("src").value = tab === "md" ? src : bib; $("src").scrollTop = 0; };
    $("v-paper").onclick = () => setMode("paper");
    $("v-web").onclick = () => setMode("web");
    $("b-notes").onclick = () => {
      notesPref = wantSide() ? "bottom" : "side";
      try { localStorage.setItem("notes", notesPref); } catch {}
      fit();
    };
    $("b-print").onclick = async () => {   // the PDF is always the paginated layout
      const was = mode;
      if (was === "web") { await setMode("paper"); addEventListener("afterprint", () => setMode("web"), { once: true }); }
      print();
    };
    $("b-toc").onclick = toggleToc;
    $("toc").onclick = e => {
      const a = e.target.closest("a"); if (!a) return;
      closeOver();
      if (a.getAttribute("href") === location.hash) jump();
    };
    addEventListener("keydown", e => { if (e.key === "Escape" && tocOver) { closeOver(); $("b-toc").focus(); } });
    addEventListener("click", e => { if (tocOver && !e.target.closest("#toc, #b-toc")) closeOver(); });
    wide.addEventListener("change", () => { tocOver = false; showToc(); fit(); });
    addEventListener("scroll", track, { passive: true });
    addEventListener("resize", fit);
    addEventListener("hashchange", jump);
    if (!local) return;
    $("b-edit").hidden = false;
    $("b-edit").onclick = () => {
      const open = $("editor").hidden;
      $("editor").hidden = !open; $("b-edit").setAttribute("aria-pressed", open);
      if (open) show();
      showToc(); fit();
    };
    $("t-md").onclick = () => { tab = "md"; press("t-md", "t-bib"); show(); };
    $("t-bib").onclick = () => { tab = "bib"; press("t-bib", "t-md"); show(); };
    $("src").oninput = e => {
      tab === "md" ? (src = e.target.value) : (bib = e.target.value);
      dirty = true; clearTimeout(timer); timer = setTimeout(() => draw().catch(fail), 350);
    };
    $("b-dl").onclick = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([tab === "md" ? src : bib], { type: "text/plain" }));
      a.download = tab === "md" ? "paper.md" : "refs.bib"; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); dirty = false;
    };
    addEventListener("beforeunload", e => { if (dirty) e.preventDefault(); });
  }

  /* ---------- Subjects and navigation ---------- */
  const OTHER = "Other";
  const subjectOf = p => p.subject || OTHER;
  const keyOf = name => name.toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-+|-+$/g, "") || name;
  const subjectHref = name => "?subject=" + encodeURIComponent(keyOf(name));
  const make = (tag, text, attrs = {}) => { const e = document.createElement(tag); if (text) e.textContent = text; Object.assign(e, attrs); return e; };

  /* Title, byline and subject of every listed paper, read from the front matter only.
     A paper that fails to load still appears, under its folder name. */
  const catalog = slugs => Promise.all(slugs.map(async slug => {
    try {
      const i = renderPaper.info(await get(`papers/${slug}/paper.md`));
      const subject = i.meta.subject == null ? "" : String(i.meta.subject).trim();
      return { slug, subject, title: i.title || slug, byline: [i.names.join(", "), i.date].filter(Boolean).join(" · ") };
    } catch { return { slug, subject: "", title: slug, byline: "" }; }
  }));

  /* Subjects in the order they first appear in papers.json; papers without one go last, under Other. */
  function groups(list) {
    const m = new Map();
    for (const p of list) { const k = subjectOf(p); if (!m.has(k)) m.set(k, []); m.get(k).push(p); }
    if (m.has(OTHER)) { const o = m.get(OTHER); m.delete(OTHER); m.set(OTHER, o); }
    return m;
  }

  function crumbs(items) {
    const nav = $("crumbs");
    nav.replaceChildren();
    for (const [text, href] of items) { const sep = make("span", "›", { className: "sep" }); sep.setAttribute("aria-hidden", "true"); nav.append(make("a", text, { href }), sep); }
    nav.hidden = !items.length;
  }

  function showIndex(list, wanted) {
    document.querySelectorAll("#bar button").forEach(b => (b.hidden = true));
    const g = groups(list), tagged = list.some(p => p.subject);
    const ul = items => { const u = make("ul"); for (const p of items) { const li = make("li"); li.append(make("a", p.title, { href: "?p=" + encodeURIComponent(p.slug) }), make("small", p.byline)); u.append(li); } return u; };
    const box = make("div", "", { className: "index" });
    if (wanted) {
      const name = [...g.keys()].find(k => keyOf(k) === keyOf(wanted));
      if (!name) throw new Error(`There is no subject called “${wanted}”.`);
      document.title = name;
      crumbs([["All papers", "./"]]);
      box.append(make("h1", name), ul(g.get(name)));
    } else {
      document.title = "Papers";
      box.append(make("h1", "Papers"));
      if (!tagged) box.append(ul(list));
      else for (const [name, items] of g) {
        const h = make("h2"); h.append(make("a", name, { href: subjectHref(name) }));
        box.append(h, ul(items));
      }
    }
    view.replaceChildren(box);
  }

  /* Previous and next paper in the same subject, shown at the end of the paper. */
  function buildPager(list, slug) {
    const me = list.find(p => p.slug === slug), tagged = list.some(p => p.subject);
    if (!me) return;
    const same = tagged ? list.filter(p => subjectOf(p) === subjectOf(me)) : list;
    const i = same.indexOf(me), where = tagged ? " in " + subjectOf(me) : "";
    crumbs(tagged ? [["All papers", "./"], [subjectOf(me), subjectHref(subjectOf(me))]] : [["All papers", "./"]]);
    const link = (p, rel, label) => {
      const a = make("a", "", { href: "?p=" + encodeURIComponent(p.slug), rel, className: rel });
      a.append(make("small", rel === "prev" ? "← " + label + where : label + where + " →"), make("span", p.title));
      return a;
    };
    pager.replaceChildren();
    if (same[i - 1]) pager.append(link(same[i - 1], "prev", "Previous"));
    if (same[i + 1]) pager.append(link(same[i + 1], "next", "Next"));
    pager.hidden = !pager.children.length;
  }

  try {
    const papers = JSON.parse(await get("papers/papers.json"));
    const slug = params.get("p") || (papers.length === 1 && !params.get("subject") ? papers[0] : null);
    if (!slug) return showIndex(await catalog(papers), params.get("subject"));
    /* Only folders in this site can be opened, never arbitrary URLs. */
    if (!/^[\w-]+$/.test(slug)) throw new Error("That is not a valid paper name.");
    base = `papers/${slug}/`;
    const [list, text, refs] = await Promise.all([papers.length > 1 ? catalog(papers) : [], get(base + "paper.md"), get(base + "refs.bib", true)]);
    src = text; bib = refs;
    if (papers.length > 1) buildPager(list, slug);
    wire(); await setMode(mode); jump();
  } catch (e) { fail(e); }
})();
