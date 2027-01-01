# Notion Workers

Notion の Daily データベースを毎日整える GitHub Actions ジョブと、そのローカル CLI。ジョブは Cloudflare Workers の Cron（`cron/`）が毎日起動する。今日の Daily の作成とタイトルの整形だけを 1 回の実行で行う。Notion API へは `@notionhq/client` でアクセスする。

> **2027-01-02 再開**: GitHub workflow ファイルは削除済み（App に Workflows 権限が無く復旧不可）。代わりに Cloudflare Worker `notion-daily-worker` が直接 Notion API を叩いて今日の Daily を作る形で再開した（Cron: JST 2:23 / 7:23）。このリポジトリのコードはローカル CLI として残る。

## まず動かす

```sh
npm install                 # Node.js 24（.node-version）
cp .env.example .env        # NOTION_TOKEN・NOTION_DATA_SOURCE_ID を記入する（テンプレート ID は記入済み）
npm run maintain            # 定期処理を手元で 1 回だけ実行する
```

## 1 回の実行で何が起きるか

- 今日の Daily が無ければ、タイトル `27.01.01（金）` と `日付` プロパティを入れてテンプレートから作る
- 今日のページのタイトルが空・曜日違いなら整える
- 過去日・四半期ページ（`26.Q4` など）には触れない。ロックもゴミ箱への移動もしない

習慣（体重・起床時刻・就寝時刻・運動）は Daily のプロパティとして人が記入する。週・月のまとめは四半期ページへ手作業で統合する。どちらも自動処理の対象外（2027-01-01 の再構成。以前は習慣データベースと週・月まとめの転記・Refs を自動で行っていた）。

処理は冪等で、2:23 の後に 7:23 に再実行しても何もしない。

### Daily の判定

Daily データベースには四半期ページも入るため、種別列は使わずタイトルで判定する。日付タイトル（`27.01.01（金）`。曜日文字は日付同定に使わない）か空タイトル（テンプレート適用中、作成日の JST を使う）の行だけが Daily。それ以外は読み飛ばす。存在しない日付のタイトルは不整合として実行を止める。

`日付` はテンプレートの「今日」に任せず、コードがタイトルと同じ日付を作成時に書く。テンプレートの設定は API から読めないため。

## セットアップ

1. Node.js 24（`.node-version`）を用意し `npm install` を実行する
2. Notion Integration を作り、Daily データベースと日次テンプレートへアクセス権を付与する
3. Notion 側の繰り返しテンプレート設定をオフにする
4. `.env.example` を `.env` へコピーし、環境変数を記入する

| 環境変数 | 内容 |
|---|---|
| `NOTION_TOKEN` | Notion Integration のトークン（秘密） |
| `NOTION_DATA_SOURCE_ID` | Daily データベースの data source ID（秘密）。database ID ではない |
| `NOTION_TEMPLATE_ID` | 日次テンプレートのページ ID |

## 定期実行（Cloudflare Workers の Cron → GitHub Actions）

処理は `.github/workflows/maintain.yml` が GitHub Actions で動かす。起動の合図は Cloudflare Workers の Cron（`cron/`）が JST 2:23 と 7:23 に `workflow_dispatch` で送る。2:23 が本番、7:23 は失敗時の再試行。`maintain.yml` の schedule は同じ時刻に予備として置く（GitHub の schedule は数時間遅れ・取りこぼしがあるため本番にはしない）。

- Actions secrets に `NOTION_TOKEN`・`NOTION_DATA_SOURCE_ID` を登録する。テンプレート ID は workflow ファイルに直接定義している
- `concurrency` で同時実行を防ぐ。手元の `npm run maintain` はこの制御の外にあるので、定期実行の時刻と重ねない
- Worker は fine-grained PAT（対象はこのリポジトリだけ、Actions の Read and write）を secret `GITHUB_TOKEN` に置く

```sh
cd cron && npm ci && npx wrangler secret put GITHUB_TOKEN
cd cron && npm ci && npx wrangler deploy
```

## 動作確認

```sh
npm run typecheck
npm test
```

## コード構成

DDD の層で分けている。依存は `application → domain`、`infrastructure → domain` の一方向で、`domain/` は外部に依存しない。

```
src/
  main.ts            エントリポイント。「今日」を JST で 1 回だけ決める
  config.ts          合成ルート。環境変数を読み、infrastructure の実装を組み立てる
  domain/
    page.ts          ページへの操作（リネーム）の定数
    daily.ts         DailyPage エンティティとタイトル規則
    jst.ts           JST の暦日への変換
    diary-repository.ts  DiaryRepository インターフェース（一覧・作成・リネーム）
    testing.ts       ドメインのテスト用ファクトリ
  application/
    run-maintenance.ts   1 実行の流れ
    maintain-dailies.ts  今日の Daily の作成とタイトル整形
    page-actions.ts      リネームの計画と適用
    testing.ts           呼び出しを記録するインメモリのリポジトリ
  infrastructure/notion/
    diary-repository.ts  DiaryRepository の Notion SDK 実装
    page-mapping.ts      行 → DailyPage の写像、Daily 判定、日付プロパティ名
    pacing.ts            レート制限の待機
  shared/
    sequence.ts      mapSequentially と countBy
    lazy.ts          初回だけ計算するメモ化
cron/                Cloudflare Workers の Cron（dispatch だけ）
```

## 日付の扱い

- 日付は `Temporal.PlainDate`（暦日）で扱い、実行開始時に「今日」を JST で 1 回だけ決めて全処理へ渡す
- Notion の `created_time` は UTC の瞬間なので、JST の暦日へ落としてから使う
- Node 24 には Temporal が無いため `temporal-polyfill` を使う

## レート制限

Notion API の平均 3 req/s 制限に合わせ、書き込みは 350ms の間隔を空ける（`infrastructure/notion/pacing.ts`）。429 と 5xx は `@notionhq/client` が自動で再試行する。
