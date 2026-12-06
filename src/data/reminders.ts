import { z } from "zod";
import { Acknowledgment } from "@/lib/intelligence";
const schema = z.record(
  z.string(),
  z.object({ until: z.number(), action: z.enum(["snooze", "dismiss"]) }),
);
export const reminderRepository = {
  load(): Record<string, Acknowledgment> {
    try {
      return schema.parse(
        JSON.parse(localStorage.getItem("hamid-os.reminders.v1") ?? "{}"),
      );
    } catch {
      return {};
    }
  },
  save(value: Record<string, Acknowledgment>) {
    localStorage.setItem(
      "hamid-os.reminders.v1",
      JSON.stringify(
        Object.fromEntries(
          Object.entries(value)
            .filter(([, v]) => v.until > Date.now())
            .slice(-200),
        ),
      ),
    );
  },
};
