// Each row contains the key, English, Simplified Chinese and Korean. Edit via scripts/i18n.mjs.
I18N.EN = {
  meta: {
    'hull':     { name: 'REINFORCED HULL',   desc: 'Start every sortie with more hull integrity (+6% max HP per level).' },
    'plating':  { name: 'ABLATIVE PLATING',  desc: 'Begin with a sturdier shield (+8% max shield per level).' },
    'guns':     { name: 'MACHINED BARRELS',  desc: 'Your cannon hits harder from the first trigger pull (+4% gun damage per level).' },
    'warheads': { name: 'SHAPED WARHEADS',   desc: 'Missiles carry a heavier punch (+5% missile damage per level).' },
    'magazine': { name: 'EXPANDED MAGAZINE', desc: 'Deploy with extra missiles and flares (+4 missiles, +1 flare per level).' },
    'research': { name: 'FIELD ANALYSTS',    desc: 'Earn research points faster in every run (+10% RP per level).' },
    'bounty':   { name: 'WAR BONDS',         desc: 'Score is worth 15% more for the whole run.' },
    'ach.firstBlood':    { name: 'FIRST BLOOD',     desc: 'Destroy your first enemy.' },
    'ach.acePilot':      { name: 'ACE PILOT',       desc: 'Score 25 air kills in a single run.' },
    'ach.bossSlayer':    { name: 'GIANT SLAYER',    desc: 'Destroy a boss.' },
    'ach.survivor':      { name: 'SURVIVOR',        desc: 'Reach wave 10 in a single run.' },
    'ach.highScore':     { name: 'HIGH ROLLER',     desc: 'Finish a run with 50,000+ score.' },
    'ach.groundPounder': { name: 'GROUND POUNDER',  desc: 'Destroy 20 ground targets in a single run.' },
    'ach.tactician':     { name: 'TACTICIAN',       desc: 'Complete 5 mission objectives in a single run.' },
    'skin.default':  { name: 'STOCK' },
    'skin.sand':     { name: 'DESERT' }, 'skin.arctic': { name: 'ARCTIC' },
    'skin.splinter': { name: 'SPLINTER' }, 'skin.raptor': { name: 'PREDATOR' },
    'skin.felon':    { name: 'FELON' }, 'skin.aurora': { name: 'AURORA' },
    'skin.shadow':   { name: 'SHADOW' }, 'skin.blaze': { name: 'BLAZE' },
    'skin.desert':   { name: 'DESERT' }, 'skin.ghost':  { name: 'GHOST' },
    'skin.viper':    { name: 'VIPER' },  'skin.dragon': { name: 'DRAGON' },
    'skin.panel':    { name: 'PANEL' },  'skin.tiger':  { name: 'TIGER' },
    'skin.navy':     { name: 'NAVY' },
    'skin.aggressor':   { name: 'AGGRESSOR' },    'skin.valedictor':   { name: 'VALEDICTOR' },
    'skin.swarmlord':   { name: 'SWARMLORD' },    'skin.mightydragon': { name: 'MIGHTY DRAGON' },
    'skin.dunestalker': { name: 'DUNE STALKER' }, 'skin.nightreaper':  { name: 'NIGHT REAPER' },
    'skin.tigermeet':   { name: 'TIGER MEET' },   'skin.blueangel':    { name: 'BLUE ANGEL' },
    'skin.eagle':        { name: 'EAGLE GREY' },    'skin.havglass':    { name: 'HAVE GLASS' },
    'skin.silverdragon': { name: 'SILVER DRAGON' }, 'skin.desertghost': { name: 'DESERT GHOST' },
    'skin.nightfall':    { name: 'NIGHTFALL' },     'skin.nightjar':    { name: 'NIGHTJAR' },
  },
};
I18N.ZH = {
  jet: {
    'FT-1': { role:'多用途教练机', topSpeed:'1.4马赫', ceiling:'48,000英尺', cannon:'20毫米转管炮', desc:'朴实可靠的机体 — 没有花招，没有特殊技能。每位飞行员入门必飞的座驾。',
      context:'通用教练/多用途机。一架诚实、操控均衡的第四代机体，没有招牌武器或绝招 — 是衡量本机库中其他特种战机的基准。' },
    'F-22': { role:'空中优势', topSpeed:'2.25马赫', ceiling:'65,000英尺', cannon:'20毫米 M61A2',
      abilityDesc:'加力超载，持续6秒：速度+75%，机炮伤害+50%，且机炮扩散为4连发。',
      passive:'精准火控 — 机炮伤害+20%，并有10%固定暴击率。',
      desc:'矢量推力全能机 — 没有明显弱点，任何阶段的空战都能致命。',
      context:'洛克希德·马丁 · 美国。世界上第一款服役的第五代战斗机，自2005年起列装美国空军。其两台F119发动机配备矩形矢量喷口，使其能够"超音速巡航"——在不开加力的情况下维持超音速飞行。仅建造187架，且美国法律禁止出口；二十年来，它一直是衡量其他隐身战机的标杆。' },
    'SU-57': { role:'多用途', topSpeed:'2.0马赫', ceiling:'66,000英尺', cannon:'30毫米 GSh-30-1',
      abilityDesc:'失速后机动：瞬间刹车并翻转，1.5秒无敌，并释放冲击波重创周围敌机、摧毁来袭导弹。',
      passive:'超机动性 — 转向速率+12%，生命值越低伤害越高（最高+20%），机体更轻。',
      desc:'为近距离格斗而生的失速后刀锋战机。',
      context:'苏霍伊 · 俄罗斯。俄罗斯首款第五代战斗机，2010年首飞，约2020年起小批量服役。它继承了苏-27系列传奇的超机动性——矢量喷口使其能完成"眼镜蛇机动"等失速后动作——但其全向隐身能力普遍被认为不及西方同类。' },
    'J-20': { role:'截击机', topSpeed:'2.0马赫', ceiling:'66,000英尺', cannon:'无（PL-15）',
      abilityDesc:'大范围电磁脉冲：使敌方武器瘫痪6秒，引爆来袭导弹，并立即为你锁定最近目标。',
      passive:'PL-15狙击手 — 无机炮，但导弹伤害+50%、导弹+10、锁定极快，且弹头命中时爆裂。',
      desc:'纯粹的远程导弹狙击手，专猎高价值目标。',
      context:'成都飞机工业集团 · 中国。中国首款第五代战斗机，2017年起服役。机体庞大、航程远，鸭翼三角翼布局与大型内置弹舱围绕远程PL-15空空导弹设计——它的定位是从防区外猎杀加油机、预警机等高价值目标，而非近距离缠斗。早期型号不配备内置机炮。' },
    'F-35': { role:'隐身多用途', topSpeed:'1.6马赫', ceiling:'50,000英尺', cannon:'25毫米 GAU-22/A',
      abilityDesc:'主动隐形7秒；隐形期间发射的导弹将自动锁定最近敌机，并可一击秒杀任何非首领单位。',
      passive:'传感器融合 — 来袭导弹经常脱锁，自身导弹强制锁定。机炮威力中等。',
      desc:'软件定义的隐身多用途机；真正的武器是它构建的战场态势图。',
      context:'洛克希德·马丁 · 美国。全球产量最大的隐身战斗机，分为三种型号：用于跑道起降的A型、为海军陆战队和两栖舰艇设计的垂直起降B型，以及舰载C型。它真正的武器是软件——传感器融合将雷达、红外与电子信息整合为一张态势图，并在编队间共享。已被十余个盟国列装。' },
    'EFT': { role:'空中优势', topSpeed:'2.0马赫', ceiling:'65,000英尺', cannon:'27毫米 毛瑟 BK-27',
      abilityDesc:'齐射：向最近的威胁集中发射6枚强制锁定导弹，伤害+40%。',
      passive:'能量战机 — 机炮伤害+15%，转向速率+10%且锁定迅速，但照明弹储备少、无隐身能力。',
      desc:'由计算机操控的鸭翼三角翼战机，以凌厉的瞬时盘旋与加速著称。',
      context:'空客 / 英国航空航天 / 莱昂纳多 · 欧洲。英、德、意、西四国联合研制，自2003年起服役。其有意设计为静不稳定布局并由计算机操控，紧耦合鸭翼三角翼带来凌厉的瞬时盘旋性能与一流加速——是为视距内空战而非隐身设计的纯粹能量战机。' },
    'RAFALE': { role:'全能型', topSpeed:'1.8马赫', ceiling:'50,000英尺', cannon:'30毫米 GIAT 30',
      abilityDesc:'SPECTRA电子战场：6秒内对导弹完全免疫——来袭导弹失去目标，敌机也无法发射。',
      passive:'SPECTRA电子套件 — 额外+6枚长效照明弹，并具备能偶尔击落来袭导弹的反射式近防能力。',
      desc:'全能型战机，配备世界级电子战系统，正面对抗威胁而非单纯躲避。',
      context:'达索 · 法国。法国称其为"全能型"战机——一机兼顾防空、打击、侦察与舰载核威慑投送。其SPECTRA电子战系统堪称世界顶尖，以干扰和欺骗手段对抗威胁而非单纯隐身。已在利比亚、马里、伊拉克和叙利亚实战检验，并出口至印度、埃及、卡塔尔、阿联酋、希腊和克罗地亚。' },
    'TEJAS': { role:'轻型多用途', topSpeed:'1.8马赫', ceiling:'52,000英尺', cannon:'23毫米 GSh-23',
      abilityDesc:'投射3个全息分身，吸引敌方机炮与导弹火力6秒。',
      passive:'轻量化机体 — 全机库最快的护盾回充速度，转向速率+14%，但机体仅有70%耐久。',
      desc:'一架小巧的无尾复合三角翼战机 — 在缠斗中难以咬尾的灵巧目标。',
      context:'HAL / ADA · 印度。印度自主研发的轻型战斗机，经长期研发后于2016年由印度空军列装。是现役最小、最轻的战斗机之一，其无尾复合三角翼布局使其成为难以咬尾的灵活目标——是印度发展本土航空工业的标志性成果。' },
    'FA18': { role:'舰载多用途', topSpeed:'1.8马赫', ceiling:'50,000英尺', cannon:'20毫米 M61A2',
      abilityDesc:'子弹时间：世界减速至40%，持续4秒，期间你仍以正常速度飞行与开火。',
      passive:'弹药卡车 — 巨大的机炮与导弹弹仓，115%坚固机体，每次击杀修复6点生命值。',
      desc:'坚固耐用的舰载主力机：宽容、全能，受创后仍能持续作战。',
      context:'波音 · 美国。美国海军舰载航空联队的中坚力量——在初代大黄蜂基础上发展而来，体型更大、航程更远。在航母进场所需的低速状态下操控宽容，且用途极为广泛；其衍生型EA-18G"咆哮者"是西方主要的舰载电子攻击机。' },
    'J-36': { role:'重型隐身 · 第六代', topSpeed:'机密', ceiling:'机密', cannon:'内置空空导弹弹舱',
      abilityDesc:'倾泻弹舱：向周围全部威胁发射10枚强制锁定导弹组成的饱和打击，伤害+55%，并为机体罩上重型消蚀护盾。',
      passive:'饱和打击平台 — 庞大的载弹量与机体耐久，导弹爆炸威力强劲，但转向迟缓。',
      desc:'一座会飞的弹药库，意图是深入突破并倾泻重火力，而非缠斗格斗。',
      context:'成都飞机工业集团 · 中国（验证机）。一款大型无尾飞机，于2024年12月26日首次公开飞行。其最显著特征是无垂尾的宽体改良三角翼布局以及看似三发（三台发动机）的设计——暗示这是一个为远程、大载荷而设计的平台，意图携带大量导弹深入突破而非缠斗。其大部分信息仍属机密。' },
    'F-47': { role:'空中主导 · 第六代', topSpeed:'机密', ceiling:'机密', cannon:'机密',
      abilityDesc:'在你正前方部署三架鲜蓝色的协同作战飞机（CCA）。它们会立即猎杀并以机炮击毁附近威胁，持续约16秒后退场。F-47的被动技能使其伤害提高25%。',
      passive:'编队四分卫 — 性能均衡且具隐身能力，你部署的所有AI僚机与CCA伤害+25%。',
      desc:'编队中的有人驾驶核心，负责指挥无人僚机编队。',
      context:'波音 · 美国。于2025年3月21日公开，作为美国空军下一代空中主导（NGAD）计划的有人驾驶核心机型。F-47的设计定位并非孤狼式格斗机，而更像"四分卫"——一架隐身、远程的有人战机，指挥成本更低的无人协同作战飞机（CCA）编队，并采用变循环发动机。' },
    'J-50': { role:'隐身战斗机 · 第六代', topSpeed:'机密', ceiling:'机密', cannon:'机密',
      abilityDesc:'转动翼尖并进入超机动状态，持续6秒：转向速率与推力大幅提升，所有来袭导弹脱锁，并留下灼热的等离子尾流重创近距离擦过的目标。',
      passive:'幻影机动 — 转向速率+15%，极难被导弹锁定，并有10%固定暴击率。机体更轻。',
      desc:'一架以可转动翼尖操控的无尾幻影战机 — 灵巧难缠，结构轻盈。',
      context:'沈阳飞机工业集团（沈飞）· 中国（验证机）。2024年12月浮出水面的中国第二款第六代战机设计——比J-36更小、更具传统战斗机外形。它是一架无尾双发兰姆达翼飞机，似乎以可转动翼尖取代垂尾进行操控，据传部分用途是面向未来舰载作战。' },
  },
  tech: {
    core: { name:'核心系统', desc:'启动升级总线。（每局开局即拥有。）' },
    wpn: { name:'武器总线', desc:'机炮与导弹伤害各+12%。解锁机炮、军备与导弹分支。' },
    def: { name:'机体总线', desc:'最大生命值+25、最大护盾+12，并立即回满。解锁装甲、推进与电子战分支。' },
    cmd: { name:'指挥总线', desc:'所有得分来源+12%。解锁指挥/经济、战术与编队分支。' },
    tbus: { name:'战术总线', desc:'转向率+10%、得分+8%。解锁侦察、续航与统帅分支。' },
    rc1: { name:'传感器融合', desc:'导弹锁定速度+22%，暴击率+8%。' },
    rc2: { name:'目标标记', desc:'对满血目标伤害+18%——惩罚第一击。' },
    rc3: { name:'预测追踪', desc:'暴击率+12%，暴击至少造成×2.0伤害。（经侦察或电子战抵达。）' },
    rc4: { name:'神射协议', desc:'顶点——暴击率+15%、机炮伤害+15%，暴击命中即引爆。' },
    ss1: { name:'战地医疗', desc:'每摧毁一个目标回复5点生命值。' },
    ss2: { name:'虹吸电池', desc:'每次击杀回复5点护盾。' },
    ss3: { name:'再生矩阵', desc:'最大护盾+18、护盾回充+40%，并立即回满。（经续航或装甲抵达。）' },
    ss4: { name:'凤凰核心', desc:'顶点——最大生命值+40、每击杀回复8点，过量治疗转化为额外溢出护盾。' },
    wl1: { name:'战斗节奏', desc:'每点连击增加2%伤害，最高+30%。' },
    wl2: { name:'肾上腺素', desc:'生命值越低伤害越高——濒死时最多+30%伤害。' },
    wl3: { name:'击杀势能', desc:'每次击杀叠加狂热射速，并使世界短暂减速。（经统帅或推进抵达。）' },
    wl4: { name:'征服者', desc:'顶点——得分+25%、全武器伤害+10%，并即时摧毁血量低于12%的非首领目标。' },
    warroom: { name:'作战室', desc:'融合——全面战场指挥：全武器伤害+12%，特殊技能回充加快20%。（续航或统帅顶点。）' },
    g1: { name:'重型弹药', desc:'机炮伤害+25%。' },
    g2: { name:'速射供弹', desc:'机炮射速+18%。' },
    g3: { name:'穿甲弹', desc:'弹丸可多穿透一个目标，且飞行更快。（机炮线或军备线均可解锁。）' },
    g4: { name:'精密瞄具', desc:'暴击率+20%，暴击伤害为×1.8。' },
    g5: { name:'高斯加速炮', desc:'终极节点 — 机炮伤害+45%，穿透+1，弹速超高，且暴击命中时会爆炸。' },
    sv: { name:'弹壳回收', desc:'桥接节点 — 每次击杀从残骸中回收40发机炮弹药，机炮伤害+10%。（机炮线或军备线均可解锁。）' },
    u1: { name:'智能引信', desc:'每次击杀引发小型爆炸，伤害周围敌人。' },
    u2: { name:'超压弹头', desc:'机炮与导弹伤害各+15%。' },
    u3: { name:'集束装药', desc:'击杀爆炸范围更大、伤害更高。' },
    u4: { name:'连锁反应', desc:'终极节点 — 击杀爆炸将引爆两次、范围更远，全部伤害+20%。连锁杀戮。' },
    m1: { name:'高爆弹头', desc:'导弹伤害+28%。' },
    m2: { name:'有源相控阵雷达', desc:'导弹锁定速度+30%。' },
    m3: { name:'温压弹头', desc:'导弹命中时炸裂为范围爆炸。（导弹线或军备线均可解锁。）' },
    m4: { name:'自动装填', desc:'击杀有40%概率返还一枚导弹至弹仓。' },
    m5: { name:'蜂群弹架', desc:'每次发射额外附赠一枚导弹（特殊技能同样适用），弹仓容量+6。' },
    m6: { name:'九头蛇系统', desc:'终极节点 — 导弹伤害+30%，每次发射多发1枚，全部导弹强制锁定，爆炸范围大幅增加。' },
    dl: { name:'数据链阵列', desc:'桥接节点 — 全机传感器融合：导弹锁定速度+20%，最高速度+6%。（导弹线或推进线均可解锁。）' },
    cm: { name:'战斗节奏', desc:'战斗心流状态 — 每点连击使伤害+2%，最高+30%。火力不能停。' },
    oc: { name:'过载耦合', desc:'融合节点 — 需先研究超压弹头 + 神盾装甲。将护盾接入武器系统：最大护盾+18，护盾破裂时的脉冲伤害更强。' },
    sk: { name:'虹吸场', desc:'桥接节点 — 汲取濒死机体的静电：每次击杀恢复6点护盾。（装甲线或电子战线均可解锁。）' },
    omega: { name:'欧米伽协议', desc:'至高终极节点 — 需先研究九头蛇系统 + 主宰装甲。机体超越极限：全部伤害+15%，减伤+8%，每次发射多发1枚导弹，且每次击杀都会短暂扭曲时间。' },
    a1: { name:'强化机体', desc:'最大生命值+35，并完全修复机体。' },
    a2: { name:'神盾装甲', desc:'最大护盾+22，护盾回充速度+40%，并立即充满。' },
    a3: { name:'守护系统', desc:'所受一切伤害−18%。（装甲线或推进线均可解锁。）' },
    a4: { name:'纳米修复', desc:'每摧毁一个目标，修复7点生命值。' },
    a5: { name:'反应装甲', desc:'护盾破裂时引发爆炸 — 震晕敌机并致盲来袭导弹。' },
    a6: { name:'主宰装甲', desc:'终极节点 — 最大生命值+50，再减伤12%，且超量治疗将转化为额外的超载护盾。' },
    p1: { name:'矢量推进', desc:'转向速率+12% — 转弯更急、更快。' },
    p2: { name:'自适应进气道', desc:'最高速度+14%。' },
    p3: { name:'能量机动', desc:'转向速率+12%，最高速度+8%。' },
    tk: { name:'斩杀时钟', desc:'桥接节点 — 确认击杀时注入反应激素：每次击落目标，世界都会短暂减速。（推进线或电子战线均可解锁。）' },
    p4: { name:'超音速巡航', desc:'终极节点 — 速度+18%，转向+12%，并凭借纯粹能量获得持续6%减伤。' },
    e1: { name:'诱饵舱', desc:'最大照明弹+4（已补满），且燃烧时间更长。' },
    e2: { name:'雷达隐身涂层', desc:'来袭导弹更容易脱锁。' },
    e3: { name:'超频系统', desc:'特殊技能冷却速度+25%。（电子战线或推进线均可解锁。）' },
    fk: { name:'高爆照明弹', desc:'照明弹换装高爆弹芯 — 燃尽时炸裂为防空火力，撕碎周围一切。最大照明弹+2。' },
    e4: { name:'末端防御激光', desc:'自动激光炮拦截过于接近的来袭导弹。' },
    e5: { name:'牵引力场', desc:'远处的补给品会被吸引向你。' },
    e6: { name:'幽灵协议', desc:'终极节点 — 导弹几乎无法保持锁定，特殊技能再加速冷却20%，末端防御激光开火更加凶猛。' },
    s1: { name:'王牌加成', desc:'所有得分来源+25%。' },
    s2: { name:'战场分析', desc:'获得的研究点（RP）+15%。' },
    s3: { name:'赏金合约', desc:'每次击杀额外获得6点RP赏金，并立即补满全部弹药。' },
    s4: { name:'战争基金', desc:'得分+25%，并立即补满机炮、导弹与照明弹。' },
    s5: { name:'王牌血统', desc:'终极节点 — 得分+35%，RP+20%，每次击杀再额外获得6点RP赏金。' },
    t1: { name:'狙杀手', desc:'对满血目标的伤害+20% — 奖励先发制人的一击。' },
    t2: { name:'肾上腺素', desc:'生命值越低，攻击越猛 — 濒死时伤害最高+35%。' },
    t3: { name:'处决者', desc:'立即处决生命值低于12%的非首领目标。' },
    xb: { name:'刽子手', desc:'处决会引爆目标 — 每次处决都会向周围抛出冲击波。' },
    intel: { name:'战争缴获', desc:'桥接节点 — 收集战场情报：每次击杀+4 RP赏金，并修复3点生命值。（经济线或战术线均可解锁。）' },
    t4: { name:'顶级掠食者', desc:'终极节点 — 得分+25%，处决阈值提升至18%，且每波次可承受一次致命打击并以40%生命值幸存。' },
    w1: { name:'僚机指挥官', desc:'部署第二架AI僚机，并修复、强化全编队装甲。' },
    w2: { name:'中队编成', desc:'部署第三架AI僚机，并大幅强化全编队装甲。' },
    w3: { name:'舰队指挥官', desc:'终极节点 — 得分+25%，僚机伤害+60%，全编队完全修复。' },
    reserve: { name:'预备中队', desc:'可重复 — 再派遣一架僚机（场上最多 ' + MAX_WINGMEN + ' 架）并强化全编队装甲。花费逐次递增，多余RP的无底洞。' },
    fa1: { name:'武器库', desc:'军械库解封 — 最大机炮弹药+600，最大导弹+20，并立即补满。' },
    fa2: { name:'指挥权限', desc:'战区授权放行最大威力弹药 — 全部武器伤害+15%，僚机伤害+25%。' },
    fa3: { name:'瞄准计算机', desc:'战斗AI预算射击解算 — 暴击率+25%，暴击伤害至少为×2.2。' },
    fa4: { name:'黑市储备', desc:'黑市后勤渠道 — 最大照明弹+6，最大导弹+10，最大机炮弹药+400，全部立即补满。' },
    g6: { name:'燃烧弹', desc:'机炮命中点燃目标 — 持续造成高额灼烧伤害。' },
    ic: { name:'炼狱蔓延', desc:'终极节点 — 被烧死的敌人爆裂，将火焰溅射到附近所有目标。+16灼烧伤害。烈焰永不停息。' },
    u5: { name:'电磁子弹药', desc:'每次击杀引爆电磁脉冲，使附近敌人瘫痪约2秒 — 切断其机炮、导弹与转向。' },
    p5: { name:'冲压发动机核心', desc:'最高速度+14%，转向速率+10%，并再获得6%伤害减免。' },
    fz: { name:'杀戮狂热', desc:'桥接节点 — 每次击杀积累狂热：可叠加、会衰减的射速与伤害增益。保持开火。（战术线或电子战线均可解锁。）' },
    gd: { name:'守护僚机', desc:'你的僚机运行自己的点防御激光 — 击落靠近编队的敌方导弹。' },
    agm1: { name:'空对地导弹挂架', desc:'空对地导弹挂架 — 对地导弹伤害+75%。' },
    rkt1: { name:'火箭巢', desc:'机炮弹药对软目标产生破片效果 — 对地机炮伤害+100%。' },
    bel1: { name:'腹部装甲', desc:'机腹强化装甲 — 受地面导弹伤害−35%。' },
  },
  meta: {
    'hull':     { name: '强化机体',   desc: '每次出击开始时拥有更高的机体强度（每级 +6% 最大生命）。' },
    'plating':  { name: '烧蚀装甲',   desc: '出击时护盾更坚固（每级 +8% 最大护盾）。' },
    'guns':     { name: '精密炮管',   desc: '机炮从第一发就更具威力（每级 +4% 机炮伤害）。' },
    'warheads': { name: '成型战斗部', desc: '导弹威力更强（每级 +5% 导弹伤害）。' },
    'magazine': { name: '扩容弹仓',   desc: '出击时携带更多导弹与干扰弹（每级 +4 导弹，+1 干扰弹）。' },
    'research': { name: '战地分析员', desc: '每次出击更快获取研究点数（每级 +10% RP）。' },
    'bounty':   { name: '战争债券',   desc: '整局得分提高 15%。' },
    'ach.firstBlood':    { name: '首杀',     desc: '击毁你的第一个敌人。' },
    'ach.acePilot':      { name: '王牌飞行员', desc: '单局取得 25 个空中击杀。' },
    'ach.bossSlayer':    { name: '巨兽杀手',  desc: '击毁一个首领。' },
    'ach.survivor':      { name: '幸存者',    desc: '单局抵达第 10 波。' },
    'ach.highScore':     { name: '豪客',      desc: '以 50,000+ 得分结束一局。' },
    'ach.groundPounder': { name: '对地强击',  desc: '单局击毁 20 个地面目标。' },
    'ach.tactician':     { name: '战术家',    desc: '单局完成 5 个任务目标。' },
    'skin.default':  { name: '原厂' },
    'skin.sand':     { name: '沙漠' }, 'skin.arctic': { name: '极地' },
    'skin.splinter': { name: '碎裂迷彩' }, 'skin.raptor': { name: '猛禽' },
    'skin.felon':    { name: '重罪' }, 'skin.aurora': { name: '极光' },
    'skin.shadow':   { name: '暗影' }, 'skin.blaze': { name: '烈焰' },
    'skin.desert':   { name: '沙漠迷彩' }, 'skin.ghost':  { name: '幽灵' },
    'skin.viper':    { name: '毒蛇' },     'skin.dragon': { name: '巨龙' },
    'skin.panel':    { name: '面板双色' }, 'skin.tiger':  { name: '虎纹' },
    'skin.navy':     { name: '海军灰' },
    'skin.aggressor':   { name: '假想敌' },   'skin.valedictor':   { name: '毕业之星' },
    'skin.swarmlord':   { name: '蜂群领主' }, 'skin.mightydragon': { name: '威龙' },
    'skin.dunestalker': { name: '沙丘猎手' }, 'skin.nightreaper':  { name: '暗夜死神' },
    'skin.tigermeet':   { name: '北约虎会' }, 'skin.blueangel':    { name: '蓝天使' },
    'skin.eagle':        { name: '鹰灰' },     'skin.havglass':    { name: '暗钛涂层' },
    'skin.silverdragon': { name: '银龙' },     'skin.desertghost': { name: '沙漠幽灵' },
    'skin.nightfall':    { name: '夜幕' },     'skin.nightjar':    { name: '夜鹰' },
  },
};
I18N.KO = {
  meta: {
    'hull':     { name: '강화 기체',     desc: '매 출격을 더 높은 기체 내구도로 시작(레벨당 최대 HP +6%).' },
    'plating':  { name: '소모성 장갑',   desc: '더 튼튼한 방어막으로 시작(레벨당 최대 방어막 +8%).' },
    'guns':     { name: '정밀 가공 포신', desc: '첫 방아쇠부터 기총이 더 강하게 타격(레벨당 기총 피해 +4%).' },
    'warheads': { name: '성형 탄두',     desc: '미사일이 더 강한 일격을 가함(레벨당 미사일 피해 +5%).' },
    'magazine': { name: '확장 탄창',     desc: '추가 미사일과 플레어로 발진(레벨당 미사일 +4, 플레어 +1).' },
    'research': { name: '야전 분석관',   desc: '매 출격에서 연구 점수를 더 빠르게 획득(레벨당 RP +10%).' },
    'bounty':   { name: '전쟁 채권',     desc: '출격하는 동안 획득 점수 15% 증가.' },
    'ach.firstBlood':    { name: '첫 격추',     desc: '첫 적을 격파하라.' },
    'ach.acePilot':      { name: '에이스 파일럿', desc: '단일 출격에서 공중 격추 25회를 기록하라.' },
    'ach.bossSlayer':    { name: '거인 학살자',  desc: '보스를 격파하라.' },
    'ach.survivor':      { name: '생존자',      desc: '단일 출격에서 웨이브 10에 도달하라.' },
    'ach.highScore':     { name: '하이 롤러',    desc: '50,000점 이상으로 출격을 마쳐라.' },
    'ach.groundPounder': { name: '지상 강타자',  desc: '단일 출격에서 지상 표적 20개를 파괴하라.' },
    'ach.tactician':     { name: '전술가',      desc: '단일 출격에서 임무 목표 5개를 완료하라.' },
    'skin.default':  { name: '기본' },
    'skin.sand':     { name: '사막' }, 'skin.arctic': { name: '극지' },
    'skin.splinter': { name: '스플린터' }, 'skin.raptor': { name: '프레데터' },
    'skin.felon':    { name: '펠론' }, 'skin.aurora': { name: '오로라' },
    'skin.shadow':   { name: '섀도우' }, 'skin.blaze': { name: '블레이즈' },
    'skin.desert':   { name: '사막' }, 'skin.ghost':  { name: '고스트' },
    'skin.viper':    { name: '바이퍼' },  'skin.dragon': { name: '드래곤' },
    'skin.panel':    { name: '패널' },  'skin.tiger':  { name: '타이거' },
    'skin.navy':     { name: '네이비' },
    'skin.aggressor':   { name: '어그레서' },    'skin.valedictor':   { name: '밸리딕터' },
    'skin.swarmlord':   { name: '스웜로드' },    'skin.mightydragon': { name: '마이티 드래곤' },
    'skin.dunestalker': { name: '듄 스토커' }, 'skin.nightreaper':  { name: '나이트 리퍼' },
    'skin.tigermeet':   { name: '타이거 미트' },   'skin.blueangel':    { name: '블루 엔젤' },
    'skin.eagle':        { name: '이글 그레이' },    'skin.havglass':    { name: '헤이브 글래스' },
    'skin.silverdragon': { name: '실버 드래곤' }, 'skin.desertghost': { name: '데저트 고스트' },
    'skin.nightfall':    { name: '나이트폴' },     'skin.nightjar':    { name: '나이트자' },
  },
  jet: {
    'FT-1': { role:'다목적 훈련기', topSpeed:'마하 1.4', ceiling:'48,000 ft', cannon:'20mm 개틀링포', desc:'소박하고 믿음직한 기체 — 잔재주도, 특수 능력도 없다. 모든 파일럿이 입문으로 모는 기종.',
      context:'범용 훈련/다목적기. 정직하고 균형 잡힌 조종성의 4세대 기체로, 간판 무기나 비장의 수가 없다 — 이 격납고의 다른 특수 전투기들을 가늠하는 기준이다.' },
    'F-22': { role:'제공권 장악', topSpeed:'마하 2.25', ceiling:'65,000 ft', cannon:'20mm M61A2',
      abilityDesc:'애프터버너 오버드라이브, 6초 지속: 속도 +75%, 기총 피해 +50%, 기총이 4연발로 확산.',
      passive:'정밀 화기관제 — 기총 피해 +20%, 고정 치명타 확률 10%.',
      desc:'추력 편향 만능기 — 뚜렷한 약점이 없고, 어떤 단계의 공중전에서도 치명적이다.',
      context:'록히드 마틴 · 미국. 세계 최초로 실전 배치된 5세대 전투기로, 2005년부터 미 공군에 배치되었다. 두 기의 F119 엔진에 사각 추력 편향 노즐을 달아 "초음속 순항" — 애프터버너 없이 초음속을 유지 — 이 가능하다. 단 187기만 생산되었고 미국 법으로 수출이 금지되어, 20년간 다른 스텔스 전투기를 가늠하는 잣대였다.' },
    'SU-57': { role:'다목적', topSpeed:'마하 2.0', ceiling:'66,000 ft', cannon:'30mm GSh-30-1',
      abilityDesc:'포스트스톨 기동: 순간 제동 후 반전, 1.5초 무적, 충격파를 방출해 주위 적기에 중상을 입히고 들어오는 미사일을 파괴.',
      passive:'초기동성 — 선회율 +12%, 체력이 낮을수록 피해 증가(최대 +20%), 더 가벼운 기체.',
      desc:'근접 격투를 위해 태어난 포스트스톨 칼날 전투기.',
      context:'수호이 · 러시아. 러시아 최초의 5세대 전투기로, 2010년 첫 비행하고 2020년경부터 소량 배치되었다. Su-27 계열 전설적인 초기동성을 물려받아 — 추력 편향 노즐로 "코브라 기동" 같은 포스트스톨 동작이 가능 — 하지만 전방위 스텔스 능력은 서방 동급기에 미치지 못한다고 평가된다.' },
    'J-20': { role:'요격기', topSpeed:'마하 2.0', ceiling:'66,000 ft', cannon:'없음(PL-15)',
      abilityDesc:'광역 EMP: 적 무장을 6초간 마비시키고 들어오는 미사일을 폭발시키며, 즉시 가장 가까운 표적을 잠금.',
      passive:'PL-15 스나이퍼 — 기총은 없으나 미사일 피해 +50%, 미사일 +10, 초고속 잠금, 탄두 명중 시 작렬.',
      desc:'고가치 표적을 사냥하는 순수 원거리 미사일 스나이퍼.',
      context:'청두항공기공업그룹 · 중국. 중국 최초의 5세대 전투기로 2017년부터 배치되었다. 거대한 기체, 긴 항속, 카나드-삼각익 배치와 대형 내부 무장창이 모두 원거리 PL-15 공대공 미사일을 중심으로 설계되었다 — 근접 격투가 아닌 방공망 밖에서 급유기·조기경보기 같은 고가치 표적을 사냥하는 위치다. 초기형은 내장 기총을 갖추지 않았다.' },
    'F-35': { role:'스텔스 다목적', topSpeed:'마하 1.6', ceiling:'50,000 ft', cannon:'25mm GAU-22/A',
      abilityDesc:'능동 스텔스 7초; 스텔스 중 발사한 미사일은 가장 가까운 적기를 자동 잠금하고 모든 비보스를 일격에 처치.',
      passive:'센서 융합 — 들어오는 미사일이 자주 잠금을 잃고, 자신의 미사일은 강제 잠금. 기총은 중간 위력.',
      desc:'소프트웨어 정의 스텔스 다목적기; 진짜 무기는 그것이 구축하는 전장 상황도.',
      context:'록히드 마틴 · 미국. 세계 최다 생산 스텔스 전투기로, 세 가지 형식이 있다: 활주로 이착륙용 A형, 해병대와 강습함을 위한 수직이착륙 B형, 함재형 C형. 진짜 무기는 소프트웨어다 — 센서 융합이 레이더·적외선·전자 정보를 하나의 상황도로 통합해 편대 간 공유한다. 십여 개 동맹국에 배치되었다.' },
    'EFT': { role:'제공권 장악', topSpeed:'마하 2.0', ceiling:'65,000 ft', cannon:'27mm 마우저 BK-27',
      abilityDesc:'일제사격: 가장 가까운 위협에 강제 잠금 미사일 6발을 집중 발사, 피해 +40%.',
      passive:'에너지 전투기 — 기총 피해 +15%, 선회율 +10% 및 빠른 잠금, 그러나 플레어 비축이 적고 스텔스 능력이 없음.',
      desc:'컴퓨터가 조종하는 카나드-삼각익 전투기로, 날카로운 순간 선회와 가속으로 유명하다.',
      context:'에어버스 / BAE 시스템스 / 레오나르도 · 유럽. 영·독·이·스 4개국 공동 개발로 2003년부터 배치되었다. 의도적으로 정적 불안정하게 설계해 컴퓨터가 조종하며, 긴밀히 결합된 카나드-삼각익이 날카로운 순간 선회 성능과 일류 가속을 낸다 — 스텔스가 아닌 시계내 공중전을 위한 순수 에너지 전투기다.' },
    'RAFALE': { role:'옴니롤', topSpeed:'마하 1.8', ceiling:'50,000 ft', cannon:'30mm GIAT 30',
      abilityDesc:'SPECTRA 전자전 장: 6초간 미사일 완전 면역 — 들어오는 미사일은 표적을 잃고, 적기도 발사 불가.',
      passive:'SPECTRA 전자전 장비 — 추가 장시간 플레어 +6, 들어오는 미사일을 가끔 격추하는 반사식 근접 방어 능력.',
      desc:'세계 정상급 전자전 체계를 갖춘 옴니롤 전투기로, 단순히 회피하지 않고 위협에 정면으로 맞선다.',
      context:'다소 · 프랑스. 프랑스는 이를 "옴니롤" 전투기라 부른다 — 한 기체로 방공·타격·정찰·함재 핵 억제 투발을 겸한다. SPECTRA 전자전 체계는 세계 최정상급으로, 단순 스텔스가 아닌 재밍과 기만으로 위협에 맞선다. 리비아·말리·이라크·시리아에서 실전 검증되었고 인도·이집트·카타르·UAE·그리스·크로아티아에 수출되었다.' },
    'TEJAS': { role:'경량 다목적', topSpeed:'마하 1.8', ceiling:'52,000 ft', cannon:'23mm GSh-23',
      abilityDesc:'홀로그램 분신 3개를 투사해 적의 기총과 미사일 화력을 6초간 유인.',
      passive:'경량 기체 — 격납고 최고의 방어막 회복 속도, 선회율 +14%, 그러나 기체 내구도는 70%에 불과.',
      desc:'작고 무미익 복합 삼각익 전투기 — 격투에서 꼬리를 물기 어려운 민첩한 표적.',
      context:'HAL / ADA · 인도. 인도가 독자 개발한 경량 전투기로, 오랜 개발 끝에 2016년 인도 공군에 배치되었다. 현역 중 가장 작고 가벼운 전투기의 하나로, 무미익 복합 삼각익 배치가 꼬리를 물기 어려운 민첩한 표적으로 만든다 — 인도 토착 항공산업 발전의 상징적 성과다.' },
    'FA18': { role:'함재 다목적', topSpeed:'마하 1.8', ceiling:'50,000 ft', cannon:'20mm M61A2',
      abilityDesc:'불릿 타임: 세계가 40%로 감속, 4초 지속, 그동안 너는 정상 속도로 비행하고 사격.',
      passive:'탄약 트럭 — 거대한 기총·미사일 탄창, 115% 견고한 기체, 격추마다 체력 6 회복.',
      desc:'견고한 함재 주력기: 관대하고, 만능이며, 피격 후에도 계속 싸운다.',
      context:'보잉 · 미국. 미 해군 함재 항공단의 중핵 — 초대 호넷을 기반으로 더 크고 항속이 긴 기체로 발전했다. 항모 진입에 필요한 저속에서 조종이 관대하고 용도가 매우 다양하다; 파생형 EA-18G "그라울러"는 서방 주력 함재 전자공격기다.' },
    'J-36': { role:'중량 스텔스 · 6세대', topSpeed:'기밀', ceiling:'기밀', cannon:'내장 공대공 미사일 창',
      abilityDesc:'탄창 쏟아붓기: 주위 모든 위협에 강제 잠금 미사일 10발의 포화 타격, 피해 +55%, 기체에 중량 소모성 방어막을 두름.',
      passive:'포화 타격 플랫폼 — 막대한 탑재량과 기체 내구도, 강력한 미사일 폭발 위력, 그러나 선회가 둔함.',
      desc:'나는 탄약고로, 격투가 아닌 깊은 돌파와 중화력 쏟아붓기를 의도한다.',
      context:'청두항공기공업그룹 · 중국(시제기). 대형 무미익기로 2024년 12월 26일 처음 공개 비행했다. 가장 두드러진 특징은 수직미익 없는 광폭 개량 삼각익 배치와 3발(엔진 3기)로 보이는 설계 — 격투가 아닌 다량의 미사일을 싣고 깊이 돌파하려는 원거리·대탑재 플랫폼임을 시사한다. 대부분 정보는 여전히 기밀이다.' },
    'F-47': { role:'공중 주도 · 6세대', topSpeed:'기밀', ceiling:'기밀', cannon:'기밀',
      abilityDesc:'네 정면에 선명한 청색 협동전투기(CCA) 3기를 전개한다. 그것들은 즉시 사냥에 나서 기총으로 근처 위협을 격파하고 약 16초 후 퇴장한다. F-47의 패시브는 피해를 25% 높인다.',
      passive:'편대 쿼터백 — 균형 잡힌 성능과 스텔스 능력, 전개한 모든 AI 호위기와 CCA의 피해 +25%.',
      desc:'편대의 유인 핵심으로, 무인 호위기 편대를 지휘한다.',
      context:'보잉 · 미국. 2025년 3월 21일 공개되었으며, 미 공군 차세대 공중 주도(NGAD) 계획의 유인 핵심 기종이다. F-47은 외톨이 격투기가 아니라 "쿼터백"에 가깝게 설계되었다 — 스텔스·원거리 유인기로, 더 저렴한 무인 협동전투기(CCA) 편대를 지휘하며 가변 사이클 엔진을 채용한다.' },
    'J-50': { role:'스텔스 전투기 · 6세대', topSpeed:'기밀', ceiling:'기밀', cannon:'기밀',
      abilityDesc:'익단을 회전시켜 초기동 상태에 진입, 6초 지속: 선회율과 추력이 대폭 상승, 들어오는 모든 미사일이 잠금 해제, 작렬하는 플라스마 후류를 남겨 근접 통과한 표적에 중상을 입힘.',
      passive:'팬텀 기동 — 선회율 +15%, 극도로 잠금이 어렵고, 고정 치명타 확률 10%. 더 가벼운 기체.',
      desc:'회전 익단으로 조종하는 무미익 팬텀 전투기 — 민첩하고 까다로우며, 경량 구조.',
      context:'선양항공기공업그룹(선페이) · 중국(시제기). 2024년 12월 수면 위로 떠오른 중국의 두 번째 6세대 전투기 설계 — J-36보다 작고 전통적 전투기 외형에 가깝다. 무미익 쌍발 람다익 기체로, 수직미익 대신 회전 익단으로 조종하는 듯하며, 일부는 미래 함재 운용을 겨냥한 것으로 전해진다.' },
  },
  tech: {
    core: { name:'코어 시스템', desc:'업그레이드 버스 가동. (매 출격 시작 시 보유.)' },
    wpn: { name:'무기 버스', desc:'기총과 미사일 피해 각 +12%. 기총, 군비, 미사일 분기 해금.' },
    def: { name:'기체 버스', desc:'최대 체력 +25, 최대 방어막 +12, 즉시 완충. 장갑, 추진, 전자전 분기 해금.' },
    cmd: { name:'지휘 버스', desc:'모든 점수 획득원 +12%. 지휘/경제, 전술, 편대 분기 해금.' },
    tbus: { name:'전술 버스', desc:'선회율 +10%, 점수 +8%. 정찰, 지속, 통솔 분기 해금.' },
    rc1: { name:'센서 융합', desc:'미사일 잠금 속도 +22%, 치명타 확률 +8%.' },
    rc2: { name:'표적 표시', desc:'만체력 표적에 피해 +18% — 첫 일격을 보상.' },
    rc3: { name:'예측 추적', desc:'치명타 확률 +12%, 치명타는 최소 ×2.0 피해. (정찰 또는 전자전을 거쳐 도달.)' },
    rc4: { name:'명사수 프로토콜', desc:'정점 — 치명타 확률 +15%, 기총 피해 +15%, 치명타 명중 시 작렬.' },
    ss1: { name:'야전 의무', desc:'표적 격파마다 체력 5 회복.' },
    ss2: { name:'사이펀 배터리', desc:'격추마다 방어막 5 회복.' },
    ss3: { name:'재생 매트릭스', desc:'최대 방어막 +18, 방어막 회복 +40%, 즉시 완충. (지속 또는 장갑을 거쳐 도달.)' },
    ss4: { name:'피닉스 코어', desc:'정점 — 최대 체력 +40, 격추마다 8 회복, 과잉 치유는 추가 오버플로 방어막으로 전환.' },
    wl1: { name:'전투 리듬', desc:'콤보 1점당 피해 +2%, 최대 +30%.' },
    wl2: { name:'아드레날린', desc:'체력이 낮을수록 피해 증가 — 빈사 시 최대 +30% 피해.' },
    wl3: { name:'격추 기세', desc:'격추마다 광란 연사를 누적하고 세계를 잠시 감속. (통솔 또는 추진을 거쳐 도달.)' },
    wl4: { name:'정복자', desc:'정점 — 점수 +25%, 전 무기 피해 +10%, 체력 12% 미만 비보스를 즉시 격파.' },
    warroom: { name:'작전실', desc:'융합 — 전면 전장 지휘: 전 무기 피해 +12%, 특수 능력 회복 20% 빠름. (지속 또는 통솔 정점.)' },
    g1: { name:'중탄두 탄약', desc:'기총 피해 +25%.' },
    g2: { name:'속사 급탄', desc:'기총 연사 +18%.' },
    g3: { name:'철갑탄', desc:'탄환이 표적 하나를 더 관통하고 더 빠르게 비행. (기총선 또는 군비선에서 해금.)' },
    g4: { name:'정밀 조준기', desc:'치명타 확률 +20%, 치명타 피해 ×1.8.' },
    g5: { name:'가우스 가속포', desc:'최종 노드 — 기총 피해 +45%, 관통 +1, 초고속 탄속, 치명타 명중 시 폭발.' },
    sv: { name:'탄피 회수', desc:'교량 노드 — 격추마다 잔해에서 기총 탄약 40발 회수, 기총 피해 +10%. (기총선 또는 군비선에서 해금.)' },
    u1: { name:'스마트 신관', desc:'격추마다 소형 폭발을 일으켜 주위 적에게 피해.' },
    u2: { name:'과압 탄두', desc:'기총과 미사일 피해 각 +15%.' },
    u3: { name:'집속 장약', desc:'격추 폭발 범위 확대, 피해 증가.' },
    u4: { name:'연쇄 반응', desc:'최종 노드 — 격추 폭발이 두 번 터지고 범위가 넓어지며, 전 피해 +20%. 연쇄 격멸.' },
    m1: { name:'고폭 탄두', desc:'미사일 피해 +28%.' },
    m2: { name:'능동 위상배열 레이더', desc:'미사일 잠금 속도 +30%.' },
    m3: { name:'열압력 탄두', desc:'미사일 명중 시 범위 폭발로 작렬. (미사일선 또는 군비선에서 해금.)' },
    m4: { name:'자동 장전', desc:'격추 시 40% 확률로 미사일 1발을 탄창에 반환.' },
    m5: { name:'군집 발사대', desc:'발사마다 미사일 1발 추가(특수 능력에도 적용), 탄창 용량 +6.' },
    m6: { name:'하이드라 시스템', desc:'최종 노드 — 미사일 피해 +30%, 발사마다 1발 추가, 전 미사일 강제 잠금, 폭발 범위 대폭 증가.' },
    dl: { name:'데이터링크 배열', desc:'교량 노드 — 전 기체 센서 융합: 미사일 잠금 속도 +20%, 최고 속도 +6%. (미사일선 또는 추진선에서 해금.)' },
    cm: { name:'전투 리듬', desc:'전투 몰입 상태 — 콤보 1점당 피해 +2%, 최대 +30%. 화력을 멈추지 마라.' },
    oc: { name:'과부하 결합', desc:'융합 노드 — 과압 탄두 + 신盾 장갑 선행 연구 필요. 방어막을 무기 체계에 연결: 최대 방어막 +18, 방어막 파열 시 펄스 피해 증가.' },
    sk: { name:'사이펀 장', desc:'교량 노드 — 빈사 기체의 정전기를 흡수: 격추마다 방어막 6 회복. (장갑선 또는 전자전선에서 해금.)' },
    omega: { name:'오메가 프로토콜', desc:'최상위 최종 노드 — 하이드라 시스템 + 지배 장갑 선행 연구 필요. 기체가 한계를 넘어선다: 전 피해 +15%, 피해 감소 +8%, 발사마다 미사일 1발 추가, 격추마다 시간을 잠시 왜곡.' },
    a1: { name:'강화 기체', desc:'최대 체력 +35, 기체 완전 수리.' },
    a2: { name:'신盾 장갑', desc:'최대 방어막 +22, 방어막 회복 속도 +40%, 즉시 완충.' },
    a3: { name:'수호 시스템', desc:'받는 모든 피해 −18%. (장갑선 또는 추진선에서 해금.)' },
    a4: { name:'나노 수리', desc:'표적 격파마다 체력 7 수리.' },
    a5: { name:'반응 장갑', desc:'방어막 파열 시 폭발 — 적기를 기절시키고 들어오는 미사일을 무력화.' },
    a6: { name:'지배 장갑', desc:'최종 노드 — 최대 체력 +50, 추가 피해 감소 12%, 과잉 치유는 추가 오버로드 방어막으로 전환.' },
    p1: { name:'추력 편향', desc:'선회율 +12% — 더 급하고 빠른 선회.' },
    p2: { name:'적응형 흡기구', desc:'최고 속도 +14%.' },
    p3: { name:'에너지 기동', desc:'선회율 +12%, 최고 속도 +8%.' },
    tk: { name:'처치 시계', desc:'교량 노드 — 확정 격추 시 반응 호르몬 주입: 표적을 격추할 때마다 세계가 잠시 감속. (추진선 또는 전자전선에서 해금.)' },
    p4: { name:'초음속 순항', desc:'최종 노드 — 속도 +18%, 선회 +12%, 순수 에너지로 지속 피해 감소 6% 획득.' },
    e1: { name:'채프 포드', desc:'최대 플레어 +4(완충), 연소 시간 연장.' },
    e2: { name:'레이더 흡수 도료', desc:'들어오는 미사일이 더 쉽게 잠금을 잃음.' },
    e3: { name:'오버클럭 시스템', desc:'특수 능력 쿨다운 속도 +25%. (전자전선 또는 추진선에서 해금.)' },
    fk: { name:'고폭 플레어', desc:'플레어를 고폭 탄심으로 교체 — 소진 시 방공 화력으로 작렬해 주위 모든 것을 찢는다. 최대 플레어 +2.' },
    e4: { name:'종말 방어 레이저', desc:'자동 레이저포가 너무 가까이 들어오는 미사일을 요격.' },
    e5: { name:'견인 장', desc:'멀리 있는 보급품이 너에게 끌려옴.' },
    e6: { name:'고스트 프로토콜', desc:'최종 노드 — 미사일이 거의 잠금을 유지하지 못하고, 특수 능력 쿨다운이 추가로 20% 빨라지며, 종말 방어 레이저가 더 사납게 사격.' },
    s1: { name:'에이스 보너스', desc:'모든 점수 획득원 +25%.' },
    s2: { name:'전장 분석', desc:'획득 연구 점수(RP) +15%.' },
    s3: { name:'현상금 계약', desc:'격추마다 추가 RP 현상금 6점 획득, 즉시 전 탄약 완충.' },
    s4: { name:'전쟁 기금', desc:'점수 +25%, 즉시 기총·미사일·플레어 완충.' },
    s5: { name:'에이스 혈통', desc:'최종 노드 — 점수 +35%, RP +20%, 격추마다 추가 RP 현상금 6점 획득.' },
    t1: { name:'저격수', desc:'만체력 표적에 피해 +20% — 선제 일격을 보상.' },
    t2: { name:'아드레날린', desc:'체력이 낮을수록 공격이 사나워짐 — 빈사 시 피해 최대 +35%.' },
    t3: { name:'처형자', desc:'체력 12% 미만 비보스 표적을 즉시 처형.' },
    xb: { name:'사형집행인', desc:'처형이 표적을 작렬시킴 — 처형마다 주위로 충격파를 내던짐.' },
    intel: { name:'전리품', desc:'교량 노드 — 전장 정보 수집: 격추마다 +4 RP 현상금, 체력 3 수리. (경제선 또는 전술선에서 해금.)' },
    t4: { name:'정점 포식자', desc:'최종 노드 — 점수 +25%, 처형 임계치 18%로 상승, 웨이브마다 치명타 한 번을 견디고 체력 40%로 생존.' },
    w1: { name:'편대장', desc:'두 번째 AI 호위기 전개, 편대 전체 장갑 수리·강화.' },
    w2: { name:'중대 편성', desc:'세 번째 AI 호위기 전개, 편대 전체 장갑 대폭 강화.' },
    w3: { name:'함대 사령관', desc:'최종 노드 — 점수 +25%, 호위기 피해 +60%, 편대 전체 완전 수리.' },
    reserve: { name:'예비 중대', desc:'반복 가능 — 호위기 1기 추가 파견(전장 최대 ' + MAX_WINGMEN + '기) 및 편대 전체 장갑 강화. 비용은 매번 증가, 여분 RP의 밑 빠진 독.' },
    fa1: { name:'무기고', desc:'병기고 해제 — 최대 기총 탄약 +600, 최대 미사일 +20, 즉시 완충.' },
    fa2: { name:'지휘 권한', desc:'전구 권한이 최대 위력 탄약을 승인 — 전 무기 피해 +15%, 호위기 피해 +25%.' },
    fa3: { name:'조준 컴퓨터', desc:'전투 AI가 사격 해법을 예산 — 치명타 확률 +25%, 치명타 피해 최소 ×2.2.' },
    fa4: { name:'암시장 비축', desc:'암시장 보급 채널 — 최대 플레어 +6, 최대 미사일 +10, 최대 기총 탄약 +400, 전부 즉시 완충.' },
    g6: { name:'소이탄', desc:'기총 명중점에 표적을 점화 — 지속적으로 높은 화상 피해.' },
    ic: { name:'지옥불 확산', desc:'최종 노드 — 불타 죽은 적이 작렬해 화염을 인근 모든 표적에 비산. +16 화상 피해. 불꽃은 결코 멈추지 않는다.' },
    u5: { name:'EMP 자탄', desc:'격추마다 EMP를 폭발시켜 인근 적을 약 2초간 마비 — 기총·미사일·선회를 차단.' },
    p5: { name:'램제트 코어', desc:'최고 속도 +14%, 선회율 +10%, 추가 피해 감소 6% 획득.' },
    fz: { name:'격멸 광란', desc:'교량 노드 — 격추마다 광란 누적: 누적되고 감쇠하는 연사·피해 증가. 계속 사격하라. (전술선 또는 전자전선에서 해금.)' },
    gd: { name:'수호 호위기', desc:'호위기가 자체 점 방어 레이저를 운용 — 편대에 접근하는 적 미사일을 격추.' },
    agm1: { name:'공대지 미사일 파일런', desc:'공대지 미사일 파일런 — 대지 미사일 피해 +75%.' },
    rkt1: { name:'로켓 포드', desc:'기총 탄약이 연질 표적에 파편 효과 — 대지 기총 피해 +100%.' },
    bel1: { name:'복부 장갑', desc:'기체 복부 강화 장갑 — 받는 지상 미사일 피해 −35%.' },
  },
};

