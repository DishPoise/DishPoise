/* 按动作名称查找本地短片和操作要领 */
var MOTION_GUIDES = {
  wait: ["静置等待", "按菜谱设好计时器，等到点再继续"],
  separate: ["分离蛋黄", "观察蛋黄和蛋清分开，蛋清接到干净的碗里"],
  blend: ["打碎搅打", "盖好搅拌杯，留意颗粒由粗变细"],
  peel: ["去皮", "从边缘一点点剥开，尽量保留果肉"],
  combine: ["分次加料", "先放稳容器，再把食材分几次加进去"],
  flour: ["加入粉料", "沿碗边少量加入，观察面糊状态"],
  whip: ["搅打起泡", "打蛋器贴近碗底划圈，看泡沫由粗变细"],
  warm: ["调节火力", "对照原步骤调火，注意锅内变化"],
  stop: ["关火离火", "确认热源已关闭，锅里仍会有余热"],
  oil: ["加油", "按本步用量加油，轻轻转动锅身铺开"],
  add: ["分次下料", "贴近锅面轻放，先后顺序按原菜谱"],
  flip: ["翻面", "铲子从边缘伸到底下，托稳再翻面"],
  weigh: ["准备称量", "放好容器再归零，按本菜的用量称取"],
  water: ["倒入液体", "看准用量再慢慢倒入，别一次倒得太快"],
  divide: ["分成小份", "先分开再对比大小，需要时用秤校准"],
  fill: ["包馅收口", "馅放中间，留出一圈边，从四周向里捏合"],
  brush: ["刷匀表面", "薄薄刷一层，边缘也要顾到"],
  rise: ["静置发酵", "留意体积变化，时间和目标大小按原文"],
  press: ["揉压整形", "轻轻压开，转个方向再整理"],
  layer: ["分层铺放", "先铺底，再分层放好，边上留点空隙"],
  wash: ["清洗", "翻动食材，把缝隙里的杂质也洗掉"],
  soak: ["浸泡", "让食材浸入液体，浸泡时长看原步骤"],
  drain: ["捞出沥水", "提起漏勺，等水滴慢下来再移开"],
  slice: ["切片", "先放稳食材，尽量切得一样厚"],
  dice: ["切块", "把切好的粗条横切成块，大小尽量一致"],
  segment: ["切段", "示范用葱横切成段，长度按菜谱要求"],
  dry: ["吸干表面", "用干净厨房纸轻压表面吸水，别把食材挤变形"],
  starch: ["调水淀粉", "先把淀粉和凉水搅到没有粉团，入锅前再搅一次"],
  coat: ["上浆", "让每片食材都挂上薄薄一层浆，碗底不留大量液体"],
  caramel: ["炒糖色", "观察糖粒融化和颜色变化，按菜谱判断时机，短片经过加速"],
  cubes: ["切丁", "先切厚片，再切成条，最后把条横切成丁"],
  mince: ["切末", "先切成小粒，再分几次细切，大小按菜谱要求"],
  crush: ["拍蒜", "示范用刀身的宽面压裂去皮蒜瓣，也可以用压蒜器"],
  squeeze: ["挤出水分", "用滤网托住食材，轻压到不再连续滴水"],
  skim: ["撇浮沫", "勺沿贴近汤面，轻轻带起浮沫，不要整勺舀汤"],
  aroma: ["爆香", "轻推葱姜蒜，闻到香味就接着下料，别炒到发黑"],
  thicken: ["勾芡", "先把水淀粉重新搅匀，少量淋入，边推边看汤汁稠度"],
  shred: ["切丝", "先切成片，再顺着片切成细条"],
  tomato: ["番茄切块", "切成大小接近的瓣，留住流出的汁"],
  whisk: ["打散蛋液", "沿碗底划圈，把蛋白和蛋黄打匀"],
  mix: ["搅拌混合", "从碗边往里拌，碗底也要带到"],
  marinate: ["拌匀腌料", "把叠在一起的食材拨开，让表面都裹上腌料"],
  knead: ["擀开面团", "从中间往两边擀，边缘也要顾到"],
  boil: ["烧开", "看水面，大泡接连翻上来才是滚开"],
  blanch: ["焯水", "看下锅和捞出的动作，实际时间按食材调整"],
  simmer: ["慢炖", "观察汤面，小泡接连冒，不用整锅大滚"],
  steam: ["上锅蒸", "看蒸汽是否持续，留意锅里的水量"],
  steam_fish: ["上汽蒸鱼", "水开再上屉，盖好锅盖，留意蒸汽"],
  rest: ["关火焖", "关掉火源后利用余热，焖多久看菜谱"],
  stir: ["翻炒", "锅铲贴近锅底，从边缘铲起再翻回锅心"],
  sear: ["平底煎", "铺成一层，先观察贴锅的一面"],
  fry: ["油炸", "食材分批下，留出空间，别把冒烟当温标"],
  egg: ["滑炒鸡蛋", "蛋液边缘刚凝固，用铲子从锅边轻推到中间"],
  soften: ["炒软番茄", "用铲背轻压番茄，看到红汁渗出来"],
  tomato_egg: ["蛋和番茄合炒", "翻到蛋块裹上番茄汁，再看菜谱决定何时出锅"],
  prawn: ["煎虾仁", "摊开虾仁，及时翻面，检查中心是否熟透"],
  greens: ["虾仁合炒", "从锅底向上翻，让西蓝花也沾上调味汁"],
  pork: ["滑散肉丝", "用锅铲把黏成团的肉丝轻轻拨开"],
  pepper: ["煸炒青椒", "摊开后适时翻动，留意椒皮起皱"],
  pepper_pork: ["青椒肉丝合炒", "把先前盛出的肉丝倒回锅中翻匀"],
  reduce: ["收汁", "观察铲子划过后汤汁回流的速度，越慢越稠"],
  season_fish: ["鱼身调味", "让调料均匀分布，鱼腹也别漏掉"],
  dress_fish: ["淋汁上桌", "从鱼头到鱼尾，慢慢淋匀"],
  season: ["撒料", "手腕来回移动，把调料撒匀"],
  pour: ["淋汁", "沿食材表面缓慢移动，少量多次"],
  serve: ["装盘", "分次盛入，最后整理盘边"],
  cool: ["放凉", "摊开散热，留意原文的冷藏要求"],
  air: ["空气炸锅", "平铺留缝，按步骤和设备说明设置温度与时间"],
  oven: ["烤箱烘烤", "核对预热、温度和时间，观察表面上色"],
  microwave: ["微波加热", "用微波炉适用的容器，按设备说明选择功率"]
};

