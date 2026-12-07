"use client";
import Link from "next/link";
import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { BusinessPage } from "@/lib/business/domain";
import { money, type Currency } from "@/lib/business/money";
export function BusinessInsights({ page }: { page: BusinessPage }) {
  const currencies = (page.summary.currencies ?? []) as Record<
      string,
      string
    >[],
    [selected, setSelected] = useState(""),
    currency = (selected ||
      currencies.find((c) => c.currency === page.settings.currency)?.currency ||
      currencies[0]?.currency ||
      "USD") as Currency,
    detail = page.detail ?? {},
    monthly = ((detail.monthly ?? []) as Record<string, string>[]).filter(
      (r) => r.currency === currency,
    ),
    aging = ((detail.aging ?? []) as Record<string, string>[]).filter(
      (r) => r.currency === currency,
    );
  return (
    <>
      <section className="glass workspace-panel">
        <div className="card-heading">
          <div>
            <h2>Monthly cash & billing</h2>
            <p className="chart-subtitle">
              Last 12 calendar months · {currency}
            </p>
          </div>
          <select
            aria-label="Chart currency"
            value={currency}
            onChange={(e) => setSelected(e.target.value)}
          >
            {currencies.map((s) => (
              <option key={s.currency}>{s.currency}</option>
            ))}
            {!currencies.length && <option>USD</option>}
          </select>
        </div>
        {monthly.length ? (
          <div style={{ height: 240, width: "100%", minWidth: 0 }}>
            <ResponsiveContainer>
              <BarChart
                data={monthly.map((r) => ({
                  ...r,
                  label: r.period?.slice(0, 7),
                  billed: Number(r.invoiced),
                  cash: Number(r.collected),
                  paid: Number(r.paidexpenses ?? r.paidExpenses ?? 0),
                }))}
                margin={{ top: 15, right: 0, bottom: 0, left: 0 }}
              >
                <CartesianGrid vertical={false} stroke="#abcfe41a" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#acc4d0", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  width={48}
                  tick={{ fill: "#acc4d0", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  cursor={{ fill: "#abcfe410" }}
                  contentStyle={{
                    background: "#122f3d",
                    border: "1px solid #abcfe430",
                    borderRadius: 12,
                    color: "#effaff",
                  }}
                  formatter={(v) => money(String(v), currency)}
                />
                <Bar
                  dataKey="billed"
                  name="Issued net credits"
                  fill="#617f91"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="cash"
                  name="Collections net refunds"
                  fill="#55d8f2"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
                <Bar
                  dataKey="paid"
                  name="Paid expenses"
                  fill="#64bdab"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={24}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="empty-state">
            Monthly trends appear after actual financial records exist.
          </p>
        )}
        <div className="business-chart-legend">
          <span>
            <i style={{ background: "#617f91" }} />
            Issued net credits
          </span>
          <span>
            <i style={{ background: "#55d8f2" }} />
            Collections net refunds
          </span>
          <span>
            <i style={{ background: "#64bdab" }} />
            Paid expenses
          </span>
        </div>
      </section>
      <div className="business-detail-grid">
        <section className="glass workspace-panel">
          <h2>Current receivable aging · {currency}</h2>
          {aging.map((r) => (
            <div className="business-related-row" key={r.bucket}>
              <span>{r.bucket}</span>
              <strong>{money(r.amount, currency)}</strong>
            </div>
          ))}
          {!aging.length && (
            <p>No current outstanding invoices in this currency.</p>
          )}
        </section>
        <section className="glass workspace-panel">
          <h2>Active retainer run rate</h2>
          {((detail.retainers ?? []) as Record<string, string>[]).map(
            (r, i) => (
              <div className="business-related-row" key={i}>
                <span>
                  {r.cadence} · {r.active} active
                </span>
                <strong>{money(r.amount, r.currency as Currency)}</strong>
              </div>
            ),
          )}
          {!((detail.retainers ?? []) as unknown[]).length && (
            <p>
              No enabled retainers. Run rate is separate from collected cash.
            </p>
          )}
          <Link href="/business/retainers">Manage recurring drafts</Link>
        </section>
      </div>
      <section className="glass workspace-panel">
        <h2>Client receivables · current</h2>
        {((detail.clients ?? []) as Record<string, string>[]).map((r, i) => (
          <Link
            className="business-related-row"
            key={i}
            href={"/business/clients/" + r.id}
          >
            <span>
              <strong>{r.name}</strong>
              <small>
                Invoiced {money(r.invoiced, r.currency as Currency)}
              </small>
            </span>
            <strong>
              {money(r.outstanding, r.currency as Currency)} outstanding
            </strong>
          </Link>
        ))}
        {!((detail.clients ?? []) as unknown[]).length && (
          <p>No issued client invoices yet.</p>
        )}
      </section>
      <div className="business-detail-grid">
        <section className="glass workspace-panel">
          <h2>Service billing · all time</h2>
          {((detail.services ?? []) as Record<string, string>[]).map((r, i) => (
            <div className="business-related-row" key={i}>
              <span>
                {r.name}
                <small>{r.documents} issued documents</small>
              </span>
              <strong>{money(r.invoiced, r.currency as Currency)}</strong>
            </div>
          ))}
          {!((detail.services ?? []) as unknown[]).length && (
            <p>
              Link catalog services to invoice lines to see service billing.
            </p>
          )}
        </section>
        <section className="glass workspace-panel">
          <h2>Project contribution basis</h2>
          {((detail.projects ?? []) as Record<string, string>[]).map((r) => (
            <Link
              className="business-related-row"
              key={r.id}
              href={"/business/projects/" + r.id}
            >
              <span>
                <strong>{r.name}</strong>
                <small>
                  Contract {money(r.contracted, r.currency as Currency)}
                  <br />
                  Current allocations{" "}
                  {money(r.allocated, r.currency as Currency)}
                  <br />
                  Paid costs in contract currency{" "}
                  {money(
                    r.paidexpenses ?? r.paidExpenses,
                    r.currency as Currency,
                  )}
                </small>
              </span>
            </Link>
          ))}
          {!((detail.projects ?? []) as unknown[]).length && (
            <p>No client projects linked yet.</p>
          )}
          <p>
            Project allocations are current verified invoice allocations. Costs
            in other currencies remain separate in the expense view. These
            figures are not a complete profit calculation.
          </p>
        </section>
      </div>
    </>
  );
}
