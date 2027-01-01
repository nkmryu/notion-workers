import type { PageAction } from "../domain/page";
import type { DiaryRepository } from "../domain/diary-repository";

import { PAGE_ACTION_TYPE } from "../domain/page";
import { countBy, mapSequentially } from "../shared/sequence";

export interface PlannedPageAction {
  readonly pageId: string;
  readonly action: PageAction;
}

export interface PageActionCounts {
  readonly renames: number;
}

export function planPageActions(
  pageId: string,
  actions: readonly PageAction[],
): readonly PlannedPageAction[] {
  return actions.map(function (action) {
    return { pageId, action };
  });
}

export async function applyPageActions(
  diary: DiaryRepository,
  planned: readonly PlannedPageAction[],
): Promise<PageActionCounts> {
  await mapSequentially(planned, async function ({ pageId, action }) {
    switch (action.type) {
      case PAGE_ACTION_TYPE.rename:
        await diary.renamePage(pageId, action.title);
        break;
    }
  });

  const counts = countBy(planned, ({ action }) => action.type, [PAGE_ACTION_TYPE.rename]);

  return { renames: counts.rename };
}
