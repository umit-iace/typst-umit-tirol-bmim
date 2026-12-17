// partial points are checked, but not shown without task-show-points
#import "/src/lib.typ" as bmim: task, pt
#show: bmim.exercise(course: [K], title: [T], authors: ([A],), show-solution: "inline")
#task(points: 3, description: [d], solution: [Ansatz #pt(1) $ x = 2 #pt(2) $])
