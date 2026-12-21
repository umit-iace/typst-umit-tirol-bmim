// expect-error: Option 'html.markers' must be a dictionary of functions, but was set to (eigen: "x")
#import "/src/lib.typ" as bmim
#show: bmim.slides(title: [Title], html: (markers: (eigen: "x")))
= A
