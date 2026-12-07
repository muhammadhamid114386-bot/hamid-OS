"use client";
import Link from "next/link";
import { BusinessProvider } from "./provider";
import { BusinessList, RelationshipDetail } from "./crm";
import { CommercialList, CommercialDetail } from "./commercial";
import {
  PaymentList,
  PaymentDetail,
  ExpensePage,
  BusinessDashboard,
} from "./finance";
import { ClientProjects } from "./projects";
import { DocumentsPage } from "./documents";
import { AssistantView } from "../assistant";
import { RecurringBusiness } from "./recurring";
import { WorkflowSettings } from "../workflow-settings";
export function BusinessRouter({ path }: { path: string[] }) {
  const resource = path[0] ?? "dashboard";
  let content: React.ReactNode;
  if (["clients", "leads"].includes(resource) && path[1])
    content = (
      <RelationshipDetail
        resource={resource as "clients" | "leads"}
        id={path[1]}
      />
    );
  else if (["quotes", "invoices", "credits"].includes(resource))
    content = path[1] ? (
      <CommercialDetail
        key={path.join("/")}
        resource={resource as "quotes" | "invoices" | "credits"}
        id={path[1]}
      />
    ) : (
      <CommercialList
        key={resource}
        resource={resource as "quotes" | "invoices" | "credits"}
      />
    );
  else if (resource === "payments")
    content = path[1] ? (
      <PaymentDetail key={path[1]} id={path[1]} />
    ) : (
      <PaymentList />
    );
  else if (resource === "expenses") content = <ExpensePage />;
  else if (resource === "dashboard" || resource === "revenue")
    content = <BusinessDashboard revenue={resource === "revenue"} />;
  else if (resource === "projects")
    content = <ClientProjects key={path[1] ?? "list"} id={path[1]} />;
  else if (resource === "documents") content = <DocumentsPage />;
  else if (resource === "assistant") content = <AssistantView />;
  else if (resource === "retainers") content = <RecurringBusiness />;
  else if (resource === "automations")
    content = (
      <div className="business-page">
        <WorkflowSettings />
      </div>
    );
  else if (
    [
      "clients",
      "leads",
      "services",
      "profiles",
      "contacts",
      "activity",
    ].includes(resource)
  )
    content = <BusinessList key={resource} resource={resource} />;
  else content = <p>This business page is not available.</p>;
  return (
    <BusinessProvider>
      <div className="business-area">
        <div className="business-subnav">
          <Link href="/">Personal OS</Link>
          <span>/</span>
          <Link href="/business">Business</Link>
          <Link href="/business/profiles">Sender profiles</Link>
          <Link href="/business/activity">Activity</Link>
        </div>
        {content}
      </div>
    </BusinessProvider>
  );
}
