import { readFile, writeFile, mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { z } from "zod";
import { UserState } from "@/schemas";

const FILE = join(process.cwd(), "data", "state", "user.json");

const Patch = z.object({
  opportunities: z.record(z.string(), z.enum(["saved", "preparing", "applied", "result"]).nullable()).optional(),
  actions: z.record(z.string(), z.boolean()).optional(),
  salaryInput: z.record(z.string(), z.number()).optional(),
  checklist: z.record(z.string(), z.boolean()).optional(),
});

/** Merge a small patch into data/state/user.json (the only file the website writes). */
export async function POST(req: Request) {
  const patch = Patch.safeParse(await req.json());
  if (!patch.success) return Response.json({ error: patch.error.issues[0]?.message }, { status: 400 });

  let state: UserState = { opportunities: {}, actions: {}, salaryInput: {}, checklist: {} };
  try {
    state = UserState.parse(JSON.parse(await readFile(FILE, "utf8")));
  } catch {}

  for (const [id, v] of Object.entries(patch.data.opportunities ?? {})) {
    if (v === null) delete state.opportunities[id];
    else state.opportunities[id] = v;
  }
  Object.assign(state.actions, patch.data.actions ?? {});
  Object.assign(state.salaryInput, patch.data.salaryInput ?? {});
  for (const [id, v] of Object.entries(patch.data.checklist ?? {})) {
    if (v) state.checklist[id] = true;
    else delete state.checklist[id];
  }

  await mkdir(dirname(FILE), { recursive: true });
  await writeFile(FILE, JSON.stringify(state, null, 2) + "\n");
  return Response.json(state);
}