/* 只有标题和操作都对应时才采用专门的镜头，改写过的私房菜照常识别 */
var HOUSE_MOTIONS = {
  "切丝洗淀粉": { match: /土豆.*切细丝/, clips: ["peel", "shred", "wash", "drain", "mince"] },
  "炒香蒜末和辣椒": { match: /蒜.*辣椒/, clips: ["oil", "aroma"] },
  "炒土豆和青椒丝": { match: /土豆丝/, clips: ["stir", "season"] },
  "淋醋出锅": { match: /醋/, clips: ["pour", "stir", "serve"] },
  "焯鸡翅": { match: /鸡中翅/, clips: ["blanch", "skim", "drain", "dry"] },
  "煎鸡翅": { match: /鸡翅/, clips: ["oil", "sear", "flip"] },
  "加可乐和生抽": { match: /可乐/, clips: ["water", "boil", "simmer", "flip"] },
  "收汁": { match: /鸡翅/, clips: ["reduce"] },
  "茄子拌盐": { match: /茄子.*挤去/, clips: ["mix", "squeeze", "mince"] },
  "炒香肉末": { match: /豆瓣酱/, clips: ["oil", "stir", "aroma"] },
  "回锅收汁": { match: /茄条/, clips: ["pour", "reduce", "stop", "season"] },
  "焯豆腐": { match: /豆腐.*捞出/, clips: ["dice", "blanch", "drain"] },
  "炒香辣椒和花椒": { match: /花椒/, clips: ["oil", "aroma"] },
  "炒鸡丁": { match: /鸡丁.*小葱/, clips: ["stir", "add", "stir"] },
  "挂汁加花生": { match: /糖醋汁/, clips: ["mix", "pour", "stir", "stop", "serve"] },
  "炒番茄": { match: /番茄.*切块.*红汁/, clips: ["tomato", "oil", "soften"] },
  "加盐收汤": { match: /牛腩/, clips: ["season", "simmer"] },
  "调糖醋汁": { match: /香醋/, clips: ["mix"] },
  "调鱼香汁": { match: /香醋/, clips: ["mix"] },
  "炒出红油": { match: /豆瓣酱/, clips: ["oil", "stir"] },
  "打蛋先放盐": { match: /番茄.*鸡蛋/, clips: ["tomato", "whisk"] },
  "热油炒蛋": { match: /蛋液/, clips: ["egg"] },
  "番茄出汁加盐糖": { match: /番茄/, clips: ["soften"] },
  "关火撒葱花": { match: /鸡蛋/, clips: ["tomato_egg", "stop", "season", "serve"] },
  "分朵洗净拍蒜": { match: /西蓝花.*蒜拍碎/, clips: ["wash", "crush", "mince", "dry", "season"] },
  "分次勾芡": { match: /水淀粉/, clips: ["starch", "thicken", "stop", "season"] },
  "鸡丁上浆": { match: /鸡腿肉.*淀粉/, clips: ["cubes", "coat"] },
  "切末调芡汁": { match: /肉末.*淀粉/, clips: ["mince", "starch"] },
  "牛腩焯水": { match: /牛腩.*浮沫/, clips: ["dice", "blanch", "skim", "drain"] },
  "沸水焯烫西蓝花": { match: /西蓝花/, clips: ["blanch"] },
  "煎香虾仁爆蒜蓉": { match: /虾仁.*蒜/, clips: ["prawn", "flip", "aroma"] },
  "合炒调味出锅": { match: /西蓝花/, clips: ["greens"] },
  "切丝上浆锁水": { match: /里脊/, clips: ["shred", "coat"] },
  "热锅滑散肉丝": { match: /肉丝/, clips: ["pork"] },
  "干煸青椒出虎皮": { match: /青椒/, clips: ["pepper"] },
  "合炒激锅气出盘": { match: /肉丝/, clips: ["pepper_pork"] },
  "改刀腌制去腥": { match: /鲈鱼|鱼身/, clips: ["dry", "season_fish", "slice"] },
  "沸水上汽蒸鱼": { match: /鱼盘/, clips: ["steam_fish"] },
  "关火虚蒸焖熟": { match: /余温/, clips: ["rest"] },
  "倒汁泼油出锅": { match: /鱼|盘底/, clips: ["dress_fish"] }
};

