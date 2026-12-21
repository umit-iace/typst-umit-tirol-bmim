// HTML export with slide-level 3: == is a subsection, the outline slide lists
// the subsections of the section, highlighting the current one or the one
// whose heading directly follows; dual("html") holds structure for HTML only
// expect-html: <h2>Folie A</h2>
// expect-html: <h2>Übersicht</h2><span class="logo">
// expect-html: <h2>Kapitel</h2><span class="logo">
// expect-html: <ol class="gliederung"><li class="aktiv"><span>Teil 1</span></li><li class="aktiv"><span>Teil 2</span></li></ol>
// expect-html: <ol class="gliederung"><li class="aktiv"><span>Teil 1</span></li><li class="blass"><span>Teil 2</span></li></ol>
// expect-html: <ol class="gliederung"><li class="blass"><span>Teil 1</span></li><li class="aktiv"><span>Teil 2</span></li></ol>
// expect-html: <h2>Folie B</h2>
#import "/src/lib.typ" as bmim

#show: bmim.slides(title: [Title], lang: "de", title-slide: none, slide-level: 3)

= Kapitel

#bmim.outline-slide(title: [Übersicht])

#bmim.dual("html", body: bmim.outline-slide(), [PDF only])

== Teil 1

=== Folie A

A

== Teil 2

#bmim.outline-slide()

=== Folie B

B
