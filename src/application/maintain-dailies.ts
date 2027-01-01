import type { Temporal } from "temporal-polyfill";

import type { DailyPage } from "../domain/daily";
import type { DiaryRepository } from "../domain/diary-repository";
import type { PageActionCounts } from "./page-actions";

import { formatDailyTitle, shouldCreateTodayPage } from "../domain/daily";
import { applyPageActions, planPageActions } from "./page-actions";

export interface DailyMaintenanceResult extends PageActionCounts {
  readonly created: number;
}

// Daily を最新状態にする: 今日の分が無ければ作り、今日の分のタイトルを整える。
// 過去日・四半期ページには触れない（四半期への統合は手作業、2027-01-01 の再構成）。
export async function maintainDailies(
  diary: DiaryRepository,
  dailies: readonly DailyPage[],
  today: Temporal.PlainDate,
): Promise<DailyMaintenanceResult> {
  const created = shouldCreateTodayPage(dailies, today)
    ? [await diary.createDaily({ title: formatDailyTitle(today), date: today })]
    : [];
  const actions = dailies.flatMap(function (daily) {
    return planPageActions(daily.id, daily.decideActions(today));
  });
  const counts = await applyPageActions(diary, actions);

  return { created: created.length, ...counts };
}
