import { WorkspaceData, Task, dateKey, shiftDate } from "@/lib/domain";
export function createSeed(now = new Date()): WorkspaceData {
  const today = dateKey(now);
  const workspaceId = "hamid-personal";
  const names = [
    "Shape the dashboard experience",
    "Build the atmosphere engine",
    "Polish the navigation system",
    "Connect weather conditions",
    "Design the task detail drawer",
    "Set up project architecture",
    "Create the design tokens",
    "Map the founder workflow",
    "Refine the portfolio homepage",
    "Curate selected case studies",
    "Write the about page",
    "Review mobile layouts",
    "Design project thumbnails",
    "Define the typography system",
    "Export optimized imagery",
    "Audit portfolio accessibility",
    "Prepare the client presentation",
    "Explore homepage directions",
    "Build the responsive header",
    "Review client feedback",
    "Create the contact experience",
    "Set up the component library",
    "Collect brand references",
    "Map the sitemap",
    "Draft outreach sequence",
    "Research potential partners",
    "Follow up with warm leads",
    "Review this week’s pipeline",
    "Build the lead tracker",
    "Refine the offer",
    "Write discovery questions",
    "Plan next week’s priorities",
  ];
  const categories: Task["category"][] = [
    "Development",
    "Design",
    "Client work",
    "Outreach",
  ];
  const tasks: Task[] = names.map((title, i) => {
    const project = Math.floor(i / 8);
    const done = i % 8 >= 4;
    const due = done
      ? shiftDate(today, -(i % 4))
      : shiftDate(today, (i % 4) - 1);
    return {
      id: `task-${i + 1}`,
      workspaceId,
      title,
      description:
        "Move this work forward with a clear, thoughtful first version. Review the details and keep the scope focused.",
      projectId: `project-${project + 1}`,
      status: done
        ? "Done"
        : i % 8 === 0
          ? "In progress"
          : i % 8 === 3
            ? "Backlog"
            : i === 9
              ? "Blocked"
              : "To do",
      priority: i % 4 === 0 ? "High" : i % 3 === 0 ? "Low" : "Medium",
      due,
      minutes: [45, 60, 30, 90][i % 4],
      category: categories[project],
      tags: [project === 0 ? "product" : "next step"],
      checklist: [
        { id: `check-${i}-1`, title: "Prepare a first draft", done },
        { id: `check-${i}-2`, title: "Review and refine", done },
      ],
      repeat: "Never",
      completedAt: done ? `${due}T09:00:00+05:00` : undefined,
      visibility: "personal",
    };
  });
  // A few completed tasks are explicitly scheduled for today, so the overview is derived from records.
  tasks[4].due = today;
  tasks[4].completedAt = `${today}T08:00:00+05:00`;
  tasks[12].due = today;
  tasks[12].completedAt = `${today}T08:15:00+05:00`;
  return {
    version: 1,
    tasks,
    projects: [
      ["HAMID OS", "A calm command center for ambitious work.", "Development"],
      [
        "Portfolio refresh",
        "A considered home for the work that matters.",
        "Design",
      ],
      [
        "Northstar website",
        "A focused digital experience for a new brand.",
        "Client work",
      ],
      [
        "Outreach system",
        "Build meaningful connections, consistently.",
        "Outreach",
      ],
    ].map(([name, description, category], i) => ({
      id: `project-${i + 1}`,
      workspaceId,
      name,
      description,
      category: category as Task["category"],
      status: i === 3 ? "Paused" : "Active",
      start: shiftDate(today, -14),
      target: shiftDate(today, 7 + i * 4),
      notes: "Keep the experience simple. Make every detail earn its place.",
      milestones: [
        { title: "Discovery & direction", done: true },
        { title: "Design & build", done: false },
        { title: "Review & launch", done: false },
      ],
    })),
    goals: [
      {
        id: "goal-1",
        name: "Make space for deep work",
        description: "Protect time for the work only you can do.",
        category: "Personal",
        current: 12,
        target: 20,
        unit: "hours",
        deadline: shiftDate(today, 15),
      },
      {
        id: "goal-2",
        name: "Ship the first chapter",
        description: "Take HAMID OS from an idea to a useful daily tool.",
        category: "Professional",
        current: 3,
        target: 5,
        unit: "milestones",
        deadline: shiftDate(today, 14),
      },
      {
        id: "goal-3",
        name: "Start meaningful conversations",
        description: "Reach out to founders and collaborators.",
        category: "Professional",
        current: 8,
        target: 15,
        unit: "conversations",
        deadline: shiftDate(today, 21),
      },
    ],
    activity: [
      {
        id: "activity-1",
        text: "Task detail drawer completed",
        at: new Date(now.getTime() - 25 * 60000).toISOString(),
        kind: "task",
      },
      {
        id: "activity-2",
        text: "A little time for deep work",
        at: new Date(now.getTime() - 70 * 60000).toISOString(),
        kind: "focus",
      },
      {
        id: "activity-3",
        text: "HAMID OS direction established",
        at: new Date(now.getTime() - 135 * 60000).toISOString(),
        kind: "project",
      },
    ],
    sessions: Array.from({ length: 7 }, (_, i) => ({
      id: `session-${i}`,
      date: shiftDate(today, -i),
      minutes: [85, 120, 90, 150, 60, 75, 45][i],
    })),
    preferences: {
      mood: "auto",
      weather: "live",
      reducedMotion: false,
      intensity: 85,
      capacity: 6,
      workStart: "09:00",
      workEnd: "17:00",
      weekStart: "Monday",
      defaultView: "list",
      reminders: true,
      speakBriefing: true,
    },
  };
}
