# 1週間の時計 🕐

子ども向けの **まる時計（24時間の円グラフ）スケジュール** ツールです。
1週間分（曜日ごと）の予定を入れて、**ねる時間がちゃんと確保できているか**をひと目で確認できます。

「遊ぶ・宿題・寝る」のメリハリをつけて、睡眠時間を守ることを目的にしています。

## できること

- **24時間のまる時計**に予定を色分け表示（0時が上、お昼12時が下）
- **曜日ごとに管理**（月〜日）。曜日タブにその日の睡眠時間が出るので1週間の睡眠を一覧
- **一括コピー**：ある曜日を「平日へ／週末へ／ぜんぶへ」コピー（ほぼ固定の予定づくりがラク）
- **目標睡眠スライダー**：足りない日は時計の真ん中が 😴、足りていれば 😊
- **かさなり（重複）検出**：予定が重なると一覧と曜日タブに ⚠ 表示
- **「あき◯h／オーバー」**で24時間に収まっているか確認
- **この曜日を印刷／週まとめを印刷**（壁に貼る用。週まとめは7曜日を1枚に）
- **保存は3通り**
  - ローカル保存（既定・設定不要）
  - 端末間どうき（任意・Firebase）
  - 書き出し／読み込み（サーバー不要のバックアップ）

## 使い方（ローカル）

ビルド不要。`index.html` をブラウザで開くだけで動きます。

```bash
git clone https://github.com/<あなたのユーザー名>/ichinichi-no-tokei.git
cd ichinichi-no-tokei
python3 -m http.server 8000   # → http://localhost:8000
```

## GitHub Pages で公開する

1. GitHub で新規リポジトリを作り、このフォルダの中身をすべて push。
2. **Settings → Pages** を開く。
3. Source を **Deploy from a branch**、Branch を `main` / フォルダ `/ (root)` にして Save。
4. 数十秒後 `https://<ユーザー名>.github.io/ichinichi-no-tokei/` で公開。

## データの保存と同期

### 1. ローカル保存（既定・なにもしなくてOK）
入力はその端末のブラウザ（`localStorage`）に自動保存され、次に開いても残ります。
端末・ブラウザをまたいだ同期はしません。

### 2. 書き出し／読み込み（いちばん手軽な持ち運び）
「せってい・どうき」の **書き出す** で `ichinichi-schedule.json` を保存し、
別の端末で **読み込む** から選べば、その内容を復元できます。サーバー不要で、どの端末でも使えます。

### 3. 端末間どうき（Firebase・任意）
同じ「家族コード」を入れた端末どうしが自動で同期します（スマホ・タブレット・PCなど）。
一度だけ無料の Firebase プロジェクトを作って設定を貼ります。

1. [Firebase コンソール](https://console.firebase.google.com/) でプロジェクトを作成（無料の Spark プランでOK）。
2. 左メニュー **Build → Firestore Database** から **データベースを作成**（リージョンを選び、まずはテストモードで開始でOK。下の注意も参照）。
3. プロジェクト設定（⚙）→ **マイアプリ** で **ウェブアプリ（</>）** を追加し、表示される `firebaseConfig` をコピー。
4. `js/config.js` を開き、`window.FIREBASE_CONFIG` に `apiKey` などを貼り付け。
5. アプリを開き、「せってい・どうき」で **家族コード**（例：`fam-xxxxxx`、「作る」で自動生成可）を入れて **つなぐ**。
6. ほかの端末でも同じコードで **つなぐ** と同期されます。

#### Firestore のセキュリティルール（推奨）
家族コードを知っている人だけがアクセスできれば十分な、家庭内向けの簡易ルール例です。
コードは推測されにくい長めの文字列にしてください。

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /schedules/{code} {
      allow read, write: if true;   // 家族コードを合言葉にする簡易運用
    }
  }
}
```

> より厳密に守りたい場合は Firebase Authentication（匿名ログイン等）と組み合わせ、
> 自分のドキュメントだけ許可するルールに変更してください。

## ファイル構成

```
ichinichi-no-tokei/
├── index.html        画面
├── css/styles.css    見た目
├── js/
│   ├── config.js     Firebase 設定（同期したいときだけ編集）
│   ├── cloud.js      同期ロジック（設定時のみ Firebase を読み込む）
│   └── app.js        予定・時計・保存のロジック
├── README.md
└── LICENSE
```

## カスタマイズのヒント

- カテゴリの種類・名前・色は `js/app.js` 先頭の `CATS`
- 初期テンプレートは `STARTER_WEEKDAY` / `STARTER_WEEKEND`
- 時間の刻みは15分単位（`fillTimeSelects` の `+= 15`）

## ライセンス

MIT License（[LICENSE](./LICENSE) を参照）。`LICENSE` 内の `<Your Name>` はご自身の名前に置き換えてください。
