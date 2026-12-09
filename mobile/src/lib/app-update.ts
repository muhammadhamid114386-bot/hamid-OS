import { z } from "zod";

const testerUrl = z
  .string()
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        url.hostname === "appdistribution.firebase.google.com" &&
        !url.port &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  }, "Use the private Firebase install page.");
export const releaseSchema = z.object({
  android: z.object({
    version: z.string().regex(/^\d+\.\d+\.\d+$/),
    build: z.number().int().positive().max(2147483647),
    installUrl: testerUrl,
  }),
  announcement: z
    .object({
      id: z.string(),
      kind: z.enum(["android", "ota"]),
      version: z.string(),
      build: z.number().int().positive().optional(),
      runtimeVersion: z.string().optional(),
      updateId: z.string().optional(),
      createdAt: z.iso.datetime(),
    })
    .nullable()
    .optional(),
});
export type AppRelease = z.infer<typeof releaseSchema>["android"];
export type AppAnnouncement = NonNullable<
  z.infer<typeof releaseSchema>["announcement"]
>;
export function newerAndroidBuild(
  installedBuild: string | null,
  release: AppRelease | null,
) {
  if (!installedBuild || !/^\d+$/.test(installedBuild) || !release)
    return false;
  return release.build > Number(installedBuild);
}
export function restartBlock(pending: number, runningFocus: boolean) {
  if (pending > 0)
    return "Sync or review your pending changes before restarting.";
  if (runningFocus) return "Pause your focus session before restarting.";
  return "";
}
