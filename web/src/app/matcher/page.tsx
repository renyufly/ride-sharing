import MatcherWorkspace from "./MatcherWorkspace";

export default async function MatcherPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string | string[] }>;
}) {
  const { mode } = await searchParams;
  const initialMode = mode === "simulation" ? "simulation" : "live";

  return <MatcherWorkspace key={initialMode} initialMode={initialMode} />;
}
