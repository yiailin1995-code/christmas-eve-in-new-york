# 场景参考资料

## 2026 年 12 月场景更新

- [当年树木资料](https://www.rockefellercenter.com/magazine/arts-culture/rockefeller-center-christmas-tree/)与[官方圣诞树页面](https://www.rockefellercenter.com/holidays/rockefeller-center-christmas-tree/)记录了来自 West Edmeston 的挪威云杉。模型以台座上方 76 英尺为树身高度，树冠宽约 50 英尺，另有 70 尖水晶星。中高画质预算为 52,000 个灯点，低画质为 22,000 个。程序生成枝叶和灯点会有少量差异。
- [中心历史](https://www.rockefellercenter.com/history/)记载 12 尊天使和六英尺长的号角。由海峡花园往西看，右侧是 620 Fifth Avenue，左侧是 610 Fifth Avenue。模型以米为单位，+X 朝第 50 街、+Z 朝第五大道，使用广场局部坐标。街距和建筑轮廓经过简化。
- [冰场 90 周年](https://www.rockefellercenter.com/magazine/best-of-nyc/celebrate-the-rink-at-rockefeller-center-90th-anniversary/)与[十二月活动指南](https://www.rockefellercenter.com/magazine/events/things-to-do-in-new-york-city-in-december/)是木屋和 Saks 灯光秀的参考。两间木屋的位置、材质、街面招牌、橱窗剪影及灯光图案均为创作性重现。灯光秀不含现场音乐，开启系统减少动态效果后固定展示。
- 进入拍照后，可左右滑动机位列表。选择「第五大道」可背对 Saks 合影。每组最多五人，竖版视角依人数调整。多人测试可在不同浏览器用邀请链接进入同一广场，检查站位、倒计时、明信片姓名与离场后重新排队。此操作会连接到配置的 Supabase 项目。

### 第二版的取景与参考资料

- [洛克菲勒广场 30 号](https://www.rockefellercenter.com/leasing/30-rockefeller-plaza/)的模型采用阶梯式退台、垂直窗带与石灰石色的壁柱。入口参考[《智慧》](https://www.rockefellercenter.com/art-directory/wisdom/)和[《声音》与《光》](https://www.rockefellercenter.com/art-directory/sound-and-light/)的构图，第三版另行重建。塔身比例、窗距、门框及浮雕细节为目视近似。
- 44 扇展示窗分布在海峡花园、冰场两侧街面与第五大道。参考 [FAO Schwarz 的玩具展示](https://www.rockefellercenter.com/magazine/shopping/fao-schwarz-is-open/)与 [Saks 2026 年发布的节庆主题](https://www.prnewswire.com/news-releases/saks-fifth-avenue-unveils-main-character-energy-holiday-campaign-celebrating-the-joy-and-magic-of-the-season-302906341.html)。六扇中央橱窗有独立场景。陈列、动态图案与商店位置经过艺术化处理。
- 冰面依[公开尺寸](https://gocity.com/en/new-york/attractions/the-rink-rockefeller-center)取 122 × 59 英尺，周边参考 [Skate House](https://www.rockefellercenter.com/magazine/best-of-nyc/the-new-skate-house-at-the-rink/)。围板、冰刀刻痕、滑行轨迹与冰场休息室由程序建立。
- [普罗米修斯](https://www.rockefellercenter.com/art-directory/prometheus/)在第二版沿用第一版的人物模型。依[雕塑及喷泉介绍](https://www.rockefellercenter.com/magazine/arts-culture/prometheus-sculpture-story-rock-center/)调整金箔、火焰、黄道环、岩石、刻字墙与水池。
- 「大厦正门」「玩具橱窗」「冰上金像」让固定拍照点增至八个。「冰上金像」的入口在冰场栏杆旁，合照时整组角色会移至冰面，退出后回到入口。自由散步范围仍在街面。所有机位共用原有的多人连接协议，两端需使用同一版本才能识别新增的机位。

### 第三版的入口、金像与换装

- 入口参考[纽约市地标保护委员会的 2026 年简报](https://www.nyc.gov/assets/lpc/downloads/pdf/presentation-materials/20260915/30-Rockefeller-Plaza.pdf#page=3)。从广场看向正门，中央人物、圆规、铭文和玻璃砖依序向下排列。石柱、侧面窗带、内凹门厅及旋转门分层建模。
- 正门的局部表面纹理由 Tony Hisgett 的 [GE Building at Rockefeller Center](https://commons.wikimedia.org/wiki/File:GE_Building_at_Rockefeller_Center_(6214707516).jpg) 提供。照片摄于 2011 年，采用 [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) 授权。模型利用照片中的浮雕与玻璃，调整透视、起伏、映射和夜景照明。发布时请一并保留 `assets/entrance-hisgett.jpg`、`credits.html` 和网页署名。
- 依[正面](https://commons.wikimedia.org/wiki/File:NYC-RC-Prometheus.jpg)及[侧面照片](https://commons.wikimedia.org/wiki/File:Prometheus_at_Rockefeller_Center_by_David_Shankbone.jpg)重新建构金像、火焰与山形底座。倾斜的黄道环、浮雕、喷泉及水幕在 `src/details.js` 生成。尺寸、人物细节和灯光为目视近似，未使用实物扫描。
- 网页从 `look.glove.color` 读取手套颜色。缺少字段的旧造型会依围巾、帽子、炭黑的顺序还原原色。新造型只接受色板中的颜色。多人合影时，第三版及以后的客户端可以互相显示独立的手套颜色。

### 第四版的橱窗、角色与简体中文

- 「观景」里的「海峡花园橱窗」和「第五大道节日橱窗」可查看近景。原来的「玩具橱窗」拍照点改名为「花园橱窗」，联机标识保持为 `toy`。
- 十张 2020 年纽约节日实景照片由 sabeen19 拍摄，采用 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.zh-hans)。这些照片用于还原节日氛围，陈列与 2026 年现场有差异。详见[照片清单](../credits.html#windows)。
- `assets/windows/` 保存本地照片。`src/shopfronts.js` 分别指定海峡花园两侧、冰场附近和第五大道 44 扇窗的取景范围，并批量生成窗框和窗台。`src/windows.js` 计算展柜深度、视角反射和灯光。某张照片加载失败时，使用该照片的几扇橱窗会自动切回插画。
- 新增撞色羽绒服、雪花帽、条纹与格纹围巾、双麻花和低马尾，补充拉链、缝线和针织细节。手套的 `style` 支持 `glove` 和 `none`，后者使用与角色肤色一致的独立双手模型。第三版的空款式按戴手套处理。再次戴上会保留先前的颜色。
- 更新时请一同部署 `assets/figures.bin` 和 `assets/figures.bin.gz`。新角色依赖这两份同源模型中的手部数据。双方都使用第四版时，可互相看到新款式和裸手手势。
- 网页、换装选项、机位、明信片、邀请卡、分享预览和微信提示均已使用简体中文。实景招牌、铭文、摄影署名和用户昵称保留原文。

### 第五版的大厦和黄色出租车

- 东立面和退台参考[纽约市地标保护委员会的洛克菲勒中心报告，第 70 至 71 页](https://s-media.nyc.gov/agencies/lpc/lp/1446.pdf#page=72)和[从第五大道拍摄的立面照片](https://commons.wikimedia.org/wiki/File:30_Rockefeller_Plaza_viewed_from_5th_Avenue,_August_29,_2024_(cropped).jpg)。中央六列窗与入口相接，向两侧分层退后。楼高约 259 米，层高、窗距、退台尺寸和夜间照明按画面估算。
- 南北侧发光字与观景台参考[楼顶字标资料](https://corporate.comcast.com/comcast-voices/30-rockefeller-plaza-renamed-comcast-building)和[观景台图示](https://www.nyc.gov/assets/lpc/downloads/pdf/presentation-materials/20220426/30-Rockefeller-Plaza.pdf#page=10)。字标、石材、窗框和室内灯光由程序绘制。
- 车门、顶灯与编号参考纽约市出租车管理局的[车辆标识介绍](https://www.nyc.gov/site/tlc/passengers/your-ride.page)和[黄色出租车外观资料](https://www.nyc.gov/site/tlc/businesses/yellow_cab_hackup.page)。车身是概括的轿车型，车号为示例。六辆车沿第五大道向南行驶，另有一辆停在靠近海峡花园的路边。停车位置、速度、湿路面和反光为场景设计。
- 第九个固定机位「黄色出租车」使用联机标识 `taxi`。合影对象在车头一侧的人行道排队，镜头按人数调整。朋友需使用带此机位的版本。靠近路缘时，邀请卡改向街景取景，以免镜头穿过车身。

### 第五版的萨克斯灯光秀

- 按 [2026 年正面照片及购物袋条纹设计报道](https://retailboss.co/saks-fifth-avenue-holiday-windows-striped-light-show-2026/)重排 14 列立面、13 处圆形灯饰、正中与两处门头的手写体灯牌。正面从左向右是三扇橱窗、入口、六扇橱窗、入口、三扇橱窗，另有四扇橱窗转向建筑侧面。橱窗内容沿用第四版照片，外墙灯饰和灯牌均由程序绘制。
- 参考[开幕夜现场记录](https://marinanewyorkcity.com/news/saks-fifth-avenue-holiday-windows-light-show-2026)，把条纹、蓝色流光、雪花、菱形和落星编排成 36 秒的网页循环。该时长和动画节奏为游览体验所作的设计。设备时钟决定播放位置，开启系统的减少动态效果选项后固定在红粉条纹。没有使用现场录音或开幕烟花。
- 在「第五大道节日橱窗」与「黄色出租车」均能切换到「看灯光秀」。从灯光秀选择「去拍照」使用原有第五大道机位，合影时能同时拍到灯牌和橱窗。
