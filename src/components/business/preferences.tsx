"use client";
import { useState } from "react";
import { BusinessDialog, CurrencyField } from "./forms";
import { useBusiness } from "./provider";
import {
  businessCommandSchema,
  type BusinessPage,
} from "@/lib/business/domain";
export function BusinessPreferences({
  page,
  onClose,
}: {
  page: BusinessPage;
  onClose: () => void;
}) {
  const { mutate, busy, error } = useBusiness(),
    [currency, setCurrency] = useState(page.settings.currency),
    [timezone, setTimezone] = useState(page.settings.timezone),
    [validation, setValidation] = useState("");
  return (
    <BusinessDialog
      title="Business preferences"
      dirty={
        currency !== page.settings.currency ||
        timezone !== page.settings.timezone
      }
      onClose={onClose}
    >
      <form
        className="task-form"
        onSubmit={async (e) => {
          e.preventDefault();
          const p = businessCommandSchema.safeParse({
            action: "settings",
            currency,
            timezone,
          });
          if (!p.success) {
            setValidation(p.error.issues[0].message);
            return;
          }
          if (await mutate(p.data, page.revision)) onClose();
        }}
      >
        <CurrencyField value={currency} onChange={setCurrency} />
        <p>
          Your preferred reporting currency is selected first when available.
          Other currencies remain separate; no exchange rate is assumed.
        </p>
        <label>
          Business timezone
          <input
            required
            value={timezone}
            onChange={(e) => setTimezone(e.target.value)}
            placeholder="Asia/Karachi"
          />
        </label>
        <p>
          Report dates use this timezone. Existing payments retain their
          original timestamps.
        </p>
        {(validation || error) && <p role="alert">{validation || error}</p>}
        <button className="primary" disabled={busy}>
          Save preferences
        </button>
      </form>
    </BusinessDialog>
  );
}
