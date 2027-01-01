import type {
  DataSourceObjectResponse,
  PageObjectResponse,
  QueryDataSourceResponse,
} from "@notionhq/client";

import type { Temporal } from "temporal-polyfill";

import { isFullPage } from "@notionhq/client";

import { DailyPage } from "../../domain/daily";
import { parseDailyTitle } from "../../domain/daily";

// カレンダービューが日を決める日付プロパティ（2027-01-01 の再構成で date から改名）。
export const DAILY_DATE_PROPERTY_NAME = "日付";

type Row = QueryDataSourceResponse["results"][number];
type PageProperties = PageObjectResponse["properties"];
type DataSourceProperties = DataSourceObjectResponse["properties"];

function findTitlePropertyKey(
  properties: PageProperties | DataSourceProperties,
  owner: "ページ" | "data source",
): string {
  const titleEntry = Object.entries(properties).find(function ([, property]) {
    return property.type === "title";
  });

  if (titleEntry === undefined) {
    throw new Error(`${owner} に title 型のプロパティがありません`);
  }

  return titleEntry[0];
}

function parseTitle(properties: PageProperties): string {
  const property = properties[findTitlePropertyKey(properties, "ページ")];

  if (property === undefined || property.type !== "title") {
    throw new Error("タイトルプロパティの形式が不正です");
  }

  return property.title
    .map(function (item) {
      return item.plain_text;
    })
    .join("");
}

function requireFullPage(row: Row): PageObjectResponse {
  if (!isFullPage(row)) {
    throw new Error(`query 結果にページ以外が含まれています: ${row.id}`);
  }

  return row;
}

// ページ作成・リネームで送るタイトルの値。parseTitle の逆向きの写像。
export function createTitleProperty(title: string): {
  readonly title: [{ readonly type: "text"; readonly text: { readonly content: string } }];
} {
  return { title: [{ type: "text", text: { content: title } }] };
}

// ページ作成で送る日付の値。時刻もタイムゾーンも付けず、暦日だけを送る。
export function createDateProperty(date: Temporal.PlainDate): {
  readonly date: { readonly start: string };
} {
  return { date: { start: date.toString() } };
}

export function parseDataSourceTitleKey(dataSource: DataSourceObjectResponse): string {
  return findTitlePropertyKey(dataSource.properties, "data source");
}

export function toDailyPage(row: Row): DailyPage {
  const page = requireFullPage(row);
  const title = parseTitle(page.properties);

  return DailyPage.fromRecord({
    id: page.id,
    createdTime: page.created_time,
    title,
    isLocked: page.is_locked,
  });
}

// Daily データベースには四半期ページ（26.Q4 など）も入る。日付タイトルか空タイトル
// （テンプレート適用中）の行だけが Daily で、それ以外は処理対象にしない。
export function isDailyRow(row: Row): boolean {
  const title = parseTitle(requireFullPage(row).properties);

  return title === "" || parseDailyTitle(title) !== null;
}
