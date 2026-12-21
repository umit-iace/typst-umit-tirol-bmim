// expect-error: Option 'slide-level' must be one of [2, 3], but was set to 4
#import "/src/lib.typ" as bmim
#show: bmim.slides(title: [Title], slide-level: 4)
= A
