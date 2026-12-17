// expect-error: Partial points of the solution of task 2.1 b) sum to 1, but its points are 2
#import "/src/lib.typ" as bmim: task, pt
#show: bmim.report(title: [T], authors: ([A],), show-solution: "bottom")
= One
#task(points: 1, description: [d], solution: [s #pt(1)])
= Two
#task([p],
  (points: 1, description: [a], solution: [s #pt(1)]),
  (points: 2, description: [b], solution: [s #pt(1)]),
)
