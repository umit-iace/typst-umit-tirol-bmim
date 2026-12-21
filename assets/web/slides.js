// Presentation mode. Keys: right/left arrow, space, PageUp/PageDown, Home, End; O (or Ü): overview, F: fullscreen
// For scripts of embedded content (contract, see README "Slides as HTML"):
// - elements with the class "eingabe" keep their keys and clicks (and pen
//   input outside pen mode, pen.js), e.g. controls of a simulation;
// - window events "bmim-folie" (detail: the slide shown, on every change) and
//   "bmim-modus" (detail: {vortrag, folie}, presentation mode on or off, also
//   once at the start) to start or stop animations.
(() => {
  let folien = [...document.querySelectorAll(".folie")];
  const wurzel = document.documentElement;
  let nr = 0, schritt = 0, vortrag = true;
  const max = f => Math.max(0, ...[...f.querySelectorAll(".schritt")].map(e => +e.dataset.schritt));
  const zeige = (neu, s) => {
    nr = Math.min(Math.max(neu, 0), folien.length - 1);
    schritt = Math.min(s, max(folien[nr]));
    folien.forEach((f, i) => f.classList.toggle("jetzt", i === nr));
    folien[nr].querySelectorAll(".schritt").forEach(e => e.classList.toggle("an", +e.dataset.schritt <= schritt));
    folien[nr].querySelectorAll(".wechsel").forEach(w => {
      const an = [...w.children].filter(e => e.classList.contains("an"));
      [...w.children].forEach(e => e.classList.toggle("zuletzt", e === an[an.length - 1]));
    });
    try { history.replaceState(null, "", "#" + folien[nr].id); } catch {}
    dispatchEvent(new CustomEvent("bmim-folie", { detail: folien[nr] }));
  };
  const vor = () => schritt < max(folien[nr]) ? zeige(nr, schritt + 1) : nr < folien.length - 1 && zeige(nr + 1, 0);
  const zurueck = () => schritt > 0 ? zeige(nr, schritt - 1) : nr > 0 && zeige(nr - 1, Infinity);
  const modus = an => {
    vortrag = an;
    wurzel.classList.toggle("vortrag", an);
    if (!an) folien[nr].scrollIntoView();
    dispatchEvent(new CustomEvent("bmim-modus", { detail: { vortrag: an, folie: folien[nr] } }));
  };
  const ausAdresse = () => {
    const m = /^#folie-(\d+)(?:\.(\d+))?$/.exec(location.hash);
    const id = m ? "folie-" + m[1] : decodeURIComponent(location.hash.slice(1));
    zeige(Math.max(folien.findIndex(f => f.id === id), 0), m && m[2] ? +m[2] : 0);
  };
  // slides inserted or removed (blank slides from pen.js): rebuild the list
  // and show slide f, or the one in the address
  window.bmimFolien = {
    aktualisiere(f) {
      folien = [...document.querySelectorAll(".folie")];
      f && folien.includes(f) ? zeige(folien.indexOf(f), 0) : ausAdresse();
    },
  };
  addEventListener("keydown", e => {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === "o" || k === "ü") return modus(!vortrag);
    if (k === "f") return document.fullscreenElement ? document.exitFullscreen() : wurzel.requestFullscreen();
    if (!vortrag || (e.target.closest && e.target.closest(".eingabe"))) return;
    if (["arrowright", "arrowdown", "pagedown", " "].includes(k)) vor();
    else if (["arrowleft", "arrowup", "pageup"].includes(k)) zurueck();
    else if (k === "home") zeige(0, 0);
    else if (k === "end") zeige(folien.length - 1, Infinity);
    else return;
    e.preventDefault();
  });
  addEventListener("click", e => {
    if (e.target.closest && e.target.closest(".eingabe")) return;
    if (!vortrag) {
      const f = e.target.closest(".folie");
      if (f) { zeige(folien.indexOf(f), 0); modus(true); }
    } else if (!getSelection().toString()) e.clientX < innerWidth / 3 ? zurueck() : vor();
  });
  addEventListener("hashchange", ausAdresse);
  // MathML fixes (mainly for Chrome)
  if (!CSS.supports("-moz-appearance", "none")) document.documentElement.classList.add("nicht-gecko");
  // Accents: hat, tilde, caron at fixed width as in the PDF (else stretched like
  // \widehat); dots and bars are zero-width glyphs whose image lies left of the
  // origin: Chrome centers the zero width and places them too far left
  // (corrected in CSS via the class ohne-breite)
  for (const mo of document.querySelectorAll("mover[accent=true] > mo:last-child")) {
    const z = mo.textContent;
    if (/^[\u0302\u0303\u030C^~ˆ˜ˇ]$/.test(z)) mo.setAttribute("stretchy", "false");
    if (/^[\u0307\u0308\u0304\u030C]$/.test(z)) mo.classList.add("ohne-breite");
  }
  // Chrome does not show the inner one of two stacked accents (dot over bar):
  // merge it into the letter as a combining character
  if (document.documentElement.classList.contains("nicht-gecko"))
    for (const innen of document.querySelectorAll("mover[accent=true] > mover[accent=true]:first-child")) {
      const [mi, mo] = innen.children;
      if (innen.children.length !== 2 || mi.localName !== "mi" || !mo.classList.contains("ohne-breite")) continue;
      const neu = document.createElementNS(mi.namespaceURI, "mi");
      neu.textContent = mi.textContent + mo.textContent;
      innen.replaceWith(neu);
      neu.nextElementSibling.classList.add("ueber-akzent");
    }
  // Chrome centers accents on the letter without a gap; the font specifies an
  // attachment point (MATH table) and a gap (as in the PDF):
  // horizontal: attachment point - half width for italic (also bold) letters,
  // vertical: bottom of the accent image - x-height, each in 1/1000 em
  // (values for New Computer Modern Math)
  if (document.documentElement.classList.contains("nicht-gecko")) {
    const ansatz = new Map([..."𝐴175𝐵114𝐶114𝐷89𝐸114𝐹154𝐺79𝐻126𝐼127𝐽210𝐾120𝐿20𝑀140𝑁140𝑂114𝑃157𝑄84𝑅96𝑆118𝑇106𝑈80𝑉126𝑊80𝑋114𝑌108𝑍144𝑎22𝑏-16𝑐94𝑑204𝑒67𝑓219𝑔78𝑖74𝑗153𝑘12𝑙65𝑚56𝑛35𝑜72𝑝82𝑞68𝑟22𝑠62𝑡44𝑢39𝑣70𝑤91𝑥43𝑦84𝑧102𝑨174𝑩107𝑪126𝑫112𝑬140𝑭188𝑮96𝑯125𝑰128𝑱216𝑲158𝑳18𝑴141𝑵141𝑶98𝑷172𝑸74𝑹97𝑺114𝑻116𝑼111𝑽167𝑾100𝑿140𝒀152𝒁146𝒂20𝒃-36𝒄108𝒅207𝒆63𝒇232𝒈66𝒉-106𝒊80𝒋162𝒌-74𝒍22𝒎-38𝒏-38𝒐74𝒒139𝒓18𝒔58𝒕46𝒗48𝒘44𝒙30𝒚50𝒛102𝛢177𝛣78𝛤154𝛥170𝛦113𝛧140𝛨126𝛩116𝛪127𝛫120𝛬170𝛭140𝛮140𝛯123𝛰116𝛱126𝛲133𝛳116𝛴124𝛵102𝛶94𝛷82𝛸114𝛹86𝛺147𝛼72𝛽154𝛿113𝜀51𝜁94𝜂24𝜃76𝜅43𝜆-54𝜇48𝜈50𝜉66𝜋43𝜌96𝜏50𝜐36𝜑28𝜒18𝜓144𝜔34𝜕96𝜖66𝜗116𝜘53𝜙125𝜚102𝜛39𝜜174𝜝69𝜞162𝜟168𝜠109𝜡142𝜢124𝜣108𝜤126𝜥118𝜦167𝜧140𝜨140𝜩124𝜪110𝜫123𝜬134𝜭108𝜮122𝜯112𝜰108𝜱80𝜲110𝜳87𝜴140𝜶58𝜷153𝜹115𝜺58𝜻93𝜼19𝜽62𝜿25𝝀-72𝝁42𝝂48𝝃61𝝅46𝝆100𝝉58𝝊38𝝋32𝝌11𝝍151𝝎39𝝏101𝝐74𝝑119𝝒53𝝓126𝝔94𝝕42ℎ-75".matchAll(/(\D)(-?\d+)/gu)].map(m => [m[1], +m[2]]));
    const hub = { "\u0302": 64, "\u0303": 106, "\u030C": 126, "\u0307": 119, "\u0308": 125,
                  "\u0304": 157, "\u0306": 140, "\u030A": 97, "\u20D7": 69 };
    for (const mo of document.querySelectorAll("mover[accent=true] > mo:last-child")) {
      const basis = mo.previousElementSibling;
      const dx = (basis && basis.localName === "mi" && ansatz.get(basis.textContent.trim())) || 0;
      // the height above merged double accents (ueber-akzent) is set in CSS
      const dy = mo.classList.contains("ueber-akzent") ? 0 : hub[mo.textContent.trim()] || 0;
      if (dx || dy) mo.style.translate = dx / 1000 + "em " + -dy / 1000 + "em";
    }
  }
  // lr(..., size: x) sets a fixed size in Typst, but the MathML only has
  // minsize: without maxsize the browser stretches the bracket over the whole
  // content (e.g. including underbraces)
  for (const mo of document.querySelectorAll("mo[minsize]")) mo.setAttribute("maxsize", mo.getAttribute("minsize"));
  // Stretch brackets only around tall content (fractions, matrices, sums,
  // integrals ...): Chrome adds extra spacing to stretched brackets, e.g.
  // before exponents as in (T - τ)^k
  const hoch = "mfrac, mtable, munderover, munder, mover:not([accent=true]), msubsup, msqrt, mroot";
  for (const mrow of document.querySelectorAll("mrow")) {
    const a = mrow.firstElementChild, b = mrow.lastElementChild;
    if (!a || a === b || a.localName !== "mo" || b.localName !== "mo") continue;
    if (!/^[(\[{|‖⟨]$/.test(a.textContent.trim())) continue;
    if ([...mrow.querySelectorAll(hoch)].some(e => e.localName !== "mtable" || e.querySelectorAll(":scope > mtr").length > 1)) continue;
    a.setAttribute("stretchy", "false");
    b.setAttribute("stretchy", "false");
  }
  // fixed image heights (image(height: 4cm)) are in pt in the HTML and would not
  // scale with the slide: convert to slide units (page width 841.89pt = 100 --e)
  for (const img of document.querySelectorAll(".folie img[style*='pt']")) {
    const m = /height:\s*([\d.]+)pt/.exec(img.getAttribute("style"));
    if (m) img.style.height = `calc(${(m[1] / 8.4189).toFixed(3)} * var(--e))`;
  }
  // convert the natural image size (width in pt as attribute) likewise
  for (const img of document.querySelectorAll(".folie img[width]:not([style*='width']):not([style*='height'])")) {
    img.style.width = `calc(${(img.getAttribute("width") / 8.4189).toFixed(3)} * var(--e))`;
    img.style.height = "auto";
  }
  // smaller text as the only content of a block: move the size to the block,
  // else the line height would stay that of the large text
  for (const s of document.querySelectorAll(".folie span[style^='font-size']")) {
    const p = s.parentElement;
    if (p.localName !== "div" || p.childNodes.length !== 1 || p.style.fontSize) continue;
    p.style.fontSize = s.style.fontSize;
    s.style.fontSize = "";
  }
  // collect the footnotes of a slide at the bottom above the footer
  for (const f of folien) {
    const noten = f.querySelectorAll(".fussnote");
    if (!noten.length) continue;
    const kasten = document.createElement("div");
    kasten.className = "fussnoten";
    noten.forEach(n => kasten.appendChild(n));
    f.querySelector(".inhalt").appendChild(kasten);
  }
  ausAdresse();
  modus(true);
})();
