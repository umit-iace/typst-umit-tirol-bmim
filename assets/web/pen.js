// Pen input for the HTML slides: annotations in presentation mode.
// A graphics tablet or screen pen always writes directly on the slide; mouse
// and finger write in pen mode. Once a pen has been used, fingers stop writing
// (palm), and a tap turns the page as usual.
// The eraser removes only the part of a stroke it passes over, whole strokes
// with Shift.
// Key assignment (gear in the toolbar, stored in the browser): what pen
// button 1 and 2, the eraser end and the right and middle mouse button do on
// the slide (default: pen button 1 and eraser end erase).
// The pen is pressure sensitive (stroke width follows the pressure), mouse
// and finger write with a fixed width.
// Keys: S pen mode on/off, Esc off, 1-4 color, M marker, R eraser,
//       + - stroke width (eraser: eraser size), Z or Ctrl+Z undo, Del delete
//       the annotations of the slide (Shift+Del: of all slides), A show/hide
//       annotations, N insert a blank slide (notes); Del on a blank slide
//       without annotations removes it (after confirmation); L laser pointer
//       (mouse cursor as a red dot, outside pen mode; stays set in the browser).
// The annotations lie on each slide as SVG (also in the overview and when
// printing) and are stored in the browser (localStorage per file), assigned
// by slide title (with a running number for equal titles) so that they stay
// with their slide when new slides are inserted. Blank slides attach to the
// preceding slide. Export/import as JSON via the toolbar.
(() => {
  const NS = "http://www.w3.org/2000/svg";
  const BREITE = 1000, HOEHE = 562.5; // slide coordinates (16:9)
  const FARBEN = ["#cc0000", "#004268", "#008000", "#000000"];
  const MARKER = { farbe: "#ffe14d", dicke: 18 };
  const DICKEN = [1.8, 3, 5];
  const RADIEN = [5, 9, 16, 28]; // eraser (slide coordinates)
  // pressure 0..1 (pointer.pressure) -> stroke width factor; 0.5 (pen without
  // pressure sensing) gives the fixed width
  const faktor = d => .35 + 1.3 * d;
  const GLAETTUNG = .45; // share of the new pressure value (against width jitter)
  const druck = e => e.pressure > 0 ? e.pressure : .5;
  const FORMAT = "bmim-anmerkungen";
  const wurzel = document.documentElement;
  const haupt = document.querySelector("main");
  const SCHLUESSEL = "bmim-stift:" + location.pathname;

  // slide keys from the title (chapter slides: chapter title)
  const text = e => (e ? e.textContent : "").replace(/\s+/g, " ").trim();
  const zahl = {};
  const original = [...document.querySelectorAll(".folie")];
  for (const f of original) {
    const t = f.classList.contains("titelfolie") ? "Titelfolie"
      : text(f.querySelector(":scope > header h2")) || text(f.querySelector(".inhalt h1")) || text(f.querySelector(".inhalt")).slice(0, 60);
    const n = zahl[t] = (zahl[t] || 0) + 1;
    f.dataset.stift = n > 1 ? `${t} (${n})` : t;
  }
  const schluessel = f => f.dataset.stift;

  // daten: {folien: {key: [strokes]}, leere: {key of the preceding slide: [ids]}};
  // strokes of a blank slide under "leer:<id>"
  const leer = () => ({ folien: {}, leere: {} });
  let daten = leer();
  try {
    const d = JSON.parse(localStorage.getItem(SCHLUESSEL));
    if (d && d.folien) daten = { folien: d.folien, leere: d.leere || {} };
    else if (d) for (const f of original) if (d[f.id]) daten.folien[schluessel(f)] = d[f.id]; // old format: by slide number
  } catch {}
  const verlauf = {}; // per slide: {neu: stroke} | {vorher: [strokes]}
  const w = { art: "stift", farbe: FARBEN[0], dicke: 0, radius: 1 }; // default: thin strokes
  // eraser size: setting for all slide sets of this browser
  const RADIERER = "bmim-radierer";
  try { const r = +localStorage.getItem(RADIERER); if (r >= 0 && r < RADIEN.length) w.radius = r | 0; } catch {}
  // key assignment: setting for all slide sets of this browser
  const TASTEN = "bmim-tasten";
  const AKTIONEN = { radierer: "Radierer", marker: "Marker", stift: "Stift (schreiben)", modus: "Stiftmodus an/aus",
                     rueckgaengig: "Rückgängig", weiter: "Weiter", zurueck: "Zurück", nichts: "keine" };
  const BELEGBAR = { stift1: "Stifttaste 1", stift2: "Stifttaste 2", radierende: "Radierende",
                     rechts: "Rechte Maustaste", mitte: "Mittlere Maustaste" };
  const STANDARD = { stift1: "radierer", stift2: "nichts", radierende: "radierer", rechts: "nichts", mitte: "nichts" };
  const belegung = { ...STANDARD };
  try {
    const b = JSON.parse(localStorage.getItem(TASTEN)) || {};
    for (const k in STANDARD) if (b[k] in AKTIONEN) belegung[k] = b[k];
  } catch {}
  // which assignable button a pointerdown triggers (null: tip, left button, finger)
  const tasteVon = e => e.pointerType === "pen"
    ? (e.buttons & 32 || e.button === 5 ? "radierende" : e.buttons & 2 ? "stift1" : e.buttons & 4 ? "stift2" : null)
    : e.pointerType === "mouse" ? (e.button === 2 ? "rechts" : e.button === 1 ? "mitte" : null) : null;
  let modus = false, versteckt = false, stiftGesehen = false, zug = null, klickWeg = 0, uhr = 0;
  // laser pointer: setting for all slide sets of this browser
  const LASER = "bmim-laser";
  let laser = false;
  try { laser = localStorage.getItem(LASER) === "1"; } catch {}

  const vortrag = () => wurzel.classList.contains("vortrag");
  const jetzt = () => document.querySelector(".folie.jetzt");
  const alleFolien = () => [...document.querySelectorAll(".folie")];
  const striche = f => daten.folien[schluessel(f)] || (daten.folien[schluessel(f)] = []);
  const sichern = () => {
    clearTimeout(uhr);
    uhr = setTimeout(() => {
      for (const k in daten.folien) if (!daten.folien[k].length) delete daten.folien[k];
      for (const k in daten.leere) if (!daten.leere[k].length) delete daten.leere[k];
      try { localStorage.setItem(SCHLUESSEL, JSON.stringify(daten)); } catch (e) { console.warn("Anmerkungen nicht gespeichert:", e.message); }
    }, 300);
  };
  const merke = (f, a) => (verlauf[schluessel(f)] || (verlauf[schluessel(f)] = [])).push(a);

  // stroke: {f: color, b: width, m: 1 for marker, p: [x0, y0, x1, y1, ...],
  // d: [pressure per point] only for pen input};
  // smoothed with quadratic Bézier curves through the midpoints of the points
  const glatt = q => { // q: [[x, y], ...], starting at the current point q[0]
    const f = v => v.toFixed(1);
    let d = "";
    for (let i = 1; i < q.length - 1; i++)
      d += `Q${f(q[i][0])} ${f(q[i][1])} ${f((q[i][0] + q[i + 1][0]) / 2)} ${f((q[i][1] + q[i + 1][1]) / 2)}`;
    const z = q[q.length - 1];
    return q.length > 1 ? d + `L${f(z[0])} ${f(z[1])}` : d;
  };
  // stroke with pressure: filled area between two edge lines at half the width
  // per point, closed with semicircles at the ends
  const umriss = s => {
    const p = s.p, n = p.length / 2;
    const r = i => s.b * faktor(s.d[i]) / 2;
    if (n === 1) {
      const [x, y] = p, q = r(0).toFixed(2);
      return `M${x - q} ${y}a${q} ${q} 0 1 0 ${2 * q} 0a${q} ${q} 0 1 0 ${-2 * q} 0Z`;
    }
    const links = [], rechts = [];
    let nx = 0, ny = 1;
    for (let i = 0; i < n; i++) {
      const a = Math.max(i - 1, 0), b = Math.min(i + 1, n - 1);
      const tx = p[2 * b] - p[2 * a], ty = p[2 * b + 1] - p[2 * a + 1], l = Math.hypot(tx, ty);
      if (l > 1e-6) { nx = -ty / l; ny = tx / l; } // else the normal of the predecessor
      const x = p[2 * i], y = p[2 * i + 1], ri = r(i);
      links.push([x + nx * ri, y + ny * ri]);
      rechts.push([x - nx * ri, y - ny * ri]);
    }
    rechts.reverse();
    const bogen = (q, z) => `A${q.toFixed(2)} ${q.toFixed(2)} 0 0 0 ${z[0].toFixed(1)} ${z[1].toFixed(1)}`;
    return `M${links[0][0].toFixed(1)} ${links[0][1].toFixed(1)}` + glatt(links)
      + bogen(r(n - 1), rechts[0]) + glatt(rechts) + bogen(r(0), links[0]) + "Z";
  };
  const pfad = p => {
    const n = p.length;
    if (n <= 4) return `M${p[0]} ${p[1]}L${(p[n - 2] + .01).toFixed(2)} ${p[n - 1]}`;
    let d = `M${p[0]} ${p[1]}`;
    for (let i = 2; i < n - 2; i += 2)
      d += `Q${p[i]} ${p[i + 1]} ${((p[i] + p[i + 2]) / 2).toFixed(1)} ${((p[i + 1] + p[i + 3]) / 2).toFixed(1)}`;
    return d + `L${p[n - 2]} ${p[n - 1]}`;
  };
  const element = s => {
    const e = document.createElementNS(NS, "path");
    if (s.d) { e.setAttribute("d", umriss(s)); e.style.fill = s.f; return e; }
    e.setAttribute("d", pfad(s.p));
    e.setAttribute("stroke", s.f);
    e.setAttribute("stroke-width", s.b);
    if (s.m) e.classList.add("marker");
    return e;
  };
  const ebenen = new Map();
  const ebene = f => {
    let svg = ebenen.get(f);
    if (!svg) {
      svg = document.createElementNS(NS, "svg");
      svg.setAttribute("viewBox", `0 0 ${BREITE} ${HOEHE}`);
      svg.setAttribute("preserveAspectRatio", "none");
      svg.classList.add("stift-ebene");
      f.append(svg);
      ebenen.set(f, svg);
    }
    return svg;
  };
  // markers below the ink
  const zeichne = f => {
    const svg = ebene(f), mitKreis = kreis.parentNode === svg;
    svg.replaceChildren(...[...striche(f)].sort((a, b) => b.m - a.m).map(element));
    if (mitKreis) svg.append(kreis);
  };
  // circle the size of the eraser at the pointer
  const kreis = document.createElementNS(NS, "circle");
  kreis.classList.add("stift-radierer");
  const zeigeKreis = (e, f) => {
    const svg = ebene(f), [x, y] = punkt(e, svg);
    if (kreis.parentNode !== svg) svg.append(kreis);
    kreis.setAttribute("cx", x);
    kreis.setAttribute("cy", y);
    kreis.setAttribute("r", RADIEN[w.radius]);
  };
  const versteckeKreis = () => kreis.remove();
  const punkt = (e, svg) => {
    const r = svg.getBoundingClientRect();
    return [Math.round((e.clientX - r.left) / r.width * BREITE * 10) / 10,
            Math.round((e.clientY - r.top) / r.height * HOEHE * 10) / 10];
  };

  // Erasing: removes the points of the strokes touched by the eraser path (from
  // the last to the current point); the remaining pieces stay as separate
  // strokes; with Shift (zug.ganz) whole strokes
  const abstand = (x, y, ax, ay, bx, by) => {
    const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
    const t = l ? Math.min(Math.max(((x - ax) * dx + (y - ay) * dy) / l, 0), 1) : 0;
    return Math.hypot(x - ax - t * dx, y - ay - t * dy);
  };
  const SCHRITT = 2; // largest point distance in split strokes
  // insert points so that long straight sections are also erased only partly
  const verdichte = s => {
    const p = s.p, d = s.d, q = [p[0], p[1]], e = d && [d[0]];
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i - 2], ay = p[i - 1], k = Math.ceil(Math.hypot(p[i] - ax, p[i + 1] - ay) / SCHRITT);
      for (let j = 1; j <= k; j++) {
        q.push(j === k ? p[i] : +(ax + (p[i] - ax) * j / k).toFixed(1), j === k ? p[i + 1] : +(ay + (p[i + 1] - ay) * j / k).toFixed(1));
        if (d) e.push(j === k ? d[i / 2] : +(d[i / 2 - 1] + (d[i / 2] - d[i / 2 - 1]) * j / k).toFixed(3));
      }
    }
    return { ...s, p: q, ...(d && { d: e }) };
  };
  // returns null if the stroke is not hit, else the remaining pieces
  const zerteile = (s, ax, ay, bx, by) => {
    const getroffen = (p, d, i) => abstand(p[2 * i], p[2 * i + 1], ax, ay, bx, by)
      <= RADIEN[w.radius] + (d ? s.b * faktor(d[i]) : s.b) / 2;
    let n = s.p.length / 2, i = 0;
    while (i < n && !getroffen(s.p, s.d, i)) i++;
    if (i === n) return null;
    if (zug.ganz) return [];
    const t = verdichte(s), teile = [];
    n = t.p.length / 2;
    let start = -1;
    for (i = 0; i <= n; i++) {
      if (i < n && !getroffen(t.p, t.d, i)) { if (start < 0) start = i; continue; }
      if (start >= 0 && i - start >= 2) // single leftover points are dropped
        teile.push({ ...t, p: t.p.slice(2 * start, 2 * i), ...(t.d && { d: t.d.slice(start, i) }) });
      start = -1;
    }
    return teile;
  };
  const radiere = (x, y) => {
    const l = striche(zug.f), [ax, ay] = zug.letzter || [x, y];
    zug.letzter = [x, y];
    let anders = false;
    for (let i = l.length - 1; i >= 0; i--) {
      const teile = zerteile(l[i], ax, ay, x, y);
      if (teile) { l.splice(i, 1, ...teile); anders = true; }
    }
    if (anders) { zug.anders = true; zeichne(zug.f); }
  };

  const rueckgaengig = f => {
    const a = (verlauf[schluessel(f)] || []).pop();
    if (!a) return;
    const l = striche(f);
    if (a.neu) { const i = l.indexOf(a.neu); if (i >= 0) l.splice(i, 1); }
    else l.splice(0, l.length, ...a.vorher);
    zeichne(f); sichern();
  };
  const loeschen = f => {
    const l = striche(f);
    if (!l.length) return;
    merke(f, { vorher: l.splice(0) });
    zeichne(f); sichern();
  };
  const loeschenAlle = () => {
    const mit = alleFolien().filter(f => striche(f).length);
    if (!mit.length || !confirm("Anmerkungen aller Folien löschen?")) return;
    for (const f of mit) loeschen(f);
  };
  const folienwechsel = f => window.bmimFolien && bmimFolien.aktualisiere(f);

  // blank slides (notes) with header and footer like the other slides
  const vorlage = original.find(f => f.querySelector(":scope > header") && f.querySelector(":scope > footer"));
  const leereFolie = (id, anker) => {
    const s = document.createElement("section");
    s.className = "folie leer";
    s.id = "notiz-" + id;
    Object.assign(s.dataset, { stift: "leer:" + id, id, anker });
    const kopf = vorlage.querySelector(":scope > header").cloneNode(true);
    kopf.querySelector("h2").textContent = "Notizen";
    const fuss = vorlage.querySelector(":scope > footer").cloneNode(true);
    fuss.lastElementChild.textContent = "";
    s.append(kopf, Object.assign(document.createElement("div"), { className: "inhalt" }), fuss);
    return s;
  };
  // build all blank slides from daten.leere; if the preceding slide no longer
  // exists (title changed), they go to the end
  const baueLeere = () => {
    document.querySelectorAll(".folie.leer").forEach(f => { ebenen.delete(f); f.remove(); });
    const nachSchluessel = new Map(original.map(f => [schluessel(f), f]));
    for (const [k, ids] of Object.entries(daten.leere)) {
      let nach = nachSchluessel.get(k) || haupt.querySelector(".folie:last-of-type");
      for (const id of ids) {
        const s = leereFolie(id, k);
        nach.after(s);
        nach = s;
        if (striche(s).length) zeichne(s);
      }
    }
  };
  const einfuegen = f => {
    if (!f || !vorlage) return;
    const istLeer = f.classList.contains("leer"), k = istLeer ? f.dataset.anker : schluessel(f);
    const ids = daten.leere[k] || (daten.leere[k] = []);
    const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    ids.splice(istLeer ? ids.indexOf(f.dataset.id) + 1 : 0, 0, id);
    const s = leereFolie(id, k);
    f.after(s);
    sichern();
    folienwechsel(s);
  };
  const entfernen = f => {
    if (!f || !f.classList.contains("leer")) return;
    if (!confirm(striche(f).length ? "Notizfolie samt Anmerkungen entfernen?" : "Notizfolie entfernen?")) return;
    const ids = daten.leere[f.dataset.anker] || [];
    if (ids.includes(f.dataset.id)) ids.splice(ids.indexOf(f.dataset.id), 1);
    delete daten.folien[schluessel(f)];
    delete verlauf[schluessel(f)];
    const vor = f.previousElementSibling;
    ebenen.delete(f);
    f.remove();
    sichern();
    folienwechsel(vor);
  };

  // export and import as JSON file
  const gueltig = s => s && Array.isArray(s.p) && s.p.length >= 2 && s.p.length % 2 === 0 && s.p.every(Number.isFinite)
    && (s.d === undefined || (Array.isArray(s.d) && 2 * s.d.length === s.p.length && s.d.every(Number.isFinite)));
  const exportieren = () => {
    const folien = Object.fromEntries(Object.entries(daten.folien).filter(([, l]) => l.length));
    const leere = Object.fromEntries(Object.entries(daten.leere).filter(([, l]) => l.length));
    const d = { format: FORMAT, version: 2, datei: decodeURIComponent(location.pathname.split("/").pop()),
                datum: new Date().toISOString(), folien, leere };
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(d)], { type: "application/json" }));
    a.download = `${d.datei.split(".")[0] || "folien"}-anmerkungen-${d.datum.slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  // import: slides in the file get its annotations (undoable per slide), blank
  // slides are added, everything else stays
  const datei = Object.assign(document.createElement("input"), { type: "file", accept: ".json,application/json" });
  datei.addEventListener("change", async () => {
    const quelle = datei.files[0];
    datei.value = "";
    if (!quelle) return;
    let d;
    try { d = JSON.parse(await quelle.text()); } catch { return alert("Die Datei ist kein lesbares JSON."); }
    if (!d || d.format !== FORMAT || !d.folien || typeof d.folien !== "object")
      return alert("Die Datei enthält keine Anmerkungen zu diesen Folien.");
    for (const [k, ids] of Object.entries(d.leere || {})) {
      if (!Array.isArray(ids)) continue;
      const l = daten.leere[k] || (daten.leere[k] = []);
      for (const id of ids) if (typeof id === "string" && /^[\w-]+$/.test(id) && !l.includes(id)) l.push(id);
    }
    const neu = Object.fromEntries(Object.entries(d.folien).filter(([, l]) => Array.isArray(l)).map(([k, l]) => [k, l.filter(gueltig)]));
    const bekannt = new Set();
    baueLeere();
    for (const f of alleFolien()) {
      const k = schluessel(f);
      if (!neu[k]) continue;
      bekannt.add(k);
      merke(f, { vorher: striche(f).slice() });
      daten.folien[k] = neu[k];
      zeichne(f);
    }
    for (const k in neu) if (!bekannt.has(k)) daten.folien[k] = neu[k]; // slides that do not exist here: keep
    sichern();
    folienwechsel();
    const fehlt = Object.keys(neu).length - bekannt.size;
    alert(`Anmerkungen für ${bekannt.size} Folien geladen.` + (fehlt ? ` ${fehlt} Folien der Datei gibt es hier nicht.` : ""));
  });

  // input; captured at the window, i.e. before slides.js
  addEventListener("pointerdown", e => {
    klickWeg = 0;
    if (!vortrag() || zug) return;
    const stift = e.pointerType === "pen";
    if (stift) stiftGesehen = true;
    const f = e.target.closest && e.target.closest(".folie.jetzt");
    if (!f) return;
    // assigned button (pen buttons, eraser end, right/middle mouse button):
    // tool for this stroke or a one-off action, also outside pen mode
    const taste = tasteVon(e), aktion = taste && belegung[taste];
    if (aktion === "nichts") return;
    let art = w.art;
    if (aktion) {
      e.preventDefault();
      e.stopPropagation();
      if (!["radierer", "marker", "stift"].includes(aktion)) {
        klickWeg = performance.now(); // no context menu, no click afterwards
        if (aktion === "modus") setzeModus(!modus);
        else if (aktion === "rueckgaengig") rueckgaengig(f);
        else tasteDruecken(aktion === "weiter" ? "ArrowRight" : "ArrowLeft");
        return;
      }
      art = aktion;
    } else {
      // outside pen mode a pen operates the controls of embedded content (class eingabe)
      if (stift ? !modus && e.target.closest(".eingabe")
                : !modus || (e.pointerType === "touch" && stiftGesehen) || (e.pointerType === "mouse" && e.button !== 0)) return;
      e.preventDefault();
      e.stopPropagation();
    }
    if (versteckt) setzeVersteckt(false);
    const svg = ebene(f);
    try { svg.setPointerCapture(e.pointerId); } catch {}
    const [x, y] = punkt(e, svg);
    zug = { id: e.pointerId, f, svg, radieren: art === "radierer" };
    if (zug.radieren) { zug.vorher = striche(f).slice(); zug.ganz = e.shiftKey; zeigeKreis(e, f); radiere(x, y); return; }
    const m = art === "marker";
    zug.s = { f: m ? MARKER.farbe : w.farbe, b: m ? MARKER.dicke : DICKEN[w.dicke], m: m ? 1 : 0, p: [x, y] };
    if (stift && !m) { zug.druck = druck(e); zug.s.d = [+zug.druck.toFixed(3)]; }
    zug.el = element(zug.s);
    svg.append(zug.el);
  }, true);
  // eraser circle: follows the pointer while the eraser is selected or erasing
  // is in progress (also with the eraser end of the pen)
  addEventListener("pointermove", e => {
    if (zug) { if (zug.radieren && e.pointerId === zug.id) zeigeKreis(e, zug.f); return; }
    const f = vortrag() && modus && w.art === "radierer" && e.target.closest && e.target.closest(".folie.jetzt");
    f ? zeigeKreis(e, f) : versteckeKreis();
  }, true);
  addEventListener("pointerout", e => { if (!zug && !e.relatedTarget) versteckeKreis(); }, true);
  addEventListener("pointermove", e => {
    if (!zug || e.pointerId !== zug.id) return;
    e.preventDefault();
    const folge = (e.getCoalescedEvents && e.getCoalescedEvents()) || [];
    for (const c of folge.length ? folge : [e]) {
      const [x, y] = punkt(c, zug.svg);
      if (zug.radieren) { radiere(x, y); continue; }
      const p = zug.s.p;
      if (zug.s.d) zug.druck += GLAETTUNG * (druck(c) - zug.druck);
      if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) >= .8) {
        p.push(x, y);
        if (zug.s.d) zug.s.d.push(+zug.druck.toFixed(3));
      }
    }
    if (!zug.radieren) zug.el.setAttribute("d", zug.s.d ? umriss(zug.s) : pfad(zug.s.p));
  }, true);
  const ende = e => {
    if (!zug || e.pointerId !== zug.id) return;
    const { f, s, vorher, anders } = zug;
    zug = null;
    if (!(modus && w.art === "radierer") || e.pointerType === "touch") versteckeKreis();
    if (s) { striche(f).push(s); merke(f, { neu: s }); zeichne(f); }
    else if (anders) merke(f, { vorher });
    klickWeg = performance.now(); // the click that follows right away does not turn the page
    sichern();
  };
  addEventListener("pointerup", ende, true);
  addEventListener("pointercancel", ende, true);
  addEventListener("click", e => {
    if (!klickWeg || performance.now() - klickWeg > 500) return;
    klickWeg = 0;
    e.stopPropagation();
    e.preventDefault();
  }, true);
  addEventListener("selectstart", e => { if (zug) e.preventDefault(); }, true);
  addEventListener("mousedown", e => {
    if (e.button === 1 && belegung.mitte !== "nichts" && vortrag() && e.target.closest && e.target.closest(".folie.jetzt")) e.preventDefault();
  }, true);
  addEventListener("contextmenu", e => {
    if (zug || klickWeg || (modus && vortrag() && e.target.closest && e.target.closest(".folie.jetzt"))) e.preventDefault();
  }, true);

  // toolbar
  const icon = (inhalt, attr = "") => `<svg viewBox="0 0 24 24" ${attr}>${inhalt}</svg>`;
  const leiste = document.createElement("div");
  leiste.className = "stift-leiste";
  // no focus (space turns the page), except in the key assignment menu
  leiste.addEventListener("mousedown", e => { if (!e.target.closest(".stift-menue")) e.preventDefault(); });
  leiste.addEventListener("click", e => e.stopPropagation());
  const knopf = (inhalt, titel, f) => {
    const b = document.createElement("button");
    b.type = "button"; b.tabIndex = -1; b.title = titel; b.innerHTML = inhalt;
    b.addEventListener("click", f);
    leiste.append(b);
    return b;
  };
  const tasteDruecken = key => dispatchEvent(new KeyboardEvent("keydown", { key }));
  knopf(icon('<path d="M15 5l-7 7 7 7"/>'), "Zurück", () => tasteDruecken("ArrowLeft"));
  knopf(icon('<path d="M9 5l7 7-7 7"/>'), "Weiter", () => tasteDruecken("ArrowRight"));
  leiste.append(Object.assign(document.createElement("span"), { className: "stift-trenner" }));
  const laserKnopf = knopf(icon('<circle cx="12" cy="12" r="3.2" fill="#e00" stroke="#e00"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M5.6 18.4l2.1-2.1M16.3 7.7l2.1-2.1"/>'),
    "Laserpointer (L)", () => schalteLaser());
  const knoepfe = {
    stift: knopf(icon('<path d="M4 20l1.2-4.8L16 4.4l3.6 3.6L8.8 18.8z"/><path d="M14 6.4l3.6 3.6"/>'), "Stift (S)", () => werkzeug("stift")),
    marker: knopf(icon(`<path d="M4 19h16" stroke="${MARKER.farbe}" stroke-width="6"/><path d="M8 15l7-11 4 2.5-7 11H8z"/>`), "Marker (M)", () => werkzeug("marker")),
    radierer: knopf(icon('<path d="M4 15l9-9 6.5 6.5-7 7H8.5z"/><path d="M8.5 10.5l6.5 6.5M11 19.5h9"/>'), "Radierer (R; mit Umschalttaste ganze Striche)", () => werkzeug("radierer")),
  };
  const farbKnoepfe = FARBEN.map((c, i) =>
    knopf(icon(`<circle cx="12" cy="12" r="7" fill="${c}" stroke="none"/>`), `Farbe ${i + 1}`, () => farbe(c)));
  farbKnoepfe.forEach(b => b.classList.add("farbe"));
  const dickeKnopf = knopf("", "", () => w.art === "radierer"
    ? radius((w.radius + 1) % RADIEN.length) : dicke((w.dicke + 1) % DICKEN.length));
  leiste.append(Object.assign(document.createElement("span"), { className: "stift-trenner" }));
  knopf(icon('<path d="M4 4v5h5"/><path d="M4.6 9A8 8 0 1 1 6 16.5"/>'), "Rückgängig (Z)", () => rueckgaengig(jetzt()));
  knopf(icon('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'), "Anmerkungen der Folie löschen (Entf)", () => loeschen(jetzt()));
  const augeKnopf = knopf(icon('<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    "Anmerkungen ein-/ausblenden (A)", () => setzeVersteckt(!versteckt));
  leiste.append(Object.assign(document.createElement("span"), { className: "stift-trenner" }));
  const blatt = '<path d="M6 3h8.5L18 6.5V21H6z"/>';
  knopf(icon(blatt + '<path d="M12 10v6M9 13h6"/>'), "Leere Folie einfügen (N)", () => einfuegen(jetzt()));
  knopf(icon(blatt + '<path d="M9 13h6"/>'), "Leere Folie entfernen", () => entfernen(jetzt())).classList.add("nur-leer");
  knopf(icon('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'), "Anmerkungen exportieren (JSON)", exportieren);
  knopf(icon('<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>'), "Anmerkungen importieren (JSON)", () => datei.click());
  leiste.append(Object.assign(document.createElement("span"), { className: "stift-trenner" }));
  const menueKnopf = knopf(icon('<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>'),
    "Tastenbelegung", () => zeigeMenue(menue.hidden));
  // key assignment menu
  const menue = Object.assign(document.createElement("div"), { className: "stift-menue", hidden: true });
  menue.innerHTML = "<h3>Tastenbelegung</h3>";
  const wahl = {};
  for (const [k, name] of Object.entries(BELEGBAR)) {
    const zeile = document.createElement("label");
    const sel = document.createElement("select");
    for (const [a, text] of Object.entries(AKTIONEN)) sel.append(new Option(text, a));
    sel.addEventListener("change", () => { belegung[k] = sel.value; speichereBelegung(); });
    zeile.append(name, sel);
    menue.append(zeile);
    wahl[k] = sel;
  }
  const fuss = Object.assign(document.createElement("div"), { className: "stift-menue-fuss" });
  const standard = Object.assign(document.createElement("button"), { type: "button", textContent: "Standard" });
  standard.addEventListener("click", () => { Object.assign(belegung, STANDARD); speichereBelegung(); });
  fuss.append(Object.assign(document.createElement("span"), {
    textContent: "Gilt auf der Folie im Vortragsmodus, auch außerhalb des Stiftmodus; „keine“: wie im Browser üblich." }), standard);
  menue.append(fuss);
  leiste.append(menue);
  const speichereBelegung = () => {
    for (const k in wahl) wahl[k].value = belegung[k];
    try { localStorage.setItem(TASTEN, JSON.stringify(belegung)); } catch {}
  };
  const zeigeMenue = auf => {
    menue.hidden = !auf;
    menueKnopf.classList.toggle("an", auf);
    leiste.classList.toggle("menue-auf", auf);
    if (auf) speichereBelegung();
    else if (menue.contains(document.activeElement)) document.activeElement.blur();
  };
  // close on click outside the toolbar
  addEventListener("pointerdown", e => { if (!menue.hidden && !(e.target.closest && e.target.closest(".stift-leiste"))) zeigeMenue(false); }, true);
  document.body.append(leiste);
  addEventListener("bmim-folie", e => leiste.classList.toggle("auf-leer", e.detail.classList.contains("leer")));

  const anzeigen = () => {
    for (const [art, b] of Object.entries(knoepfe)) b.classList.toggle("an", modus && w.art === art);
    farbKnoepfe.forEach((b, i) => b.classList.toggle("an", w.art === "stift" && w.farbe === FARBEN[i]));
    const radierer = w.art === "radierer";
    dickeKnopf.innerHTML = radierer
      ? icon(`<circle cx="12" cy="12" r="${3 + 2.3 * w.radius}" stroke-dasharray="2.5 2"/>`)
      : icon(`<circle cx="12" cy="12" r="${2 + 2.2 * w.dicke}" fill="currentColor" stroke="none"/>`);
    dickeKnopf.title = radierer ? "Radierergröße (+ −)" : "Strichstärke (+ −)";
    wurzel.classList.toggle("radierer-an", modus && radierer);
    if (!(modus && radierer) && !(zug && zug.radieren)) versteckeKreis();
    augeKnopf.classList.toggle("an", versteckt);
    laserKnopf.classList.toggle("an", laser && !modus);
  };
  const setzeLaser = an => {
    laser = an;
    wurzel.classList.toggle("laser-an", an);
    try { localStorage.setItem(LASER, an ? "1" : "0"); } catch {}
    anzeigen();
  };
  // in pen mode: back to pointing with the laser pointer
  const schalteLaser = () => { if (modus) { setzeModus(false); setzeLaser(true); } else setzeLaser(!laser); };
  const setzeModus = an => { modus = an; wurzel.classList.toggle("stift-an", an); anzeigen(); };
  const setzeVersteckt = an => { versteckt = an; wurzel.classList.toggle("stift-aus", an); anzeigen(); };
  // same tool again: pen mode off
  const werkzeug = art => { if (modus && w.art === art) return setzeModus(false); w.art = art; setzeModus(true); };
  const farbe = c => { w.farbe = c; w.art = "stift"; setzeModus(true); };
  const radius = i => {
    w.radius = Math.min(Math.max(i, 0), RADIEN.length - 1);
    try { localStorage.setItem(RADIERER, w.radius); } catch {}
    if (kreis.parentNode) kreis.setAttribute("r", RADIEN[w.radius]);
    anzeigen();
  };
  const dicke = i => { w.dicke = Math.min(Math.max(i, 0), DICKEN.length - 1); if (w.art !== "stift") w.art = "stift"; anzeigen(); };

  // text input (e.g. an embedded editor): the keys belong to the field
  const textfeld = t => !!t && (t.isContentEditable || t.localName === "textarea" ||
    (t.localName === "input" && !/^(range|checkbox|radio|button|submit|reset|color|file)$/.test(t.type)));

  addEventListener("keydown", e => {
    // open menu: Esc closes it, otherwise the keys belong to the menu
    if (!menue.hidden) {
      if (e.key === "Escape") { zeigeMenue(false); e.preventDefault(); }
      if (e.key === "Escape" || menue.contains(e.target)) { e.stopImmediatePropagation(); return; }
    }
    if (!vortrag() || e.altKey || e.metaKey || textfeld(e.target)) return;
    const k = e.key.toLowerCase(), f = jetzt();
    if (e.ctrlKey) { if (k === "z") rueckgaengig(f); else return; }
    else if (k === "s") setzeModus(!modus);
    else if (k === "escape" && modus) setzeModus(false);
    else if (k === "m" || k === "r") werkzeug(k === "m" ? "marker" : "radierer");
    else if (/^[1-4]$/.test(k)) farbe(FARBEN[k - 1]);
    else if (k === "+" || k === "-") {
      const plus = k === "+" ? 1 : -1;
      w.art === "radierer" ? radius(w.radius + plus) : dicke(w.dicke + plus);
    }
    else if (k === "z") rueckgaengig(f);
    else if (k === "delete" || k === "backspace")
      e.shiftKey ? loeschenAlle() : f.classList.contains("leer") && !striche(f).length ? entfernen(f) : loeschen(f);
    else if (k === "n") einfuegen(f);
    else if (k === "a") setzeVersteckt(!versteckt);
    else if (k === "l") schalteLaser();
    else return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  baueLeere();
  for (const f of original) if (striche(f).length) zeichne(f);
  setzeLaser(laser);
  folienwechsel();
})();
