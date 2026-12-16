// expect-error: Argument 'name' of background-image must be one of
#import "/src/lib.typ" as bmim
#show: bmim.report(title: [T], authors: ([A],))
#bmim.background-image(name: "foo")
