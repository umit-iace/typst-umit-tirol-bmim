// HTML export with the option html: own marker kind (with convert), own
// outline, head and tail
// expect-html: <div class="eigen eingabe"><strong>fett</strong></div>
// expect-html: <p class="kopf">head</p><main id="folien">
// expect-html: <p class="fuss">tail</p><script>
// expect-html: <p class="gl">0: Erster, Zweiter</p>
#import "/src/lib.typ" as bmim

#show: bmim.slides(
  title: [Title],
  title-slide: none,
  html: (
    markers: (eigen: (data, convert) => html.elem("div", attrs: (class: "eigen eingabe"), convert(data.body))),
    outline: (title, entries, active) => html.elem("p", attrs: (class: "gl"), [#active: #entries.join(", ")]),
    head: html.elem("p", attrs: (class: "kopf"), [head]),
    tail: html.elem("p", attrs: (class: "fuss"), [tail]),
  ),
)

#bmim.outline-slide(cover-lvl: 2)

= Erster

== Folie

#bmim.dual("eigen", [PDF], body: [*fett*])

= Zweiter