/* 先识别具体动作，再处理含义较宽的词，避免把炒锅、蒸鱼豉油当成做法 */
var MOTION_PATTERNS = [
  ["separate", /蛋.{0,6}分离|分离.{0,6}蛋|蛋清和蛋黄分开/],
  ["peel", /削皮|去皮|剥皮|剥好皮|剥去|削去.{0,4}皮/],
  ["blend", /搅拌机|料理机|破壁机|榨汁|打成泥|打成汁|打成粉|打碎|绞碎/],
  ["whip", /打发|打至.{0,6}(有泡|泡沫|奶油|尖峰|发白)|打.{0,3}奶油/],
  ["mince", /\b(?:minced|finely chopped)\b/i],
  ["slice", /\bslice(?:s|d)?\b|割开|划开|划几刀/i],
  ["cubes", /\b(dice|diced)\b/i],
  ["layer", /\b(sandwich|layer|spread|toast)\b|折叠|叠起|折起/i],
  ["mix", /\b(mix|combine|whisk)\b|打[成至].{0,6}(泡沫|奶油|糊)|搅成|搅动/i],
  ["weigh", /称量|称重|称取|称好|秤好|称.{0,10}(?:克|g)|准备.{0,4}(?:食材|材料|原料)|备齐|备料|准备好|备好/],
  ["microwave", /微波炉|微波加热|微波高火|微波\s*\d/],
  ["oven", /烤箱|烘烤|入炉|烤制|烤至|预热.*度/],
  ["rest", /(?:关火|熄火|离火).{0,8}(?:焖|闷|余温|余热)|虚蒸/],
  ["drain", /沥[干水]|控[干水]|捞[出起]|滤去|漏勺/],
  ["wash", /洗净|洗干净|冲洗|清洗|洗好|淘洗|过凉水/],
  ["soak", /浸泡|泡一下|泡一夜|泡牛奶|泡发|泡软|泡水|用水泡|泡[上入]/],
  ["whisk", /(?:蛋液|鸡蛋|蛋黄|蛋白).{0,10}(?:打散|打匀|搅散|打成|搅匀)|打蛋|打散.*蛋/],
  ["divide", /切分面团|均分|分成.{0,5}份|分割|剂子|分剂/],
  ["fill", /包入|包好|包住|包馅|包饺子|捏紧|收口|包起来/],
  ["brush", /刷在|刷上|刷匀|刷油|刷蛋|涂抹|抹上|抹面|抹好/],
  ["rise", /发酵|醒发|二发|醒面|饧面/],
  ["press", /和面|揉|压扁|按压|搓圆|滚圆|压平|捏平|搓成|压成|整形|团成|压出/],
  ["layer", /铺[上入到好开在平]|平铺|垫底|叠加|夹层|对折|夹入|叠好|一层.{1,8}一层/],
  ["flip", /翻面|翻个面|翻过来|翻一面/],
  ["knead", /擀/],
  ["tomato", /(?:番茄|西红柿).{0,6}切块/],
  ["shred", /切.{0,4}丝|切.{0,2}条|刨丝|擦丝|擦成丝/],
  ["dice", /切.{0,8}块|切.{0,8}见方/],
  ["slice", /切.{0,5}片|薄切/],
  ["marinate", /腌[渍制好入]|腌[上个约一\d]|上浆|抓匀|码味/],
  ["blanch", /焯|汆水|烫熟|过沸水|飞水/],
  ["reduce", /收[浓干稠汁]|浓缩汤汁/],
  ["boil", /烧一壶开水|烧开|煮沸|煮开|沸腾|水开|滚开|大火烧至沸/],
  ["steam_fish", /蒸鱼(?!豉油)|鱼.{0,5}上[锅屉]蒸/],
  ["steam", /上[锅笼屉]蒸|蒸(?!鱼豉油|汽|发|锅|架|笼|馏|箱|屉|气)/],
  ["fry", /下锅炸|炸至|炸成|复炸|炸熟|入油锅炸|炸出/],
  ["sear", /煎(?!锅)|烙[熟饼至]|两面金黄/],
  ["egg", /炒蛋|滑炒鸡蛋|蛋液.{0,5}凝固/],
  ["stir", /翻炒|快炒|炒[香至出熟匀散制软干好黄变一下]|炒\s*\d|翻锅|爆香|煸|爆炒|颠[勺锅]|滑炒/],
  ["simmer", /慢[熬炖煮]|[煮炖熬焖闷](?!锅)|微沸/],
  ["mix", /拌|搅|混合|和匀|打匀|调匀|调成|混匀/],
  ["pour", /淋|浇|泼|倒入.{0,6}(?:汁|酱油|生抽)/],
  ["season", /撒|调味|放盐|加盐|放入.{0,4}(盐|糖)|加[入点].{0,4}(盐|糖)/],
  ["cool", /晾凉|冷却|放凉|冷藏|晾[冷干]|摊凉/],
  ["serve", /成盘|摆入盘|盛到|装盘|盛[入起出盘]|出锅|摆盘|起锅|上桌|盛好|装入盘|成品|摆好|做好了|摆出/],
  ["oil", /加油|刷底油|(?:倒|放|加|下|注入).{0,6}(?:食用油|花生油|植物油|底油|橄榄油)|锅.{0,5}油|油热|热油/],
  ["warm", /热锅|烧热|加热|预热|锅热|融化|化开/],
  ["water", /注水|加水|冲入|添热水|倒入可乐|倒入.{0,12}醋|倒入.{0,12}料酒|(?:倒入|倒进|注入|倒上|加入).{0,14}(?:水|汤|奶|饮料|醋|酒|蛋液|液体)|(?:奶|醋|酒|蛋液|清水|高汤).{0,6}倒入/],
  ["add", /放入锅|下锅|入锅|下入|加入锅|放进锅|倒入锅/],
  ["mix", /调汁|调酱|调料汁|打成泥|打发|搅打|打碎|调好|翻匀|混在一起/],
  ["season", /[撒洒]|加入.{0,5}(?:调料|佐料|胡椒|盐|糖)|放[上入].{0,3}葱花/],
  ["layer", /码[放上好入]|排入|铺在|铺满|铺一层|叠在/],
  ["cool", /放冷|冰箱|冷冻|晾一会|冰水|自然冷/],
  ["slice", /切[两四小半]|横切|竖切|一切为|斜切/],
  ["stir", /快炒|炒[到黄勻開散熟]|炒两|翻动|翻一翻/],
  ["sear", /两面煎|煎熟|烙成/],
  ["fry", /复炸|继续炸|炸一下|炸[上至好制黄]/],
  ["brush", /抹[匀到在平满]|涂满|刷一层/],
  ["pour", /挤上|挤入|放入.{0,3}酱|加入.{0,4}酱|倒.{1,6}汁/],
  ["divide", /均匀分|分开来|搓成.{0,4}小球|分为.{0,6}份/],
  ["layer", /摆[入放上]|码齐|依次放入/],
  ["season", /放.{0,4}调料|盐调味|放砂糖|放白糖/],
  ["press", /捏成|捏好|整理成|压实|按扁|卷[成起]|揉成/],
  ["serve", /完成[啦了]|成品图|摆好|可以吃了|盛盘|装碗|装杯/],
  ["marinate", /裹上|裹匀|搓匀|裹粉/],
  ["drain", /过滤|过筛|沥出|捞走|捞干/],
  ["weigh", /[称秤]出|按.{1,5}比例|原料备用|食材清单|原料如图/],
  ["warm", /烧[热油]|热[油锅]|预热锅/],
  ["add", /(?:倒|放|加|下).{1,5}锅中/],
  ["water", /(?:倒|加).{0,5}(?:清水|凉水|开水|温水|水至)/],
  ["flour", /(?:放|加|筛|添).{0,10}(?:面粉|淀粉|低粉|高粉|糖粉)/],
  ["combine", /加入|放入|放进|加进|放上|放到|放好|装入|放在碗|倒在|添入|分次加|一起放|下料/],
  ["weigh", /准备食材|准备所有|用料[：:]|原材料|先把.{1,8}备好/],
  ["cool", /散热|晾开|放置至.{0,4}凉/],
  ["mix", /抓拌|搅动|翻拌|拌至|调制/],
  ["season", /调入|撒少许|洒入|放.{0,4}盐|加.{0,4}糖|加.{0,4}酒/],
  ["wait", /等待|静置|静放|等上|等[候待]|计时|定时|等.{0,6}分钟/],
  ["soak", /泡[入在]|用.{0,5}泡/],
  ["layer", /平放在|放[一层].{0,4}纸|垫一片|垫一张/],
  ["drain", /沥净|控水/],
  ["marinate", /腌肉|腌鱼|挂.{0,4}粉浆|蘸好/],
  ["pour", /倒.{0,4}酱|浇在|淋上/],
  ["serve", /上碟|放入盘|成盘|摆在盘/],
  ["serve", /摆放在盘|装到盘|出盘|起菜|装盆/]
];

