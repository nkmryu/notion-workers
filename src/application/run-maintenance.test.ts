import { Temporal } from "temporal-polyfill";
import { describe, expect, it } from "vitest";

import { dailyOn } from "../domain/testing";
import { runMaintenance } from "./run-maintenance";
import { createFakeDiary } from "./testing";

const date = Temporal.PlainDate.from;

describe("runMaintenance", () => {
  it("今日の Daily が無ければ作る。過去日・四半期ページには触れない", async () => {
    const diary = createFakeDiary({
      dailies: [dailyOn("2026-12-31", { id: "d-1231" })],
    });

    const summary = await runMaintenance({ diary }, date("2027-01-01"));

    expect(diary.calls).toEqual([
      { method: "createDaily", title: "27.01.01（金）", date: date("2027-01-01") },
    ]);
    expect(summary.daily).toEqual({ created: 1, renames: 0 });
  });

  it("今日の Daily があれば何もしない（2:23 の後の 7:23 再実行）", async () => {
    const diary = createFakeDiary({
      dailies: [dailyOn("2026-12-31", { id: "d-1231" }), dailyOn("2027-01-01", { id: "d-0101" })],
    });

    await runMaintenance({ diary }, date("2027-01-01"));

    expect(diary.calls).toEqual([]);
  });

  it("今日の空タイトルページにタイトルを付ける", async () => {
    const diary = createFakeDiary({
      dailies: [dailyOn("2027-01-01", { id: "d-0101", title: "", createdTime: "2026-12-31T15:00:00.000Z" })],
    });

    const summary = await runMaintenance({ diary }, date("2027-01-01"));

    expect(diary.calls).toEqual([{ method: "renamePage", pageId: "d-0101", title: "27.01.01（金）" }]);
    expect(summary.daily).toEqual({ created: 0, renames: 1 });
  });
});
