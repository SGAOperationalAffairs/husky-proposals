import type { Prisma } from "@/generated/prisma/client";

// The site-wide switches (#213). One row, id 1, inserted by the migration; a null
// posting_paused_at means posting is open. Works with a client or a transaction client.
type Db = Pick<Prisma.TransactionClient, "siteSetting">;

const SETTINGS_ID = 1;

const postingSelect = { postingPausedAt: true } as const satisfies Prisma.SiteSettingSelect;

// A missing row reads as open, so posting fails open on the default ("default is off").
export async function readPostingPaused(db: Db): Promise<boolean> {
  const row = await db.siteSetting.findUnique({ where: { id: SETTINGS_ID }, select: postingSelect });
  return row?.postingPausedAt != null;
}

export type PostingSwitch = { postingPaused: boolean; pausedAt: string | null };

// Pausing keeps the time an earlier pause began, so the time shown is when posting stopped.
// Resuming clears it. Safe to repeat.
export async function setPostingPaused(db: Db, paused: boolean, now: Date): Promise<PostingSwitch> {
  await db.siteSetting.upsert({
    where: { id: SETTINGS_ID },
    create: { id: SETTINGS_ID },
    update: {},
    select: { id: true },
  });
  if (paused) {
    await db.siteSetting.updateMany({
      where: { id: SETTINGS_ID, postingPausedAt: null },
      data: { postingPausedAt: now },
    });
  } else {
    await db.siteSetting.update({
      where: { id: SETTINGS_ID },
      data: { postingPausedAt: null },
      select: { id: true },
    });
  }
  const row = await db.siteSetting.findUniqueOrThrow({ where: { id: SETTINGS_ID }, select: postingSelect });
  return {
    postingPaused: row.postingPausedAt !== null,
    pausedAt: row.postingPausedAt?.toISOString() ?? null,
  };
}
