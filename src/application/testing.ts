import type { Temporal } from "temporal-polyfill";

import type { DiaryRepository } from "../domain/diary-repository";

import { DailyPage } from "../domain/daily";

// ユースケースのテスト用。呼び出しを順に記録するインメモリのリポジトリ。
export type RecordedCall =
  | { readonly method: "createDaily"; readonly title: string; readonly date: Temporal.PlainDate }
  | { readonly method: "renamePage"; readonly pageId: string; readonly title: string };

export interface FakeDiary extends DiaryRepository {
  readonly calls: readonly RecordedCall[];
}

export function createFakeDiary(options: { readonly dailies?: readonly DailyPage[] } = {}): FakeDiary {
  const calls: RecordedCall[] = [];

  return {
    calls,
    async listDailies() {
      return options.dailies ?? [];
    },
    async createDaily({ title, date }) {
      calls.push({ method: "createDaily", title, date });
      return DailyPage.fromRecord({
        id: `daily-${date.toString()}`,
        createdTime: "2026-12-31T00:00:00.000Z",
        title,
        isLocked: false,
      });
    },
    async renamePage(pageId, title) {
      calls.push({ method: "renamePage", pageId, title });
    },
  };
}
