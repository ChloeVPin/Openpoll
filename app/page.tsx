import { connection } from "next/server";
import { Create } from "@/components/create";
import { Notice } from "@/components/notice";
import { setupProblem } from "@/lib/database";

export default async function Home() {
  await connection(); // The settings are read when someone visits, not when the app is built
  const problem = await setupProblem();
  if (!problem) return <Create />;

  return (
    <Notice title="Openpoll is not set up yet">
      <p>{problem}</p>
      <p>The README has every step.</p>
    </Notice>
  );
}
