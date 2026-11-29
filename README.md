# Ameki Jump

雨纪 Ameki 的独立 Three.js 网页小游戏。按住空格、跳跃按钮或场景蓄力，松手后朝左上方或右上方的积木起跳。跳上平台得 1 分，连续踩中圆心依次得 2、4、6 分，普通落点会重置连击。最高分保存在当前浏览器。

## 本地试玩

```sh
npm ci
npm run dev
```

打开终端显示的本地网址。台面的小白点标出中心，蓄力时脚下的台子会微微下沉。

游戏有一段原创循环配乐。蓄力时会听到连续升高的滑音，进入圆心区间时音高变化会放缓。完美落地会响起一组铃音，连击时音调会升高。右上角可以开关声音，设置会保存在当前浏览器。触屏上可先点声音按钮，再开始蓄力。

路线里有像素弹射箱、晶矿方块、铁砧、魔方、电子钟以及小药罐、咖啡杯和珍珠奶茶杯等道具。踩中弹射箱圆心会自动跳到下一块台子，弹射落地得 1 分并保留已有连击。耳机盒落地时会向侧边开盖，并播放一小段旋律。

右上角的星星按钮可以让雨纪挥手、跳舞、伸懒腰、鞠躬或抱着抚摸雨花糖。雨花糖有时也会在背景地面睡觉。雨纪到达分数里程碑时会跳舞，按住蓄力可以打断待机动作。每次手动起跳时，前空翻和侧空翻各有 5% 的概率出现。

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
