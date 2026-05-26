# THINKLET Inventory Management

THINKLET の備品補充リクエストアプリと組み合わせて使う、研究室向けの在庫管理 Web ダッシュボードです。

## Features

- 備品マスタと現在庫の一覧表示
- 補充依頼の確認、承認、却下、発注済み、完了管理
- 在庫不足・緊急依頼の可視化
- 備品ごとの QR 文字列表示
- CSV エクスポート
- ブラウザの LocalStorage によるデモ用データ永続化

## Demo

`index.html` をブラウザで開くだけで動作します。

THINKLET 側のデモ QR 文字列:

| QR文字列 | 備品 |
| --- | --- |
| `SUPPLY:A4_PAPER` | A4コピー用紙 |
| `SUPPLY:NITRILE_GLOVE_M` | ニトリル手袋 M |
| `SUPPLY:ETHANOL_WIPES` | アルコールシート |
| `SUPPLY:BATTERY_AA` | 単三電池 |
| `SUPPLY:PIPETTE_TIPS_200` | ピペットチップ 200uL |

## Concept

日常業務で発生する「あとで補充依頼しよう」を、THINKLET でその場で登録し、管理者が Web 画面で確認・発注できる流れを想定しています。
