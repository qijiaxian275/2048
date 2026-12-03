# 2048

把相同的数字碰在一起，合成更大的数字，直到出现 2048。

## 怎么玩

1. 打开 https://qijiaxian275.github.io/2048/ 。
2. 用方向键或 WASD 移动全部方块。手机上滑动棋盘。
3. 两个相同数字撞在一起会合成一个。分数加上合成后的数字。
4. 这一步如果棋盘有变化，空位上会出现一个 2，大约十分之一的机会是 4。
5. 出现 2048 就赢了。选 **继续游戏** 可以接着合。选 **再来一局** 重新开始。
6. 棋盘没有空位，而且相邻格子没有相同数字时，这局结束。
7. **撤销** 回到上一步。刚点过 **新游戏** 时，撤销会回到点之前的那一局。
8. 最高分记在这台浏览器里。撤销不会把它降下来。

在仓库根目录运行 `python3 -m http.server`，用它打印的地址在本地打开。运行 `node --test` 检查规则。

## 文件

- `index.html` 是页面。`favicon.ico` 是标签图标。
- `css/style.css` 是布局、颜色和动画。
- `js/game.js` 是棋盘、移动、合并、生成和胜负。
- `js/ui.js` 把局面画到页面上。
- `js/main.js` 接按键、滑动、分数和按钮。
- `test/game.test.js` 是规则测试。
- `docs/DESIGN.md` 写类型、模块和规则。
- `docs/DECISIONS.md` 记录做这些选择的原因。
- `.github/workflows/pages.yml` 在 `main` 上跑测试，并部署到 GitHub Pages。

## 发布

推到 `main` 之后，Actions 会先跑 `node --test`，通过后再部署。

第一次要在仓库的 Settings > Pages 里把 Source 选成 GitHub Actions。部署完成后的地址是 https://qijiaxian275.github.io/2048/ 。
