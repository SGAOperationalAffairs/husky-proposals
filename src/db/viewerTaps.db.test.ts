import { expect, it } from "vitest";
import { describeWithDatabase } from "@/db/testing/database";
import { buildParticipation, buildSupport } from "@/db/testing/factories";
import { ideas, users } from "@/db/testing/fixtures";
import { withCountedSeed } from "@/db/testing/countQueries";
import { withSeed } from "@/db/testing/seededTransaction";
import { viewerTaps } from "./viewerTaps";

// The viewer's own taps against Postgres (#102), inside the seed's rolled-back transaction.
// The seed gives Maya a support on #151 and no participation.
const maya = users.student.id;

describeWithDatabase("viewer taps (#102)", () => {
  it("returns exactly the viewer's own support and participation numbers", async () => {
    await withSeed(async (tx) => {
      await tx.participation.create({
        data: buildParticipation({ userId: maya, ideaId: ideas.lateNightDining.id }),
      });
      const taps = await viewerTaps(tx, maya);
      expect(taps.supported).toEqual([ideas.walkSignal.number]);
      expect(taps.participating).toEqual([ideas.lateNightDining.number]);
    });
  });

  it("never returns another student's rows", async () => {
    await withSeed(async (tx) => {
      // Priya participates in #103 and Chris and Priya support it, in the seed. Maya does neither.
      const taps = await viewerTaps(tx, maya);
      expect(taps.supported).not.toContain(ideas.foodPantry.number);
      expect(taps.participating).toEqual([]);
    });
  });

  it("leaves out a support on an idea that is not public", async () => {
    await withSeed(async (tx) => {
      await tx.support.create({ data: buildSupport({ userId: maya, ideaId: ideas.pending.id }) });
      const taps = await viewerTaps(tx, maya);
      expect(taps.supported).toEqual([ideas.walkSignal.number]);
    });
  });

  it("limits the result to one idea when a number is given", async () => {
    await withSeed(async (tx) => {
      await tx.support.create({ data: buildSupport({ userId: maya, ideaId: ideas.lateNightDining.id }) });
      expect((await viewerTaps(tx, maya, ideas.lateNightDining.number!)).supported).toEqual([
        ideas.lateNightDining.number,
      ]);
      expect((await viewerTaps(tx, maya, ideas.printCredits.number!)).supported).toEqual([]);
    });
  });

  it("gives empty lists for an unknown user", async () => {
    await withSeed(async (tx) => {
      expect(await viewerTaps(tx, "00000000-0000-4000-8000-00000000ffff")).toEqual({
        supported: [],
        participating: [],
      });
    });
  });

  it("runs two queries however many taps there are", async () => {
    await withCountedSeed(async (tx, queries) => {
      await viewerTaps(tx, maya);
      expect(queries.count).toBe(2);

      await tx.support.createMany({
        data: [ideas.lateNightDining, ideas.printCredits, ideas.refillStations, ideas.foodPantry].map(
          (idea) => buildSupport({ userId: maya, ideaId: idea.id }),
        ),
      });
      queries.reset();
      const taps = await viewerTaps(tx, maya);
      expect(taps.supported).toHaveLength(5);
      expect(queries.count).toBe(2);
    });
  });
});