/* 优先识别会被切块、收汁等宽泛描述掩盖的手法 */
var PRECISE_MOTIONS = [
  ["caramel", /炒糖色|熬糖色|糖液变浅琥珀/],
  ["dry", /擦干|吸干|用厨房纸.{0,4}吸/],
  ["coat", /上浆|挂薄浆|抓到.{0,3}发黏/],
  ["starch", /调水淀粉|调.{0,3}芡汁|(?:搅匀|搅拌)水淀粉|淀粉.{0,15}(?:调开|调匀|搅匀)/],
  ["segment", /切.{0,10}段/],
  ["thicken", /勾.{0,3}芡|(?:淋入|倒入|加入|调入).{0,8}水淀粉|水淀粉.{0,8}(淋入|倒入|勾入)/],
  ["skim", /撇.{0,4}(浮沫|血沫|泡沫|沫)/],
  ["squeeze", /挤干|挤出.{0,3}水|挤去.{0,3}水|攥干|压出水分/],
  ["aroma", /爆香|爆锅|煸香|炒出蒜香|(?:葱|姜|蒜).{0,6}炒香/],
  ["crush", /拍蒜|蒜.{0,7}拍[碎扁裂]|拍[碎扁裂].{0,5}蒜/],
  ["mince", /(?:切|剁)(?:成)?(?:细|小)?(?:末|碎|蓉|沫)|(?:切|剁)成.{0,4}(?:肉末|蒜末|姜末|蒜泥|碎)|切.{0,3}葱花/],
  ["cubes", /切.{0,14}(丁|小粒)|切粒|备好小丁/]
];

