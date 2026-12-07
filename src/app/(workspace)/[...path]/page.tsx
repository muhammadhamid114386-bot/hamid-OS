import { notFound } from "next/navigation";
import {
  TasksView,
  MyDayView,
  ProjectsView,
  PlannerView,
  AnalyticsView,
  GoalsView,
  ActivityView,
} from "@/components/workspace-views";
import { AssistantView } from "@/components/assistant";
import { SettingsView } from "@/components/settings";
import { BusinessRouter } from "@/components/business/router";
export default async function Page({
  params,
}: {
  params: Promise<{ path: string[] }>;
}) {
  const { path } = await params;
  if (path[0] === "business") return <BusinessRouter path={path.slice(1)} />;
  if (path.length === 2 && path[0] === "projects")
    return <ProjectsView projectId={path[1]} />;
  if (path.length !== 1) notFound();
  switch (path[0]) {
    case "today":
      return <MyDayView />;
    case "tasks":
      return <TasksView />;
    case "projects":
      return <ProjectsView />;
    case "planner":
      return <PlannerView />;
    case "analytics":
      return <AnalyticsView />;
    case "goals":
      return <GoalsView />;
    case "activity":
      return <ActivityView />;
    case "assistant":
      return <AssistantView />;
    case "settings":
      return <SettingsView />;
    default:
      notFound();
  }
}