{
  const message = (key, en, zh, ko) => {
    if (en != null) I18N.EN[key] = en;
    if (zh != null) I18N.ZH[key] = zh;
    if (ko != null) I18N.KO[key] = ko;
  };

  message("lang.tagline", "ARCADE JET COMBAT", "街机空战", "아케이드 제트 전투");
  message("lang.begin", "SELECT LANGUAGE TO BEGIN", "选择语言以开始", "시작하려면 언어를 선택하세요");
  message("onboard.title", "CONTROLS", "操作说明", "조작법");
  message("onboard.sub", "// PRE-FLIGHT BRIEF //", "// 起飞前简报 //", "// 비행 전 브리핑 //");
  message("onboard.flight", "FLIGHT", "飞行", "비행");
  message("onboard.flightKeys", "W/S pitch · Q/E roll · A/D yaw · SHIFT/CTRL throttle/brake · CTRL+S high-G turn · 2×Q/E barrel roll", "W/S 俯仰 · Q/E 滚转 · A/D 偏航 · SHIFT/CTRL 加速/减速 · CTRL+S 高过载转弯 · 双击Q/E 横滚", "W/S 피치 · Q/E 롤 · A/D 요 · SHIFT/CTRL 추력/제동 · CTRL+S 고G 선회 · Q/E 2회 배럴 롤");
  message("onboard.combat", "COMBAT", "战斗", "전투");
  message("onboard.combatKeys", "SPACE gun · G missile · X flares · F lock target · R special ability", "SPACE 机炮 · G 导弹 · X 干扰弹 · F 锁定目标 · R 特殊技能", "SPACE 기총 · G 미사일 · X 플레어 · F 표적 잠금 · R 특수 능력");
  message("onboard.view", "VIEW", "视角", "시점");
  message("onboard.viewKeys", "C cycle camera · V look back · hold RMB track · H / ESC manual & pause", "C 切换镜头 · V 后视 · 按住右键 跟踪 · H / ESC 手册与暂停", "C 카메라 전환 · V 후방 시점 · RMB 길게 눌러 추적 · H / ESC 매뉴얼 및 일시정지");
  message("onboard.touch", "Touchscreen controls auto-detect and activate on mobile devices.", "在移动设备上将自动检测并启用触屏操控。", "터치스크린 조작은 모바일 기기에서 자동으로 감지되어 활성화됩니다.");
  message("onboard.more", "Full reference, aircraft briefs and Settings live in the FLIGHT MANUAL (▣ CONTROLS & MANUAL in the hangar).", "完整操作参考、机型简报与设置均在《飞行手册》中（机库内点击「▣ 操作与手册」）。", "전체 참조, 기체 브리핑, 설정은 비행 매뉴얼(격납고의 ▣ 조작 및 매뉴얼)에서 확인하세요.");
  message("onboard.continue", "▶ CONTINUE TO HANGAR", "▶ 进入机库", "▶ 격납고로 진입");
  message("tut.title", "FLIGHT TRAINING", "飞行训练", "비행 훈련");
  message("tut.pitch", "Pull back — press S to pitch your nose up and climb.", "拉杆爬升 —— 按 S 抬起机头向上爬升。", "기수를 당기세요 — S를 눌러 기수를 올리고 상승하세요.");
  message("tut.pitchTouch", "Climb — pull the stick UP to raise your nose and gain altitude (push down to dive).", "爬升 —— 向上推动摇杆抬起机头、拉升高度（向下俯冲）。", "상승 — 스틱을 위로 당겨 기수를 들어올리고 고도를 높이세요(아래로 밀면 강하).");
  message("tut.throttle", "Open the throttle — hold SHIFT to push power past 60%.", "加大油门 —— 按住 SHIFT 将动力推过 60%。", "스로틀을 여세요 — SHIFT를 눌러 출력을 60% 이상으로 올리세요.");
  message("tut.throttleTouch", "Open the throttle — hold the THROTTLE button to push power past 60%.", "加大油门 —— 按住「油门」键将动力推过 60%。", "스로틀을 여세요 — THROTTLE 버튼을 눌러 출력을 60% 이상으로 올리세요.");
  message("tut.guns", "Fire the cannon — hold SPACE to let off a burst.", "开火射击 —— 按住空格扫射一轮机炮。", "기총을 사격하세요 — SPACE를 눌러 연사하세요.");
  message("tut.gunsTouch", "Fire the cannon — hold the GUN button to let off a burst.", "开火射击 —— 按住「机炮」键扫射一轮。", "기총을 사격하세요 — GUN 버튼을 눌러 연사하세요.");
  message("tut.missile", "Lock & fire — press F to lock a target, then G to launch a missile.", "锁定并发射 —— 按 F 锁定目标，再按 G 发射导弹。", "잠금 후 발사 — F로 표적을 잠그고, G로 미사일을 발사하세요.");
  message("tut.missileTouch", "Lock & fire — tap LOCK to designate a target, then MISSILE to launch.", "锁定并发射 —— 点「锁定」指定目标，再点「导弹」发射。", "잠금 후 발사 — LOCK을 탭해 표적을 지정하고, MISSILE을 탭해 발사하세요.");
  message("tut.skip", "SKIP", "跳过", "건너뛰기");
  message("tut.done", "TRAINING COMPLETE — good hunting, pilot.", "训练完成 —— 祝你好运，飞行员。", "훈련 완료 — 행운을 빈다, 파일럿.");
  message("tut.barrelRoll", "BARREL ROLL — double-tap Q or E to snap-roll and dodge incoming fire (6s cooldown).", "横滚规避 — 双击 Q 或 E 急滚翻转、规避来袭火力（冷却6秒）。", "배럴 롤 — Q 또는 E를 두 번 눌러 급선회 롤로 적탄을 회피하세요(6초 쿨다운).");
  message("tut.roll", "BARREL ROLL — double-tap Q or E to snap-roll 360° and dodge incoming fire (6s cooldown).", "横滚规避 —— 双击 Q 或 E 完成360°急滚、规避来袭火力（冷却6秒）。", "배럴 롤 — Q 또는 E를 두 번 눌러 360° 급선회 롤로 적탄을 회피하세요(6초 쿨다운).");
  message("tut.rollTouch", "BARREL ROLL — double-flick the stick left or right to snap-roll 360° and dodge fire (6s cooldown).", "横滚规避 —— 向左或向右快速双拨摇杆完成360°急滚、规避火力（冷却6秒）。", "배럴 롤 — 스틱을 좌우로 두 번 튕겨 360° 급선회 롤로 적탄을 회피하세요(6초 쿨다운).");
  message("hud.guns", "GUNS", "可射击", "기총");
  message("hud.locking", "LOCKING", "锁定中", "잠금 중");
  message("hud.locked", "◉ LOCKED", "◉ 已锁定", "◉ 잠금 완료");
  message("hud.targetLocked", "◉ TARGET LOCKED", "◉ 目标已锁定", "◉ 표적 잠금");
  message("hud.acquiring", "ACQUIRING", "搜索中", "포착 중");
  message("hud.supply", "SUPPLY", "补给", "보급");
  message("hud.waypoint", "WAYPOINT", "航路点", "경유지");
  message("hud.extraction", "EXTRACTION", "撤离点", "탈출 지점");
  message("hud.frenzy", "FRENZY", "狂热", "광란");
  message("hud.focus", "FOCUS", "集火", "집중");
  message("hud.guard", "GUARD", "护卫", "방어");
  message("hud.boss", "◆ BOSS", "◆ 首领", "◆ 보스");
  message("hud.bomber", "⚑ BOMBER", "⚑ 轰炸机", "⚑ 폭격기");
  message("hud.noSpecial", "NO SPECIAL", "无技能", "특수 없음");
  message("hud.ready", "READY", "就绪", "준비 완료");
  message("hud.pause", "⚙ PAUSE · SETTINGS", "⚙ 暂停 · 设置", "⚙ 일시정지 · 설정");
  message("hud.pullUp", "⚠ PULL UP ⚠", "⚠ 拉起 ⚠", "⚠ 기수를 올려 ⚠");
  message("hud.missileAlert", "▲ MISSILE ALERT ▲", "▲ 导弹来袭 ▲", "▲ 미사일 경보 ▲");
  message("hud.threat", "THREAT", "威胁锁定", "위협");
  message("hud.droneSwarm", "⚠ DRONE SWARM ⚠", "⚠ 无人机蜂群 ⚠", "⚠ 드론 군집 ⚠");
  message("hud.highG", "HIGH-G PULL", "高过载", "고G 선회");
  message("hud.stealthActive", "STEALTH ACTIVE", "隐身启动", "스텔스 작동");
  message("hud.hp", "HP", "血量", "HP");
  message("hud.shd", "SHD", "护盾", "SHD");
  message("hud.thr", "THR", "油门", "THR");
  message("hud.ab", "AB", "加力", "AB");
  message("hud.score", "Score", "分数", "점수");
  message("hud.rd", "R&D", "研发", "R&D");
  message("hud.wave", "Wave", "波次", "웨이브");
  message("hud.combo", "Combo", "连击", "콤보");
  message("hud.mph", "mph", "mph", "mph");
  message("hud.kph", "kph", "kph", "kph");
  message("hud.ft", "ft", "ft", "ft");
  message("hud.metres", "m", "m", "m");
  message("hud.gun", "Gun", "机炮", "기총");
  message("hud.flares", "Flares", "干扰弹", "플레어");
  message("hud.msl", "Msl", "导弹", "미사일");
  message("hud.escort", "▲ ESCORT", "▲ 僚机", "▲ 호위");
  message("hud.km", "km", "千米", "km");
  message("hud.m", "m", "米", "m");
  message("hud.sec", "s", "秒", "s");
  message("hud.rtb", "RTB", "返航", "RTB");
  message("hud.exp", "EXP", "剩余", "EXP");
  message("hud.ace", "ACE", "王牌", "ACE");
  message("hud.lv", "Lv", "等级", "Lv");
  message("hud.killRow", "Lv{lv} · W{wv}", "等级{lv} · 第{wv}波", "Lv{lv} · W{wv}");
  message("hud.hint", "W/S PITCH · Q/E ROLL · A/D YAW · SHIFT/CTRL THRUST · CTRL+S HIGH-G · SPACE GUN · G MISSILE · X FLARE · F LOCK · R SPECIAL · B SPECIAL-2 · T/Y FLIGHT CMD · C CAM · V LOOK-BACK · RMB TRACK", "W/S 俯仰 · Q/E 滚转 · A/D 偏航 · SHIFT/CTRL 油门 · CTRL+S 高过载 · SPACE 机炮 · G 导弹 · X 干扰弹 · F 锁定 · R 技能 · B 副技能 · T/Y 编队指令 · C 镜头 · V 后视 · 右键 跟踪", "W/S 피치 · Q/E 롤 · A/D 요 · SHIFT/CTRL 추력 · CTRL+S 고G · SPACE 기총 · G 미사일 · X 플레어 · F 잠금 · R 특수 · B 특수-2 · T/Y 편대 명령 · C 카메라 · V 후방 · RMB 추적");
  message("cam.CHASE", "CHASE", "追尾", "추적");
  message("cam.CLOSE", "CLOSE", "近景", "근접");
  message("cam.COCKPIT", "COCKPIT", "座舱", "콕핏");
  message("gen.BASELINE", "BASELINE", "基准型", "기본형");
  message("gen.4.5 GEN", "4.5 GEN", "四代半", "4.5세대");
  message("gen.5th GEN", "5th GEN", "第五代", "5세대");
  message("gen.6th GEN", "6th GEN", "第六代", "6세대");
  message("touch.gun", "GUN", "机炮", "기총");
  message("touch.msl", "MSL", "导弹", "미사일");
  message("touch.flr", "FLR", "干扰", "플레어");
  message("touch.spc", "SPC", "技能", "특수");
  message("touch.thr", "THR", "加速", "THR");
  message("touch.cam", "CAM", "镜头", "카메라");
  message("touch.lck", "LOCK", "锁定", "잠금");
  message("touch.aws", "STRK", "打击", "타격");
  message("touch.ars", "RSPLY", "补给", "보급");
  message("touch.ajm", "JAM", "干扰", "재밍");
  message("awacs.strike", "ORBITAL STRIKE", "轨道打击", "궤도 타격");
  message("awacs.resupply", "EMERGENCY RESUPPLY", "紧急补给", "긴급 보급");
  message("awacs.jam", "JAMMING", "电子干扰", "재밍");
  message("awacs.empty", "AWACS: NO CALLS LEFT THIS SECTOR", "预警机：本区呼叫次数已用尽", "AWACS: 이 구역에서 호출 소진");
  message("awacs.cooldown", "AWACS: CHANNEL ON COOLDOWN", "预警机：频道冷却中", "AWACS: 채널 쿨다운 중");
  message("awacs.chipStrike", "STRIKE", "打击", "타격");
  message("awacs.chipResupply", "RESUP", "补给", "보급");
  message("awacs.chipJam", "JAM", "干扰", "재밍");
  message("ks.5", "KILLSTREAK", "连杀", "연속 격추");
  message("ks.10", "RAMPAGE", "狂暴", "파괴 행진");
  message("ks.15", "UNSTOPPABLE", "势不可挡", "저지 불가");
  message("ks.20", "GODLIKE", "神一般", "신의 경지");
  message("banner.getReady", "GET READY", "准备就绪", "준비하라");
  message("banner.waveInbound", "WAVE {n} INBOUND", "第 {n} 波来袭", "웨이브 {n} 접근");
  message("banner.wave", "WAVE {n}", "第 {n} 波", "웨이브 {n}");
  message("banner.waveClear", "WAVE {n} CLEAR", "第 {n} 波已清除", "웨이브 {n} 클리어");
  message("banner.bossIncoming", "⚠ BOSS INCOMING ⚠", "⚠ 首领来袭 ⚠", "⚠ 보스 접근 ⚠");
  message("banner.wildcardWave", "⚡ WILDCARD — HEAVY CONTACT ⚡", "⚡ 突发 — 强敌接触 ⚡", "⚡ 와일드카드 — 대규모 접촉 ⚡");
  message("banner.bossPhase2", "⚠ BOSS ENRAGED — PHASE 2 ⚠", "⚠ 首领狂暴 — 第二阶段 ⚠", "⚠ 보스 격노 — 페이즈 2 ⚠");
  message("banner.bossPhase3", "☠ BOSS OVERDRIVE — PHASE 3 ☠", "☠ 首领超载 — 第三阶段 ☠", "☠ 보스 오버드라이브 — 페이즈 3 ☠");
  message("banner.aceInbound", "★ ACE INBOUND ★", "★ 王牌来袭 ★", "★ 에이스 접근 ★");
  message("banner.hostileAceInbound", "☠ HOSTILE ACE INBOUND — {name} ☠", "☠ 敌方王牌来袭 — {name} ☠", "☠ 적 에이스 접근 — {name} ☠");
  message("banner.bomberDetected", "⚑ BOMBER DETECTED ⚑", "⚑ 发现轰炸机 ⚑", "⚑ 폭격기 탐지 ⚑");
  message("banner.strikeWave", "⚒ STRIKE WAVE — FLATTEN THE SITE ⚒", "⚒ 对地打击波 — 夷平据点 ⚒", "⚒ 타격 웨이브 — 거점을 초토화하라 ⚒");
  message("banner.finalTarget", "⚠ FINAL TARGET ⚠", "⚠ 最终目标 ⚠", "⚠ 최종 표적 ⚠");
  message("banner.missionStart", "▣ OBJECTIVE — {name} ▣", "▣ 任务目标 — {name} ▣", "▣ 목표 — {name} ▣");
  message("banner.missionComplete", "✔ OBJECTIVE COMPLETE ✔", "✔ 任务目标完成 ✔", "✔ 목표 완료 ✔");
  message("banner.missionFailedObj", "✘ OBJECTIVE FAILED ✘", "✘ 任务目标失败 ✘", "✘ 목표 실패 ✘");
  message("banner.objectiveComplete", "✔ PHASE CLEAR — NEXT OBJECTIVE ✔", "✔ 阶段完成 — 下一目标 ✔", "✔ 단계 클리어 — 다음 목표 ✔");
  message("objective.new", "NEW OBJECTIVE", "新目标", "새 목표");
  message("mission.name.sweep", "AIR SUPERIORITY", "夺取制空权", "제공권 장악");
  message("mission.name.intercept", "INTERCEPT", "拦截", "요격");
  message("mission.name.escort", "ESCORT", "护航", "호위");
  message("mission.name.defend", "DEFEND", "防守", "방어");
  message("mission.name.strike", "STRIKE", "对地打击", "타격");
  message("mission.name.recon", "RECON", "侦察", "정찰");
  message("mission.name.stealth", "INFILTRATION", "渗透", "침투");
  message("mission.desc.sweep", "Clear every hostile fighter from the sector.", "肃清空域内所有敌方战机。", "구역 내 모든 적기를 격멸하라.");
  message("mission.desc.intercept", "Shoot down the inbound strike package before it reaches its target.", "在敌方打击编队抵达目标前将其全部击落。", "표적에 도달하기 전에 침입하는 타격 편대를 격추하라.");
  message("mission.desc.escort", "Keep the friendly convoy alive until it reaches safety.", "护送友军车队，确保其安全抵达。", "아군 호송대가 안전지대에 도달할 때까지 지켜내라.");
  message("mission.desc.defend", "Hold the line — keep the asset alive until the clock runs out.", "坚守阵地，在计时结束前保住目标设施。", "방어선을 사수하라 — 시간이 다할 때까지 자산을 지켜내라.");
  message("mission.desc.strike", "Destroy every target at the fortified ground site.", "摧毁地面设防目标的每一个单元。", "요새화된 지상 거점의 모든 표적을 파괴하라.");
  message("mission.desc.recon", "Fly through each waypoint to map the area — no kills required.", "依次飞越各航路点完成侦察——无需击杀。", "각 경유지를 통과해 지역을 정찰하라 — 격추 불필요.");
  message("mission.desc.stealth", "Reach the extraction point undetected — keep the alarm from filling.", "在不被发现的情况下抵达撤离点——别让警报拉满。", "발각되지 않고 탈출 지점에 도달하라 — 경보 게이지가 차지 않게 하라.");
  message("card.tapContinue", "TAP TO CONTINUE", "点按继续", "탭하여 계속");
  message("mission.sweep", "TARGETS", "目标", "표적");
  message("mission.intercept", "TARGETS", "目标", "표적");
  message("mission.escort", "ESCORT", "护航", "호위");
  message("mission.defend", "HOLD", "坚守", "사수");
  message("mission.strike", "DESTROY THE SITE", "摧毁据点", "거점 파괴");
  message("mission.recon", "RECON", "侦察", "정찰");
  message("mission.stealth", "STEALTH", "潜行", "스텔스");
  message("mission.stealth.undetected", "UNDETECTED", "未被发现", "미발각");
  message("mission.stealth.spotted", "SPOTTED", "已暴露", "발각됨");
  message("mission.stealth.goLoud", "⚠ GOING LOUD — RUN FOR EXTRACTION ⚠", "⚠ 强行突围 — 冲向撤离点 ⚠", "⚠ 교전 개시 — 탈출 지점으로 ⚠");
  message("mission.stealth.escape", "GOING LOUD — REACH EXTRACTION", "强行突围 — 抵达撤离点", "교전 개시 — 탈출 지점 도달");
  message("weather.clear", "CLEAR", "晴", "맑음");
  message("weather.fog", "FOG", "雾", "안개");
  message("weather.storm", "STORM", "风暴", "폭풍");
  message("weather.night", "NIGHT", "夜战", "야간");
  message("banner.researched", "◈ {name} RESEARCHED ◈", "◈ {name} 研发完成 ◈", "◈ {name} 연구 완료 ◈");
  message("banner.cam", "{name} CAM", "{name} 视角", "{name} 카메라");
  message("banner.missionFailed", "MISSION FAILED", "任务失败", "임무 실패");
  message("banner.convoyEscaped", "⚠ CONVOY TRUCK ESCAPED", "⚠ 车队卡车逃离", "⚠ 호송 트럭 탈출");
  message("banner.operationComplete", "★ ACT COMPLETE ★", "★ 本幕完成 ★", "★ 막 완료 ★");
  message("banner.onStation", "▲ {name} ON STATION ▲", "▲ {name} 已就位 ▲", "▲ {name} 대기 위치 ▲");
  message("banner.down", "▼ {name} DOWN ▼", "▼ {name} 被击落 ▼", "▼ {name} 격추 ▼");
  message("banner.rivalOnStation", "☠ RIVAL ON STATION — {name} · Lv{lvl} ☠", "☠ 宿敌出击 — {name} · 等级{lvl} ☠", "☠ 라이벌 대기 위치 — {name} · Lv{lvl} ☠");
  message("banner.droneSwarm", "⚠ DRONE SWARM ⚠", "⚠ 无人机蜂群 ⚠", "⚠ 드론 군집 ⚠");
  message("banner.shockwavePulse", "⚠ SHOCKWAVE PULSE ⚠", "⚠ 冲击波脉冲 ⚠", "⚠ 충격파 펄스 ⚠");
  message("banner.missileBarrage", "⚠ MISSILE BARRAGE ⚠", "⚠ 导弹弹幕 ⚠", "⚠ 미사일 일제사격 ⚠");
  message("banner.droneDeploy", "⚠ DRONE DEPLOY ⚠", "⚠ 无人机部署 ⚠", "⚠ 드론 전개 ⚠");
  message("banner.supplyCrate", "◈ SUPPLY CRATE ◈", "◈ 补给箱 ◈", "◈ 보급 상자 ◈");
  message("banner.evade", "⟳ EVASIVE ROLL ⟳", "⟳ 规避翻滚 ⟳", "⟳ 회피 롤 ⟳");
  message("banner.guardianAngel", "✝ GUARDIAN ANGEL ✝", "✝ 守护天使 ✝", "✝ 수호천사 ✝");
  message("banner.reactivePulse", "◈ REACTIVE PULSE", "◈ 反应脉冲", "◈ 반응 펄스");
  message("banner.bossDestroyed", "◆ BOSS DESTROYED ◆", "◆ 首领已摧毁 ◆", "◆ 보스 격파 ◆");
  message("banner.rivalDown", "☠ RIVAL DOWN — +{rp} RP ☠", "☠ 宿敌被击落 — +{rp} RP ☠", "☠ 라이벌 격추 — +{rp} RP ☠");
  message("banner.radarDown", "◇ RADAR DOWN — SAM NET BLIND ◇", "◇ 雷达摧毁 — 防空网失明 ◇", "◇ 레이더 파괴 — SAM 망 마비 ◇");
  message("banner.siteFlattened", "⚒ SITE FLATTENED — +{rp} RP ⚒", "⚒ 据点夷平 — +{rp} RP ⚒", "⚒ 거점 초토화 — +{rp} RP ⚒");
  message("banner.bomberDown", "⚑ BOMBER DOWN ⚑", "⚑ 轰炸机被击落 ⚑", "⚑ 폭격기 격추 ⚑");
  message("banner.killStreak", "★ {label} x{n} ★", "★ {label} x{n} ★", "★ {label} x{n} ★");
  message("banner.cloakAmbush", "CLOAK · AMBUSH ARMED", "隐身 · 伏击就绪", "클로크 · 매복 준비 완료");
  message("banner.ccaSwarm", "▶ CCA SWARM · {n} DRONES AWAY", "▶ CCA SWARM · {n} 架无人机出击", "▶ CCA 군집 · 드론 {n}기 발진");
  message("banner.wingFocus", "▸ FLIGHT: FOCUS FIRE", "▸ 编队：集火", "▸ 편대: 집중 사격");
  message("banner.wingRegroup", "▸ FLIGHT: REGROUP", "▸ 编队：归队", "▸ 편대: 재편성");
  message("banner.wingNone", "NO ESCORTS AIRBORNE", "无僚机在空", "발진한 호위기 없음");
  message("banner.wingNoTarget", "NO TARGET TO FOCUS", "无可集火目标", "집중할 표적 없음");
  message("grade.title", "MISSION RATING", "任务评级", "임무 평가");
  message("grade.bonus", "SP BONUS", "SP 奖励", "SP 보너스");
  message("stars.title", "OBJECTIVES", "目标", "목표");
  message("stars.best", "BEST {n}/3", "最佳 {n}/3", "최고 {n}/3");
  message("stars.obj.kills", "CLEAR 60% OF FOES", "消灭 60% 的敌人", "적의 60% 격멸");
  message("stars.obj.noDamage", "A FULL WAVE, NO DAMAGE", "一整波无伤通过", "한 웨이브 무피해");
  message("stars.obj.rescue", "COMPLETE AN OBJECTIVE", "完成一个任务目标", "목표 하나 완료");
  message("stars.cond.kills", "CLEAR 60% OF FOES", "消灭 60% 的敌人", "적의 60% 격멸");
  message("stars.cond.clean", "A FULL WAVE, NO DAMAGE", "一整波无伤通过", "한 웨이브 무피해");
  message("stars.cond.objective", "COMPLETE THE OBJECTIVE", "完成任务目标", "목표 완료");
  message("stars.cond.noDamage", "TAKE NO DAMAGE", "全程不受伤", "무피해");
  message("stars.cond.accuracy", "{n}% SHOT ACCURACY", "命中率达到 {n}%", "명중률 {n}%");
  message("stars.cond.flawless", "FLAWLESS — OBJECTIVE, NO DAMAGE", "完美——完成目标且不受伤", "완벽 — 목표 완료, 무피해");
  message("stars.cond.gunOnly", "GUNS ONLY", "仅用机炮", "기관포만 사용");
  message("stars.cond.noFlares", "NO FLARES", "不用干扰弹", "플레어 미사용");
  message("stars.cond.fastClear", "CLEAR UNDER {n}s", "{n} 秒内通关", "{n}초 내 클리어");
  message("stars.cond.killsN", "{n}+ KILLS", "击杀 {n} 个以上", "{n}킬 이상");
  message("tech.core", "CORE", "核心", "코어");
  message("tech.owned", "OWNED", "已拥有", "보유");
  message("tech.na", "N/A", "不可用", "해당 없음");
  message("tech.researchPoints", "RESEARCH POINTS", "研究点数", "연구 점수");
  message("tech.title", "R&D TECH TREE", "研发科技树", "R&D 기술 트리");
  message("tech.sub", "// DRAFT ONE OF 3 PER WAVE · UPGRADES PERSIST FOR THE RUN //", "// 每波从 3 选 1 抽取 · 升级在本局内永久生效 //", "// 매 웨이브마다 3개 중 1개 선택 · 업그레이드는 이번 출격 동안 유지 //");
  message("tech.tabTech", "TECH TREE", "科技树", "기술 트리");
  message("tech.tabArmory", "ARMORY", "军械库", "병기고");
  message("tech.deploy", "▶ DEPLOY TO NEXT WAVE", "▶ 出击至下一波", "▶ 다음 웨이브로 출격");
  message("tech.hintTree", "DRAFT — each wave you may take ONE of the 3 glowing offers. Tap one to draft it (the others grey out as PASSED); tap again to undo, or tap a different offer to switch. Then DEPLOY to lock your pick in and fly — or DEPLOY with nothing drafted to bank the RP. Dimmed nodes show what is coming but are not offered this wave. PIN a far node to steer future offers toward it; REROLL the offers once per wave.", "抽选 —— 每一波只能从 3 个发光的供选项中拿走一个。点击其一即可抽取（其余变灰为「放弃」）；再次点击取消，或点击另一个进行更换。随后「出击」锁定你的选择并起飞；若未抽取任何项就出击，则积攒研究点数。变灰的节点展示后续内容，但本波不在供选之列。点击远处节点「锁定」为目标，可让后续供选偏向通往它；每波可「重抽」一次。", "드래프트 — 매 웨이브마다 빛나는 3개 제안 중 ONE을 선택할 수 있습니다. 하나를 탭하여 선택하면(나머지는 PASSED 처리되어 어두워집니다), 다시 탭하면 취소되고, 다른 제안을 탭하면 전환됩니다. 그런 다음 DEPLOY로 선택을 확정하고 출격하거나, 아무것도 선택하지 않고 DEPLOY하여 RP를 비축하세요. 흐려진 노드는 앞으로 나올 항목이지만 이번 웨이브에는 제안되지 않습니다. 먼 노드를 PIN하면 이후 제안이 그쪽으로 유도됩니다. REROLL은 웨이브당 한 번 제안을 다시 뽑습니다.");
  message("tech.deployBank", "▶ DEPLOY · BANK RP (no pick)", "▶ 出击 · 积攒研究点数（不抽取）", "▶ 출격 · RP 비축(선택 없음)");
  message("tech.hintArmory", "Click any lit card to purchase. WEAPONS LOCKER, COMMAND AUTHORITY and TARGETING COMPUTER have no prerequisites — just spare RP.", "点击任意亮起的卡片即可购买。「武器库」「战区授权」与「火控计算机」无前置要求——有余裕的研究点数即可购入。", "불이 켜진 카드를 클릭해 구매하세요. 무기고, 지휘 권한, 조준 컴퓨터는 선행 조건이 없습니다 — 여분의 RP만 있으면 됩니다.");
  message("tech.lockVisit", "NOT OFFERED", "本波未供选", "제안되지 않음");
  message("tech.reroll", "↻ REROLL", "↻ 重抽", "↻ 리롤");
  message("tech.pinHint", "Tap a dimmed node to PIN it as a goal — future offers steer toward it. Tap the 3 glowing offers to draft one.", "点击变灰的节点将其「锁定」为目标——后续供选会偏向它。点击 3 个发光的供选项可抽取其一。", "흐려진 노드를 탭하여 목표로 PIN하세요 — 이후 제안이 그쪽으로 유도됩니다. 빛나는 3개 제안을 탭하여 하나를 선택하세요.");
  message("tech.pinned", "◈ PINNED: {name}", "◈ 已锁定：{name}", "◈ 고정됨: {name}");
  message("wing.title", "SELECT WINGMAN AIRFRAME", "选择僚机机型", "호위기 기체 선택");
  message("wing.sub", "// CHOOSE THE JET YOUR NEW ESCORT WILL FLY //", "// 选定新僚机将驾驶的战机 //", "// 새 호위기가 운용할 제트기를 선택하세요 //");
  message("wing.cancel", "CANCEL", "取消", "취소");
  message("campaign.operations", "CAMPAIGN · THE VARN WAR", "战役 · 瓦恩战争", "캠페인 · 바른 전쟁");
  message("campaign.enemyIntel", "ENEMY INTEL", "敌情", "적 정보");
  message("campaign.loadout", "LOADOUT", "挂载配置", "무장");
  message("campaign.play", "LAUNCH", "出击", "발진");
  message("campaign.background", "BACKGROUND", "背景", "배경");
  message("campaign.enter", "ENTER ACT", "进入本幕", "막 시작");
  message("campaign.back", "BACK", "返回", "뒤로");
  message("campaign.situation", "SITUATION", "态势", "상황");
  message("campaign.rd", "R&D", "研发", "R&D");
  message("campaign.continueMap", "CONTINUE ▶ MAP", "继续 ▶ 地图", "계속 ▶ 지도");
  message("campaign.met", "(met)", "（达成）", "(달성)");
  message("campaign.miss", "(miss)", "（未达成）", "(미달성)");
  message("hangar.sub", "// SELECT YOUR AIRCRAFT //", "// 选择你的战机 //", "// 기체를 선택하세요 //");
  message("hangar.best", "BEST SCORE", "最高分", "최고 점수");
  message("hangar.difficulty", "DIFFICULTY", "难度", "난이도");
  message("hangar.environment", "ENVIRONMENT", "环境", "환경");
  message("hangar.zoom", "ZOOM", "缩放", "줌");
  message("hangar.rivalBoard", "RIVAL KILL BOARD", "宿敌击杀榜", "라이벌 격추 기록");
  message("hangar.noRivals", "NO RIVALS DOWNED", "尚无宿敌被击落", "격추한 라이벌 없음");
  message("hangar.selectJet", "SELECT {n}", "选择 {n}", "{n} 선택");
  message("common.back", "BACK", "返回", "뒤로");
  message("mode.title", "SELECT MODE", "选择模式", "모드 선택");
  message("mode.endless", "ENDLESS", "无尽", "엔드리스");
  message("mode.endlessDesc", "Survive escalating waves for the high score.", "在不断升级的波次中求生，刷新高分。", "고득점을 위해 점점 거세지는 웨이브를 생존하세요.");
  message("mode.operation", "OPERATION", "战役", "작전");
  message("mode.operationDesc", "Run a linear campaign of bounded missions.", "进行一系列限定关卡的线性战役。", "경계가 있는 임무로 구성된 선형 전역을 진행하세요.");
  message("mode.start", "START", "开始", "시작");
  message("hangar.manualBtn", "⚙ CONTROLS & MANUAL", "⚙ 操作与手册", "⚙ 조작 및 매뉴얼");
  message("hangar.controls1", "pitch · roll · yaw (rudder) · throttle/brake · high-G turn", "俯仰 · 滚转 · 偏航（方向舵）· 加速/减速 · 高过载转弯", "피치 · 롤 · 요(러더) · 추력/제동 · 고G 선회");
  message("hangar.controls2", "gun · missile · flares · lock · special · camera · look back · track · manual", "机炮 · 导弹 · 干扰弹 · 锁定 · 特殊技能 · 镜头 · 后视 · 跟踪 · 手册", "기총 · 미사일 · 플레어 · 잠금 · 특수 · 카메라 · 후방 시점 · 추적 · 매뉴얼");
  message("hangar.controls3", "Touchscreen controls auto-detect and activate on mobile devices.", "在移动设备上将自动检测并启用触屏操控。", "터치스크린 조작은 모바일 기기에서 자동으로 감지되어 활성화됩니다.");
  message("diff.ROOKIE", "ROOKIE", "新兵", "루키");
  message("diff.VETERAN", "VETERAN", "老兵", "베테랑");
  message("diff.ACE", "ACE", "王牌", "에이스");
  message("diff.descROOKIE", "Forgiving — fewer, gentler foes & a tougher hull.", "宽容——敌人更少更弱，机体更耐打。", "관대함 — 적이 더 적고 약하며 기체가 더 튼튼함.");
  message("diff.descVETERAN", "The intended challenge.", "设计之初的标准挑战。", "의도된 난이도.");
  message("diff.descACE", "Lethal — more foes, faster guns, fragile hull.", "致命——敌人更多、火力更猛、机体更脆。", "치명적 — 적이 더 많고, 기총이 더 빠르며, 기체가 약함.");
  message("tod.DAY", "DAY", "白昼", "주간");
  message("tod.DUSK", "DUSK", "黄昏", "황혼");
  message("tod.NIGHT", "NIGHT", "夜晚", "야간");
  message("card.noSpecial", "NO SPECIAL", "无技能", "특수 없음");
  message("card.noSpecialAbility", "NO SPECIAL ABILITY", "无特殊技能", "특수 능력 없음");
  message("card.special", "SPECIAL", "特殊技能", "특수");
  message("card.special2", "SLOT 2 SPECIAL", "副技能槽", "슬롯 2 특수");
  message("card.special2None", "— NONE —", "— 无 —", "— 없음 —");
  message("card.special2Hint", "Equip a 2nd special from the abilities of jets you have unlocked (fire with B).", "从已解锁机型的技能中装备第二个特殊技能（按 B 释放）。", "잠금 해제한 기체의 능력 중에서 2번째 특수를 장착하세요(B로 발사).");
  message("card.special2NoneAvail", "Unlock more jets to equip a 2nd special.", "解锁更多机型以装备第二个特殊技能。", "2번째 특수를 장착하려면 더 많은 기체를 잠금 해제하세요.");
  message("card.slot2Locked", "2nd special slot — LOCKED", "副技能槽 — 未解锁", "2번째 특수 슬롯 — 잠김");
  message("card.slot2Unlock", "Unlock slot — {n} SP", "解锁技能槽 — {n} SP", "슬롯 잠금 해제 — {n} SP");
  message("card.slot2NoSP", "Not enough SP", "SP 不足", "SP 부족");
  message("card.passive", "PASSIVE", "被动", "패시브");
  message("card.topSpeed", "Top Speed", "最大速度", "최고 속도");
  message("card.ceiling", "Ceiling", "升限", "상승 한도");
  message("card.cannon", "Cannon", "机炮", "기관포");
  message("card.realBrief", "// REAL-WORLD BRIEF //", "// 现实背景简报 //", "// 실제 기체 브리핑 //");
  message("stat.SPD", "SPD", "速度", "SPD");
  message("stat.AGI", "AGI", "敏捷", "AGI");
  message("stat.ACC", "ACC", "加速", "ACC");
  message("stat.ARM", "ARM", "装甲", "ARM");
  message("stat.STL", "STL", "隐身", "STL");
  message("stat.FPW", "FPW", "火力", "FPW");
  message("go.score", "SCORE", "分数", "점수");
  message("go.wave", "WAVE", "波次", "웨이브");
  message("go.best", "BEST", "最高", "최고");
  message("go.kills", "Kills", "击杀", "격추");
  message("go.accuracy", "Accuracy", "命中率", "명중률");
  message("go.missiles", "Missiles", "导弹", "미사일");
  message("go.time", "Time", "时间", "시간");
  message("go.redeploy", "▶ REDEPLOY", "▶ 重新部署", "▶ 재출격");
  message("go.hangar", "HANGAR", "返回机库", "격납고");
  message("manual.title", "FLIGHT MANUAL", "飞行手册", "비행 매뉴얼");
  message("manual.sub", "// TACTICAL REFERENCE //", "// 战术参考 //", "// 전술 참조 //");
  message("manual.resume", "▶ RESUME", "▶ 继续", "▶ 계속하기");
  message("manual.abort", "✖ ABORT TO HANGAR", "✖ 中止返回机库", "✖ 격납고로 중단");
  message("manual.hFlight", "Flight", "飞行", "비행");
  message("manual.hCombat", "Combat", "战斗", "전투");
  message("manual.hLock", "Target Lock", "目标锁定", "표적 잠금");
  message("manual.hStats", "Aircraft Stats", "战机数据", "기체 스탯");
  message("manual.hHud", "HUD & Radar", "平显与雷达", "HUD 및 레이더");
  message("manual.hWingman", "Your Wingman", "你的僚机", "당신의 호위기");
  message("manual.hEnemies", "Enemies & Abilities", "敌人与能力", "적 및 능력");
  message("manual.hTech", "R&D Tech Tree", "研发科技树", "R&D 기술 트리");
  message("manual.hSettings", "Settings", "设置", "설정");
  message("manual.awacs", "AWACS Support", "AWACS 支援", "AWACS 지원");
  message("manual.hSorties", "Sorties & Scoring", "出击与评分", "출격 및 점수");
  message("manual.hSpecial", "Special Abilities", "特殊能力", "특수 능력");
  message("manual.hMissions", "Mission Objectives", "任务目标", "임무 목표");
  message("manual.tabGuide", "Guide", "指南", "가이드");
  message("manual.tabSystems", "Systems", "系统", "시스템");
  message("manual.tabTactics", "Tactics", "战术", "전술");
  message("manual.tabSettings", "Settings", "设置", "설정");
  message("set.language", "Language", "语言", "언어");
  message("set.sensitivity", "Control sensitivity", "操控灵敏度", "조작 감도");
  message("set.volume", "Master volume", "主音量", "마스터 볼륨");
  message("set.invert", "Invert controls", "反转控制", "조작 반전");
  message("set.mouseFlight", "Mouse flight — point to fly (desktop)", "鼠标飞行 — 指向操控（桌面）", "마우스 비행 — 가리켜서 날기(데스크톱)");
  message("set.autoLock", "Auto-lock nearest target (off = press F to lock)", "自动锁定最近目标（关闭则按 F 锁定）", "가장 가까운 표적 자동 잠금(끄면 F로 잠금)");
  message("set.wingman", "Launch with a starting wingman", "出击时携带初始僚机", "시작 호위기와 함께 발진");
  message("set.rival", "Nemesis rival ace (persistent named enemy)", "宿敌王牌（持续存在的具名敌人）", "네메시스 라이벌 에이스(이름이 있는 지속 적기)");
  message("set.groundWar", "Ground war (SAM/AAA sites, strike waves)", "对地战争（防空/高炮据点、打击波）", "지상전(SAM/AAA 거점, 타격 웨이브)");
  message("set.gunLead", "Lead-computing gunsight (deflection pipper)", "提前量瞄准镜（偏置瞄准点）", "리드 계산 조준기(편차 조준점)");
  message("set.aimAssist", "Aim assist (steer toward the gun lead point)", "瞄准辅助（自动转向提前瞄准点）", "조준 보조(기총 리드 지점으로 유도)");
  message("set.aimStrength", "Aim assist strength", "瞄准辅助强度", "조준 보조 강도");
  message("set.mute", "Mute all audio", "静音所有音频", "모든 오디오 음소거");
  message("set.hudScale", "HUD size", "HUD 尺寸", "HUD 크기");
  message("set.uiScale", "UI size", "界面尺寸", "UI 크기");
  message("set.skin", "Visual style", "视觉风格", "비주얼 스타일");
  message("set.palette", "Color scheme", "配色方案", "색상 구성");
  message("skin.standard", "Standard", "标准", "표준");
  message("skin.standard.d", "Clean and unadorned", "简洁无修饰", "깔끔하고 단순함");
  message("skin.futuristic", "Futuristic", "科幻座舱", "미래형");
  message("skin.futuristic.d", "Glowing glass cockpit", "发光玻璃座舱", "빛나는 글래스 콕핏");
  message("skin.analog", "Analog Instruments", "模拟仪表", "아날로그 계기");
  message("skin.analog.d", "Steam-gauge dials", "机械指针表盘", "증기 게이지 다이얼");
  message("skin.manual", "Field Manual", "战地手册", "야전 교범");
  message("skin.manual.d", "Stamped technical order", "印刷技术手册", "각인된 기술 명령서");
  message("skin.flat", "Modern Flat", "现代扁平", "모던 플랫");
  message("skin.flat.d", "Calm flat panels", "简净扁平面板", "차분한 플랫 패널");
  message("skin.blueprint", "Blueprint", "蓝图", "청사진");
  message("skin.blueprint.d", "Drafting schematic", "工程制图", "제도 도면");
  message("set.tab.display", "Display", "显示", "디스플레이");
  message("set.tab.controls", "Controls", "操控", "조작");
  message("set.tab.audio", "Audio", "音频", "오디오");
  message("set.tab.game", "Gameplay", "玩法", "게임플레이");
  message("set.sec.appearance", "Appearance", "外观", "외관");
  message("set.sec.readout", "Readouts", "数据显示", "계기 표시");
  message("set.sec.steering", "Steering & Sensitivity", "转向与灵敏度", "조향 및 감도");
  message("set.sec.touch", "Mobile & Touch", "移动端与触屏", "모바일 및 터치");
  message("set.sec.motion", "Motion Sensor", "运动传感器", "모션 센서");
  message("set.sec.mix", "Sound", "声音", "사운드");
  message("set.sec.aim", "Targeting & Aim", "目标与瞄准", "조준 및 표적");
  message("set.sec.modes", "Mission Modes", "任务模式", "임무 모드");
  message("set.sec.dev", "Developer", "开发者", "개발자");
  message("set.hudXs", "Extra Small", "超小", "아주 작게");
  message("set.hudSmall", "Small", "小", "작게");
  message("set.hudNormal", "Normal", "标准", "보통");
  message("set.hudLarge", "Large", "大", "크게");
  message("set.hudXl", "Extra Large", "特大", "아주 크게");
  message("set.langEN", "English", "English", "English");
  message("set.langZH", "简体中文", "简体中文", "简体中文");
  message("set.langKO", "한국어", "한국어", "한국어");
  message("set.mobileControl", "Mobile control", "移动端操控", "모바일 조작");
  message("set.mcTouch", "Touch", "触屏", "터치");
  message("set.mcMotion", "Motion", "体感", "모션");
  message("set.aggression", "Tilt aggression", "体感灵敏度", "기울기 반응성");
  message("set.agCasual", "Casual", "休闲", "여유롭게");
  message("set.agBalanced", "Balanced", "均衡", "균형");
  message("set.agDirect", "Direct", "直接", "직접적");
  message("set.motionSensor", "Motion sensor", "运动传感器", "모션 센서");
  message("set.enableMotion", "Enable Motion", "启用体感", "모션 활성화");
  message("set.recenter", "Recenter", "重置中心", "중심 재설정");
  message("set.haptics", "Haptic feedback (vibration)", "触觉反馈（振动）", "햅틱 피드백(진동)");
  message("set.btnOpacity", "Button opacity", "按钮不透明度", "버튼 불투명도");
  message("set.btnLayout", "Button layout", "按钮布局", "버튼 배치");
  message("set.blRight", "Right", "右手", "오른쪽");
  message("set.blLeft", "Left", "左手", "왼쪽");
  message("set.blCompact", "Compact", "紧凑", "간결");
  message("set.gfx", "Graphics quality", "画质", "그래픽 품질");
  message("set.gfxAuto", "Auto", "自动", "자동");
  message("set.gfxLow", "Low", "低", "낮음");
  message("set.gfxMedium", "Medium", "中", "중간");
  message("set.gfxHigh", "High", "高", "높음");
  message("set.units", "Units", "单位", "단위");
  message("set.unitsImperial", "Imperial", "英制", "야드파운드");
  message("set.unitsMetric", "Metric", "公制", "미터법");
  message("set.motionDenied", "Motion permission denied — using Touch controls.", "体感权限被拒绝 — 改用触屏操控。", "모션 권한 거부됨 — 터치 조작 사용 중.");
  message("set.motionUnsupported", "Motion sensor unavailable — using Touch controls.", "运动传感器不可用 — 改用触屏操控。", "모션 센서 사용 불가 — 터치 조작 사용 중.");
  message("set.controlScheme", "Steering", "转向方式", "조향");
  message("set.csAuto", "AUTO", "自动", "AUTO");
  message("set.csPointer", "ASSISTED", "辅助", "ASSISTED");
  message("set.csClassic", "EXPERT", "专家", "EXPERT");
  message("set.devUnlock", "Unlock all aircraft (dev)", "解锁所有机型（开发者）", "모든 기체 잠금 해제(개발자)");
  message("set.msRequesting", "Requesting motion access…", "正在请求体感权限…", "모션 접근 요청 중…");
  message("set.msDenied", "Motion permission denied — using touch", "体感权限被拒绝 — 改用触屏", "모션 권한 거부됨 — 터치 사용");
  message("set.msUnsupported", "Motion not supported on this device", "本设备不支持体感", "이 기기에서 모션 미지원");
  message("set.msNoData", "No motion data — open over HTTPS (npm run serve:https) and reload", "无体感数据 — 请通过 HTTPS 打开（npm run serve:https）并重新加载", "모션 데이터 없음 — HTTPS로 열고(npm run serve:https) 새로고침하세요");
  message("set.msLive", "Motion active", "体感已启用", "모션 작동 중");
  message("manBody.flight", "<li><b>W</b> / <b>S</b> — pitch down / up</li><li><b>Q</b> / <b>E</b> — roll left / right</li><li><b>A</b> / <b>D</b> — yaw (rudder)</li><li><b>SHIFT</b> / <b>CTRL</b> — throttle up / brake</li><li><b>CTRL + S</b> — high-G turn (tighter pitch, bleeds speed)</li><li><b>Double-tap Q / E</b> — barrel roll: snap 360° to dodge incoming fire (6s cooldown)</li>", "<li><b>W</b> / <b>S</b> — 俯冲 / 拉起</li><li><b>Q</b> / <b>E</b> — 向左 / 向右滚转</li><li><b>A</b> / <b>D</b> — 偏航（方向舵）</li><li><b>SHIFT</b> / <b>CTRL</b> — 加速 / 减速</li><li><b>CTRL + S</b> — 高过载转弯（俯仰更急，消耗速度）</li><li><b>双击 Q / E</b> — 横滚规避：360°急滚躲避来袭火力（冷却6秒）</li>", "<li><b>W</b> / <b>S</b> — 기수 내림 / 올림</li><li><b>Q</b> / <b>E</b> — 좌 / 우 롤</li><li><b>A</b> / <b>D</b> — 요(러더)</li><li><b>SHIFT</b> / <b>CTRL</b> — 추력 증가 / 제동</li><li><b>CTRL + S</b> — 고G 선회(더 급한 피치, 속도 손실)</li><li><b>Q / E 두 번 누르기</b> — 배럴 롤: 360° 급선회로 적탄 회피(6초 쿨다운)</li>");
  message("manBody.combat", "<li><b>SPACE</b> — cannon (now a finite magazine — watch the <em>GUN</em> count)</li><li>A <em>GUNSIGHT PIPPER</em> computes cannon lead on the nearest target ahead — fly your nose onto the pipper and it snaps to a green <em>GUNS</em> diamond when you have a kill shot. Toggle in Settings.</li><li><b>G</b> — fire missile (homes only with a full lock)</li><li><b>X</b> — drop flares (now reliably drag incoming missiles off you)</li><li><b>F</b> — designate / cycle lock target <em>(locking is manual by default — toggle Auto-Lock in Settings)</em></li><li><b>R</b> — special ability</li><li><b>T</b> — order your flight to FOCUS FIRE your target · <b>Y</b> — order them to REGROUP &amp; defend (escorts are tagged on the HUD)</li><li><b>C</b> cycle camera (incl. clear cockpit view) · <b>V</b> hold to look back · hold <b>RMB</b> track</li><li>Fly into glowing green <em>SUPPLY CRATES</em> to restock guns, missiles &amp; flares.</li><li><b>H</b> / <b>ESC</b> — open this manual (pauses)</li>", "<li><b>SPACE</b> — 机炮（弹药有限，注意<em>机炮</em>数量）</li><li><em>瞄准提前量光环</em>会为正前方最近的目标计算机炮提前量——把机头对准光环，当出现击杀机会时它会变为绿色<em>可射击</em>菱形。可在设置中开关。</li><li><b>G</b> — 发射导弹（仅在完全锁定时追踪）</li><li><b>X</b> — 投放干扰弹（可有效将来袭导弹引离）</li><li><b>F</b> — 指定 / 切换锁定目标 <em>（默认手动锁定——可在设置中切换自动锁定）</em></li><li><b>R</b> — 特殊技能</li><li><b>T</b> — 命令编队<em>集火</em>你的目标 · <b>Y</b> — 命令编队<em>归队</em>并转入防御（僚机会在HUD上标注）</li><li><b>C</b> 切换镜头（含纯净座舱视角）· <b>V</b> 按住后视 · 按住<b>右键</b>跟踪</li><li>飞入发光的绿色<em>补给箱</em>以补充机炮、导弹与干扰弹。</li><li><b>H</b> / <b>ESC</b> — 打开本手册（暂停）</li>", "<li><b>SPACE</b> — 기관포(이제 탄약이 유한함 — <em>GUN</em> 잔량을 주시하라)</li><li>전방의 가장 가까운 표적에 대해 <em>조준 조준점</em>이 기총 리드를 계산한다 — 기수를 조준점에 맞추면 격추 사격이 가능할 때 녹색 <em>GUNS</em> 다이아몬드로 스냅된다. 설정에서 전환 가능.</li><li><b>G</b> — 미사일 발사(완전 잠금 시에만 유도)</li><li><b>X</b> — 플레어 투하(이제 안정적으로 미사일을 떼어냄)</li><li><b>F</b> — 잠금 표적 지정 / 전환 <em>(잠금은 기본적으로 수동 — 설정에서 자동 잠금 전환)</em></li><li><b>R</b> — 특수 능력</li><li><b>T</b> — 편대에 표적 집중 사격 명령 · <b>Y</b> — 재편성 및 방어 명령(호위기는 HUD에 표시됨)</li><li><b>C</b> 카메라 전환(콕핏 클리어 시점 포함) · <b>V</b> 길게 눌러 후방 시점 · <b>RMB</b> 길게 눌러 추적</li><li>빛나는 녹색 <em>보급 상자</em>로 날아들어 기총, 미사일, 플레어를 재보급하라.</li><li><b>H</b> / <b>ESC</b> — 이 매뉴얼 열기(일시정지)</li>");
  message("manBody.lock", "By default locking is <b>manual</b>: press <b>F</b> to designate the nearest target ahead (press again to cycle). A ring then closes while you hold it in the forward reticle; when it snaps to a solid red <em>LOCKED</em> box, your next missile homes and <b>destroys any non-boss instantly</b>. Bosses must be worn down. Clouds and active stealth break a lock. Prefer the old behaviour? Turn on <em>Auto-Lock</em> in Settings.", "默认采用<b>手动</b>锁定：按<b>F</b>指定正前方最近的目标（再次按可切换）。当你将其保持在前方准星内时，锁定环会逐渐收拢；一旦锁定环变为实心红色<em>已锁定</em>方框，你的下一枚导弹将自动追踪并<b>瞬间摧毁任何非首领目标</b>。首领必须逐步消耗。云层与启动的隐身会打断锁定。想要旧的方式？在设置中开启<em>自动锁定</em>。", "기본적으로 잠금은 <b>수동</b>이다: <b>F</b>를 눌러 전방의 가장 가까운 표적을 지정하라(다시 누르면 전환). 그것을 전방 조준선에 두고 있으면 고리가 닫히고; 단단한 빨간 <em>LOCKED</em> 박스로 스냅되면 다음 미사일이 유도되어 <b>모든 비보스를 즉시 격파</b>한다. 보스는 깎아내야 한다. 구름과 활성 스텔스는 잠금을 끊는다. 예전 방식을 선호하는가? 설정에서 <em>자동 잠금</em>을 켜라.");
  message("manBody.stats", "<li><b>SPD</b> — top speed</li><li><b>AGI</b> — turn rate / maneuverability</li><li><b>ACC</b> — acceleration &amp; throttle response</li><li><b>ARM</b> — hull integrity (hit points)</li><li><b>STL</b> — stealth: how well clouds &amp; active cloak hide you, and how readily incoming missiles lose your lock</li><li><b>FPW</b> — firepower: cannon damage &amp; missile loadout. <em>Each airframe also has a unique passive strength &amp; weakness — see its card.</em></li>", "<li><b>速度</b> — 最大速度</li><li><b>敏捷</b> — 转向速率 / 机动性</li><li><b>加速</b> — 加速度与油门响应</li><li><b>装甲</b> — 机体强度（生命值）</li><li><b>隐身</b> — 隐身性：云层与启动的隐身对你的隐蔽程度，以及来袭导弹脱锁的难易</li><li><b>火力</b> — 火力：机炮伤害与导弹挂载。<em>每种机型还具备独特的被动优势与弱点——详见其卡片。</em></li>", "<li><b>SPD</b> — 최고 속도</li><li><b>AGI</b> — 선회율 / 기동성</li><li><b>ACC</b> — 가속 및 스로틀 반응</li><li><b>ARM</b> — 기체 내구도(체력)</li><li><b>STL</b> — 스텔스: 구름과 활성 클로크가 너를 얼마나 잘 숨기는지, 그리고 들어오는 미사일이 얼마나 쉽게 잠금을 잃는지</li><li><b>FPW</b> — 화력: 기총 피해 및 미사일 적재량. <em>각 기체는 고유한 패시브 강점과 약점도 가진다 — 카드를 참조하라.</em></li>");
  message("manBody.hud", "<li>Red brackets + health bar mark enemies; brightest = nearest threat.</li><li>Edge arrows with distance point to off-screen contacts.</li><li>Radar is heading-up: dots = bearing, ticks = above/below you, yellow ring = locked target.</li><li>Heed <b>PULL UP</b>, <b>MISSILE</b> (pop flares), <b>HIGH-G</b>, <b>STEALTH</b>.</li>", "<li>红色括号加血条标示敌人；最亮者为最近的威胁。</li><li>带距离的边缘箭头指向屏幕外的目标。</li><li>雷达为机头朝上：圆点表示方位，刻度表示在你上方/下方，黄环表示已锁定目标。</li><li>注意<b>拉起</b>、<b>导弹</b>（投放干扰弹）、<b>高过载</b>、<b>隐身</b>提示。</li>", "<li>빨간 괄호 + 체력 바가 적을 표시한다; 가장 밝은 것 = 가장 가까운 위협.</li><li>거리가 표시된 가장자리 화살표는 화면 밖 접촉을 가리킨다.</li><li>레이더는 헤딩업이다: 점 = 방위, 눈금 = 위/아래, 노란 고리 = 잠긴 표적.</li><li><b>PULL UP</b>, <b>MISSILE</b>(플레어 투하), <b>HIGH-G</b>, <b>STEALTH</b> 경고에 유의하라.</li>");
  message("manBody.wingman", "<li>By default every sortie launches with a loyal <b>AI escort</b> (teal jet, teal radar marker) — you can switch this starting wingman off in <em>Settings</em>. It flies formation off your wing and breaks to dogfight whenever an enemy comes into range, hosing fighters with its cannon and loosing the occasional missile.</li><li>It draws enemy fire — hostiles will sometimes shoot at it instead of you. It can be <em>shot down</em> (and a boss SHOCKWAVE PULSE will swat it), after which it regroups and a fresh escort returns on station a few seconds later. The bottom-right chip shows <b>ON STATION</b> or a <b>REGROUPING</b> timer.</li><li>The <b>WING COMMANDER</b> and <b>SQUADRON</b> tech-tree nodes add a 2nd and 3rd permanent escort and up-armour the whole flight; the <b>FLEET COMMANDER</b> capstone makes your escorts hit much harder. The <b>F-47</b>'s <b>CCA SWARM</b> deploys three vivid electric-blue drones in front of you for ~16s — they immediately acquire targets and attack. The F-47's passive makes all AI escorts and CCAs hit 25% harder.</li><li><b>FLIGHT COMMANDS:</b> press <b>T</b> to order the whole flight to <b>FOCUS FIRE</b> your locked target, or <b>Y</b> to <b>REGROUP</b> — break off and tuck into tight defensive formation. The <b>GUARDIAN ESCORTS</b> tech node lets your escorts run their own point-defense laser, swatting enemy missiles that stray near the flight.</li>", "<li>默认情况下，每次出击都会带上一名忠诚的<b>AI僚机</b>（青色战机、青色雷达标记）——可在<em>设置</em>中关闭这名初始僚机。它会在你的侧翼编队飞行，一旦有敌人进入范围便脱离展开缠斗，用机炮扫射战机并不时发射导弹。</li><li>它会吸引敌方火力——敌人有时会攻击它而非你。它可能被<em>击落</em>（首领的冲击波脉冲也会将其打落），之后它会重整旗鼓，数秒后一架新的僚机将返回就位。右下角的标牌会显示<b>就位</b>或<b>重整中</b>计时。</li><li><b>僚机指挥官</b>与<b>中队编成</b>科技树节点会增加第二、第三架永久僚机并强化全编队装甲；<b>舰队指挥官</b>终极节点会让你的僚机伤害大幅提升。<b>F-47</b>的<b>CCA SWARM</b>会在你前方部署三架鲜亮电蓝色的无人机，持续约16秒——它们会立即锁定目标并发起攻击。F-47的被动技能使所有AI僚机与CCA伤害提高25%。</li><li><b>编队指令：</b>按 <b>T</b> 命令整个编队<b>集火</b>你锁定的目标，或按 <b>Y</b> <b>归队</b>——脱离战斗并转入紧密防御编队。<b>守护僚机</b>科技节点让僚机运行自己的点防御激光，击落靠近编队的敌方导弹。</li>", "<li>기본적으로 모든 출격은 충성스러운 <b>AI 호위기</b>(청록색 제트, 청록색 레이더 표시)와 함께 발진한다 — 이 시작 호위기는 <em>설정</em>에서 끌 수 있다. 그것은 네 날개 곁에서 편대 비행을 하며 적이 사정거리에 들어오면 도그파이트로 이탈해, 기총으로 전투기를 갈기고 가끔 미사일을 발사한다.</li><li>적의 사격을 끌어들인다 — 적은 때때로 너 대신 그것을 쏜다. <em>격추당할</em> 수 있고(보스 충격파 펄스가 후려친다), 그 후 재편성하여 몇 초 뒤 새 호위기가 대기 위치로 돌아온다. 우측 하단 칩은 <b>ON STATION</b> 또는 <b>REGROUPING</b> 타이머를 표시한다.</li><li><b>편대장</b>과 <b>중대</b> 기술 트리 노드는 2번째와 3번째 영구 호위기를 추가하고 편대 전체를 장갑화한다; <b>함대 사령관</b> 캡스톤은 호위기의 타격을 훨씬 강하게 만든다. <b>F-47</b>의 <b>CCA 군집</b>은 선명한 전기 블루 드론 3기를 네 앞에 약 16초간 전개한다 — 그것들은 즉시 표적을 포착해 공격한다. F-47의 패시브는 모든 AI 호위기와 CCA의 타격을 25% 더 강하게 한다.</li><li><b>편대 명령:</b> <b>T</b>를 눌러 편대 전체에 잠긴 표적 <b>집중 사격</b>을 명령하거나, <b>Y</b>로 <b>재편성</b> — 이탈해 밀집 방어 편대로 뭉치게 하라. <b>수호 호위기</b> 기술 노드는 호위기가 자체 점 방어 레이저를 운용하게 해, 편대 근처로 빗나간 적 미사일을 후려친다.</li>");
  message("manBody.enemies", "<li><b>Red fighters</b> hold their distance and circle, then commit to strafing gun-runs — they now carry a real cannon magazine and a single missile, so expect to be shot at.</li><li><b>Crimson drones</b> — cheap kamikaze swarms that ignore guns and simply <em>ram you</em>. Individually fragile, lethal in numbers — keep moving, hose them with the cannon, or break line-of-sight in a cloud.</li><li><b>Gold ACE</b> — an elite with more ammo that shrugs off a single missile; wear it down.</li><li><b>Bombers</b> pack a heavy cannon, two missiles &amp; a few flares.</li><li><b>Orange turrets</b> are ground SAM sites (missiles only).</li><li><b>Magenta BOSS</b> (every 4th wave) now cycles <em>telegraphed</em> special attacks — radial MISSILE BARRAGE, deployed DRONE SWARMS, and a close-range SHOCKWAVE PULSE — then enrages at low health. Watch for the warning, then break away or pop countermeasures.</li><li>Enemy ammo still runs dry — a disarmed foe is just a target.</li>", "<li><b>红色战机</b>会保持距离并盘旋，然后投入扫射式机炮攻击——它们现在携带真正的机炮弹药与一枚导弹，所以预料会遭到还击。</li><li><b>深红色无人机</b>——廉价的神风蜂群，无视机炮，只会<em>径直撞向你</em>。单个脆弱，成群致命——保持机动，用机炮扫射，或借助云层切断其视线。</li><li><b>金色王牌</b>——弹药更多的精英，能扛下单枚导弹；逐步消耗它。</li><li><b>轰炸机</b>配备重型机炮、两枚导弹与少量干扰弹。</li><li><b>橙色炮塔</b>是地面防空导弹据点（仅发射导弹）。</li><li><b>洋红色首领</b>（每第4波）现在会循环施放<em>有预兆的</em>特殊攻击——放射状导弹弹幕、部署无人机蜂群、以及近距离冲击波脉冲——并在低血量时狂暴。注意警告，然后规避或释放对抗措施。</li><li>敌方弹药同样会耗尽——被缴械的敌人不过是个靶子。</li>", "<li><b>빨간 전투기</b>는 거리를 유지하며 선회하다가 기총 사격에 들어간다 — 이제 실제 기총 탄창과 단발 미사일을 갖추었으니, 사격당할 것을 예상하라.</li><li><b>진홍색 드론</b> — 기총을 무시하고 단순히 <em>너를 들이받는</em> 값싼 가미카제 군집. 개별로는 약하나 다수일 때 치명적 — 계속 움직이고, 기총으로 갈기거나, 구름 속에서 시야를 끊어라.</li><li><b>금색 ACE</b> — 탄약이 더 많고 단발 미사일을 견디는 엘리트; 깎아내라.</li><li><b>폭격기</b>는 강력한 기총, 미사일 2발, 플레어 약간을 갖추었다.</li><li><b>주황색 포탑</b>은 지상 SAM 거점(미사일만).</li><li><b>자홍색 보스</b>(4웨이브마다)는 이제 <em>예고된</em> 특수 공격을 순환한다 — 방사형 미사일 일제사격, 전개되는 드론 군집, 근거리 충격파 펄스 — 그런 다음 낮은 체력에서 격노한다. 경고를 주시한 뒤 이탈하거나 대응책을 투하하라.</li><li>적 탄약도 여전히 바닥난다 — 무장 해제된 적은 그저 표적일 뿐이다.</li>");
  message("manBody.tech", "You earn <em>research points (RP)</em> — shown as <b>R&amp;D</b> on the HUD — only from damage, kills and <em>assists you personally deal</em>. Kills your wingmen or CCA drones score earn you nothing. The <b>R&amp;D screen</b> opens periodically — every couple of waves and after every boss — so RP <em>banks between visits</em> and each shop trip funds a bigger choice: spend RP across five branches (Gunnery, Missiles, Airframe, Electronic Warfare, Command). Each branch is a <em>track</em> — a node only unlocks once the one above it is bought. Purchases <em>persist for the whole run</em>, so every sortie builds a different fighter. Buy as many as you can afford, or none at all — press <b>DEPLOY</b> (or <b>Enter</b>) to launch the next wave.", "你仅能从<em>你亲自造成的</em>伤害、击杀与助攻中获得<em>研究点数（RP）</em>——在平显上显示为<b>研发</b>。僚机或CCA无人机的击杀不会给你任何点数。<b>研发界面</b>会定期打开——每隔几波以及每次首领战之后——因此RP会<em>在两次访问之间累积</em>，每次进店都能做出更大的抉择：将RP花费在五条分支上（机炮、导弹、机体、电子战、指挥）。每条分支都是一条<em>路线</em>——只有购买了上一个节点，下一个才会解锁。购买<em>在整局内永久生效</em>，因此每次出击都能打造不同的战机。能买多少就买多少，或者一个都不买——按<b>出击</b>（或<b>回车</b>）进入下一波。", "<em>연구 점수(RP)</em> — HUD에 <b>R&amp;D</b>로 표시 — 는 오직 <em>네가 직접 가한</em> 피해, 격추, 어시스트에서만 얻는다. 호위기나 CCA 드론이 올린 격추는 아무것도 주지 않는다. <b>R&amp;D 화면</b>은 주기적으로 열린다 — 몇 웨이브마다, 그리고 모든 보스 후에 — 그래서 RP는 <em>방문 사이에 비축되고</em> 매 상점 방문이 더 큰 선택을 자금화한다: RP를 다섯 분기(사격, 미사일, 기체, 전자전, 지휘)에 걸쳐 소비하라. 각 분기는 <em>트랙</em>이다 — 노드는 위의 것을 구매해야만 해금된다. 구매는 <em>출격 전체 동안 유지</em>되니, 매 출격이 다른 전투기를 만든다. 감당할 수 있는 만큼 사거나 전혀 사지 마라 — <b>DEPLOY</b>(또는 <b>Enter</b>)를 눌러 다음 웨이브를 발진하라.");
  message("manBody.awacs", "<b>AWACS SUPPORT (keys 1 / 2 / 3)</b><br>Three FREE radio calls, gated by a cooldown (not Research Points). <b>1 — ORBITAL STRIKE</b> (30s cooldown): destroys the nearest enemy instantly (bosses immune). <b>2 — EMERGENCY RESUPPLY</b> (26s cooldown): refills missiles and flares. <b>3 — JAMMING</b> (18s cooldown): 8 seconds of total enemy-missile blindness. Strike and Resupply allow one call each per sector; Jamming allows two. Uses and cooldowns reset every sector — watch the HUD chips for remaining calls.", "<b>AWACS 支援（按键 1 / 2 / 3）</b><br>三次免费无线电呼叫，受冷却限制（不再消耗研发点）。<b>1 — 轨道打击</b>（冷却 30 秒）：立即摧毁最近的敌机（Boss 免疫）。<b>2 — 紧急补给</b>（冷却 26 秒）：补满导弹与干扰弹。<b>3 — 电子干扰</b>（冷却 18 秒）：8 秒内敌方导弹完全失灵。打击与补给每区段各一次，干扰两次。次数与冷却每区段重置 —— 注意 HUD 上的剩余次数。", "<b>AWACS 지원(키 1 / 2 / 3)</b><br>쿨다운으로 제한되는(연구 점수가 아닌) 무료 무전 호출 3가지. <b>1 — 궤도 타격</b>(30초 쿨다운): 가장 가까운 적을 즉시 격파(보스 면역). <b>2 — 긴급 보급</b>(26초 쿨다운): 미사일과 플레어를 재충전. <b>3 — 재밍</b>(18초 쿨다운): 8초간 모든 적 미사일을 완전 무력화. 타격과 보급은 구역당 각 1회, 재밍은 2회 허용된다. 사용 횟수와 쿨다운은 구역마다 재설정된다 — HUD 칩에서 남은 호출을 확인하라.");
  message("manBody.sorties", "<li>Each sortie lasts until your aircraft is destroyed — survive as long as possible and clear waves to advance sectors.</li><li><b>Score</b> rises with every kill; multi-kill combos, no-damage waves, and accuracy bonuses all multiply your tally.</li><li><b>RP (Research Points)</b> are earned only from personal kills and damage. After each wave, spend RP in the R&amp;D screen to upgrade for the run.</li><li><b>SP (Strategic Points)</b> accumulate between sorties — spend them on persistent upgrades, new aircraft, and paint schemes in Command Progression.</li><li>A sector boss spawns every 4th wave. Defeat it to advance the sector and reset AWACS support calls.</li>", "<li>每次出击持续至飞机被击落——尽可能生存并清除波次推进区段。</li><li><b>分数</b>随击落数增加；连续击杀、无伤通关与命中精度均有倍率加成。</li><li><b>研究点数（RP）</b>仅来自你亲自造成的击杀与伤害。每波结束后在研发界面花费RP升级当局配置。</li><li><b>战略点数（SP）</b>在出击间持续累计——在\"指挥进展\"中花费SP购买持久升级、新飞机和涂装。</li><li>每第4波出现区段Boss。击败Boss后推进区段并重置AWACS支援次数。</li>", "<li>각 출격은 기체가 파괴될 때까지 지속된다 — 최대한 오래 생존하고 웨이브를 클리어해 구역을 전진하라.</li><li><b>점수</b>는 격추마다 오른다; 다중 격추 콤보, 무피해 웨이브, 명중률 보너스가 모두 집계를 배가한다.</li><li><b>RP(연구 점수)</b>는 오직 개인 격추와 피해에서만 얻는다. 각 웨이브 후, R&amp;D 화면에서 RP를 소비해 이번 출격을 위한 업그레이드를 하라.</li><li><b>SP(전략 점수)</b>는 출격 사이에 누적된다 — 지휘 진행에서 영구 업그레이드, 새 기체, 도장 구성에 소비하라.</li><li>4웨이브마다 구역 보스가 출현한다. 격파해 구역을 전진하고 AWACS 지원 호출을 재설정하라.</li>");
  message("manBody.special", "<li>Press <b>R</b> to activate the unique special ability of your airframe. The <em>SPECIAL</em> gauge on the HUD shows charge — abilities recharge automatically.</li><li><b>Stealth cloak</b> (F-35, F-22): vanish from enemy radar for 8s and break all incoming missile locks. Clouds extend the cloaking effect.</li><li><b>Afterburner burst</b>: explosive thrust that can break missile tracks — most effective at low speed when evading pursuit.</li><li><b>CCA drone swarm</b> (F-47): deploys electric-blue autonomous attack drones that immediately acquire and engage targets (~16s duration).</li><li><b>Directed laser</b>: a sustained-beam precision weapon ideal against high-HP targets and bosses.</li><li>Each aircraft card in the hangar describes its passive perk and active ability.</li>", "<li>按 <b>R</b> 激活本机的专属特殊能力。HUD上的<em>特殊</em>槽显示充能进度——能力自动充能。</li><li><b>隐身遮蔽</b>（F-35、F-22）：从敌方雷达上消失8秒并破除所有来袭导弹锁定。云层可延长遮蔽效果。</li><li><b>加力爆发</b>：爆发性推力可摆脱导弹追踪——低速逃脱时效果最佳。</li><li><b>CCA无人机蜂群</b>（F-47）：部署电蓝色自主攻击无人机，立即锁定并攻击目标（约16秒）。</li><li><b>定向激光</b>：发射持续光束的精密武器，对高生命值目标和Boss最为有效。</li><li>机库中各飞机卡片说明了其被动特性和主动能力。</li>", "<li><b>R</b>을 눌러 기체의 고유 특수 능력을 발동하라. HUD의 <em>SPECIAL</em> 게이지가 충전을 표시한다; 능력은 자동으로 재충전된다.</li><li><b>스텔스 클로크</b>(F-35, F-22): 8초간 적 레이더에서 사라지고 들어오는 모든 미사일 잠금을 끊는다. 구름이 클로킹 효과를 연장한다.</li><li><b>애프터버너 버스트</b>: 미사일 추적을 끊을 수 있는 폭발적 추력 — 추격을 회피하는 저속에서 가장 효과적이다.</li><li><b>CCA 드론 군집</b>(F-47): 즉시 표적을 포착해 교전하는 전기 블루 자율 공격 드론을 전개한다(약 16초 지속).</li><li><b>지향성 레이저</b>: 고체력 표적과 보스에 이상적인 지속 빔 정밀 무기.</li><li>격납고의 각 기체 카드가 패시브 특전과 액티브 능력을 설명한다.</li>");
  message("manBody.missions", "<li>Radio calls during a sortie announce optional <b>mission objectives</b>. Complete them for bonus RP and SP — or ignore them and focus on survival.</li><li><b>STRIKE</b>: destroy a marked high-value target. Immune to AWACS orbital strike.</li><li><b>ESCORT</b>: protect convoy units from enemy attack. Escort unit kills do not count toward your tally.</li><li><b>INTERCEPT</b>: shoot down marked bombers before they leave the sector.</li><li><b>SWEEP</b>: eliminate all enemies within the wave.</li><li><b>BOSS ACE</b>: defeat the wave boss. Expires if you advance past the wave.</li><li>Complete 5 missions in one run to earn the <em>TACTICIAN</em> achievement.</li>", "<li>出击中的无线电呼叫会宣布可选的<b>任务目标</b>。完成任务可获得额外RP和SP——也可无视，专注生存。</li><li><b>打击</b>：摧毁标记的高价值目标。对AWACS轨道打击免疫。</li><li><b>护航</b>：保护护送单位免遭敌方攻击。护卫单位的击杀不计入你的统计。</li><li><b>拦截</b>：在标记轰炸机离开区段前将其击落。</li><li><b>清扫</b>：消灭本波内所有敌机。</li><li><b>Boss王牌</b>：击败本波Boss。推进超过该波次后任务失效。</li><li>单次出击完成5个任务可解锁<em>战术家</em>成就。</li>", "<li>출격 중 무전 호출이 선택적 <b>임무 목표</b>를 알린다. 보너스 RP와 SP를 위해 완료하거나 — 무시하고 생존에 집중하라.</li><li><b>STRIKE</b>: 표시된 고가치 표적을 파괴하라. AWACS 궤도 타격에 면역.</li><li><b>ESCORT</b>: 호송 유닛을 적 공격으로부터 보호하라. 호송 유닛 격추는 집계에 포함되지 않는다.</li><li><b>INTERCEPT</b>: 표시된 폭격기가 구역을 벗어나기 전에 격추하라.</li><li><b>SWEEP</b>: 웨이브 내 모든 적을 격멸하라.</li><li><b>BOSS ACE</b>: 웨이브 보스를 격파하라. 웨이브를 지나 전진하면 만료된다.</li><li>한 출격에서 5개 임무를 완료해 <em>TACTICIAN</em> 업적을 획득하라.</li>");
  message("meta.title", "COMMAND PROGRESSION", "指挥进阶", "지휘 진행");
  message("meta.sub", "// STRATEGIC POINTS PERSIST BETWEEN SORTIES //", "// 战略点数在历次出击间保留 //", "// 전략 점수는 출격 사이에 유지됩니다 //");
  message("meta.btn", "▲ COMMAND & PROGRESSION", "▲ 指挥与进阶", "▲ 지휘 및 진행");
  message("meta.sp", "STRATEGIC POINTS", "战略点数", "전략 점수");
  message("meta.spEarned", "STRATEGIC POINTS EARNED", "获得战略点数", "획득한 전략 점수");
  message("meta.banked", "BANKED", "储备", "비축");
  message("meta.tabPerks", "Upgrades", "升级", "업그레이드");
  message("meta.tabAch", "Achievements", "成就", "업적");
  message("meta.back", "◀ BACK TO HANGAR", "◀ 返回机库", "◀ 격납고로 돌아가기");
  message("meta.hint", "Spend Strategic Points on persistent upgrades that apply at the start of every sortie. Locked aircraft and paint schemes are bought on each aircraft’s card in the hangar.", "消耗战略点数购买永久升级，每次出击开始时自动生效。锁定的机型与涂装在机库各机型卡片上购买。", "매 출격 시작 시 적용되는 영구 업그레이드에 전략 점수를 소비하세요. 잠긴 기체와 도장 구성은 격납고의 각 기체 카드에서 구매합니다.");
  message("meta.locked", "🔒 LOCKED", "🔒 已锁定", "🔒 잠김");
  message("meta.buyJet", "UNLOCK — {c} SP", "解锁 — {c} 点", "잠금 해제 — {c} SP");
  message("meta.jetLocked", "AIRCRAFT LOCKED — UNLOCK FOR {c} SP", "机型已锁定 — 花费 {c} 战略点数解锁", "기체 잠김 — {c} SP로 잠금 해제");
  message("meta.skins", "PAINT", "涂装", "도장");
  message("meta.needSp", "NOT ENOUGH STRATEGIC POINTS", "战略点数不足", "전략 점수 부족");
  message("meta.buyPaint", "BUY · {c} SP", "购买 · {c} 点", "구매 · {c} SP");
  message("meta.buyNeeded", "BUY THIS PAINT TO LAUNCH WITH IT", "购买此涂装后方可使用其出击", "이 도장으로 발진하려면 구매하세요");
  message("meta.level", "LVL {l} / {m}", "等级 {l} / {m}", "레벨 {l} / {m}");
  message("meta.maxed", "MAX LEVEL", "已满级", "최대 레벨");
  message("meta.requires", "REQUIRES {r}", "需要 {r}", "필요: {r}");
  message("meta.buyLvl", "UPGRADE — {c} SP", "升级 — {c} 点", "업그레이드 — {c} SP");
  message("pilot.callsign", "CALLSIGN", "呼号", "콜사인");
  message("pilot.emblem", "EMBLEM", "徽标", "엠블럼");
  message("pilot.placeholder", "ENTER CALLSIGN", "输入呼号", "콜사인 입력");
  message("pilot.needAch", "REQUIRES: {a}", "需要：{a}", "필요: {a}");
  message("pilot.hint", "Your callsign shows in the HUD during flight and on your debrief card.", "你的呼号会在飞行中显示于 HUD，并出现在任务总结卡片上。", "콜사인은 비행 중 HUD와 임무 보고 카드에 표시됩니다.");
  message("banner.achUnlocked", "★ {n} ACHIEVEMENT(S) UNLOCKED ★", "★ 解锁 {n} 项成就 ★", "★ 업적 {n}개 달성 ★");
  message("daily.sub", "Everyone flies the same seed today — one attempt. Date {date}.", "今天所有人飞同一个种子 — 仅一次机会。日期 {date}。", "오늘은 모두가 같은 시드로 비행합니다 — 단 한 번의 시도. 날짜 {date}.");
  message("daily.play", "▶ FLY TODAY’S SORTIE", "▶ 出击今日任务", "▶ 오늘의 출격 비행");
  message("daily.done", "✔ FLOWN TODAY", "✔ 今日已完成", "✔ 오늘 비행 완료");
  message("daily.best", "TODAY’S BEST {best}", "今日最佳 {best}", "오늘의 최고 {best}");
  message("daily.locked", "COME BACK TOMORROW FOR A NEW SEED", "明天再来挑战新种子", "내일 새 시드로 다시 도전하세요");
  message("bossrush.title", "☠ BOSS RUSH", "☠ 首领连战", "☠ 보스 러시");
  message("bossrush.start", "☠ BOSS RUSH", "☠ 首领连战", "☠ 보스 러시");
  message("bossrush.locked", "☠ BOSS RUSH — CLEAR THE CAMPAIGN TO UNLOCK", "☠ 首领连战 — 通关战役后解锁", "☠ 보스 러시 — 전역을 클리어하면 잠금 해제");
  message("bossrush.sub", "All bosses, one life, fixed loadout. Beat the clock.", "全部首领，一条命，固定配置。挑战最快用时。", "모든 보스, 단 한 목숨, 고정 무장. 기록에 도전하라.");
  message("bossrush.best", "BEST TIME {t}", "最佳用时 {t}", "최고 기록 {t}");
  message("bossrush.wave", "BOSS {n} / {total}", "首领 {n} / {total}", "보스 {n} / {total}");
  message("bossrush.cleared", "GAUNTLET CLEARED — {t}", "连战通关 — {t}", "관문 돌파 — {t}");
  message("banner.streak", "⚡ KILL STREAK ×{mult} ⚡", "⚡ 连杀 ×{mult} ⚡", "⚡ 연속 격추 ×{mult} ⚡");
  message("hud.streak", "STREAK", "连杀", "연속");
  message("wing.order.free", "FREE", "自由", "자유");
  message("wing.order.engage", "ENGAGE", "攻击", "공격");
  message("wing.order.cover", "COVER", "掩护", "엄호");
  message("wing.order.regroup", "REGROUP", "归队", "재편성");
  message("banner.wingmanFree", "▸ FLIGHT: WEAPONS FREE", "▸ 编队：自由开火", "▸ 편대: 자유 교전");
  message("banner.wingmanEngage", "▸ FLIGHT: ENGAGE MY TARGET", "▸ 编队：攻击我的目标", "▸ 편대: 내 표적 공격");
  message("banner.wingmanCover", "▸ FLIGHT: COVER ME", "▸ 编队：掩护我", "▸ 편대: 날 엄호하라");
  message("banner.wingmanRegroup", "▸ FLIGHT: FORM UP · HOLD FIRE", "▸ 编队：归队 · 停火", "▸ 편대: 대형 유지 · 사격 중지");
  message("banner.wingmanBreak", "▸ FLIGHT: TARGET LOST · WEAPONS FREE", "▸ 编队：目标丢失 · 自由开火", "▸ 편대: 표적 상실 · 자유 교전");
  message("touch.weng", "ENG", "攻击", "공격");
  message("touch.wcov", "COV", "掩护", "엄호");
  message("touch.wrgp", "RGP", "归队", "재편성");
  message("banner.gunsOverheat", "⚠ GUNS OVERHEATED ⚠", "⚠ 机炮过热 ⚠", "⚠ 기총 과열 ⚠");
  message("hud.gunHeat", "GUN HEAT", "机炮热量", "기총 열");
  message("hud.overheat", "OVERHEAT", "过热", "과열");
  message("vet.label", "VETERANCY", "资历", "숙련도");
  message("vet.rank1", "BLOODED", "初阵", "실전");
  message("vet.rank2", "SEASONED", "老练", "숙련");
  message("vet.rank3", "VETERAN", "老兵", "베테랑");
  message("vet.rank4", "ACE", "王牌", "에이스");
  message("vet.rank5", "LEGEND", "传奇", "전설");
  message("weekly.title", "◈ WEEKLY CHALLENGE", "◈ 每周挑战", "◈ 위클리 챌린지");
  message("weekly.play", "▶ FLY THIS WEEK’S OPS", "▶ 出击本周任务", "▶ 이번 주 작전 출격");
  message("weekly.sub", "This week’s modifiers: {mods}. Fixed seed — chase your best.", "本周特殊规则：{mods}。固定种子 — 刷新你的最佳成绩。", "이번 주 규칙: {mods}. 고정 시드 — 최고 기록에 도전하라.");
  message("weekly.best", "WEEK’S BEST {best}", "本周最佳 {best}", "이번 주 최고 {best}");
  message("weekly.mod.stormFront", "Storm Front", "暴风前线", "폭풍 전선");
  message("weekly.mod.stormFront.d", "The sky is locked to a raging storm all week — fog, turbulence, low visibility.", "整周天空锁定为狂暴风暴 — 浓雾、颠簸、低能见度。", "한 주 내내 하늘이 사나운 폭풍으로 고정됩니다 — 안개, 난기류, 낮은 시야.");
  message("weekly.mod.noFlares", "Flares Offline", "干扰弹失效", "플레어 불능");
  message("weekly.mod.noFlares.d", "Countermeasures are grounded. No flares — dodge every missile the hard way.", "对抗手段停用。没有干扰弹 — 只能硬躲每一枚导弹。", "대응 수단이 정지됩니다. 플레어 없음 — 모든 미사일을 맨몸으로 회피하라.");
  message("weekly.mod.noMissiles", "Guns Only", "仅限机炮", "기총 전용");
  message("weekly.mod.noMissiles.d", "Hardpoints sealed. No missiles this week — every kill is a gun kill.", "挂架封锁。本周没有导弹 — 每一杀都靠机炮。", "무장 장착대가 봉인됩니다. 이번 주 미사일 없음 — 모든 격추는 기총으로.");
  message("weekly.mod.doubleAces", "Double Aces", "双倍王牌", "더블 에이스");
  message("weekly.mod.doubleAces.d", "An extra enemy ace joins every wave. The skies are thick with veterans.", "每一波都多出一名敌方王牌。天空满是老手。", "매 웨이브마다 적 에이스가 하나 더 합류합니다. 하늘은 베테랑으로 가득합니다.");
  message("weekly.mod.heavyWing", "Heavy Wing", "重型机翼", "헤비 윙");
  message("weekly.mod.heavyWing.d", "A reinforced, heavier airframe — turn rate is cut. Fly smooth, plan your turns.", "强化加重的机体 — 转向速率下降。飞得平稳，规划转弯。", "강화되어 무거워진 기체 — 선회율이 감소합니다. 부드럽게 비행하고 선회를 계획하라.");
  message("weekly.mod.fogBank", "Fog Bank", "浓雾封锁", "안개 지대");
  message("weekly.mod.fogBank.d", "The sky is locked to dense fog all week — radar cut, short sightlines, close-range fights.", "整周天空锁定为浓雾 — 雷达削弱、视野极短，只能近距离缠斗。", "한 주 내내 하늘이 짙은 안개로 고정됩니다 — 레이더 약화, 짧은 시야, 근접전뿐.");
  message("weekly.mod.lastFlare", "Last Flare", "最后一发干扰弹", "마지막 플레어");
  message("weekly.mod.lastFlare.d", "One flare for the whole run. Spend it on the missile that matters.", "整局只有一发干扰弹。留给最致命的那枚导弹。", "한 판에 플레어 단 한 발. 가장 치명적인 미사일에 아껴 쓰라.");
  message("weekly.mod.oneShot", "One Shot", "仅此一发", "원 샷");
  message("weekly.mod.oneShot.d", "A single missile on the rails. Every launch must count — the gun does the rest.", "挂架上只有一枚导弹。每次发射都必须命中 — 其余交给机炮。", "레일 위 미사일은 단 한 발. 모든 발사가 명중해야 합니다 — 나머지는 기총으로.");
  message("weekly.mod.aceSeason", "Ace Season", "王牌季", "에이스의 계절");
  message("weekly.mod.aceSeason.d", "Two extra enemy aces join every wave. The veterans are out in force.", "每一波都多出两名敌方王牌。老手倾巢而出。", "매 웨이브마다 적 에이스가 둘 더 합류합니다. 베테랑이 총출동했습니다.");
  message("campaign.sectorN", "SECTOR {n}", "区域 {n}", "구역 {n}");
  message("campaign.opN", "ACT {n}", "第{n}幕", "제{n}막");
  message("campaign.type.RECON", "RECON", "侦察", "정찰");
  message("campaign.type.STEALTH", "STEALTH", "渗透", "침투");
  message("campaign.type.STRIKE", "STRIKE", "对地打击", "타격");
  message("campaign.type.FURBALL", "AIR SUPERIORITY", "夺取制空权", "제공권 장악");
  message("campaign.type.SWEEP", "SWEEP", "肃清", "소탕");
  message("campaign.type.INTERCEPT", "INTERCEPT", "拦截", "요격");
  message("campaign.type.ESCORT", "ESCORT", "护航", "호위");
  message("campaign.type.DEFEND", "DEFEND", "防守", "방어");
  message("campaign.type.FINAL", "ACE FIGHT", "王牌对决", "에이스전");
  message("campaign.type.BOSS", "ACE FIGHT", "王牌对决", "에이스전");
  message("campaign.accomplished", "MISSION ACCOMPLISHED", "任务完成", "임무 완수");
  message("campaign.failed", "MISSION FAILED", "任务失败", "임무 실패");
  message("campaign.lockedAfter", "Unlocks after {op}", "完成{op}后解锁", "{op} 완료 후 해금");
  message("campaign.complete", "Act complete", "本幕已完成", "막 완료");
  message("campaign.inProgress", "{n} of {of} sectors cleared", "已通关 {n}/{of} 个区域", "{of}개 구역 중 {n}개 클리어");
  message("campaign.notStarted", "Not started", "尚未开始", "시작 전");
  message("campaign.clearedOf", "{n}/{of} CLEARED", "已通关 {n}/{of}", "{n}/{of} 클리어");
  message("campaign.resume", "RESUME ACT", "继续本幕", "막 재개");
  message("campaign.clearFirst", "Clear {name} to unlock this sector", "通关{name}后解锁此区域", "{name} 클리어 시 이 구역이 해금됩니다");
  message("campaign.brief", "BRIEFING", "任务简报", "브리핑");
  message("campaign.replayBrief", "FLY AGAIN", "再飞一次", "재출격");
  message("campaign.flightPlan", "FLIGHT PLAN", "飞行计划", "비행 계획");
  message("campaign.starTargets", "STAR TARGETS", "星级目标", "별 목표");
  message("campaign.stat.time", "TIME", "用时", "시간");
  message("campaign.stat.kills", "KILLS", "击杀", "격추");
  message("campaign.stat.acc", "ACCURACY", "命中率", "명중률");
  message("campaign.stat.dmg", "DAMAGE TAKEN", "承受伤害", "받은 피해");
  message("campaign.stat.score", "SCORE", "分数", "점수");
  message("campaign.replayRate", "replay rate", "重玩倍率", "재플레이 보상률");
  message("campaign.nextMission", "NEXT MISSION", "下一任务", "다음 임무");
  message("campaign.map", "MAP", "地图", "지도");
  message("campaign.replay", "REPLAY", "重玩", "재플레이");
  message("campaign.retry", "RETRY", "重试", "재도전");
  message("campaign.retryNote", "R&D points and score are back to where they were at launch. Retrying is free.", "研发点与分数已恢复到出击时的数值。重试不花任何代价。", "R&D 포인트와 점수는 출격 시점으로 되돌아갑니다. 재도전은 무료입니다.");
  message("beat.RECON", "Overfly the survey points", "飞越各侦察点", "정찰 지점 상공을 통과하라");
  message("beat.STEALTH", "Slip through the radar net to the extraction point", "穿过雷达网，抵达撤离点", "레이더망을 빠져나가 탈출 지점에 도달하라");
  message("beat.STRIKE", "Destroy the ground site", "摧毁地面目标", "지상 거점을 파괴하라");
  message("beat.SWEEP", "Shoot down {n} enemy fighters", "击落 {n} 架敌方战斗机", "적 전투기 {n}기를 격추하라");
  message("beat.INTERCEPT", "Shoot down {n} bombers before they get through", "赶在 {n} 架轰炸机突破前将其击落", "폭격기 {n}기가 돌파하기 전에 격추하라");
  message("beat.ESCORT.convoy", "Get the {n}-truck convoy to the safe zone", "护送 {n} 辆卡车的车队抵达安全区", "트럭 {n}대 호송대를 안전지대까지 호위하라");
  message("beat.ESCORT.air", "Keep {name} alive to the safe zone", "掩护{name}平安抵达安全区", "안전지대까지 {name}을(를) 지켜내라");
  message("beat.DEFEND", "Protect {name} until the clock runs out", "保护{name}直到计时结束", "시간이 다할 때까지 {name}을(를) 지켜내라");
  message("beat.DEFEND.ship", "Keep {name} afloat until the clock runs out", "确保{name}撑到计时结束不被击沉", "시간이 다할 때까지 {name}이(가) 침몰하지 않게 지켜내라");
  message("beat.BOSS", "Shoot down {name}", "击落{name}", "{name}을(를) 격추하라");
  message("fail.shotDown", "You were shot down.", "你被击落了。", "격추되었습니다.");
  message("fail.assetLost", "The position you were defending was destroyed.", "你守卫的阵地被摧毁了。", "방어하던 거점이 파괴되었습니다.");
  message("fail.convoyLost", "Too much of the escort was lost to finish the run.", "护送目标损失过多，任务无法完成。", "호위 대상을 너무 많이 잃어 임무를 완수할 수 없습니다.");
  message("fail.timeUp", "The clock ran out before the objective was done.", "目标尚未完成，时间已耗尽。", "목표를 달성하기 전에 시간이 다 되었습니다.");
  message("fail.bomberEscaped", "A target got through the intercept line.", "有目标突破了拦截线。", "표적 하나가 요격선을 돌파했습니다.");
  message("fail.objective", "The objective failed.", "未能完成任务目标。", "목표 달성에 실패했습니다.");
  message("fail.tip.shotDown", "Pop flares the moment the missile warning sounds, and a barrel roll makes you untouchable for a split second. Your HP and ordnance refill on retry.", "导弹告警一响就立刻投放干扰弹；横滚规避能让你在一瞬间刀枪不入。重试时血量与弹药全部补满。", "미사일 경보가 울리는 즉시 플레어를 뿌리세요. 배럴 롤을 하면 아주 잠깐 무적이 됩니다. 재도전 시 HP와 무장은 다시 채워집니다.");
  message("fail.tip.assetLost", "Enemies attacking your position are tagged RAIDER in orange. Put your nose on them and they break off to fight you. Bombers on a run must die before they reach the target.", "攻击你阵地的敌机会以橙色「袭扰机」标出。把机头对准它们，它们就会转而与你交战。正在投弹进入的轰炸机必须在抵达目标前击落。", "거점을 공격하는 적에게는 주황색 습격기 표시가 붙습니다. 기수를 겨누면 거점 공격을 멈추고 이쪽으로 덤벼듭니다. 폭격 진입 중인 폭격기는 표적에 닿기 전에 반드시 격추하세요.");
  message("fail.tip.convoyLost", "Fly near the escort and hunt anything tagged RAIDER first. A raider you hit turns to fight you instead of the convoy.", "贴近护送目标飞行，优先猎杀标为「袭扰机」的敌机。被你击中的袭扰机会转头与你交战，放过车队。", "호위 대상 가까이에서 비행하며 습격기 표시가 붙은 적부터 사냥하세요. 공격받은 습격기는 호송대 대신 이쪽과 싸우려 듭니다.");
  message("fail.tip.timeUp", "Watch the clock beside the objective. Lock on and fire missiles from range instead of chasing gun kills.", "留意目标旁的计时器。远距离锁定并发射导弹，别追着用机炮击杀。", "목표 옆의 타이머를 확인하세요. 기총으로 쫓아다니지 말고, 원거리에서 록온해 미사일을 발사하세요.");
  message("fail.tip.bomberEscaped", "Bombers are slow but never stop. Go for the bombers first and let the escort fighters chase you.", "轰炸机虽慢，却从不停下。先打轰炸机，让护航战斗机来追你。", "폭격기는 느리지만 절대 멈추지 않습니다. 폭격기부터 노리고, 호위 전투기는 뒤쫓아오게 두세요.");
  message("fail.tip.objective", "Check the flight plan on the briefing and try a different approach.", "查看简报中的飞行计划，换一种打法。", "브리핑의 비행 계획을 확인하고 다른 접근법을 시도해 보세요.");
  message("hud.phase", "PHASE", "阶段", "페이즈");
  message("hud.safeZone", "SAFE ZONE", "安全区", "안전지대");
  message("hud.raider", "RAIDER", "袭扰机", "습격기");
  message("hud.bombRun", "BOMB RUN {d}KM", "投弹进入 {d}千米", "폭격 진입 {d}KM");
  message("mission.escort.safe", "{n}/{of} SAFE", "{n}/{of} 安全", "{n}/{of} 안전");
  message("mission.strike.left", "{n} LEFT", "剩余 {n}", "{n} 남음");
  message("mission.boss", "SHOOT DOWN THE ACE", "击落敌方王牌", "에이스를 격추하라");
  message("stars.cond.alliesIntact", "NO FRIENDLY LOSSES", "友军零损失", "아군 손실 없음");
  message("banner.convoyTruckLost", "✘ CONVOY TRUCK DESTROYED ✘", "✘ 车队卡车被毁 ✘", "✘ 호송 트럭 파괴 ✘");
  message("banner.transportLost", "✘ ESCORT DOWN ✘", "✘ 护送目标被击落 ✘", "✘ 호위 대상 격추 ✘");
  message("banner.bomberRun", "⚠ BOMB RUN INBOUND ⚠", "⚠ 轰炸机投弹进入 ⚠", "⚠ 폭격기 공격 진입 ⚠");
  message("banner.bomberEscaped", "BOMBER ESCAPED", "轰炸机逃脱", "폭격기 이탈");
  message("banner.bossArrives", "◆ {name} INBOUND ◆", "◆ {name} 来袭 ◆", "◆ {name} 접근 ◆");
  message("banner.aceDown", "◆ {name} SHOT DOWN ◆", "◆ {name} 被击落 ◆", "◆ {name} 격추 ◆");
  message("ally.truck", "TRUCK {n}", "卡车 {n}", "트럭 {n}");
  message("ally.outpost", "OUTPOST", "前哨", "전초기지");
  message("ally.ship", "FRIGATE", "护卫舰", "프리깃");
  message("comms.defaultCs", "LEAD", "长机", "LEAD");
  message("comms.who.ovl", "OVERLORD", "OVERLORD", "OVERLORD");
  message("comms.who.hq", "COMMAND", "指挥部", "사령부");
  message("comms.who.wing", "WINGMAN", "僚机", "요기");
  message("comms.who.ally", "FRIENDLY", "友军", "아군");
  message("comms.who.enemy", "INTERCEPTED", "截获", "감청");
  message("comms.who.boss", "HOSTILE ACE", "敌方王牌", "적 에이스");
  message("comms.gen.convoyHit", "Convoy taking fire! Get those raiders off us!", "车队遭到攻击！快把那些袭扰机赶走！", "호송대 피격 중! 습격기 좀 떼어내 줘!");
  message("comms.gen.convoyLost", "We lost a truck! {n} still rolling.", "丢了一辆卡车！还剩 {n} 辆在跑。", "트럭 한 대 잃었다! {n}대 아직 이동 중.");
  message("comms.gen.transportHit", "Taking hits! Get them off us!", "我们中弹了！把他们赶走！", "피격당하고 있다! 놈들 좀 떼어내 줘!");
  message("comms.gen.transportCritical", "We're hit bad, losing hydraulics! Hurry!", "伤势严重，液压正在失效！快！", "심하게 맞았다, 유압이 빠진다! 서둘러!");
  message("comms.gen.transportLost", "Escort is down. No chutes.", "护送目标被击落。没看到开伞。", "호위 대상 추락. 낙하산 없음.");
  message("comms.gen.assetHit", "We're taking hits. Integrity {hp}%!", "我们正在挨打，完整度 {hp}%！", "피격 중. 내구도 {hp}%!");
  message("comms.gen.assetCritical", "Integrity {hp}%! We can't take much more!", "完整度 {hp}%！撑不了多久了！", "내구도 {hp}%! 더는 못 버틴다!");
  message("comms.gen.assetLost", "We're done. The position is gone.", "完了。阵地没了。", "끝났다. 거점을 잃었다.");
  message("comms.gen.delivered", "Through the gate. {n} safe.", "已过关口。{n} 个安全抵达。", "게이트 통과. {n}대 무사.");
  message("comms.gen.raidersConvoy", "Raiders inbound on your escort. Intercept them!", "袭扰机正扑向你的护送目标。拦截它们！", "습격기가 호위 대상 쪽으로 접근 중. 요격하라!");
  message("comms.gen.raidersOutpost", "Raiders inbound on the position. Intercept them!", "袭扰机正扑向阵地。拦截它们！", "습격기가 거점으로 접근 중. 요격하라!");
  message("comms.gen.bomberRun", "Bomber on an attack run. Kill it before it releases!", "轰炸机正在投弹进入。赶在它投弹前干掉它！", "폭격기 공격 진입! 투하 전에 격추하라!");
  message("comms.gen.bombsAway", "Bombs away!", "炸弹已投！", "폭탄 투하!");
  message("comms.gen.defendHalf", "Halfway there. Hold the line!", "撑过一半了。守住！", "절반 지났다. 방어선을 사수하라!");
  message("comms.gen.defendLast", "Fifteen seconds! Almost there!", "还有十五秒！快到了！", "15초! 거의 다 왔다!");
  message("comms.gen.intercept30", "Thirty seconds until they cross the line!", "三十秒后他们就越线了！", "놈들이 요격선을 넘기까지 30초!");
  message("comms.gen.goLoud", "They've made you. Go loud and get to the extraction point!", "你暴露了。放开打，冲向撤离点！", "발각됐다. 교전 개시, 탈출 지점으로 향하라!");
  message("comms.gen.missionComplete", "Objective complete. Good work, {cs}. RTB.", "目标完成。干得好，{cs}。返航。", "목표 완료. 수고했다, {cs}. 귀환하라.");
  message("comms.gen.missionFailed", "Mission's a loss. Pull out, {cs}.", "任务失败了。撤出来，{cs}。", "임무 실패다. 철수하라, {cs}.");
  message("comms.gen.pilotDown", "{cs} is down! Mission failed.", "{cs} 被击落！任务失败。", "{cs} 격추! 임무 실패.");
  message("beat.SWEEP.ace", "Shoot down {n} fighters, ace included", "击落 {n} 架战斗机，包括一名王牌", "에이스를 포함해 전투기 {n}기를 격추하라");
  message("comms.who.pike", "PIKE", "派克", "파이크");
  message("comms.who.sable", "SABLE", "黑貂", "세이블");
  message("comms.who.hound", "HOUND", "猎犬", "하운드");
  message("comms.gen.squadDown", "{name} is down! Sable flight, tighten up!", "{name}被击落！黑貂编队，收紧队形！", "{name} 격추! 세이블 편대, 대형 좁혀!");
  message("comms.gen.houndDown", "One Hound down. I didn't want it this way either, {cs}.", "击落一架猎犬。我也不想这样，{cs}。", "하운드 하나 격추. 나도 이러고 싶진 않았어, {cs}.");
  message("comms.gen.spotted", "You broke the radar floor. They've got you. Interceptors scrambling.", "你飞出了雷达盲区，被发现了。拦截机正在升空。", "레이더 하한선을 넘었다. 발각됐다. 요격기 출격 중.");
  message("comms.gen.barrage", "Artillery is tracking you. When the red marker blooms, move!", "炮火在追踪你。红色标记一出现，立刻机动！", "포격이 너를 추적한다. 붉은 표식이 뜨면 움직여!");
  message("banner.checkpoint", "CHECKPOINT REACHED", "已到达检查点", "체크포인트 도달");
  message("banner.spotted", "⚠ SPOTTED — INTERCEPTORS INBOUND", "⚠ 被发现 — 拦截机来袭", "⚠ 발각 — 요격기 접근");
  message("banner.barrage", "⚠ INCOMING FIRE — MOVE", "⚠ 炮火来袭 — 机动", "⚠ 포격 접근 — 회피");
  message("banner.supportLost", "⚠ AWACS LINK LOST — NO SUPPORT", "⚠ 预警机链路中断 — 无支援", "⚠ 조기경보기 연결 끊김 — 지원 없음");
  message("banner.noSupport", "NO SUPPORT AVAILABLE", "无可用支援", "지원 불가");
  message("banner.betrayal", "⚠ FRIENDLY FLIGHT HAS TURNED HOSTILE", "⚠ 友军编队倒戈", "⚠ 아군 편대가 적으로 돌아섰다");
  message("banner.courier", "COURIER RUNNING FOR THE BORDER", "信使正冲向边境", "전령기가 국경으로 도주 중");
  message("mission.penetrate.low", "{n} M BELOW", "低于上限 {n} 米", "한도까지 {n} m");
  message("mission.penetrate.high", "{n} M OVER", "超出 {n} 米", "{n} m 초과");
  message("mission.penetrate.edge", "AT LIMIT", "已达上限", "한도 도달");
  message("mission.penetrate.alt", "RADAR  {agl} / {limit} M AGL", "雷达净高  {agl} / {limit} 米", "레이더 지상고  {agl} / {limit} m");
  message("mission.penetrate.detect", "DETECTION {pct}%", "侦测 {pct}%", "탐지 {pct}%");
  message("mission.penetrate.limit", "Stay below {limit} m AGL", "离地高度低于 {limit} 米", "지상고 {limit} m 미만 유지");
  message("mission.penetrate.spotted", "SPOTTED", "已暴露", "발각됨");
  message("mission.name.penetrate", "LOW-LEVEL INGRESS", "低空突防", "저공 침투");
  message("mission.desc.penetrate", "The radar limit is height above the ground or water below you. Above it, detection rises. Descend before 100% or interceptors launch. Finish the route even if spotted.", "雷达高度以正下方地面或水面为准。超高时侦测值上升，降低高度可消退。达到 100% 时拦截机出动，仍可完成航线。", "레이더 한도는 바로 아래 지면이나 수면 기준이다. 초과하면 탐지율이 오르고 하강하면 감소한다. 100%가 되면 요격기가 출격하지만 경로는 계속 비행할 수 있다.");
  message("campaign.type.PENETRATE", "LOW-LEVEL", "低空突防", "저공 침투");
  message("beat.PENETRATE", "Fly {n} waypoints below {limit} m above ground. Descend to clear detection before it reaches 100%.", "离地高度保持在 {limit} 米以下，飞过 {n} 个航点。侦测达到 100% 前降低高度。", "지상고 {limit} m 미만으로 경유지 {n}곳 통과. 탐지율 100% 전에 하강하라.");
  message("beat.INTERCEPT.courier", "Catch the courier before it reaches the border", "在信使抵达边境前将其击落", "전령기가 국경에 닿기 전에 격추");
  message("campaign.branch", "YOUR CHOICE", "由你选择", "선택");
  message("campaign.chooseNext", "CHOOSE NEXT MISSION", "选择下一任务", "다음 임무 선택");
  message("campaign.retryCheckpoint", "RETRY FROM CHECKPOINT", "从检查点重试", "체크포인트부터 재시도");
  message("campaign.checkpointNote", "You restart at the last checkpoint you reached. R&D points and score are back to where they were at launch.", "你将从最近到达的检查点重新开始。研发点数和分数恢复到出击时的状态。", "마지막으로 도달한 체크포인트에서 다시 시작한다. 연구 포인트와 점수는 출격 시점으로 돌아간다.");
  message("stars.cond.stayLow", "NEVER SPOTTED ON THE LOW RUN", "低空突防全程未被发现", "저공 침투 중 발각되지 않기");
  message("stars.cond.noBarrage", "NO HITS FROM THE BARRAGE", "未被炮火命中", "포격에 한 번도 맞지 않기");
  message("fail.courierEscaped", "The courier made it across the border.", "信使越过了边境。", "전령기가 국경을 넘었다.");
  message("fail.tip.courierEscaped", "The courier is fast and dumps flares. Close in behind it and use guns, or fire missiles in pairs.", "信使速度快且会投放干扰弹。贴近其后方用机炮，或成对发射导弹。", "전령기는 빠르고 플레어를 뿌린다. 뒤로 바짝 붙어 기관포를 쓰거나 미사일을 두 발씩 쏴라.");
  message("callsign.sable.s5", "SABLE 5", "黑貂5号", "세이블 5");
  message("callsign.sable.s6", "SABLE 6", "黑貂6号", "세이블 6");
  message("callsign.sable.s7", "SABLE 7", "黑貂7号", "세이블 7");
  message("callsign.sable.s8", "SABLE 8", "黑貂8号", "세이블 8");
  message("callsign.hound", "HOUND", "猎犬", "하운드");
  message("callsign.courier", "COURIER", "信使", "전령기");
  message("ally.name.halcyon", "FRIGATE HALCYON", "“翠鸟”号护卫舰", "호위함 핼시온");
  message("ally.name.landing", "LANDING CONVOY", "登陆车队", "상륙 수송대");
  message("ally.name.beachhead", "SARAI BEACHHEAD", "萨莱滩头阵地", "사라이 교두보");
  message("ally.name.kessel", "KESSEL FIELD", "凯塞尔机场", "케셀 비행장");
  message("ally.name.envoy", "ENVOY 1", "特使1号", "특사 1호");
  message("ally.name.summit", "SUMMIT SITE", "峰会会场", "회담장");
  message("ally.name.tanker", "TANKER 7", "加油机7号", "급유기 7호");
  message("op.sarai.name", "ACT I · LOW TIDE", "第一幕 · 退潮", "제1막 · 썰물");
  message("op.sarai.theater", "SARAI ARCHIPELAGO", "萨莱群岛", "사라이 군도");
  message("op.sarai.lore", "At dawn the Varn Directorate landed troops on the Sarai Archipelago, a neutral island chain the Halden Accord swore to protect. The Accord fleet is a week away. Lantern Squadron is here now.\n\nYour orders are simple: find out what they brought, keep them from digging in, and hold the line until the fleet arrives.", "黎明时分，瓦恩理事会在萨莱群岛登陆——这片中立群岛受霍尔登协约保护。协约舰队还要一周才能赶到，而灯笼中队此刻就在这里。\n\n你的命令很简单：查明他们带来了什么，阻止他们站稳脚跟，坚守到舰队抵达。", "새벽, 바른 총국이 할덴 협약이 보호를 약속한 중립 군도 사라이에 병력을 상륙시켰다. 협약 함대는 일주일 거리에 있다. 랜턴 중대는 지금 여기 있다.\n\n명령은 단순하다. 그들이 무엇을 가져왔는지 알아내고, 진지를 굳히지 못하게 막고, 함대가 도착할 때까지 버텨라.");
  message("op.sarai.l1.name", "LOW TIDE", "退潮", "썰물");
  message("op.sarai.l1.blurb", "Directorate radar now covers the reefs, but it can't see under 300 m. Fly in low, find their radar station and knock it out before they know you're there.", "理事会的雷达已覆盖礁区，但看不到300米以下。低空突入，找到他们的雷达站，在他们察觉之前摧毁它。", "총국 레이더가 암초 지대를 덮었지만 300m 아래는 보지 못한다. 저공으로 들어가 레이더 기지를 찾아 그들이 눈치채기 전에 파괴하라.");
  message("op.sarai.l1.obj", "Fly the low route, destroy the radar station, clear the scramble.", "飞完低空航线，摧毁雷达站，清除紧急升空的敌机。", "저공 경로를 비행하고 레이더 기지를 파괴한 뒤 긴급 출격한 적기를 정리하라.");
  message("op.sarai.l1.intel", "Light patrol. One radar site. Interceptors on alert at the island strip.", "少量巡逻。一处雷达站。岛上跑道有拦截机待命。", "소규모 초계. 레이더 기지 1곳. 섬 활주로에 요격기 대기 중.");
  message("comms.c.lt.1", "Lantern 1, OVERLORD. Radar floor is 300 metres. Stay under it and you're a ghost.", "灯笼1号，这里是霸主。雷达下限300米。保持在下面，你就是幽灵。", "랜턴 1, 오버로드. 레이더 하한선은 300미터. 그 아래에 있으면 유령이다.");
  message("comms.c.lt.2", "Pike on your wing, {cs}. I'll keep the spray off your canopy. Mostly.", "派克在你僚机位，{cs}。我尽量不让浪花溅到你座舱上。尽量。", "파이크, 윙 위치, {cs}. 캐노피에 물보라 안 튀게 해줄게. 웬만하면.");
  message("comms.c.lt.3", "Picket two, I have a ghost return on the reef line. Probably gulls.", "二号哨戒，礁线上有个幽灵回波。可能是海鸥。", "초계 2, 암초선에 유령 반사파. 아마 갈매기겠지.");
  message("comms.c.lt.4", "Radar station is dead ahead. Put it in the water.", "雷达站就在正前方。把它送进海里。", "레이더 기지 정면이다. 바다에 처박아라.");
  message("comms.c.lt.5", "A picket ship painted you anyway. Two fighters off the island strip. Briefing's over.", "哨舰还是锁定了你。两架战斗机从岛上跑道起飞。简报作废。", "초계함이 결국 너를 잡았다. 섬 활주로에서 전투기 2기 이륙. 브리핑은 끝났다.");
  message("comms.c.lt.6", "So much for quiet. Let's give them a reason to stay on the ground.", "安静行动泡汤了。给他们个理由别再起飞。", "조용히는 글렀군. 다시는 못 뜨게 해주자.");
  message("comms.c.lt.7", "Who are these people? Get Sable on the line!", "这些人是谁？叫黑貂接线！", "이놈들 누구야? 세이블 연결해!");
  message("op.sarai.l2.name", "PAPER WALL", "纸墙", "종이 벽");
  message("op.sarai.l2.blurb", "A bomber flight is heading for the frigate Halcyon, the only Accord ship in range. Stop the bombers, then stay with Halcyon until her guns are back online.", "一队轰炸机正扑向“翠鸟”号——射程内唯一的协约舰艇。拦下轰炸机，然后守住“翠鸟”号，直到她的火炮恢复。", "폭격기 편대가 사정거리 내 유일한 협약 함정인 호위함 핼시온으로 향하고 있다. 폭격기를 막고, 핼시온의 함포가 복구될 때까지 지켜라.");
  message("op.sarai.l2.obj", "Intercept the bombers, defend Halcyon, clear the sky.", "拦截轰炸机，保卫“翠鸟”号，肃清空域。", "폭격기를 요격하고 핼시온을 지키고 하늘을 정리하라.");
  message("op.sarai.l2.intel", "Three bombers, light escort. Drone launches reported from the island.", "三架轰炸机，少量护航。据报岛上有无人机发射。", "폭격기 3기, 경호위. 섬에서 드론 발진 보고.");
  message("comms.c.pw.1", "Three heavies on a run at Halcyon. Ninety seconds to release. Go.", "三架重型机正冲向“翠鸟”号。90秒后投弹。出发。", "대형기 3기가 핼시온으로 폭격 진입. 투하까지 90초. 가라.");
  message("comms.c.pw.2", "Bombers are slow, {cs}. Take them before the escort wakes up.", "轰炸机慢，{cs}。趁护航机还没反应过来干掉它们。", "폭격기는 느리다, {cs}. 호위기가 깨기 전에 잡아.");
  message("comms.c.pw.3", "Those bombers were empty. Decoys. The real strike is drones, low on the water, heading for Halcyon!", "那些轰炸机是空的。诱饵。真正的攻击是贴着海面的无人机，正扑向“翠鸟”号！", "그 폭격기들은 비어 있었다. 미끼였어. 진짜 공격은 해수면을 스치는 드론이다, 핼시온으로 간다!");
  message("comms.c.pw.4", "Halcyon here. Our guns are down. We need you overhead until the crews get them working again!", "这里是“翠鸟”号。火炮失灵。修好之前请在我们头顶掩护！", "핼시온이다. 함포가 죽었다. 복구될 때까지 머리 위를 지켜줘!");
  message("comms.c.pw.5", "Bomber on the horizon, low and fast. Do not let it line up on us!", "地平线上有轰炸机，低空高速。别让它对准我们！", "수평선에 폭격기, 저공 고속. 우리 쪽으로 정렬하게 두지 마!");
  message("comms.c.pw.6", "Halcyon's guns are back. Let's sweep up what's left.", "“翠鸟”号火炮恢复了。把剩下的清掉。", "핼시온 함포 복구. 남은 놈들 쓸어버리자.");
  message("comms.c.pw.7", "The decoys failed. Tell Sable the Accord has teeth after all.", "诱饵失败了。告诉黑貂，协约还是有獠牙的。", "미끼는 실패했다. 세이블에 전해, 협약에도 이빨이 있다고.");
  message("op.sarai.l3.name", "BEACHHEAD", "滩头阵地", "교두보");
  message("op.sarai.l3.blurb", "Accord marines are landing on Sarai's west beach. Cover the convoy up the beach, then hold the landing zone while shore artillery tries to find you.", "协约陆战队正在萨莱西滩登陆。掩护车队上滩，然后在岸炮试图锁定你时守住登陆场。", "협약 해병대가 사라이 서쪽 해변에 상륙 중이다. 수송대를 해변 위로 엄호하고, 해안포가 너를 노리는 동안 상륙 지점을 지켜라.");
  message("op.sarai.l3.obj", "Escort the landing convoy, hold the beachhead, destroy the shore battery.", "护送登陆车队，守住滩头，摧毁岸炮阵地。", "상륙 수송대를 호위하고 교두보를 지킨 뒤 해안포대를 파괴하라.");
  message("op.sarai.l3.intel", "Shore artillery with radar-guided airburst shells. Keep moving when the marker appears.", "岸炮配备雷达制导空爆弹。标记出现就保持机动。", "레이더 유도 공중폭발탄을 쓰는 해안포. 표식이 뜨면 계속 움직여라.");
  message("comms.c.bh.1", "Landing convoy rolling. Three trucks, lot of marines. Keep the sky off us.", "登陆车队出发。三辆卡车，满载陆战队员。帮我们挡住天上的。", "상륙 수송대 출발. 트럭 3대, 해병 가득. 하늘은 맡긴다.");
  message("comms.c.bh.2", "Raiders will go for the trucks, not you. Hunt anything marked RAIDER.", "袭击机会攻击卡车而不是你。追杀所有标记为袭击者的目标。", "습격기는 너가 아니라 트럭을 노린다. RAIDER 표시는 전부 사냥해라.");
  message("comms.c.bh.3", "Accord vehicles on the beach. Hit them before they reach the treeline!", "海滩上有协约车辆。在它们进入树林前打掉！", "해변에 협약 차량. 숲에 들어가기 전에 쳐라!");
  message("comms.c.bh.4", "Shore battery's awake and it's tracking aircraft. Airburst shells. When you see red, jink!", "岸炮醒了，正在追踪飞机。空爆弹。看到红色就规避！", "해안포가 깨어나 항공기를 추적 중. 공중폭발탄이다. 빨간색 보이면 회피!");
  message("comms.c.bh.5", "Don't fly straight lines over this beach, {cs}. They're counting on it.", "别在这片海滩上空直线飞行，{cs}。他们就等着这个。", "이 해변 위에서 직선 비행하지 마, {cs}. 그걸 노리고 있어.");
  message("comms.c.bh.6", "Marines have the beach. Silence that battery so they can keep it.", "陆战队拿下了海滩。让那座炮台闭嘴，好让他们守住。", "해병대가 해변을 확보했다. 그 포대를 침묵시켜 지킬 수 있게 해라.");
  message("comms.c.bh.7", "Fighters coming in over the ridge. Watch your six up there!", "战斗机从山脊那边过来了。注意你的六点！", "능선 너머로 전투기 진입. 6시 조심해!");
  message("op.sarai.l4.name", "ROOK", "车", "룩");
  message("op.sarai.l4.blurb", "The Directorate has brought in Sable Squadron, its best pilots. Their fourth, Rook, is hunting Accord patrols over the north reef tonight. Make sure he finds yours.", "理事会调来了最精锐的黑貂中队。其四号机“车”今晚在北礁上空猎杀协约巡逻机。让他找上你。", "총국이 최정예 세이블 중대를 투입했다. 4번기 룩이 오늘 밤 북쪽 암초 위에서 협약 초계기를 사냥하고 있다. 네 편대를 찾게 만들어라.");
  message("op.sarai.l4.obj", "Clear the night patrol, survive the Sable flight, shoot down Rook.", "清除夜间巡逻，挺过黑貂编队，击落“车”。", "야간 초계를 정리하고 세이블 편대를 버텨낸 뒤 룩을 격추하라.");
  message("op.sarai.l4.intel", "Sable pilots fly black airframes with red flame. Rook is aggressive and loves the merge.", "黑貂飞行员驾驶尾焰泛红的黑色战机。“车”作风凶猛，喜欢迎头交锋。", "세이블 조종사는 붉은 화염의 검은 기체를 탄다. 룩은 공격적이고 정면 교차를 즐긴다.");
  message("comms.c.rk.1", "Night patrol on the reef. Clear them and Sable will come to us.", "礁区有夜间巡逻。清掉他们，黑貂自己会找上门。", "암초 위 야간 초계. 정리하면 세이블이 직접 온다.");
  message("comms.c.rk.2", "Lantern flight. We've heard about you. Sable, engage.", "灯笼编队。久仰大名。黑貂，交战。", "랜턴 편대. 소문 들었다. 세이블, 교전.");
  message("comms.c.rk.3", "Black jets, red flames. That's them. Stay on my wing, {cs}.", "黑色战机，红色尾焰。就是他们。跟紧我，{cs}。", "검은 기체, 붉은 화염. 저놈들이다. 내 옆에 붙어, {cs}.");
  message("comms.c.rk.4", "They fly better than the briefing said. Rook, you're up.", "他们比简报里说的强。车，该你了。", "브리핑보다 잘 나는군. 룩, 네 차례다.");
  message("comms.c.rk.5", "Single bandit, very fast. That's Rook. He's yours.", "单个敌机，速度极快。那是“车”。交给你了。", "단일 적기, 매우 빠르다. 룩이다. 네 몫이다.");
  message("comms.c.rk.boss", "Rook here. I've wanted a real fight since this war began.", "这里是“车”。开战以来我一直想打一场真正的仗。", "룩이다. 전쟁이 시작된 뒤로 제대로 된 싸움을 원했지.");
  message("comms.c.rk.p2", "Not bad. Let's see you through the chaff.", "不错。看你能不能穿过箔条。", "나쁘지 않군. 채프 속에서도 보이나 보자.");
  message("comms.c.rk.p3", "Head to head, Lantern. One of us turns away.", "迎头对决，灯笼。总有一方会先转向。", "정면으로 붙자, 랜턴. 누군가는 먼저 피하겠지.");
  message("boss.rook", "ROOK", "车", "룩");
  message("boss.rook.p1", "Phase 1 — stands off and fires missiles at range.", "阶段1 — 保持距离，远程发射导弹。", "1단계 — 거리를 두고 원거리 미사일 공격.");
  message("boss.rook.p2", "Phase 2 — dumps chaff and fires faster.", "阶段2 — 抛撒箔条，加快射速。", "2단계 — 채프 살포, 사격 속도 증가.");
  message("boss.rook.p3", "Phase 3 — comes straight at you, guns hot.", "阶段3 — 机炮全开，正面冲来。", "3단계 — 기관포를 쏘며 정면 돌진.");
  message("op.kessel.name", "ACT II · GLASS DESERT", "第二幕 · 玻璃荒漠", "제2막 · 유리 사막");
  message("op.kessel.theater", "KESSEL FLATS", "凯塞尔平原", "케셀 평원");
  message("op.kessel.lore", "Losing Sarai didn't stop the Directorate. Their armour is now moving across the Kessel Flats toward the Accord border, and intercepted traffic keeps mentioning a weapon called LANCE: rail-launched shells that can hit an airfield from a hundred kilometres away.\n\nFind out what LANCE is and break it before it breaks the Accord.", "失去萨莱没能阻止理事会。他们的装甲部队正越过凯塞尔平原逼近协约边境，截获的通讯中反复提到一种名为“长枪”的武器：能从百公里外命中机场的轨道发射炮弹。\n\n查清“长枪”是什么，在它摧毁协约之前先摧毁它。", "사라이를 잃고도 총국은 멈추지 않았다. 그들의 기갑 부대가 케셀 평원을 건너 협약 국경으로 향하고, 감청된 교신에는 '랜스'라는 무기가 계속 언급된다. 100킬로미터 밖에서 비행장을 때리는 레일 발사 포탄이다.\n\n랜스의 정체를 밝히고, 그것이 협약을 부수기 전에 먼저 부숴라.");
  message("op.kessel.l1.name", "DEAD LETTER", "死信", "죽은 편지");
  message("op.kessel.l1.blurb", "A Directorate courier jet is flying the LANCE targeting files back across the border. Break through the border patrol and catch it before it gets home.", "一架理事会信使机正携带“长枪”目标数据飞回边境。突破边境巡逻，在它回家之前追上它。", "총국 전령기가 랜스 표적 파일을 싣고 국경 너머로 돌아가고 있다. 국경 초계를 뚫고 집에 닿기 전에 잡아라.");
  message("op.kessel.l1.obj", "Break the border patrol, chase down the courier, clear its escort.", "突破边境巡逻，追击信使，清除其护航。", "국경 초계를 돌파하고 전령기를 추격한 뒤 호위를 정리하라.");
  message("op.kessel.l1.intel", "The courier is fast and carries flares. Expect it to run, not fight.", "信使速度快，携带干扰弹。它会逃，不会战。", "전령기는 빠르고 플레어를 갖췄다. 싸우지 않고 도망칠 것이다.");
  message("comms.c.dl.1", "Border patrol between you and the courier's route. Punch through.", "边境巡逻挡在你和信使航线之间。打穿它。", "국경 초계가 전령기 경로 앞을 막고 있다. 뚫어라.");
  message("comms.c.dl.2", "Desert's flat as a table, {cs}. Nowhere to hide, for them either.", "沙漠平得像桌面，{cs}。无处可藏——他们也一样。", "사막이 탁자처럼 평평하다, {cs}. 숨을 곳이 없지. 저쪽도 마찬가지고.");
  message("comms.c.dl.3", "Courier's airborne and running hard for the border. You have seventy-five seconds.", "信使已起飞，全速冲向边境。你有75秒。", "전령기 이륙, 국경으로 전속 도주 중. 75초 남았다.");
  message("comms.c.dl.4", "Those files are LANCE. If they get through, our airfields are targets by morning.", "那些文件就是“长枪”。让它们过去，明早我们的机场就成了靶子。", "그 파일이 랜스다. 넘어가면 아침엔 우리 비행장이 표적이 된다.");
  message("comms.c.dl.5", "Courier, Sable 5 has you. Keep running, I'll handle the Accord dog.", "信使，黑貂5号掩护你。继续跑，协约的狗交给我。", "전령기, 세이블 5가 맡았다. 계속 달려, 협약 개는 내가 처리한다.");
  message("comms.c.dl.6", "Courier's down and the files with it. Now clean up its friends.", "信使连同文件一起坠毁了。现在收拾它的朋友们。", "전령기가 파일과 함께 떨어졌다. 이제 친구들을 정리하자.");
  message("comms.c.dl.7", "We lost the files. Command will want someone's head for this.", "文件丢了。指挥部会要有人为此掉脑袋。", "파일을 잃었다. 사령부가 누군가의 목을 원할 거다.");
  message("op.kessel.l2.name", "BLACK PIPE", "黑色管道", "검은 파이프");
  message("op.kessel.l2.blurb", "The courier's files point to a fuel depot that feeds the LANCE batteries. Slip through its radar net at night, then burn it.", "信使的文件指向一座为“长枪”炮群供油的燃料库。夜间穿过其雷达网，然后烧掉它。", "전령기 파일은 랜스 포대에 연료를 대는 저장소를 가리킨다. 밤에 레이더망을 빠져나가 불태워라.");
  message("op.kessel.l2.obj", "Reach the depot unseen, destroy it, clear the response.", "悄悄抵达燃料库，摧毁它，清除反击力量。", "들키지 않고 저장소에 도달해 파괴한 뒤 대응 병력을 정리하라.");
  message("op.kessel.l2.intel", "SAM rings and patrols around the approach. Firing blows your cover.", "接近路线周围有防空导弹圈和巡逻。开火会暴露行踪。", "접근로 주변에 SAM 반경과 초계. 사격하면 은신이 깨진다.");
  message("comms.c.bp.1", "Depot's past two SAM rings. Thread the gap and don't touch the trigger.", "燃料库在两道防空圈后面。从缝隙穿过去，别碰扳机。", "저장소는 SAM 반경 두 개 너머다. 틈새로 빠져나가고 방아쇠는 건드리지 마.");
  message("comms.c.bp.2", "Quiet as a library, {cs}. I'll be right behind you not breathing.", "像图书馆一样安静，{cs}。我就在你后面，大气都不出。", "도서관처럼 조용히, {cs}. 바로 뒤에서 숨도 안 쉬고 따라갈게.");
  message("comms.c.bp.3", "You're on the depot. Light it up. Clock's running before they reinforce.", "你到燃料库了。点着它。增援到来前计时开始。", "저장소 위다. 불을 붙여라. 증원 오기 전에 시간이 간다.");
  message("comms.c.bp.4", "Fire at the depot! Get every fighter in the air!", "燃料库起火了！所有战斗机升空！", "저장소에 화재! 전투기 전부 띄워!");
  message("comms.c.bp.5", "Depot's gone. Their response flight is angry. Thin it out and come home.", "燃料库没了。他们的反击编队很愤怒。削弱它们，然后回家。", "저장소는 끝났다. 대응 편대가 화났군. 솎아내고 귀환해.");
  message("op.kessel.l3.name", "GLASS STORM", "玻璃风暴", "유리 폭풍");
  message("op.kessel.l3.blurb", "A sandstorm is covering the canyon that leads to a LANCE launcher site. Fly the canyon under their radar, hit the launchers before they move, and get out.", "一场沙暴笼罩了通往“长枪”发射场的峡谷。在雷达之下穿越峡谷，趁发射车转移前打击它们，然后撤离。", "모래폭풍이 랜스 발사장으로 가는 협곡을 덮었다. 레이더 아래로 협곡을 지나 발사대가 이동하기 전에 치고 빠져라.");
  message("op.kessel.l3.obj", "Fly the canyon low, destroy the launchers, clear the pursuit.", "低空穿越峡谷，摧毁发射车，清除追兵。", "협곡을 저공으로 지나 발사대를 파괴하고 추격대를 정리하라.");
  message("op.kessel.l3.intel", "Storm cuts visibility and lock range. Their radar floor is 280 m.", "风暴降低能见度和锁定距离。他们的雷达下限为280米。", "폭풍으로 시정과 락온 거리가 줄었다. 레이더 하한선은 280m.");
  message("comms.c.gs.1", "Radar floor's 280 in this storm. Hug the canyon and keep your nose clean.", "风暴中雷达下限280米。贴着峡谷飞，别出差错。", "이 폭풍 속 레이더 하한선은 280. 협곡에 붙어서 깔끔하게 날아.");
  message("comms.c.gs.2", "Can't see a thing, {cs}. If you hit a wall, hit it gracefully.", "什么都看不见，{cs}。要撞墙的话，撞得优雅点。", "아무것도 안 보여, {cs}. 벽에 박을 거면 우아하게 박아.");
  message("comms.c.gs.3", "Launchers are packing up. They're moving the site. Faster, Lantern.", "发射车在收拢，他们要转移阵地。快点，灯笼。", "발사대가 철수 준비 중. 기지를 옮긴다. 서둘러, 랜턴.");
  message("comms.c.gs.4", "Launchers in sight. You have under two minutes before they're gone.", "发射车在视野内。不到两分钟它们就会消失。", "발사대 포착. 2분 안에 사라진다.");
  message("comms.c.gs.5", "Accord jets in the storm! How did they get through the canyon?", "风暴里有协约战机！他们怎么穿过峡谷的？", "폭풍 속에 협약기! 협곡을 어떻게 지나온 거야?");
  message("comms.c.gs.6", "Launchers are scrap. Let's lose their friends and get out of this sand.", "发射车成了废铁。甩掉它们的朋友，离开这片沙子。", "발사대는 고철이다. 친구들 떼어내고 이 모래에서 나가자.");
  message("op.kessel.l4.name", "LANCE FALL", "长枪坠落", "랜스 강하");
  message("op.kessel.l4.blurb", "LANCE has found Kessel Field, the Accord's forward airbase. Shells are already landing. Hold the field, then destroy the forward battery that is spotting for LANCE.", "“长枪”锁定了协约前沿空军基地凯塞尔机场，炮弹已在落下。守住机场，然后摧毁为“长枪”校射的前沿炮群。", "랜스가 협약 전진 기지인 케셀 비행장을 찾아냈다. 포탄이 이미 떨어지고 있다. 비행장을 지키고, 랜스의 탄착을 유도하는 전진 포대를 파괴하라.");
  message("op.kessel.l4.obj", "Defend Kessel Field under fire, destroy the forward battery, clear the sky.", "在炮火下保卫凯塞尔机场，摧毁前沿炮群，肃清空域。", "포화 속에서 케셀 비행장을 지키고 전진 포대를 파괴한 뒤 하늘을 정리하라.");
  message("op.kessel.l4.intel", "LANCE shells burst in the air where you will be. Change speed and heading constantly.", "“长枪”炮弹在你即将到达的位置空爆。不断改变速度和航向。", "랜스 포탄은 네가 갈 위치에서 공중 폭발한다. 속도와 방향을 계속 바꿔라.");
  message("comms.c.lf.1", "Kessel Field to any Accord aircraft. We're taking fire from something we can't see!", "凯塞尔机场呼叫所有协约飞机。我们遭到看不见的东西攻击！", "케셀 비행장에서 모든 협약기에. 보이지 않는 무언가에 공격받고 있다!");
  message("comms.c.lf.2", "That's LANCE. It's leading you now, not the field. Don't fly predictable.", "那是“长枪”。它现在瞄准的是你，不是机场。别飞得太规律。", "랜스다. 이제 비행장이 아니라 너를 노린다. 뻔하게 날지 마.");
  message("comms.c.lf.3", "Bomber trying to sneak in under the shells. I see it, you take it.", "有轰炸机想趁炮击溜进来。我看到了，你来收拾。", "포격 틈에 폭격기가 기어든다. 내가 봤어, 네가 잡아.");
  message("comms.c.lf.4", "We've traced the spotter battery. Kill it and LANCE goes blind on this front.", "我们追踪到了校射炮群。干掉它，“长枪”在这条战线上就瞎了。", "관측 포대를 추적했다. 그걸 죽이면 이 전선의 랜스는 눈이 먼다.");
  message("comms.c.lf.5", "It's firing faster the closer you get. Keep moving!", "你越靠近它打得越快。保持机动！", "가까이 갈수록 더 빨리 쏜다. 계속 움직여!");
  message("comms.c.lf.6", "Protect the battery! Without it we lose the airfield!", "保护炮群！没了它我们就失去机场！", "포대를 지켜! 저게 없으면 비행장을 잃는다!");
  message("comms.c.lf.7", "Sky's quiet. First time all week. Let's keep it that way.", "天空安静了。这周头一回。保持下去。", "하늘이 조용하다. 이번 주 처음이야. 계속 이렇게 두자.");
  message("op.kessel.l5.name", "MIRAGE", "海市蜃楼", "신기루");
  message("op.kessel.l5.blurb", "Sable 3, callsign Mirage, flies cover for the LANCE convoys and uses the desert storms as a weapon. A storm is rolling in tonight. So is Mirage.", "黑貂3号，呼号“海市蜃楼”，为“长枪”车队提供掩护，并把沙漠风暴当作武器。今晚风暴来袭，“海市蜃楼”也会来。", "세이블 3, 콜사인 신기루. 랜스 수송대를 엄호하며 사막 폭풍을 무기로 쓴다. 오늘 밤 폭풍이 온다. 신기루도.");
  message("op.kessel.l5.obj", "Break the convoy escort, then shoot down Mirage.", "击溃车队护航，然后击落“海市蜃楼”。", "수송대 호위를 깨고 신기루를 격추하라.");
  message("op.kessel.l5.intel", "Mirage copies your moves and hides in the storm. Watch the radar, not the window.", "“海市蜃楼”会模仿你的动作并藏在风暴里。看雷达，别看窗外。", "신기루는 네 기동을 따라 하고 폭풍 속에 숨는다. 창밖 말고 레이더를 봐라.");
  message("comms.c.mi.1", "Convoy escort on the scope. Storm will be on you in twenty seconds.", "雷达上有车队护航。20秒后风暴就到。", "스코프에 수송대 호위. 20초 뒤 폭풍이 덮친다.");
  message("comms.c.mi.2", "Rook was careless. I am not. Welcome to my storm, Lantern.", "“车”太大意了。我不会。欢迎来到我的风暴，灯笼。", "룩은 방심했다. 나는 아니다. 내 폭풍에 온 걸 환영한다, 랜턴.");
  message("comms.c.mi.3", "Here it comes. Visibility's gone. Fly your instruments.", "来了。能见度归零。靠仪表飞。", "온다. 시정 제로. 계기로 비행해.");
  message("comms.c.mi.4", "That's Mirage. Whatever you do, she'll copy it. So do something stupid, {cs}.", "那是“海市蜃楼”。你做什么她都会模仿。所以做点傻事吧，{cs}。", "신기루다. 뭘 하든 따라 할 거야. 그러니 멍청한 짓을 해, {cs}.");
  message("comms.c.mi.boss", "You can't shoot what you can't see, Lantern.", "看不见的东西你打不中，灯笼。", "보이지 않는 건 쏠 수 없지, 랜턴.");
  message("comms.c.mi.p2", "Left, right, left. I know where you're going before you do.", "左，右，左。你还没动我就知道你要去哪。", "왼쪽, 오른쪽, 왼쪽. 네가 가기도 전에 어디 갈지 알아.");
  message("comms.c.mi.p3", "Fine. No more games. From above, then.", "好吧，不玩了。那就从上面来。", "좋아. 장난은 끝. 그럼 위에서다.");
  message("boss.mirage", "MIRAGE", "海市蜃楼", "신기루");
  message("boss.mirage.p1", "Phase 1 — fights at range inside the storm.", "阶段1 — 在风暴中远距离作战。", "1단계 — 폭풍 속에서 원거리 교전.");
  message("boss.mirage.p2", "Phase 2 — mirrors your manoeuvres and fires faster.", "阶段2 — 模仿你的机动，加快射速。", "2단계 — 네 기동을 따라 하며 사격 속도 증가.");
  message("boss.mirage.p3", "Phase 3 — dives on you from above.", "阶段3 — 从上方俯冲攻击。", "3단계 — 위에서 급강하 공격.");
  message("op.harrow.name", "ACT III · WHITE FLAG", "第三幕 · 白旗", "제3막 · 백기");
  message("op.harrow.theater", "HARROW PASS", "哈罗山口", "해로 고개");
  message("op.harrow.lore", "With LANCE blinded and two Sable aces gone, the Directorate has asked for a ceasefire. The talks will happen at a summit high in Harrow Pass, and Accord Command has given Lantern the honour of flying the envoy in.\n\nPike doesn't like it. Neither does OVERLORD. Wars don't usually end this politely.", "“长枪”失明，两名黑貂王牌陨落，理事会请求停火。谈判将在哈罗山口高处的峰会会场举行，协约指挥部把护送特使的荣誉交给了灯笼中队。\n\n派克不喜欢这样，霸主也不喜欢。战争通常不会这么体面地结束。", "랜스가 눈멀고 세이블 에이스 둘이 사라지자 총국은 휴전을 요청했다. 회담은 해로 고개 높은 곳에서 열리고, 협약 사령부는 특사 호위의 영예를 랜턴에게 줬다.\n\n파이크는 마음에 들지 않는다. 오버로드도 마찬가지다. 전쟁은 보통 이렇게 점잖게 끝나지 않는다.");
  message("op.harrow.l1.name", "HIGH ROAD", "高路", "높은 길");
  message("op.harrow.l1.blurb", "The envoy's transport is flying up Harrow Pass to the summit. Not everyone in the Directorate wants peace. Keep the envoy alive.", "特使专机正沿哈罗山口飞向峰会会场。理事会里并非人人都想要和平。保住特使。", "특사 수송기가 해로 고개를 따라 회담장으로 올라간다. 총국의 모두가 평화를 원하는 건 아니다. 특사를 지켜라.");
  message("op.harrow.l1.obj", "Clear the pass, escort the envoy to the summit, sweep the stragglers.", "清理山口，护送特使至会场，扫清残敌。", "고개를 정리하고 특사를 회담장까지 호위한 뒤 잔존기를 소탕하라.");
  message("op.harrow.l1.intel", "Rogue Directorate units in the pass. One Sable pilot is not honouring the truce.", "山口里有理事会叛乱部队。一名黑貂飞行员不遵守停火。", "고개에 총국 이탈 부대. 세이블 조종사 한 명이 휴전을 무시하고 있다.");
  message("comms.c.hr.1", "Pass is supposed to be clear. It isn't. Clean it up before the envoy arrives.", "山口本该清空，但没有。特使到达前清理干净。", "고개는 비어 있어야 했다. 아니다. 특사 도착 전에 정리해.");
  message("comms.c.hr.2", "Lantern, Command. The whole Accord is watching this flight. Don't embarrass us.", "灯笼，这里是指挥部。整个协约都在看这次飞行。别给我们丢脸。", "랜턴, 사령부다. 협약 전체가 이 비행을 보고 있다. 망신시키지 마.");
  message("comms.c.hr.3", "Envoy 1 climbing into the pass. Nice to have company up here, Lantern.", "特使1号爬升进入山口。有人陪着真好，灯笼。", "특사 1호, 고개로 상승 중. 동행이 있어 다행이군, 랜턴.");
  message("comms.c.hr.4", "Peace talks with an escort of fighter jets. What could go wrong, {cs}?", "和谈还要战斗机护航。能出什么错呢，{cs}？", "전투기 호위를 받는 평화 회담이라. 뭐가 잘못되겠어, {cs}?");
  message("comms.c.hr.5", "There is no ceasefire for Sable. Envoy, you will not reach that summit.", "黑貂没有停火。特使，你到不了那个会场。", "세이블에게 휴전은 없다. 특사, 회담장엔 못 간다.");
  message("comms.c.hr.6", "They're going straight for us! Lantern, get them off!", "他们直冲我们来了！灯笼，把他们赶走！", "곧장 우리한테 온다! 랜턴, 떼어내!");
  message("comms.c.hr.7", "Envoy 1 is down safe at the summit. Thank you, Lantern. Truly.", "特使1号已在会场安全着陆。谢谢你，灯笼。真心的。", "특사 1호, 회담장 안전 착륙. 고맙다, 랜턴. 진심으로.");
  message("op.harrow.l2.name", "WHITE FLAG", "白旗", "백기");
  message("op.harrow.l2.blurb", "The talks are under way. Lantern and Hound flight are flying top cover over the summit. It should be the quietest patrol of the war.", "谈判正在进行。灯笼和猎犬编队在会场上空提供顶层掩护。这应该是整场战争中最安静的一次巡逻。", "회담이 진행 중이다. 랜턴과 하운드 편대가 회담장 상공을 엄호한다. 이번 전쟁에서 가장 조용한 초계여야 한다.");
  message("op.harrow.l2.obj", "Protect the summit site.", "保护峰会会场。", "회담장을 보호하라.");
  message("op.harrow.l2.intel", "Hound flight, four Accord fighters, shares the patrol.", "猎犬编队——四架协约战斗机——与你共同巡逻。", "하운드 편대 — 협약 전투기 4기 — 가 함께 초계한다.");
  message("comms.c.wf.1", "Talks are in session. Hold the patrol. Weapons tight unless fired upon.", "谈判开始。保持巡逻。除非遭到攻击，否则不得开火。", "회담 개시. 초계 유지. 공격받지 않으면 사격 금지.");
  message("comms.c.wf.2", "Directorate hardliners inbound. Nobody told them about the peace.", "理事会强硬派来袭。没人告诉他们和平的事。", "총국 강경파 접근. 평화 소식을 못 들었나 보군.");
  message("comms.c.wf.3", "Summit here. Talks are going well. Keep those people away from us!", "这里是会场。谈判进展顺利。别让那些人靠近！", "회담장이다. 회담은 순조롭다. 저놈들 접근시키지 마!");
  message("comms.c.wf.4", "Hound lead to Lantern. Nothing personal. The Marshal sends his regards.", "猎犬长机呼叫灯笼。不是针对你。元帅向你问好。", "하운드 리더가 랜턴에게. 개인적인 감정은 없다. 원수께서 안부를 전하신다.");
  message("comms.c.wf.5", "Hound's turned on us! {cs}, they're on your six! Break!", "猎犬倒戈了！{cs}，他们在你六点！快规避！", "하운드가 배신했다! {cs}, 6시에 붙었어! 회피!");
  message("comms.c.wf.6", "Lantern, OVERLORD. Command sold the ceasefire. I'm being ordered off station. Whatever happens, trust Pike. Going dark.", "灯笼，这里是霸主。指挥部出卖了停火。我被命令离开岗位。不管发生什么，相信派克。我要静默了。", "랜턴, 오버로드. 사령부가 휴전을 팔아넘겼다. 나는 철수 명령을 받았다. 무슨 일이 있어도 파이크를 믿어라. 통신 끊는다.");
  message("comms.c.wf.7", "Lantern flight, Command. You are relieved and ordered to land. Do not resist.", "灯笼编队，这里是指挥部。你们已被解职，命令降落。不得抵抗。", "랜턴 편대, 사령부다. 너희는 해임됐다. 착륙하라. 저항하지 마라.");
  message("comms.c.wf.8", "No AWACS, no Command, no friends. Just us now, {cs}. Let's stay alive.", "没有预警机，没有指挥部，没有朋友。现在只剩我们了，{cs}。活下去。", "조기경보기도, 사령부도, 친구도 없다. 이제 우리뿐이야, {cs}. 살아남자.");
  message("op.harrow.l3.name", "GHOST FREQUENCY", "幽灵频率", "유령 주파수");
  message("op.harrow.l3.blurb", "OVERLORD left a coded message before going dark: proof of Marshal Corwin's deal sits on a relay mast deep in the pass. With no support and both sides hunting you, fly in under the radar and take it.", "霸主在静默前留下一段密文：科尔文元帅交易的证据藏在山口深处的一座中继塔上。没有支援、两边都在追杀你，从雷达下飞进去拿到它。", "오버로드가 통신을 끊기 전 암호 메시지를 남겼다. 코윈 원수 거래의 증거가 고개 깊숙한 중계탑에 있다. 지원도 없고 양쪽 모두가 너를 쫓는다. 레이더 아래로 들어가 확보하라.");
  message("op.harrow.l3.obj", "Fly in low, destroy the relay to dump its records, clear the pursuit.", "低空突入，摧毁中继站导出其记录，清除追兵。", "저공으로 진입해 중계소를 파괴하고 기록을 확보한 뒤 추격대를 정리하라.");
  message("op.harrow.l3.intel", "No AWACS. No supply drops. Hound flight is hunting you.", "没有预警机。没有补给空投。猎犬编队正在追杀你。", "조기경보기 없음. 보급 투하 없음. 하운드 편대가 너를 사냥 중.");
  message("comms.c.gf.1", "OVERLORD's message says 300 metres. I'm trusting a dead man's math, {cs}.", "霸主的信息说是300米。我在相信一个死人的算术，{cs}。", "오버로드 메시지엔 300미터라고 돼 있어. 죽은 사람 계산을 믿는 거야, {cs}.");
  message("comms.c.gf.2", "All units, two Accord deserters in the pass. Shoot on sight.", "全体注意，山口内有两名协约逃兵。见到即开火。", "전 부대, 고개에 협약 탈영병 2명. 발견 즉시 사격.");
  message("comms.c.gf.3", "There's the mast. Knock it down and the records go out on every frequency.", "中继塔就在那。打掉它，记录就会在所有频率上广播出去。", "저기 탑이다. 쓰러뜨리면 기록이 모든 주파수로 퍼진다.");
  message("comms.c.gf.4", "Hound to Lantern. You should have landed when you were told.", "猎犬呼叫灯笼。你们早该听命降落的。", "하운드가 랜턴에게. 명령받았을 때 착륙했어야지.");
  message("comms.c.gf.5", "Lantern, OVERLORD on a backup set. I'm alive. The whole Accord just heard what Corwin did.", "灯笼，霸主在备用电台上。我还活着。整个协约刚刚听到了科尔文的所作所为。", "랜턴, 오버로드다. 예비 장비로 송신 중. 살아 있다. 협약 전체가 방금 코윈이 한 짓을 들었다.");
  message("op.harrow.l4.name", "COLD HANDS", "冰冷之手", "차가운 손");
  message("op.harrow.l4.blurb", "Marshal Corwin is fleeing to the Directorate in a private jet, taking the Accord's defence plans with him. Hound flight is escorting him. Catch him before the border.", "科尔文元帅正乘私人飞机逃往理事会，带走了协约的防御计划。猎犬编队为他护航。在边境前截住他。", "코윈 원수가 협약의 방어 계획을 들고 개인 제트기로 총국으로 도주 중이다. 하운드 편대가 호위한다. 국경 전에 잡아라.");
  message("op.harrow.l4.obj", "Clear the pass, catch Corwin's jet, survive Hound flight.", "清理山口，截住科尔文的飞机，挺过猎犬编队。", "고개를 정리하고 코윈의 기체를 잡은 뒤 하운드 편대에게서 살아남아라.");
  message("op.harrow.l4.intel", "No AWACS. The courier jet is fast and Hound pilots know your tactics.", "没有预警机。信使机速度快，猎犬飞行员熟悉你的战术。", "조기경보기 없음. 전령기는 빠르고, 하운드 조종사들은 네 전술을 안다.");
  message("comms.c.ch.1", "No eyes in the sky. We find him the old way, {cs}. Clear the pass first.", "天上没有眼睛。我们用老办法找他，{cs}。先清理山口。", "하늘에 눈이 없어. 옛날 방식으로 찾는다, {cs}. 먼저 고개부터.");
  message("comms.c.ch.2", "Business jet, low and fast, heading north. That's him. Seventy-five seconds to the border.", "一架公务机，低空高速向北。就是他。离边境75秒。", "비즈니스 제트기, 저공 고속, 북쪽으로. 저놈이다. 국경까지 75초.");
  message("comms.c.ch.3", "This is Marshal Corwin. Lantern flight, stand down. That is a direct order.", "我是科尔文元帅。灯笼编队，撤退。这是直接命令。", "코윈 원수다. 랜턴 편대, 물러나라. 직접 명령이다.");
  message("comms.c.ch.4", "Hound flight, cover the Marshal. Lantern doesn't get past us.", "猎犬编队，掩护元帅。不能让灯笼过去。", "하운드 편대, 원수를 엄호하라. 랜턴은 못 지나간다.");
  message("comms.c.ch.5", "Corwin's done. Now let's finish what he started up here.", "科尔文完了。现在把他在这里挑起的事了结。", "코윈은 끝났다. 이제 그가 여기서 벌인 일을 마무리하자.");
  message("op.harrow.l5.name", "HALBERD", "长戟", "할버드");
  message("op.harrow.l5.blurb", "With the deal exposed, the Directorate sends Sable 2, Halberd, to close Harrow Pass for good. You are still on your own.", "交易败露后，理事会派出黑貂2号“长戟”彻底封锁哈罗山口。你依然孤立无援。", "거래가 드러나자 총국은 세이블 2, 할버드를 보내 해로 고개를 완전히 봉쇄하려 한다. 너는 여전히 혼자다.");
  message("op.harrow.l5.obj", "Break the blockade, then shoot down Halberd.", "突破封锁，然后击落“长戟”。", "봉쇄를 뚫고 할버드를 격추하라.");
  message("op.harrow.l5.intel", "Halberd is a missile carrier: heavy salvos at range, chaff up close. No AWACS.", "“长戟”是导弹载机：远距离齐射，近距离抛撒箔条。没有预警机。", "할버드는 미사일 운반기다. 원거리 일제 사격, 근거리 채프. 조기경보기 없음.");
  message("comms.c.hb.1", "Blockade at the top of the pass. Fuel's tight, so make it count.", "山口顶端有封锁线。燃料紧张，打准点。", "고개 정상에 봉쇄선. 연료가 빠듯하니 확실하게.");
  message("comms.c.hb.2", "Rook and Mirage were my friends, Lantern. I am going to take my time with you.", "“车”和“海市蜃楼”是我的朋友，灯笼。我会慢慢收拾你。", "룩과 신기루는 내 친구였다, 랜턴. 너는 천천히 처리해주지.");
  message("comms.c.hb.3", "Halberd's a missile truck. Get inside his range and stay there, {cs}.", "“长戟”就是导弹卡车。钻进他的射程内并待在那里，{cs}。", "할버드는 미사일 트럭이야. 사거리 안쪽으로 파고들어 머물러, {cs}.");
  message("comms.c.hb.boss", "Halberd engaging. There is no one coming to help you.", "长戟交战。没人会来救你。", "할버드, 교전. 너를 도우러 올 사람은 없다.");
  message("comms.c.hb.p2", "The mountain weather is on my side, Lantern.", "山里的天气站在我这边，灯笼。", "산의 날씨는 내 편이다, 랜턴.");
  message("comms.c.hb.p3", "Enough. Face me.", "够了。正面来。", "됐다. 정면으로 붙어라.");
  message("boss.halberd", "HALBERD", "长戟", "할버드");
  message("boss.halberd.p1", "Phase 1 — heavy missile salvos from range.", "阶段1 — 远距离重型导弹齐射。", "1단계 — 원거리 대량 미사일 일제 사격.");
  message("boss.halberd.p2", "Phase 2 — calls in a storm and dumps chaff.", "阶段2 — 引来风暴并抛撒箔条。", "2단계 — 폭풍을 부르고 채프 살포.");
  message("boss.halberd.p3", "Phase 3 — charges head-on.", "阶段3 — 正面冲锋。", "3단계 — 정면 돌격.");
  message("op.northreach.name", "ACT IV · LAST LIGHT", "第四幕 · 最后的光", "제4막 · 마지막 빛");
  message("op.northreach.theater", "NORTHREACH", "北境", "노스리치");
  message("op.northreach.lore", "The main LANCE array sits on the Northreach ice sheet, and it is aimed at the Accord's capital. The Accord is in chaos after Corwin's betrayal, and no help is coming yet.\n\nLantern is two jets, a stolen tanker and whatever fuel you can find. It will have to be enough.", "“长枪”主阵列位于北境冰原，瞄准着协约首都。科尔文背叛后协约陷入混乱，援军尚未到来。\n\n灯笼只剩两架战机、一架偷来的加油机和你能找到的所有燃料。必须够用。", "랜스 주 어레이가 노스리치 빙원에 있고, 협약 수도를 겨누고 있다. 코윈의 배신 이후 협약은 혼란에 빠졌고 지원은 아직 오지 않는다.\n\n랜턴은 전투기 두 대, 훔친 급유기 한 대, 그리고 찾을 수 있는 연료가 전부다. 그걸로 충분해야 한다.");
  message("op.northreach.l1.name", "THIN ICE", "薄冰", "얇은 얼음");
  message("op.northreach.l1.blurb", "A sympathetic crew has stolen Tanker 7 from a Directorate base. Meet it low over the ice, then bring it home through the patrols.", "一支同情我们的机组从理事会基地偷出了加油机7号。在冰面上空低空会合，然后护送它穿过巡逻线回家。", "우호적인 승무원들이 총국 기지에서 급유기 7호를 훔쳐냈다. 얼음 위 저공에서 만나 초계망을 뚫고 데려와라.");
  message("op.northreach.l1.obj", "Reach the tanker low, escort it home, clear the pursuit.", "低空抵达加油机，护送其返航，清除追兵。", "저공으로 급유기에 도달해 귀환을 호위하고 추격대를 정리하라.");
  message("op.northreach.l1.intel", "No AWACS. Patrol interceptors will go straight for the tanker.", "没有预警机。巡逻拦截机会直扑加油机。", "조기경보기 없음. 초계 요격기는 곧장 급유기를 노린다.");
  message("comms.c.ti.0", "Rendezvous is past their radar line. Stay low over the ice, {cs}.", "会合点在他们的雷达线后面。贴着冰面低飞，{cs}。", "합류 지점은 레이더선 너머다. 얼음 위로 낮게, {cs}.");
  message("comms.c.ti.1", "There she is. Tanker 7, you have two very thirsty friends.", "她在那。加油机7号，你有两个非常口渴的朋友。", "저기 있다. 급유기 7호, 목마른 친구 둘이 왔어.");
  message("comms.c.ti.2", "Tanker 7 here. We took the plane and left the paperwork. Get us home.", "这里是加油机7号。我们开走了飞机，留下了文书。带我们回家。", "급유기 7호다. 비행기는 가져오고 서류는 두고 왔지. 집에 데려다줘.");
  message("comms.c.ti.3", "Whiteout ahead. We're flying blind. Don't lose us!", "前方白茫一片。我们在盲飞。别跟丢我们！", "앞에 화이트아웃. 장님 비행이다. 놓치지 마!");
  message("comms.c.ti.4", "Stolen tanker in sector four. Whoever brings it down gets a medal.", "四区有被盗加油机。谁击落它谁拿勋章。", "4구역에 도난 급유기. 격추하는 놈에게 훈장이다.");
  message("comms.c.ti.5", "Home free! Lantern, your tanks will be full for the rest of this war.", "安全了！灯笼，这场战争剩下的日子你们的油箱都是满的。", "무사히 왔다! 랜턴, 남은 전쟁 동안 연료는 가득이다.");
  message("comms.c.ti.6", "Pursuit's still on us. Let's make sure they don't follow her home.", "追兵还咬着我们。确保他们跟不到她回家。", "추격대가 아직 붙어 있어. 그녀를 따라오지 못하게 하자.");
  message("op.northreach.l2.name", "NORTHERN LIGHTS", "北极光", "북극광");
  message("op.northreach.l2.blurb", "Directorate bombers are flying fresh shells to the LANCE array under the aurora. Every bomber that lands is another salvo at the capital. Stop them.", "理事会轰炸机正借着极光为“长枪”阵列运送新炮弹。每有一架着陆，首都就多一轮齐射。拦住它们。", "총국 폭격기들이 오로라 아래로 랜스 어레이에 새 포탄을 나르고 있다. 착륙하는 폭격기마다 수도에 일제 사격 한 번이다. 막아라.");
  message("op.northreach.l2.obj", "Intercept both bomber waves, then clear their escort.", "拦截两波轰炸机，然后清除其护航。", "폭격기 두 파를 요격하고 호위를 정리하라.");
  message("op.northreach.l2.intel", "Two waves of reload bombers. A storm is forecast. Sable remnants are flying escort.", "两波装填轰炸机。预报有风暴。黑貂残部担任护航。", "재장전 폭격기 두 파. 폭풍 예보. 세이블 잔당이 호위 중.");
  message("comms.c.nl.1", "First reload flight, three heavies. Pretty sky to die in. Let's not.", "第一批装填编队，三架重型机。好漂亮的天空，适合死在这里。我们别死。", "첫 재장전 편대, 대형기 3기. 죽기 좋은 예쁜 하늘이군. 죽지 말자.");
  message("comms.c.nl.2", "Reload flight to array. Shells aboard. Thirty minutes to the next salvo.", "装填编队呼叫阵列。炮弹已装载。30分钟后下一轮齐射。", "재장전 편대가 어레이에. 포탄 적재 완료. 다음 일제 사격까지 30분.");
  message("comms.c.nl.3", "Second wave, and the weather's turning. Watch your lock range.", "第二波来了，天气在变。注意锁定距离。", "두 번째 파, 날씨가 바뀐다. 락온 거리 조심해.");
  message("comms.c.nl.4", "Sable 7 and 8, covering the reload. Lantern is ours.", "黑貂7号和8号，掩护装填。灯笼归我们了。", "세이블 7, 8, 재장전 엄호. 랜턴은 우리 몫이다.");
  message("comms.c.nl.5", "That's every reload. LANCE is down to what's already in the breech.", "所有装填都拦下了。“长枪”只剩膛里那一发。", "재장전은 전부 막았다. 랜스엔 약실에 든 것만 남았어.");
  message("op.northreach.l3.name", "LANCE HEART", "长枪之心", "랜스의 심장");
  message("op.northreach.l3.blurb", "The array is ready to fire on the capital. Slip through its defences in the fog, then destroy it, even with every gun it has pointed at you.", "阵列已准备向首都开火。借着雾气潜入其防线，然后摧毁它——哪怕它所有的炮口都对准你。", "어레이가 수도를 향해 발사 준비를 마쳤다. 안개 속에 방어망을 빠져나간 뒤, 모든 포가 너를 겨누더라도 파괴하라.");
  message("op.northreach.l3.obj", "Infiltrate the array, destroy it under fire, clear the defenders.", "潜入阵列，在炮火下摧毁它，清除守军。", "어레이에 침투해 포화 속에서 파괴하고 방어 병력을 정리하라.");
  message("op.northreach.l3.intel", "Once you go loud, LANCE turns its airburst shells on you. No AWACS.", "一旦暴露，“长枪”就会把空爆弹对准你。没有预警机。", "들키는 순간 랜스가 공중폭발탄을 너에게 돌린다. 조기경보기 없음.");
  message("comms.c.lh.1", "Fog's thick enough to hide a carrier. Thread the rings and don't fire, {cs}.", "雾浓得能藏下一艘航母。穿过警戒圈，别开火，{cs}。", "항모도 숨길 만큼 짙은 안개다. 반경 사이로 빠져나가고 쏘지 마, {cs}.");
  message("comms.c.lh.2", "There's the heart of it. Everything we've lost was for this. Burn it.", "那就是它的心脏。我们失去的一切都是为了这一刻。烧了它。", "저게 심장이다. 우리가 잃은 모든 게 이 순간을 위해서였어. 불태워.");
  message("comms.c.lh.3", "Array to all batteries: depress your barrels. Fire on the intruder.", "阵列呼叫所有炮群：压低炮管，向入侵者开火。", "어레이가 전 포대에: 포신을 내려라. 침입자에게 사격.");
  message("comms.c.lh.4", "Fighters off the ice strip! I'll hold them. Keep hitting it!", "冰面跑道有战斗机起飞！我来拖住。继续打！", "얼음 활주로에서 전투기 이륙! 내가 막을게. 계속 때려!");
  message("comms.c.lh.5", "LANCE is gone. The capital's safe. Now let's get the rest of them off us.", "“长枪”没了。首都安全了。现在把剩下的甩掉。", "랜스는 끝났다. 수도는 안전해. 이제 나머지를 떼어내자.");
  message("op.northreach.l4.name", "LAST LIGHT", "最后的光", "마지막 빛");
  message("op.northreach.l4.blurb", "Sable leader Vesper has gathered what's left of her squadron for one last flight over the polar night. This time OVERLORD is back on station, and the Accord is behind you.", "黑貂长机“晚星”集结了中队残部，要在极夜上空进行最后一次飞行。这一次霸主重返岗位，整个协约站在你身后。", "세이블 리더 베스퍼가 남은 중대를 모아 극야 위로 마지막 비행에 나섰다. 이번엔 오버로드가 복귀했고, 협약이 네 뒤에 있다.");
  message("op.northreach.l4.obj", "Break Sable's last flight, then shoot down Vesper.", "击溃黑貂最后的编队，然后击落“晚星”。", "세이블의 마지막 편대를 깨고 베스퍼를 격추하라.");
  message("op.northreach.l4.intel", "Vesper is the best pilot in this war. She mirrors, dumps chaff and never stops. Full support is back.", "“晚星”是这场战争中最好的飞行员。她会模仿、抛撒箔条，永不停歇。全面支援已恢复。", "베스퍼는 이 전쟁 최고의 조종사다. 따라 하고, 채프를 뿌리고, 절대 멈추지 않는다. 전면 지원 복귀.");
  message("comms.c.vs.1", "Lantern, OVERLORD, back on station with the whole Accord behind me. Good to see you, {cs}.", "灯笼，这里是霸主，重返岗位，整个协约都在我身后。很高兴见到你，{cs}。", "랜턴, 오버로드다. 협약 전체를 등에 업고 복귀했다. 반갑다, {cs}.");
  message("comms.c.vs.2", "Took you long enough, OVERLORD. Let's finish this, {cs}.", "你可来得真慢，霸主。了结这一切吧，{cs}。", "꽤 오래 걸렸네, 오버로드. 끝내자, {cs}.");
  message("comms.c.vs.3", "Sable flight, last sortie. Make them remember us.", "黑貂编队，最后一次出击。让他们记住我们。", "세이블 편대, 마지막 출격. 우리를 기억하게 만들어라.");
  message("comms.c.vs.4", "Vesper is airborne. This is it, Lantern. End the war.", "“晚星”已起飞。就是现在，灯笼。结束这场战争。", "베스퍼 이륙. 이거다, 랜턴. 전쟁을 끝내라.");
  message("comms.c.vs.boss", "Lantern. You took my squadron one by one. Now it is just you and me.", "灯笼。你一个接一个夺走了我的中队。现在只剩你和我了。", "랜턴. 너는 내 중대를 하나씩 앗아갔다. 이제 너와 나뿐이다.");
  message("comms.c.vs.p2", "I taught Mirage that trick. Did you think I wouldn't use it?", "那招是我教给“海市蜃楼”的。你以为我不会用？", "그 기술은 내가 신기루에게 가르친 거다. 내가 안 쓸 줄 알았나?");
  message("comms.c.vs.p3", "Then let it end the way it started. Head to head.", "那就以开始的方式结束吧。迎头对决。", "그럼 시작했던 방식으로 끝내자. 정면으로.");
  message("boss.vesper", "VESPER", "晚星", "베스퍼");
  message("boss.vesper.p1", "Phase 1 — missile salvos in the storm.", "阶段1 — 风暴中的导弹齐射。", "1단계 — 폭풍 속 미사일 일제 사격.");
  message("boss.vesper.p2", "Phase 2 — mirrors you and hides behind chaff in the fog.", "阶段2 — 在雾中模仿你并藏在箔条后。", "2단계 — 안개 속에서 너를 따라 하며 채프 뒤에 숨는다.");
  message("boss.vesper.p3", "Phase 3 — the final head-on duel.", "阶段3 — 最终的迎头对决。", "3단계 — 최후의 정면 결투.");
  message("banner.lightningScramble", "⚡ LIGHTNING — SEEKERS SCRAMBLED", "⚡ 雷击 — 导引头受扰", "⚡ 낙뢰 — 탐색기 교란");
  message("weather.sandstorm", "SANDSTORM", "沙暴", "모래폭풍");
  message("weather.blizzard", "BLIZZARD", "暴风雪", "눈보라");
  message("weather.inDeck", "IN THE DECK", "云层内", "운층 안");
  message("weather.aboveDeck", "ABOVE THE DECK", "云层之上", "운층 위");
  message("stars.cond.silent", "REACH THE DEPOT UNDETECTED", "潜入仓库时不被发现", "발각되지 않고 보급고에 도착");
  message("range.name", "TRAINING RANGE", "训练靶场", "훈련 사격장");
  message("range.desc", "60 seconds · 12 passes. Hit moving drones for 100 points each. Clear all three for a 100-point bonus. Ammo refills every pass.", "60 秒，共 12 轮。每击落一架移动靶机得 100 分，每轮全歼三架额外得 100 分。每轮自动补充弹药。", "60초 동안 12라운드 진행. 이동 표적 한 대당 100점, 세 대 모두 격추 시 100점 추가. 매 라운드 탄약이 보충됩니다.");
  message("range.pass", "PASS", "轮次", "라운드");
  message("range.targets", "TARGETS", "靶机", "표적");
  message("range.sweeps", "PERFECT PASSES", "完美轮次", "완벽한 라운드");
  message("range.stage1", "PURSUIT", "追击", "추격");
  message("range.stage2", "CROSSING", "交叉飞行", "교차 비행");
  message("range.stage3", "EVASION", "规避机动", "회피 기동");
  message("range.record", "NEW RANGE RECORD", "靶场新纪录", "사격장 신기록");
  message("range.complete", "RANGE COMPLETE", "训练完成", "훈련 완료");
  message("range.bonus", "SWEEP +100", "全歼 +100", "전원 격추 +100");
  message("range.accuracy", "GUN ACCURACY", "机炮命中率", "기관포 명중률");
}