/* 同一行里出现多个具体动作时，按最早出现的动词选择 */
function preciseMotion(text) {
  var earliest = text.length;
  var name = "";
  for (var rule of PRECISE_MOTIONS) {
    var position = text.search(rule[1]);
    if (position >= 0 && position < earliest) {
      earliest = position;
      name = rule[0];
    }
  }
  return name;
}

/* 跳过空句和禁止操作的提醒，只为实际操作匹配示范 */
function isCookingInstruction(text) {
  return Boolean(text) && !/不要|不能|千万别|无需|不必|切勿|禁止|不用|别用|不需要|不宜|不建议|不可以/.test(text);
}

/* 先按设备区分微波炉档位和灶台火力 */
function identifyMotion(text) {
  if (!isCookingInstruction(text)) {
    return "";
  }
  if (/微波炉/.test(text)) {
    return "microwave";
  }
  if (/空气炸锅|空炸|炸篮|摆入炸锅/.test(text)) {
    return "air";
  }
  // “下切末的蒜”描述的是已经处理好的食材，不能在热锅旁再演示切配
  if (/^(?:再|然后)?(?:放|下|加入|倒入|撒)(?:入)?切.{0,4}的/.test(text)) {
    if (/炒香|爆香/.test(text)) {
      return "aroma";
    }
    return "add";
  }
  var precise = preciseMotion(text);
  if (precise) {
    return precise;
  }
  if (/滚刀块/.test(text) && !/洗净|去皮/.test(text)) {
    return "";
  }
  for (var index = 0; index < MOTION_PATTERNS.length; index = index + 1) {
    var rule = MOTION_PATTERNS[index];
    if (rule[1].test(text)) {
      return rule[0];
    }
  }
  return "";
}

