/** Only explicit, one-shot local reminders. No emergency reliability promise. */
export function reminderSeconds(minutes: number): number {
  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) throw new Error("Choose 1 to 1,440 minutes.");
  return Math.round(minutes * 60);
}
export function isConfiguredProjectId(value: unknown): value is string {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) && value !== "00000000-0000-0000-0000-000000000000";
}
