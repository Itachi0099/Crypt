export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || !process.env.DATABASE_URL) return;

  const { resumeRunningInvestigations } = await import("./lib/investigations");
  void resumeRunningInvestigations().catch((error: unknown) => {
    console.error("Could not resume Crypt investigations", error);
  });
}
