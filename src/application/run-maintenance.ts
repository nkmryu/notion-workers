import type { Temporal } from "temporal-polyfill";

import type { Dependencies } from "../config";
import type { DailyMaintenanceResult } from "./maintain-dailies";

import { maintainDailies } from "./maintain-dailies";

export interface MaintenanceSummary {
  readonly daily: DailyMaintenanceResult;
}

// 1 回の実行で今日の Daily を用意する。習慣は Daily のプロパティ（体重・起床時刻・就寝時刻・運動）
// として人が記入し、週・月のまとめは四半期ページへ手作業で統合する（2027-01-01 の再構成）。
export async function runMaintenance(
  { diary }: Dependencies,
  today: Temporal.PlainDate,
): Promise<MaintenanceSummary> {
  const daily = await maintainDailies(diary, await diary.listDailies(), today);

  return { daily };
}
