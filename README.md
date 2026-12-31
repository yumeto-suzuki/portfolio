# Photography Portfolio (Static Site for GitHub Pages)

暗室の静謐さを意識した、写真ポートフォリオ用の静的Webサイトです。  
ビルド不要の純粋な HTML / CSS / JavaScript で構成されており、**GitHub Pages で維持費無料**で公開できます。

## 主な特徴
- **固定サイドナビゲーション**：左の `REN TAKAHASHI` / `works` / `archive` / `profile` はすべてのページで位置が変わらず、右側のステージのみ切り替わります。
- **1ページ目（Home）**：余計な文章を置かず、代表作1枚を大きく掲載。写真または `works` を選ぶとそのまま作品一覧へ切り替わります。
- **Works（縦長・極低速ループ＋手動操作）**：縦に並ぶフィルムストリップ行がごく緩やかなスピードで自動的に無限ループしつつ、縦スクロール・左右ドラッグ・トラックパッド横スワイプ・`Shift + ホイール`・左右キーによる手動操作も併用できます。
- **Profile / Archive 個別ページ**：プロフィール・SNSリンク・展示実績はそれぞれの個別ページにのみ掲載しています。

## 更新方法
1. 写真を長辺 1600px 程度にリサイズして `assets/images/` に置きます。
2. `js/data.js` の `artist` / `series` / `works` / `archive` / `profile` を編集します。
3. GitHub リポジトリへ反映（push）すると数分で公開サイトへ反映されます。
