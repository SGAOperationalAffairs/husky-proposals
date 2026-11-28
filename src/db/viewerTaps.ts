import type { Prisma } from "@/generated/prisma/client";
import { isPublic } from "./ideaSelects";

// The viewer's own support and participation, as public idea numbers (#102). It is how the
// wall and the idea page show a signed-in student's taps pressed on first paint. Never
// cached: the caller passes `session.user.id` and reads per request, outside every
// `use cache` function. It reads no names or emails. Two queries, however many taps.
type Db = Pick<Prisma.TransactionClient, "support" | "participation">;

const supportSelect = { idea: { select: { number: true } } } as const satisfies Prisma.SupportSelect;
const participationSelect = {
  idea: { select: { number: true } },
} as const satisfies Prisma.ParticipationSelect;

export async function viewerTaps(
  db: Db,
  userId: string,
  number?: number,
): Promise<{ supported: number[]; participating: number[] }> {
  const where = { userId, idea: { ...isPublic, ...(number ? { number } : {}) } };
  const [supports, participations] = await Promise.all([
    db.support.findMany({ where, select: supportSelect }),
    db.participation.findMany({ where, select: participationSelect }),
  ]);
  const numbers = (rows: { idea: { number: number | null } }[]) =>
    rows.flatMap((row) => (row.idea.number === null ? [] : [row.idea.number]));
  return { supported: numbers(supports), participating: numbers(participations) };
}
