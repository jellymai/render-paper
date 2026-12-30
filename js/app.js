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
  let multi = false, listed = false;   // several papers; the list of them has arrived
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
    if (multi && !listed) crumbs(meta.subject ? [["All papers", "./"], [String(meta.subject), subjectHref(String(meta.subject))]] : [["All papers", "./"]]);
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

  /* Contents: the paper's sections and subsections, rebuilt on every draw. It floats in
     the empty margin left of the text and never moves the text. Where the margin is too
     narrow it opens over the text when asked for, and on phones it is not offered. */
  const phone = matchMedia("(max-width: 699px)");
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
  }
  /* Width of the margin left of the text, and where the list goes in it. */
  function tocPlace() {
    const col = view.querySelector(".web") || view.querySelector(".page");
    if (!col) return null;
    const r = col.getBoundingClientRect(), web = col.classList.contains("web");
    const edge = r.left + (web ? parseFloat(getComputedStyle(col).paddingLeft) - 40 : -28);
    const width = Math.min(260, edge - 16);
    return width >= 180 ? { left: edge - width, width } : null;
  }
  function layoutToc() {
    const panel = $("toc"), b = $("b-toc"), editing = $("editor") && !$("editor").hidden;
    const has = spy.length >= 2 && !phone.matches && !editing;
    const place = has && tocPlace();
    if (place) tocOver = false;
    const open = has && (place ? tocPref !== "closed" : tocOver);
    b.hidden = !has;
    b.setAttribute("aria-pressed", open);
    panel.hidden = !open;
    panel.classList.toggle("over", !place);
    panel.style.setProperty("--bar", $("bar").offsetHeight + "px");
    panel.style.left = place ? place.left + "px" : "";
    panel.style.width = place ? place.width + "px" : "";
    if (open) track();
  }
  function toggleToc() {
    if ($("toc").classList.contains("over")) tocOver = $("toc").hidden;
    else {
      tocPref = $("toc").hidden ? "open" : "closed";
      try { localStorage.setItem("toc", tocPref); } catch {}
    }
    layoutToc();
    if (tocOver) $("toc").querySelector("a")?.focus();
  }
  function closeOver() { if (tocOver) { tocOver = false; layoutToc(); } }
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
    /* Keep the column centred when its right margin can hold notes at least 200px wide. */
    const margin = (view.clientWidth - 780) / 2;
    w.classList.toggle("centered", margin >= 228);
    w.style.setProperty("--note-w", Math.min(264, margin - 28) + "px");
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
    if (pg) {
      p.style.zoom = 1;
      /* Leave the left margin free for the contents, whether or not it is open, so that
         opening it never resizes the pages; unless that would shrink them below full size. */
      let z = Math.min((view.clientWidth - 24) / pg.offsetWidth, 1.25);
      const editing = $("editor") && !$("editor").hidden;
      if (spy.length >= 2 && !phone.matches && !editing) {
        const room = (view.clientWidth - 2 * 236) / pg.offsetWidth;
        if (room >= 1) z = Math.min(z, room);
      }
      p.style.zoom = z;
    }
    layoutToc();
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
    phone.addEventListener("change", fit);
    addEventListener("scroll", track, { passive: true });
    addEventListener("resize", fit);
    addEventListener("hashchange", jump);
    if (!local) return;
    $("b-edit").hidden = false;
    $("b-edit").onclick = () => {
      const open = $("editor").hidden;
      $("editor").hidden = !open; $("b-edit").setAttribute("aria-pressed", open);
      if (open) show();
      fit();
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
    listed = true;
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
    multi = papers.length > 1;
    const others = multi ? catalog(papers) : null;   // only for the links between papers: not waited for
    [src, bib] = await Promise.all([get(base + "paper.md"), get(base + "refs.bib", true)]);
    wire(); await setMode(mode); jump();
    if (others) buildPager(await others, slug);
  } catch (e) { fail(e); }
})();