/* 相邻的相同动作只播一次，但同一动作转火时要保留两段 */
function appendCookingClip(clips, clip) {
  var last = clips[clips.length - 1];
  if (!last || clip.name !== last.name || clip.heat.label !== last.heat.label) {
    clips.push(clip);
  }
}

/* 没有描述实际动作时，按标题、设备设置和计时要求依次查找 */
function findTitleClip(step, text) {
  if (!isCookingInstruction(text)) {
    return null;
  }
  var name = identifyMotion(step.title || "");
  var setting = readHeat(step.heat);
  if (!name && /微波炉|烤箱|空气炸锅/.test(step.heat)) {
    name = identifyMotion(step.heat);
  }
  if (!name && /去蒂|虾线|去骨|去籽|改花刀|滚刀块/.test(text)) {
    return null;
  }
  if (!name && setting) {
    name = motionForHeat(setting, text);
  }
  if (!name && step.timerSeconds > 0) {
    name = "wait";
  }
  if (!name) {
    return null;
  }
  return makeCookingClip(name, step.heat, text);
}

/* 只在同一种手法中细分，保留明确写出的多段动作及顺序 */
function refineMotion(name, text) {
  if (name === "egg" && /打散|调蛋液|调匀蛋液/.test(text) && !/炒|煎|油热|锅中/.test(text)) {
    return "whisk";
  }
  if (name === "mix" && /调水淀粉|调.{0,3}芡汁/.test(text)) {
    return "starch";
  }
  if (name === "marinate" && /上浆|挂薄浆|淀粉.{0,6}抓匀/.test(text)) {
    return "coat";
  }
  if (name === "stir" && /炒糖色/.test(text)) {
    return "caramel";
  }
  if (name === "dice" || (name === "slice" && !/切.{0,4}片/.test(text))) {
    var specific = preciseMotion(text);
    if (["cubes", "mince", "crush", "segment"].includes(specific)) {
      return specific;
    }
  }
  if (name === "reduce" && /勾.{0,3}芡/.test(text) && !/收汁/.test(text)) {
    return "thicken";
  }
  if (name === "drain" && /擦干|吸干/.test(text) && !/沥干/.test(text)) {
    return "dry";
  }
  if (name === "drain" && /挤干|挤出水|挤去水|攥干/.test(text)) {
    return "squeeze";
  }
  if (name === "stir" && /爆香|煸香/.test(text) && !/翻炒|合炒/.test(text)) {
    return "aroma";
  }
  return name;
}

