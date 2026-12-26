// Copy and small, shared HTML template for the four guide pages.
// Keep control names aligned with src/ui.js, src/photo.js and src/avatar.js.
const copy = {
  friends: {
    en:{
      heading:'Virtual Christmas games', accent:'with friends',
      title:'Virtual Christmas Games With Friends | Play Free in 3D',
      description:'Play three free virtual Christmas games for 2–5 people in a 3D New York plaza. Find the yellow cab, match poses and save a group postcard on your own devices.',
      lead:'Bring two to five people to a snowy Rockefeller Center. Hunt for clues, strike a pose and take home a group photo. Each player uses a phone or computer.',
      alt:'Four friends in winter coats waving and jumping in front of the Rockefeller Center tree in the game',
      caption:'Under the tree', label:'2–5 players', play:'Play with friends',
      intro:'One link for the whole group',
      steps:[
        ['Choose a look','Pick a nickname you’re happy for others to see. Pull on a winter coat and select Enter the plaza.'],
        ['Send the invite','When you’re connected, select Invite. Send the link or QR card in your group chat and stay in the plaza while friends join.'],
        ['Find each other','Friends open the invite and choose Find my friend. Tap the ground to walk, drag to look around, or select Views to explore the landmarks.']
      ],
      gamesTitle:'Three games for your next call',
      gamesIntro:'Keep your usual call or group chat open for clues and scores. Play in any order. The games use the plaza’s photo tools and your own house rules.',
      items:[
        ['The Midtown treasure hunt','One player gives clues. Everyone else uses Views to find the object and names the matching photo spot. The first correct answer wins the round and reads the next clue.','Try “I’m gold, but I’m not the star.” Look for Prometheus by the ice. Then find a trumpet in the Angels garden and a yellow cab by Fifth Avenue.'],
        ['Freeze frame','Choose Under the tree in photo mode. One person picks a pose. Everyone copies it before someone selects Photo in 3s. Poses lock during the countdown.','Start with Wave. Try Jump or Arms out next. If all the poses match on the finished card, the whole group wins.'],
        ['The holiday color relay','Take a group photo. Each player picks a color worn by the person to their left in the picture. The first player takes the last player’s color.','Go back to Outfit and put that color on a different item. Meet at Rink railing and compare your second postcard with the first.']
      ],
      sample:'One last stop on Fifth Avenue',
      tip:'For a wide postcard, choose Yellow cab and switch to Landscape if needed. Each person should check their own framing. Check the group size, then have one person select Photo in 3s. Everyone can download their own copy.',
      cardAlt:'Sample landscape postcard with two game characters next to a yellow taxi on Fifth Avenue',
      extraAlt:'Skaters on the virtual rink and the gold Prometheus statue',
      questions:[
        ['Are these virtual Christmas games free?','Yes. You can visit the 3D plaza and make postcards without installing an app, registering or uploading a photo. You need a browser with WebGL 2 and an internet connection for multiplayer.'],
        ['Can five friends take a single photo?','Yes, if all five join the same group. Choose the same fixed photo spot in the same plaza. The spot is public and fills in arrival order, five people per group. A sixth visitor starts the next group.'],
        ['Why can’t I see everyone in my shot?','Check that everyone used the same invitation and selected the same spot, not Free camera. If a group is full, ask everyone to move to a quieter spot such as Angels.'],
        ['What if a stranger joins the photo?','Check the group size and the names shown before posing. Any group member can start the countdown or cancel it. Leaving photo mode takes you back to the plaza.']
      ],
      draw:'Your bonus round',drawButton:'Draw another',
      challenges:['At the rink, stage an album cover. One singer jumps while everyone else stands still.','Find the yellow cab. Make a postcard where everybody waves except the person hailing the taxi.','Visit the holiday windows. Guess which player will choose the brightest coat, then reveal your outfits.','Try to fit a Nordic hat, a striped scarf and a pair of earmuffs into one photo.','Under the tree, everyone chooses Look up except one player who flashes a peace sign.'],
      next:'Just the two of you?',other:'Christmas games for couples'
    },
    zh:{
      heading:'多人圣诞游戏',accent:'一起去纽约',
      title:'多人圣诞游戏｜邀朋友逛纽约、找线索、拍一张合影',
      description:'2 至 5 人用手机或电脑一起逛 3D 洛克菲勒中心。在冰场找金像、模仿朋友的动作、完成换装接力，把树下的合影存成圣诞明信片。',
      lead:'约上朋友，去飘雪的洛克菲勒中心找线索、摆动作，最后把大家拍进同一张圣诞明信片。每个人用自己的手机或电脑就能玩。',
      alt:'四位虚拟角色穿着不同颜色的冬装，在洛克菲勒中心圣诞树前挥手和跳跃',caption:'树下正面',label:'2 至 5 人',play:'和朋友一起玩',
      intro:'用一张邀请卡在树下碰面',
      steps:[
        ['换好冬装','取一个愿意让大家看到的昵称，挑一件外套，点「走进广场」。'],
        ['分享邀请','连上广场后，点「邀请朋友」。把链接或二维码邀请卡发到群里，留在广场等大家。'],
        ['在广场会合','朋友打开邀请，点「去找朋友」。轻点地面走动，拖动画面转头，也可以从「观景」找地标。']
      ],
      gamesTitle:'和朋友玩的三个小游戏',
      gamesIntro:'在自己的语音通话或群聊里出题、计分。谁都可以当第一轮主持人。',
      items:[
        ['纽约寻宝','一人出题，其他人用「观景」找答案，报出对应的拍照点。第一个答对的人赢下这一轮，接着出题。','试试「我闪着金光，却不在树顶」。答案是冰场旁的普罗米修斯。再去天使花园找一把小号，到第五大道找黄色出租车。'],
        ['三秒定格','在拍照栏里一起选「树下正面」。一人先摆动作，其他人模仿。大家摆好再点「3 秒后拍照」，倒计时开始后就不能换动作了。','先从挥手开始，再试试跳起来、张开手。成片里所有人的动作都一样，就算全队过关。'],
        ['冬装颜色接力','先拍一张合照。每个人选照片中左边朋友身上的一种颜色。最左边的人选最右边朋友的颜色。','回到「换装」，把选中的颜色穿在另一件单品上。到冰场栏杆再拍一张，对照两张明信片检查接力结果。']
      ],
      sample:'最后一站去第五大道',
      tip:'选「黄色出租车」，想拍宽幅就切换到横版。每个人都可以先检查自己的构图。核对好合影人数，一人点「3 秒后拍照」，大家都能保存各自的明信片。',
      cardAlt:'两位虚拟角色在第五大道的黄色出租车旁拍摄的横版明信片样例',extraAlt:'虚拟冰场里的滑冰者和普罗米修斯金像',
      questions:[
        ['需要付费、安装或注册吗？','逛广场和拍明信片都是免费的。无需安装应用、注册账号或上传照片。浏览器需支持 WebGL 2，多人游玩需要联网。'],
        ['五个人可以一起拍吗？','可以。请在同一广场选同一固定机位。机位是公开的，每组按到达顺序最多五人，第六人进入下一组。'],
        ['合影里怎么少了一个人？','先确认所有人都打开了同一份邀请，选了同一个固定机位，且没有使用「自由拍」。如果机位已满，约好一起换到人少的机位。'],
        ['有陌生人加入怎么办？','拍照前可以查看同组昵称。组内任何人都可以发起或取消倒计时。离开拍照模式就能回到广场。']
      ],
      draw:'加赛一轮',drawButton:'再抽一题',
      challenges:['在冰场拍张乐队封面。主唱跳起来，其他人都站好。','找到黄色出租车。让除了打车的人以外的朋友一起挥手。','到橱窗前猜猜谁会选最亮的外套，然后一起揭晓答案。','把雪花帽、条纹围巾和耳罩拍进同一张合照。','在树下让一个人选「比耶」，其他人都选「看树」。'],
      next:'想要两个人的约会灵感？',other:'情侣圣诞游戏'
    }
  },
  couple:{
    en:{
      heading:'Christmas games',accent:'for couples',
      title:'Christmas Games for Couples | A Free Virtual NYC Date',
      description:'Try three Christmas games for couples on two phones. Match outfits, direct a photo and take a virtual Rockefeller Center walk together, even from different cities.',
      lead:'Two phones, two winter outfits and a date under the tree. Try these three free games in a shared 3D New York, whether you’re on the same sofa or in different cities.',
      alt:'Two avatars waving and making a peace sign between gold angels in the Channel Gardens',caption:'Angels',label:'2 players',play:'Start a date',
      intro:'Meet under the tree',
      steps:[
        ['Get dressed separately','Each of you needs a browser on a phone or computer. Keep your outfit a secret until you meet. Choose a nickname for the postcard.'],
        ['Send one link','One person selects Enter the plaza, waits for Invite and shares the link. The other opens it and taps Find my friend after getting dressed.'],
        ['Choose your first stop','Tap the ground to walk side by side. Pick Views to see the rink or the windows, then Photo to meet at a fixed spot. Keep a call open if you want to talk.']
      ],
      gamesTitle:'Three games for two',
      gamesIntro:'These are small challenges for a long-distance Christmas date. All you need is the shared plaza. Decide the winner together after each photo.',
      items:[
        ['The secret dress code','Each of you dresses for the same imaginary date without describing your outfit. Try “snowed in at a jazz club” or “the last train home.” Meet at Angels.','Give yourselves one point for each matching color on your coats, scarves and hats. Try another theme and beat your first score.'],
        ['One photo, two directors','One person chooses a spot and a pose for both of you. The other chooses the postcard orientation. Try a wave at Yellow cab and a jump at Rink railing.','Switch roles for the second shot. Each of you picks a favorite in secret. Reveal your choices at the same time.'],
        ['Postcard from next December','Pick a place where you’d like to meet next Christmas. Take a photo in the plaza that hints at your choice. Try the skaters for a winter trip or the taxi for a city break.','Send each other the saved cards with no caption. Guess the destination before you explain the clue.']
      ],
      sample:'A keepsake from two cities',
      tip:'Select Under the tree on both devices. Try Portrait for the whole tree and Look up for a view from behind. When you each see the other’s nickname, one of you taps Photo in 3s. Save the card and send it to each other with one wish for next year.',
      cardAlt:'A sample portrait postcard of two winter avatars underneath the Christmas tree',extraAlt:'A yellow cab beneath the illuminated holiday windows on Fifth Avenue',
      questions:[
        ['Can we play a Christmas game together from different cities?','Yes. Open the same invitation while you’re both online. The link takes you to the same public plaza if there’s room. If it’s full, try the invitation again later. Each of you controls your own character and camera.'],
        ['Do we have to use a webcam or upload selfies?','No. The game photographs the 3D characters you dress. The postcard includes the characters, nicknames, location and New York time.'],
        ['Is our date private?','The plaza is shared. Visitors choosing the same fixed spot can join your group, up to five people. Check the names before the countdown. Either of you can cancel it or move to another spot.'],
        ['How do we save our picture on a phone?','After the countdown, use Download or Share where supported. In WeChat, press and hold the postcard to save it. Keep a copy before you choose Retake.']
      ],
      draw:'A date-night prompt',drawButton:'Another idea',
      challenges:['Find one light that reminds you of your first date. Take your next picture as close to it as you can.','Pick a scarf in the other person’s favorite color. Reveal both choices at Angels.','Choose a pose that sums up your year. Take the shot, then explain your choice.','Take a portrait at the tree and a landscape shot by the cab. Which one would you send as a holiday card?','One of you directs a movie ending. The other has to guess the title from the picture.'],
      next:'Inviting the whole group?',other:'Virtual Christmas games with friends'
    },
    zh:{
      heading:'情侣圣诞游戏',accent:'两个人的纽约',
      title:'情侣圣诞游戏｜两部手机，一场异地纽约约会',
      description:'三个可以异地同玩的情侣圣诞小游戏。两个人换上冬装，在洛克菲勒中心猜默契、轮流当摄影师，再拍一张写着彼此昵称的明信片。',
      lead:'两部手机，两套冬装，一场树下的约会。无论隔着一张沙发还是两座城市，你们都可以在同一个 3D 纽约里玩这三个免费小游戏。',
      alt:'两位虚拟角色站在天使花园的金色天使之间，一人挥手，另一人比耶',caption:'天使花园',label:'双人玩法',play:'开始约会',
      intro:'在树下见面',
      steps:[
        ['各自换装','每个人用一台手机或电脑。先别让对方看见你的装扮，再选一个要印上明信片的昵称。'],
        ['分享一个链接','一人先「走进广场」，等「邀请朋友」出现后发出链接。另一人打开邀请，换好衣服点「去找朋友」。'],
        ['选好第一站','轻点地面并肩走动，或用「观景」看冰场和节日橱窗，再点「去拍照」进入固定机位。想聊天可以同时开着语音通话。']
      ],
      gamesTitle:'两个人的三场小游戏',
      gamesIntro:'异地过圣诞，试试在同一个广场留下三张不同的照片。每拍完一张，你们自己决定这一轮谁赢。',
      items:[
        ['猜猜今天的穿搭','定一个约会主题，比如「大雪里的爵士酒吧」或「赶末班车」。各自搭配衣服，先保密，再到天使花园碰面。','外套、围巾、帽子，每有一件颜色相同就得一分。换个主题，看看能不能超过第一轮。'],
        ['轮流当导演','一个人选机位和两个人的动作，另一个人选横版或竖版。在黄色出租车旁挥手，或者在冰场栏杆前一起跳起来。','拍第二张时交换角色。各自选出最喜欢的一张，再同时亮出答案。'],
        ['来自明年十二月的明信片','想好明年圣诞想去的地方，在广场里拍一张能提示目的地的照片。冰场可以代表雪地旅行，出租车可以暗示一次城市漫游。','把存好的明信片发给对方，先别配文字。猜一猜目的地，再揭晓各自的线索。']
      ],
      sample:'两座城市，同一张明信片',
      tip:'两台设备都选「树下正面」。竖版可以拍下整棵树，选「看树」还能拍背影。两人都看到对方的昵称后，一人按下「3 秒后拍照」。把照片存好，再发给对方一句明年的愿望。',
      cardAlt:'两位虚拟角色在圣诞树下拍摄的竖版合影明信片样例',extraAlt:'第五大道灯饰下的黄色出租车',
      questions:[
        ['异地情侣可以同时玩吗？','可以。两个人同时在线，打开同一个邀请，就能进入同一座公共广场。若广场已满，稍后再打开邀请试试。每个人都能单独控制自己的角色和镜头。'],
        ['要开摄像头或上传自拍吗？','不用。拍到的是你们装扮的 3D 角色。明信片上有角色、昵称、地点和纽约当地时间。'],
        ['约会时只有我们两个人吗？','这是公共广场。其他人选择同一机位时也可能入组，每组最多五人。拍照前看看昵称，你们都可以取消倒计时或换到别的机位。'],
        ['手机上怎么保存合照？','倒计时结束后，点「下载明信片」或设备支持的「分享」。微信内可长按明信片保存。记得先保存，再点「再拍一张」。']
      ],
      draw:'约会加题',drawButton:'换个灵感',
      challenges:['找一盏让你想起第一次约会的灯，在离它最近的地方拍一张。','各自挑一条对方最喜欢的颜色的围巾，到天使花园揭晓。','选一个能概括这一年的动作。拍完之后，和对方说说理由。','在树下拍一张竖版，再到出租车旁拍一张横版。哪一张更适合寄给朋友？','一个人导演一个电影结局，另一个人看合影猜片名。'],
      next:'想约更多朋友一起玩？',other:'多人圣诞游戏'
    }
  }
};
export const guides=[];
const slugs={friends:'virtual-christmas-games',couple:'christmas-games-for-couples'};
const routes=key=>({en:'/'+slugs[key]+'/',zh:'/zh/'+slugs[key]+'/',default:'/'+slugs[key]+'/'});
for(const [type,versions] of Object.entries(copy))for(const [lang,c] of Object.entries(versions)){
  const en=lang==='en',date=type==='couple',L=(a,b)=>en?a:b;
  const name=L('Christmas Eve in New York','纽约圣诞夜'), play='/'+lang+'/',alts=routes(type), path=alts[lang],other=routes(date?'friends':'couple')[lang];
  const art='/assets/guides/',star='<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="m12 0 1.75 8 6.7-4.45L16 10.25 24 12l-8 1.75 4.45 6.7L13.75 16 12 24l-1.75-8-6.7 4.45L8 13.75 0 12l8-1.75-4.45-6.7L10.25 8Z"/></svg>';
  const arrow='<svg aria-hidden="true" width="22" height="20" viewBox="0 0 22 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M1 10h18m-7-7 7 7-7 7"/></svg>';
  const cta=`<a class="cta" href="${play}">${c.play} ${arrow}</a>`;
  const html=`<!DOCTYPE html>
<!-- Generated from tools/guides.mjs by tools/site.mjs -->
<html lang="${L('en','zh-CN')}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" content="#101d29">
<!--metadata-->
<link rel="stylesheet" href="/src/guides.css">
<link rel="icon" href="/assets/guides/star.svg" type="image/svg+xml">
</head>
<body class="${type}">
<a class="skip" href="#games">${L('Skip to games','跳到游戏玩法')}</a>
<header><div class="wrap bar">
  <a class="brand" href="${play}">${star} ${name}</a>
  <nav aria-label="${L('Game guides','游戏指南')}"><a href="${other}">${L(date?'With friends':'For couples',date?'多人玩法':'情侣玩法')}</a><a class="locale" href="${alts[en?'zh':'en']}" lang="${L('zh-Hans','en')}" hreflang="${L('zh-Hans','en')}">${L('简体中文','English')}</a></nav>
</div></header>
<main>
  <div class="cover"><div class="wrap hero">
    <div class="heading"><p class="kicker">${L('Rockefeller Center','洛克菲勒中心')} <span>✦</span> ${c.label}</p>
      <h1>${c.heading} <em>${c.accent}</em></h1>
    </div>
    <figure class="scene">
      <img src="${art+type}.webp" width="1200" height="600" alt="${c.alt}" fetchpriority="high">
      <figcaption>${star} ${c.caption} <span>${L('In-game photo','游戏实拍')}</span></figcaption>
    </figure>
    <div class="intro"><p>${c.lead}</p><div class="actions">${cta}<a class="textlink" href="#games">${L('See the games','查看玩法')} ↓</a></div>
    <p class="fine">${L('Free to play · No account or app required','免费游玩 · 无需注册或下载应用')}</p></div>
  </div></div>
  <section class="steps"><div class="wrap">
    <h2>${c.intro}</h2>
    <ol>${c.steps.map(([h,p],i)=>`<li><span aria-hidden="true">0${i+1}</span><div><h3>${h}</h3><p>${p}</p></div></li>`).join('\n')}</ol>
  </div></section>
  <section class="wrap games" id="games">
    <div class="editorial"><h2>${c.gamesTitle}</h2><p>${c.gamesIntro}</p>
      <figure><img src="${art}${date?'fifth':'rink'}.webp" width="960" height="640" loading="lazy" decoding="async" alt="${c.extraAlt}"></figure>
    </div>
    <ol class="rules">${c.items.map(([h,p,tip],i)=>`<li id="game-${i+1}"><h3>${h}</h3><p>${p}</p><p>${tip}</p></li>`).join('\n')}</ol>
  </section>
  <aside class="wrap deck" aria-label="${c.draw}"><div class="ticket">
    <div><h2>${star} ${c.draw}</h2><p id="prompt" aria-live="polite">${c.challenges[0]}</p></div>
    <button id="draw" hidden type="button">${c.drawButton} <span aria-hidden="true">↻</span></button>
  </div></aside>
  <section class="souvenir"><div class="wrap paired">
    <figure><img loading="lazy" decoding="async" src="${art}postcard-${date?'tall':'wide'}.webp" width="${date?864:1264}" height="${date?1184:984}" alt="${c.cardAlt}"></figure>
    <div><p class="kicker">${L('Sample postcard','合影明信片样例')} <span>✦</span> ${L(date?'Under the tree':'Yellow cab',date?'树下正面':'黄色出租车')}</p>
    <h2>${c.sample}</h2><p>${c.tip}</p>${cta}</div>
  </div></section>
  <section class="wrap questions"><h2>${L('Before you play','出发之前')}</h2>
    <div>${c.questions.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join('\n')}</div>
  </section>
</main>
<footer><div class="wrap">
  <div><span>${c.next}</span><a class="next" href="${other}">${c.other} ${arrow}</a></div>
  <div class="footlinks"><a href="${play}">${name}</a><a href="/credits.html?lang=${lang}" target="_blank" rel="noopener">${L('Photo credits','摄影与授权')}</a></div>
  <p>${L('An independent 3D game set in New York. All images show the virtual plaza.','独立制作的纽约主题 3D 网页游戏，示例画面均来自虚拟广场。')}</p>
</div></footer>
<script>
const prompts = ${JSON.stringify(c.challenges)};
const draw = document.getElementById('draw'), promptText = document.getElementById('prompt');
let next = 1;
draw.hidden = false;
draw.addEventListener('click', () => {
  promptText.textContent = prompts[next];
  next = (next + 1) % prompts.length;
});
</script>
</body>
</html>`;
  guides.push({...c,lang,path,alts,image:art+type+'.jpg',html});
}
