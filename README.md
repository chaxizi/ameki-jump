# Ameki Jump

雨纪 Ameki 的独立 Three.js 网页小游戏。按住空格、跳跃按钮或场景蓄力，松手后朝左上方或右上方的积木起跳。跳上平台得 1 分，连续踩中圆心依次得 2、4、6 分，普通落点会重置连击。最高分保存在当前浏览器。

## 本地试玩

```sh
npm ci
npm run dev
```

打开终端显示的本地网址。首跳蓄到合适力度时，目标平台的中心会亮起。

游戏有一段原创循环配乐。蓄力音会渐高，短提示音预告圆心区间，随后一声更亮的铃音提示松手。完美落地会响起一组铃音，连击时音调会升高。右上角可以开关声音，设置会保存在当前浏览器。触屏上可先点声音按钮，再开始蓄力。

路线里有像素弹射箱、会转动的魔方、显示设备当地时间的电子钟、小猫、小兔、窄纽扣和耳机充电盒。踩中弹射箱圆心会自动跳到下一块台子，弹射落地得 1 分并保留已有连击。耳机盒落地时会开盖并播放一小段旋律。

雨纪偶尔会在待机时挥手，到达 10、25、50 分和之后的整百分时会跳一小段舞。按住蓄力即可打断这些动作。每次起跳有约 10% 的概率前空翻，飞行路径和落点判定沿用普通跳跃。

## 构建

```sh
npm run build
npm run preview
```

产物位于 `dist/`，使用相对资源路径。推送到 `main` 后，[GitHub Actions](https://github.com/chaxizi/ameki-jump/actions/workflows/deploy.yml) 会构建并发布到 [GitHub Pages](https://chaxizi.github.io/ameki-jump/)。[个人网站的小游戏页面](https://chxizi.pages.dev/#/games/ameki-jump) 嵌入这个地址，游戏发布成功后刷新即可玩到新版。首次配置时，仓库的 Settings → Pages → Source 选择 GitHub Actions。

玩法和场景在 `src/game/`。`src/assets/ameki.glb` 来自已审阅的布偶版模型，合并了相同的内嵌贴图。建模源码和布料原图在 `art/ameki/`。

## 许可证

本项目原创源代码（含 `art/ameki/character.mjs`）、文档和项目图标 `src/assets/blocks-icon.png` 采用 [MIT 许可证](LICENSE)。

Ameki 角色形象及相关素材的再利用以相应权利人的授权为准。相关文件包括 `src/assets/ameki.glb`、`art/ameki/minky.png` 和包含角色的 `src/assets/playground.webp`。第三方依赖遵循各自的许可证。
