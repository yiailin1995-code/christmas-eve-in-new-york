# 纽约圣诞夜

[English](README.md) · **[打开正式网站](https://new-york-christmas-eve.vercel.app)**（多人） · [GitHub Pages 版](https://yiailin1995-code.github.io/christmas-eve-in-new-york/)（单人）

![三维还原的洛克菲勒中心圣诞树夜景](assets/preview.jpg)

在浏览器里逛洛克菲勒中心圣诞树，手机和电脑都能玩。换上冬装，在雪中的广场散步，看亮灯和烟花，和朋友摆姿势合影，再存一张明信片。

- **不用编译，也不用安装。** 使用原生 ES 模块，three.js 和 supabase-js 已附在里面。
- **模型由程序生成。** 人物、服装、建筑和圣诞树都是算出来的，只有大厦正门和橱窗用了照片。
- **配乐和音效。** 公版圣诞歌由 Web Audio 实时演奏。
- **多人同场可以自选。** 连上你自己的 Supabase 项目后才会开启。
- **支持简体中文和英文。**

## 在电脑上运行

```bash
git clone https://github.com/yiailin1995-code/christmas-eve-in-new-york.git
cd christmas-eve-in-new-york
python3 -m http.server 5199 --bind 127.0.0.1
```

打开 http://localhost:5199 。网址后加 `?lang=zh` 或 `?lang=en` 指定语言，加 `?q=low`、`?q=mid` 或 `?q=high` 指定画质。

## 开启多人同场

1. 新建一个 [Supabase](https://supabase.com) 项目，在 SQL 编辑器里执行一次 [supabase/schema.sql](supabase/schema.sql)。
2. 把项目网址和**可公开的** publishable key 填进 [src/config.js](src/config.js)。不要填 secret key，因为每位访客都能看到这个文件。
3. 重新打开网页，走进广场后会显示在线人数。

每个广场 16 人，满了自动开下一个。昵称、造型和位置只会传给同一个广场的人，不写进数据库。

## 放到网上

把整个文件夹上传到任意静态网站服务，放在域名根目录或子目录都可以。也可以直接用 GitHub Pages：在你的副本里打开 Settings → Pages，选择从 `main` 分支发布。

搜索引擎和链接预览使用的网址目前指向上面的正式网站。要换成自己的，请修改 `tools/site.mjs` 里的 `origin`，再执行：

```bash
node tools/site.mjs
node tools/check-site.mjs
```

## 代码在哪里

| 路径 | 内容 |
| --- | --- |
| `src/main.js` | 画质分级、镜头、输入、拍照输出、主循环 |
| `src/tree.js`、`src/ceremony.js`、`src/fireworks.js` | 圣诞树、亮灯仪式、烟花 |
| `src/plaza.js`、`src/rink.js`、`src/city.js`、`src/tower.js`、`src/saks.js` | 广场、冰场和建筑 |
| `src/avatar.js`、`src/cloth.js`、`src/hair.js` | 人物、服装和发型 |
| `src/photo.js`、`src/freecam.js`、`src/views.js` | 拍照点、自由拍、观景位置 |
| `src/net.js`、`src/others.js` | 多人同场 |
| `src/music.js`、`src/bang.js`、`src/shutter.js` | 配乐和音效 |
| `tools/` | 生成模型和页面的程序。`node tools/bake.mjs` 重新生成 `assets/figures.bin`，约需两分钟 |

场景各部分参考的实景资料见 [docs/scene-notes.zh.md](docs/scene-notes.zh.md)。

## 授权

代码采用 [MIT 授权](LICENSE)，可以使用、修改和商用，保留版权声明即可。照片、声音和程序库沿用各自的授权，见 [THIRD_PARTY.md](THIRD_PARTY.md)。大厦正门照片由 Tony Hisgett 拍摄，采用 CC BY 2.0，发布副本时请保留 `credits.html` 和署名。

这是非官方的爱好者作品，与洛克菲勒中心、萨克斯第五大道等场景中出现的机构没有关联。