/* 人工整理的步骤按指定顺序播放，转火前后分别读取各段火力 */
function reviewedSequence(step) {
  var result = [];
  var heat = String(step.heat || "").split("转");
  for (var index = 0; index < step.clips.length; index = index + 1) {
    var name = step.clips[index];
    if (!Object.prototype.hasOwnProperty.call(MOTION_GUIDES, name)) {
      continue;
    }
    // 已有明确片单时不让另一种配料的动作改写当前镜头
    var setting = heat[Math.min(index, heat.length - 1)];
    var clip = makeCookingClip(name, setting, step.action);
    result.push(clip);
  }
  return result;
}

/* 将长步骤拆成能单独观看的短动作，火力由火候模块按原文提取 */
function buildCookingSequence(step) {
  if (!step) {
    return [];
  }
  if (Array.isArray(step.clips) && step.clips.length) {
    var reviewed = reviewedSequence(step);
    if (reviewed.length) {
      return reviewed;
    }
  }
  var preset = HOUSE_MOTIONS[step.title];
  var clips = [];
  var text = String(step.action || step.title || "");
  var changesHeat = /转[中小大微文旺]{1,2}火/.test(text + (step.heat || ""));
  if (preset && preset.match && preset.match.test(text) && !changesHeat && isCookingInstruction(text)) {
    for (var position = 0; position < preset.clips.length; position = position + 1) {
      clips.push(makeCookingClip(preset.clips[position], step.heat, text));
    }
    return clips;
  }

  /* 常见导入菜谱的火候字段只摘录了第一个档位，正文中的转火指令优先 */
  var currentHeat = step.heat || "";
  if (!readHeat(text) && changesHeat && readHeat(currentHeat)) {
    /* 私房菜可以只在火候一栏写大火转小火，第二段单独供用户对照 */
    var transition = currentHeat.indexOf("转");
    if (transition > 0) {
      text = text + "，" + currentHeat.slice(transition);
      currentHeat = currentHeat.slice(0, transition);
    }
  }
  var separated = text.replace(/后(关火|熄火)/g, "后，$1");
  separated = separated.replace(/拍碎切末/g, "拍碎，切末");
  separated = separated.replace(/(?:→|\n)/g, "，");
  separated = separated.replace(/煮开撇/g, "煮开，撇");
  var parts = separated.split(/[，,。；;！\n]|(?=转[中大小微文旺猛]{1,2}火)/);
  for (var index = 0; index < parts.length; index = index + 1) {
    var part = parts[index].trim();
    if (!isCookingInstruction(part)) {
      continue;
    }
    var setting = readHeat(part);
    if (setting) {
      currentHeat = setting;
    }
    var motion = identifyMotion(part);
    if (setting === "关火" && motion !== "rest") {
      motion = "stop";
    }
    if ((!motion || motion === "wait") && setting) {
      motion = motionForHeat(setting, text);
    }
    if (!motion) {
      continue;
    }
    var heatText = currentHeat;
    if (motion === "air" || motion === "oven" || motion === "microwave") {
      heatText = text + " " + (step.heat || "");
    }
    var clip = makeCookingClip(motion, heatText, part);
    appendCookingClip(clips, clip);
  }

  if (clips.length === 0) {
    var fallback = findTitleClip(step, text);
    if (fallback) {
      clips.push(fallback);
    }
  }
  return clips;
}
