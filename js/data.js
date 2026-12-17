// 纯猫图鉴与相册 MVP 原型数据层（30种精选猫咪品种 + 初始真实猫卡 + 成长相册记录）

window.CAT_DATA = {
  currentUser: {
    id: 'u_me',
    nickname: '椰子冻',
    avatarText: '椰',
    mowoId: 'CAT-88021',
    city: '杭州',
    quotaMb: 500
  },

  familyMembers: [
    { id: 'u_me', nickname: '椰子冻（我）', role: '主理人', avatarText: '椰', color: '#1F5A45' },
    { id: 'u_partner', nickname: '小周', role: '家庭共创', avatarText: '周', color: '#E58238' }
  ],

  // 30 种纯猫品种百科数据库
  breeds: [
    // 一、中华田园猫（8种）
    {
      id: 'orange',
      name: '中华田园橘猫',
      en: 'Chinese Orange Tabby',
      category: '中华田园',
      coatColor: '#F0A45A',
      accentColor: '#FFF3E6',
      tagline: '十个橘猫九个胖，还有一个压倒炕',
      markers: '橘色虎斑或纯橘被毛，常带白色袜子或围脖，额头常见“M”字纹',
      temperament: '性格随和、贪吃亲人、适应力极强，是治愈力满分的家庭伴侣',
      traits: { friendly: 5, shedding: 3, clingy: 4, active: 3, beginner: 5 }
    },
    {
      id: 'lihua',
      name: '中华田园狸花猫',
      en: 'Dragon Li',
      category: '中华田园',
      coatColor: '#7D7463',
      accentColor: '#F3F1EC',
      tagline: '被国际认证的中国本土猎手，帅气又忠诚',
      markers: '深棕色或黑灰色对称鱼骨纹/斑点纹，眼线清晰，体格健壮矫健',
      temperament: '聪明机警、身体素质极佳，认主后非常深情稳重',
      traits: { friendly: 4, shedding: 3, clingy: 3, active: 5, beginner: 5 }
    },
    {
      id: 'calico',
      name: '三花猫',
      en: 'Calico Cat',
      category: '中华田园',
      coatColor: '#D9854B',
      accentColor: '#FDF2EA',
      tagline: '自带锦鲤好运的限定配色，99%都是小公主',
      markers: '白底叠加橘色与黑色大块色斑，每只花纹都是世界唯一',
      temperament: '聪明有主见，偶尔傲娇，熟络后会主动蹭腿撒娇',
      traits: { friendly: 4, shedding: 3, clingy: 3, active: 4, beginner: 5 }
    },
    {
      id: 'tuxedo',
      name: '奶牛猫',
      en: 'Tuxedo / Bicolor Cat',
      category: '中华田园',
      coatColor: '#3A3D42',
      accentColor: '#EFF1F3',
      tagline: '猫界哈士奇，自带礼服与无限搞笑天赋',
      markers: '黑白双色分布，常呈现燕尾服、齐刘海、白手套或黑下巴',
      temperament: '好奇心爆棚、精力充沛、戏精附体，家里绝不会无聊',
      traits: { friendly: 4, shedding: 3, clingy: 4, active: 5, beginner: 4 }
    },
    {
      id: 'black',
      name: '玄猫（中华黑猫）',
      en: 'Chinese Black Cat',
      category: '中华田园',
      coatColor: '#252629',
      accentColor: '#ECEEEF',
      tagline: '暗夜里的鎏金眸小精灵，越看越高级',
      markers: '通体乌黑发亮，搭配琥珀金或翠绿色大眼，俗称“煤球”',
      temperament: '看似高冷实则超级粘人，极其聪明且情感细腻',
      traits: { friendly: 5, shedding: 3, clingy: 5, active: 4, beginner: 5 }
    },
    {
      id: 'lion',
      name: '山东狮子猫',
      en: 'Shandong Lion Cat',
      category: '中华田园',
      coatColor: '#E8E4DC',
      accentColor: '#F7F5F0',
      tagline: '国产长毛仙女猫，常见绝美鸳鸯眼',
      markers: '颈部拥有蓬松围脖长毛，多为纯白或黑白花，常有一蓝一黄鸳鸯眼',
      temperament: '温顺优雅、爱干净、抗病力强，颜值不输任何外来长毛猫',
      traits: { friendly: 4, shedding: 4, clingy: 4, active: 3, beginner: 4 }
    },
    {
      id: 'tortie',
      name: '玳瑁猫',
      en: 'Tortoiseshell Cat',
      category: '中华田园',
      coatColor: '#6D4F3B',
      accentColor: '#F4EFEA',
      tagline: '低调奢华的泼墨艺术品，脾气温柔又护主',
      markers: '黑、橘、棕三色细密交织混合，几乎没有大块纯白区域',
      temperament: '情感丰富、极度亲人，很多救助人公认的“最懂事猫咪”',
      traits: { friendly: 5, shedding: 3, clingy: 5, active: 3, beginner: 5 }
    },
    {
      id: 'white',
      name: '中华白猫',
      en: 'Chinese White Cat',
      category: '中华田园',
      coatColor: '#D6D8DC',
      accentColor: '#F5F6F8',
      tagline: '干干净净的小雪团，温柔治愈',
      markers: '通体雪白短毛，粉色鼻头和肉垫，眼神清澈透亮',
      temperament: '文静爱干净、喜静不吵闹，适合喜欢安静陪伴的铲屎官',
      traits: { friendly: 4, shedding: 3, clingy: 4, active: 3, beginner: 4 }
    },

    // 二、热门短毛猫（10种）
    {
      id: 'british_silver',
      name: '英短银渐层',
      en: 'British Shorthair Silver Shaded',
      category: '热门短毛',
      coatColor: '#A9B2BC',
      accentColor: '#F0F3F6',
      tagline: '大圆脸配祖母绿眼线，优雅又软萌',
      markers: '底毛纯白、毛尖带银黑渐变，自带黑色眼线与砖红鼻头',
      temperament: '温柔安静、不拆家、脾气极好，新手入门高人气之选',
      traits: { friendly: 5, shedding: 4, clingy: 4, active: 2, beginner: 5 }
    },
    {
      id: 'british_blue',
      name: '英短蓝猫',
      en: 'British Shorthair Blue',
      category: '热门短毛',
      coatColor: '#768394',
      accentColor: '#EEF1F5',
      tagline: '发腮界的颜值担当，稳重厚实的蓝胖子',
      markers: '均匀蓝灰色短毛如绒毯般厚实，铜金色圆眼，四肢粗短有力',
      temperament: '淡定佛系、独立又温顺，不粘人到烦也不疏远',
      traits: { friendly: 4, shedding: 4, clingy: 3, active: 2, beginner: 5 }
    },
    {
      id: 'british_gold',
      name: '英短金渐层',
      en: 'British Shorthair Golden Shaded',
      category: '热门短毛',
      coatColor: '#D5A052',
      accentColor: '#FBF3E4',
      tagline: '自带贵气的移动小元宝，越胖越可爱',
      markers: '暖金色底层毛搭配深色毛尖渐变，圆脸甜美、绿眼炯炯有神',
      temperament: '性格温顺甜美，声音软糯，极受家庭养宠欢迎',
      traits: { friendly: 5, shedding: 4, clingy: 4, active: 2, beginner: 5 }
    },
    {
      id: 'british_bicolor',
      name: '英短蓝白',
      en: 'British Shorthair Blue Bicolor',
      category: '热门短毛',
      coatColor: '#8894A5',
      accentColor: '#F0F2F6',
      tagline: '正八开脸的乖巧宝宝，圆润又讨喜',
      markers: '蓝灰与纯白对称分布，经典“正八字”面具配白肚白爪',
      temperament: '憨厚温顺、胃口极佳、脾气好到随便揉肚子',
      traits: { friendly: 5, shedding: 4, clingy: 4, active: 2, beginner: 5 }
    },
    {
      id: 'american_shorthair',
      name: '美短标斑',
      en: 'American Shorthair Classic Tabby',
      category: '热门短毛',
      coatColor: '#8A8D91',
      accentColor: '#F1F2F4',
      tagline: '银黑蝴蝶纹运动健将，皮实又好养',
      markers: '银底黑色清晰对称蝴蝶状漩涡斑纹，额头有 M 纹，体格匀称',
      temperament: '活泼开朗、体格强健、与小孩和其他宠物都能融洽相处',
      traits: { friendly: 5, shedding: 3, clingy: 4, active: 4, beginner: 5 }
    },
    {
      id: 'american_cheese',
      name: '美短起司',
      en: 'American Shorthair Silver Bicolor',
      category: '热门短毛',
      coatColor: '#9DA2A8',
      accentColor: '#F2F4F6',
      tagline: '《甜甜私房猫》原型，软萌甜心小起',
      markers: '美短标斑与白猫的加白变体，大面积纯白胸腹配银黑斑纹',
      temperament: '甜美粘人、爱互动、拍照极其上镜',
      traits: { friendly: 5, shedding: 3, clingy: 5, active: 4, beginner: 5 }
    },
    {
      id: 'siamese',
      name: '暹罗猫',
      en: 'Siamese Cat',
      category: '热门短毛',
      coatColor: '#9E856B',
      accentColor: '#F6F0E9',
      tagline: '猫中小狗，冬天越冷糊得越黑的挖煤工',
      markers: '重点色脸部、耳朵、四肢与尾巴，杏仁蓝眼，修长优雅体型',
      temperament: '极其粘人、爱说话、智商超高，可以像小狗一样衔物遛弯',
      traits: { friendly: 5, shedding: 2, clingy: 5, active: 5, beginner: 4 }
    },
    {
      id: 'garfield',
      name: '加菲猫（异国短毛）',
      en: 'Exotic Shorthair',
      category: '热门短毛',
      coatColor: '#DA9658',
      accentColor: '#FCF2E8',
      tagline: '自带委屈大扁脸，安静慵懒的绒毛抱枕',
      markers: '短鼻扁脸、圆大低垂眼睛、浓密短绒毛，像短毛版波斯猫',
      temperament: '超级安静温顺，不爱剧烈运动，需要注意日常泪痕护理',
      traits: { friendly: 5, shedding: 4, clingy: 4, active: 1, beginner: 3 }
    },
    {
      id: 'russian_blue',
      name: '俄罗斯蓝猫',
      en: 'Russian Blue',
      category: '热门短毛',
      coatColor: '#69788B',
      accentColor: '#EDF1F6',
      tagline: '天生自带微笑唇的银蓝贵族',
      markers: '修长苗条、银蓝色泛光泽双层短毛，鲜明翡翠绿眸与上扬嘴角',
      temperament: '优雅文静、对陌生人略害羞，对主人极其忠诚深情',
      traits: { friendly: 4, shedding: 2, clingy: 4, active: 3, beginner: 4 }
    },
    {
      id: 'abyssinian',
      name: '阿比西尼亚猫',
      en: 'Abyssinian',
      category: '热门短毛',
      coatColor: '#B57343',
      accentColor: '#F9EFE6',
      tagline: '像迷你小美洲狮的优雅精灵',
      markers: '单根毛发自带渐变色环，大耳朵、修长肌肉感体型，极具野性美',
      temperament: '极度聪明好奇、喜欢登高陪伴主人，几乎没有攻击性',
      traits: { friendly: 5, shedding: 2, clingy: 4, active: 5, beginner: 4 }
    },

    // 三、长毛仙女猫（6种）
    {
      id: 'ragdoll',
      name: '布偶猫',
      en: 'Ragdoll',
      category: '长毛仙女',
      coatColor: '#8EA7BE',
      accentColor: '#EDF4FA',
      tagline: '深邃蓝眼的仙女猫，一抱就软成布偶',
      markers: '丝滑中长毛、绝美蓝眼睛，常见海豹双色/蓝双色对称开脸',
      temperament: '脾气极其温柔、极度粘人、几乎不伸爪子，需要定期梳毛和肠胃呵护',
      traits: { friendly: 5, shedding: 5, clingy: 5, active: 2, beginner: 4 }
    },
    {
      id: 'maine_coon',
      name: '缅因猫',
      en: 'Maine Coon',
      category: '长毛仙女',
      coatColor: '#7A6756',
      accentColor: '#F3EFEA',
      tagline: '体型霸气的“温柔巨人”，自带猞猁耳簇',
      markers: '超大型骨骼、耳尖簇毛、华丽大围脖与蓬松扫帚尾',
      temperament: '外表霸道总裁、内心撒娇宝宝，声音像小鸟啁啾一样温柔',
      traits: { friendly: 5, shedding: 5, clingy: 4, active: 4, beginner: 3 }
    },
    {
      id: 'norwegian',
      name: '挪威森林猫',
      en: 'Norwegian Forest Cat',
      category: '长毛仙女',
      coatColor: '#6D6E71',
      accentColor: '#F0F1F2',
      tagline: '北欧童话里走出的森林精灵',
      markers: '直鼻梁、三角形脸、浓密防水双层长毛与华丽大尾巴',
      temperament: '独立勇敢、热爱攀爬，既温顺又不失自然灵气',
      traits: { friendly: 4, shedding: 5, clingy: 3, active: 4, beginner: 4 }
    },
    {
      id: 'persian',
      name: '波斯猫',
      en: 'Persian Cat',
      category: '长毛仙女',
      coatColor: '#D6C8B8',
      accentColor: '#F8F4EF',
      tagline: '举止雍容的猫界贵妇，自带云朵长毛',
      markers: '极长蓬松丝毛、甜美圆脸扁鼻、步伐优雅从容',
      temperament: '极其温顺文静，喜欢被温柔抚摸，需要每天梳理毛发',
      traits: { friendly: 5, shedding: 5, clingy: 4, active: 1, beginner: 2 }
    },
    {
      id: 'chinchilla',
      name: '金吉拉猫',
      en: 'Chinchilla Persian',
      category: '长毛仙女',
      coatColor: '#CFCAC4',
      accentColor: '#F7F6F4',
      tagline: '自带精致眼线的白雪小公主',
      markers: '银白或金白长毛带微妙毛尖着色，深黑眼线配祖母绿大眼',
      temperament: '爱干净、气质甜美、温柔粘人，喜欢安静舒适的环境',
      traits: { friendly: 4, shedding: 5, clingy: 4, active: 2, beginner: 3 }
    },
    {
      id: 'birman',
      name: '伯曼猫',
      en: 'Birman Cat',
      category: '长毛仙女',
      coatColor: '#BFA995',
      accentColor: '#F7F3EE',
      tagline: '穿着四只纯白小袜子的缅甸圣猫',
      markers: '重点色长毛配湛蓝眼睛，标志性的四只对称纯白手套',
      temperament: '安静温和、社交性强，比布偶略娇小灵动',
      traits: { friendly: 5, shedding: 4, clingy: 5, active: 3, beginner: 4 }
    },

    // 四、特色品种（6种）
    {
      id: 'devon_rex',
      name: '德文卷毛猫',
      en: 'Devon Rex',
      category: '特色品种',
      coatColor: '#B9A48F',
      accentColor: '#F6F2ED',
      tagline: '大耳朵自然卷的小精灵，掉毛极少超粘人',
      markers: '标志性超大低位精灵耳、纤细卷曲短绒毛、大眼睛',
      temperament: '极其活泼粘人，喜欢趴在主人肩膀上，像行走的小暖炉',
      traits: { friendly: 5, shedding: 1, clingy: 5, active: 5, beginner: 4 }
    },
    {
      id: 'sphynx',
      name: '斯芬克斯无毛猫',
      en: 'Sphynx Cat',
      category: '特色品种',
      coatColor: '#D6B8A8',
      accentColor: '#FBF3EE',
      tagline: '温热桃子皮触感，智商情商双高的外星小猫',
      markers: '无体毛带细腻绒感皮肤、独特褶皱、大耳朵与大柠檬眼',
      temperament: '超级热情粘人、零掉毛困扰，需注意定期擦拭皮脂和保暖',
      traits: { friendly: 5, shedding: 1, clingy: 5, active: 4, beginner: 3 }
    },
    {
      id: 'munchkin',
      name: '曼基康矮脚猫',
      en: 'Munchkin Cat',
      category: '特色品种',
      coatColor: '#D49E72',
      accentColor: '#FAF2EB',
      tagline: '猫界柯基，迈着小短腿哒哒跑的萌物',
      markers: '天生短腿底盘低、身体修长，各种花色均有分布',
      temperament: '活泼好奇、跑起来飞快、喜欢直立“狐獴坐”观察世界',
      traits: { friendly: 5, shedding: 3, clingy: 4, active: 4, beginner: 4 }
    },
    {
      id: 'bengal',
      name: '孟加拉豹猫',
      en: 'Bengal Cat',
      category: '特色品种',
      coatColor: '#C48A47',
      accentColor: '#FAF2E6',
      tagline: '客厅里的迷你金钱豹，丝缎般狂野花纹',
      markers: '清晰玫瑰豹纹或大理石斑纹，被毛在阳光下泛金粉光泽',
      temperament: '聪明精力极旺、喜欢玩水互动，需要丰富的猫爬架和陪伴',
      traits: { friendly: 4, shedding: 2, clingy: 4, active: 5, beginner: 2 }
    },
    {
      id: 'scottish_fold',
      name: '苏格兰折耳猫',
      en: 'Scottish Fold',
      category: '特色品种',
      coatColor: '#9BA2AB',
      accentColor: '#F1F3F5',
      tagline: '圆头圆脑像猫头鹰，需重点关注软骨健康',
      markers: '向前折叠的小耳朵、大圆眼与甜美圆脸（领养/饲养须重科学护理）',
      temperament: '性格极度温顺安静，因遗传基因特点建议理性了解、科学照护',
      traits: { friendly: 5, shedding: 3, clingy: 4, active: 2, beginner: 2 }
    },
    {
      id: 'selkirk_rex',
      name: '塞尔凯克卷毛猫',
      en: 'Selkirk Rex',
      category: '特色品种',
      coatColor: '#C2B8AE',
      accentColor: '#F5F3F0',
      tagline: '自带泰迪羊毛卷的软萌小绵羊',
      markers: '浓密蓬松的波浪卷毛，连胡须都微微卷曲，圆脸敦厚',
      temperament: '耐心温和、亲人爱抱，宛如一只会打呼噜的羊羔绒玩偶',
      traits: { friendly: 5, shedding: 3, clingy: 4, active: 3, beginner: 4 }
    }
  ],

  // 首屏相机预设示例场景（用户也可直接上传自己电脑/手机里的真实猫片！）
  cameraPresets: [
    {
      id: 'preset_1',
      label: '窗台橘猫',
      image: './assets/cat-orange.jpg',
      aiHintBreedId: 'orange',
      suggestedName: '小橘子',
      mix: [
        { name: '中华田园橘猫', pct: 76 },
        { name: '橘白田园', pct: 16 },
        { name: '隐藏成分：资深晒太阳大师', pct: 8 }
      ],
      comment: '圆润的脸颊与额头清晰“M”纹，一眼认证是自带治愈滤镜的阳光橘座！'
    },
    {
      id: 'preset_2',
      label: '沙发蓝双布偶',
      image: './assets/cat-ragdoll.jpg',
      aiHintBreedId: 'ragdoll',
      suggestedName: '棉花糖',
      mix: [
        { name: '布偶猫（蓝双色）', pct: 88 },
        { name: '伯曼猫血统感', pct: 7 },
        { name: '隐藏成分：高颜值小仙女', pct: 5 }
      ],
      comment: '对称正八开脸配清澈蓝眸，蓬松的围脖毛感拉满，软糯指数五颗星。'
    },
    {
      id: 'preset_3',
      label: '公园三花猫',
      image: './assets/cat-calico.jpg',
      aiHintBreedId: 'calico',
      suggestedName: '小花花',
      mix: [
        { name: '三花猫', pct: 82 },
        { name: '中华田园狸花基因', pct: 11 },
        { name: '隐藏成分：街角好奇小侦探', pct: 7 }
      ],
      comment: '白底配橘黑撞色斑块，眼神灵动戒备中带点好奇，是独一无二的好运三花！'
    },
    {
      id: 'preset_4',
      label: '阳台狸花猫',
      image: './assets/cat-lihua.jpg',
      aiHintBreedId: 'lihua',
      suggestedName: '虎宝',
      mix: [
        { name: '中华田园狸花猫', pct: 84 },
        { name: '美短标斑纹路感', pct: 10 },
        { name: '隐藏成分：阳台巡逻队长', pct: 6 }
      ],
      comment: '标准对称鱼骨虎斑与锐利深邃眼线，身姿挺拔，正宗中华猎手风范！'
    }
  ],

  // 初始已收录的真实猫咪档案 & 猫卡
  initialCats: [
    {
      id: 'cat_1', creatorId: 'u_me',
      serialNo: 'CAT-0001',
      name: '阿橘',
      breedId: 'orange',
      ownership: 'owned', // owned | encountered | friend
      sourceLabel: '我家主子',
      birthDate: '2024-09-10',
      homeDate: '2024-11-18',
      gender: '公 · 已绝育',
      feature: '鼻尖一颗小雀斑，右前爪带白手套，最爱下午三点在窗台揣手手。',
      cover: './assets/cat-orange.jpg',
      firstRecorder: '椰子冻',
      firstRecordDate: '2024-11-18',
      fromFriend: null,
      status: 'alive', // 'alive' | 'rainbow' (在喵星)
      passport: {
        diet: '早晚各 40g 烘焙粮 · 冻干鸡肉作奖励',
        avoid: '禁海鲜',
        personality: '超亲人但怕吸尘器；不爱被翻肚子，开罐头 1 秒闪现',
        careNote: '猫砂盆每日早晚各铲 1 次；饮水机满水即可',
        vetHospital: '杭州西溪猫科常驻诊所',
      },
      aiMix: [
        { name: '中华田园橘猫', pct: 79 },
        { name: '橘白田园', pct: 14 },
        { name: '隐藏成分：干饭永动机', pct: 7 }
      ]
    },
    {
      id: 'cat_2', creatorId: 'u_me',
      serialNo: 'CAT-0002',
      name: '年糕',
      breedId: 'ragdoll',
      ownership: 'owned',
      sourceLabel: '我家主子',
      birthDate: '2026-04-08',
      homeDate: '2026-06-15',
      gender: '母 · 未绝育',
      feature: '蓝双对称开脸，抱起来像软绵绵的糯米糍，听到开罐头声秒闪现。',
      cover: './assets/cat-ragdoll.jpg',
      firstRecorder: '椰子冻',
      firstRecordDate: '2026-06-15',
      fromFriend: null,
      status: 'alive',
      passport: {
        diet: '幼猫粮少食多餐 · 每日半支化毛膏 · 肠胃偏敏勿换粮',
        personality: '温柔软萌随便抱，陌生人进门会先躲沙发底 5 分钟',
        careNote: '长毛需隔日顺毛 3 分钟，防止腋下打结',
        vetHospital: '杭州西溪猫科常驻诊所',
      },
      aiMix: [
        { name: '布偶猫', pct: 91 },
        { name: '隐藏成分：沙发小仙女', pct: 9 }
      ]
    },
    {
      id: 'cat_3', creatorId: 'u_me',
      serialNo: 'CAT-0003',
      name: '三花妹妹',
      breedId: 'calico',
      ownership: 'encountered',
      sourceLabel: '偶遇记录',
      birthDate: '',
      homeDate: '2026-10-22',
      gender: '母 · 社区猫',
      feature: '左耳有轻微剪耳印记，阳光下很乖，隔着两米会歪头看镜头。',
      cover: './assets/cat-calico.jpg',
      firstRecorder: '椰子冻',
      firstRecordDate: '2026-10-22',
      fromFriend: null,
      aiMix: [
        { name: '三花猫', pct: 85 },
        { name: '隐藏成分：林荫道常客', pct: 15 }
      ]
    },
    {
      id: 'cat_4', creatorId: 'u_me',
      serialNo: 'CAT-0004',
      name: '奶糖',
      breedId: 'tuxedo',
      ownership: 'encountered',
      sourceLabel: '偶遇记录',
      birthDate: '',
      homeDate: '2026-11-11',
      gender: '未知 · 偶遇',
      feature: '自带礼服和四只小白袜，爱在木地板上表演高难度伸懒腰。',
      cover: './assets/cat-tuxedo.jpg',
      firstRecorder: '椰子冻',
      firstRecordDate: '2026-11-11',
      fromFriend: null,
      aiMix: [
        { name: '奶牛猫', pct: 86 },
        { name: '隐藏成分：喜剧之王', pct: 14 }
      ]
    },
    {
      id: 'cat_5', creatorId: 'u_xiaoman',
      serialNo: 'CAT-0005',
      name: '圆圆',
      breedId: 'british_silver',
      ownership: 'friend',
      sourceLabel: '好友分享',
      birthDate: '2025-05-01',
      homeDate: '2025-07-20',
      gender: '母 · 家养',
      feature: '喜欢躲在针织毯里只露出两只绿眼睛，圆脸手感一绝。',
      cover: './assets/cat-british.jpg',
      firstRecorder: '小满',
      firstRecordDate: '2026-09-02',
      fromFriend: '小满',
      aiMix: [
        { name: '英短银渐层', pct: 90 },
        { name: '隐藏成分：毛毯守卫者', pct: 10 }
      ]
    },
    {
      id: 'cat_6', creatorId: 'u_azhe',
      serialNo: 'CAT-0006',
      name: '虎子',
      breedId: 'lihua',
      ownership: 'friend',
      sourceLabel: '好友分享',
      birthDate: '2024-03-14',
      homeDate: '2024-06-01',
      gender: '公 · 家养',
      feature: '阳台植物守卫官，身姿矫健，酷爱盯着窗外小鸟发出“咔咔”声。',
      cover: './assets/cat-lihua.jpg',
      firstRecorder: '阿哲',
      firstRecordDate: '2026-10-08',
      fromFriend: '阿哲',
      aiMix: [
        { name: '中华田园狸花猫', pct: 88 },
        { name: '隐藏成分：阳台哨兵', pct: 12 }
      ]
    }
  ],

  // 初始相册故事线记录（支持：单图 / 多图分镜 / 短视频 / 文字手记 / 节日与里程碑印记）
  initialPhotos: [
    { id: 'weight_1', catId: 'cat_1', date: '2026-11-01', healthType: '体重', weightKg: 5.8 },
    { id: 'weight_2', catId: 'cat_2', date: '2026-11-15', healthType: '体重', weightKg: 3.4 },
    { id: 'deworm_1', catId: 'cat_1', date: '2026-11-01', healthType: '驱虫', title: '体内外驱虫', note: '大宠爱滴剂' },
    { id: 'deworm_2', catId: 'cat_2', date: '2026-11-15', healthType: '驱虫', title: '体内外驱虫', note: '海乐妙 + 爱沃克' },
    { id: 'vaccine_1', catId: 'cat_1', date: '2026-09-15', healthType: '疫苗', title: '猫三联年度加强', note: '妙三多 · 抗体正常' },
    { id: 'vaccine_2', catId: 'cat_2', date: '2026-07-20', healthType: '疫苗', title: '幼猫猫三联全套', note: '妙三多 3 针 + 狂犬完成' },
    {
      id: 'ph_1',
      catId: 'cat_1',
      catIds: ['cat_1'],
      mediaType: 'video',
      duration: '0:14',
      image: './assets/cat-orange.jpg',
      images: ['./assets/cat-orange.jpg'],
      date: '2026-12-10',
      note: '下午四点的窗台黄金光，拍到阿橘一边晒太阳一边发出拖拉机呼噜声，尾巴尖还在轻轻打节拍。',
      milestone: '',
      tags: ['睡姿', '日常'],
      uploader: '椰子冻',
      linkedPostId: 'post_1'
    },
    {
      id: 'ph_2',
      catId: 'cat_2',
      catIds: ['cat_2', 'cat_1'],
      mediaType: 'collage',
      image: './assets/cat-ragdoll.jpg',
      images: ['./assets/cat-ragdoll.jpg', './assets/cat-british.jpg', './assets/cat-orange.jpg'],
      date: '2026-12-09',
      note: '年糕满 8 个月啦！今天乖乖配合梳了二十分钟毛，还和阿橘哥哥贴在一起晒太阳。',
      milestone: '✦ 满8个月',
      tags: ['美照', '里程碑'],
      uploader: '小周',
      linkedPostId: 'post_2'
    },
    {
      id: 'ph_vac_1',
      catId: 'cat_1',
      catIds: ['cat_1'],
      mediaType: 'photo',
      image: './assets/cat-orange.jpg',
      images: ['./assets/cat-orange.jpg'],
      date: '2026-11-01',
      note: '年度体检和驱虫打卡，体重稳稳停在 5.8kg，牙齿和毛色都很健康。',
      healthType: '就医',
      title: '年度体检',
      tags: ['里程碑'],
      uploader: '椰子冻',
      linkedPostId: null
    },
    {
      id: 'ph_3',
      catId: 'cat_1',
      mediaType: 'photo',
      image: './assets/cat-tuxedo.jpg',
      images: ['./assets/cat-tuxedo.jpg'],
      date: '2026-11-28',
      note: '去朋友家串门认识了新玩伴奶糖，两位互相哈气三秒后就并排在地板上拉筋了。',
      milestone: '✦ 第一次交新朋友',
      tags: ['搞怪', '里程碑'],
      uploader: '椰子冻',
      linkedPostId: null
    },
    {
      id: 'ph_4',
      catId: 'cat_1',
      mediaType: 'collage',
      image: './assets/cat-lihua.jpg',
      images: ['./assets/cat-lihua.jpg', './assets/cat-orange.jpg'],
      date: '2026-11-18',
      note: '从 2024 年那个下小雨的晚上把你抱回家，不知不觉已经相伴整整两年啦。愿你永远干饭香香、睡得呼呼！',
      milestone: '🎂 到家2周年',
      tags: ['里程碑', '美照'],
      uploader: '椰子冻',
      linkedPostId: null
    },
    {
      id: 'ph_5',
      catId: 'cat_3',
      mediaType: 'photo',
      image: './assets/cat-calico.jpg',
      images: ['./assets/cat-calico.jpg'],
      date: '2026-11-07',
      note: '立冬这天在梧桐树影下又遇见三花妹妹，毛色养得厚实油亮，冲着镜头歪了歪头。',
      milestone: '🍂 立冬偶遇',
      tags: ['偶遇', '美照'],
      uploader: '椰子冻',
      linkedPostId: 'post_3'
    },
    {
      id: 'ph_6',
      catId: 'cat_2',
      mediaType: 'video',
      duration: '0:09',
      image: './assets/cat-british.jpg',
      images: ['./assets/cat-british.jpg'],
      date: '2026-10-25',
      note: '降温第一晚学会了钻针织毛毯，只露出圆滚滚的小脑袋，听见开罐头声秒闪现。',
      milestone: '✦ 第一次钻被窝',
      tags: ['睡姿', '搞怪'],
      uploader: '小周',
      linkedPostId: null
    }
  ],

  // 时光机回忆推荐（不仅按年，而是按陪伴天数、节日、季节与“第一次”里程碑智能聚合）
  timeMachineMemories: [
    {
      id: 'mem_1',
      catId: 'cat_1',
      triggerType: '里程碑回响',
      badge: '到家 2 周年',
      title: '从巴掌大橘团，长成窗台 12 斤面包',
      subtitle: '2024.11 — 2026.12',
      cover: './assets/cat-orange.jpg',
      slides: [
        {
          image: './assets/cat-orange.jpg',
          date: '2024年11月18日 · 到家第1天',
          tag: '✦ 初次见面',
          caption: '那天下着小雨，你缩在纸箱角落里试探着伸出小爪子，这是我们故事的第一页。',
          isVideo: false
        },
        {
          image: './assets/cat-lihua.jpg',
          date: '2025年11月18日 · 相伴1周年',
          tag: '🎂 到家1周年',
          caption: '一岁的时候彻底占领了家里的阳台和每一个快递盒，眼神里全是自信。',
          isVideo: false
        },
        {
          image: './assets/cat-orange.jpg',
          date: '2026年12月10日 · 2岁3个月',
          tag: '▶ 0:14 呼噜视频',
          caption: '两年后的今天，每天下午四点准时在窗台烤焦糖吐司，呼噜声治愈了一整年的疲惫。',
          isVideo: true
        }
      ]
    },
    {
      id: 'mem_2',
      catId: 'cat_2',
      triggerType: '去年此时 · 初冬',
      badge: '暖冬记忆',
      title: '降温时最爱钻毛毯的小猫',
      subtitle: '2026 初冬',
      cover: './assets/cat-ragdoll.jpg',
      slides: [
        {
          image: './assets/cat-british.jpg',
          date: '2026年10月25日 · 降温第一晚',
          tag: '✦ 第一次钻被窝',
          caption: '刚换上厚毛毯就立刻发现了宝藏藏身点，只露出两只亮晶晶的大眼睛。',
          isVideo: true
        },
        {
          image: './assets/cat-ragdoll.jpg',
          date: '2026年12月9日 · 满8个月',
          tag: '✦ 满8个月',
          caption: '梳完毛乖乖坐在米色沙发上，像一幅安静温柔的冬日油画。',
          isVideo: false
        }
      ]
    },
    {
      id: 'mem_3',
      catId: 'all',
      triggerType: '节日纪念',
      badge: '圣诞回忆',
      title: '去年圣诞夜的拆礼物现场',
      subtitle: '2025.12.25',
      cover: './assets/cat-tuxedo.jpg',
      slides: [
        {
          image: './assets/cat-tuxedo.jpg',
          date: '2025年12月25日 · 圣诞夜',
          tag: '🎄 圣诞节',
          caption: '买的猫爬架还没拆完，两只小猫先为了包装纸箱展开了激烈争夺。',
          isVideo: false
        },
        {
          image: './assets/cat-calico.jpg',
          date: '2026年11月7日 · 立冬',
          tag: '🍂 立冬偶遇',
          caption: '今年冬天在街头也遇见了圆滚滚的好运三花，祝所有小猫都能温暖过冬。',
          isVideo: false
        }
      ]
    }
  ],

  milestonePresets: ['普通日常', '✦ 第一次', '🎂 生日/周年', '🏥 疫苗/体检', '🎄 节日纪念', '❄️ 季节瞬间'],

  quickTags: ['日常', '睡姿', '干饭', '揣手手', '搞怪', '美照', '里程碑', '偶遇'],

  // 宠物版小红书：初始宠物日记（发帖）流，遵循“发日记关联猫卡 = 自动沉淀进相册”
  initialPosts: [
    {
      id: 'post_1',
      title: '下午四点的窗台黄金光，阿橘准时进入烘培面包模式',
      body: '每天只要太阳斜照进客厅，这位两岁的大橘就会自己跳上窗台揣起手手，晒得暖烘烘的。',
      image: './assets/cat-orange.jpg',
      images: ['./assets/cat-orange.jpg', './assets/cat-lihua.jpg'],
      catId: 'cat_1',
      authorId: 'u_me',
      authorName: '椰子冻',
      authorAvatar: '椰',
      authorColor: '#1F5A45',
      createdAt: '2026-12-10',
      tags: ['睡姿', '日常'],
      likes: 128,
      liked: false,
      collects: 42,
      collected: false,
      isFollowedAuthor: false,
      visibility: 'public',
      comments: [
        { id: 'c1', author: '小满', text: '这毛色在阳光下也太像刚烤好的焦糖吐司了吧！', time: '2小时前' },
        { id: 'c2', author: '阿哲', text: '我家虎子也是四点准时占领阳台哈哈', time: '1小时前' }
      ]
    },
    {
      id: 'post_2',
      title: '刚梳完毛的蓝双小仙女，坐沙发上像一幅油画',
      body: '年糕满8个月啦！今天乖乖配合梳了二十分钟毛，奖励一根冻干鸡肉。蓝眼睛在自然光下真的像玻璃珠一样透亮。',
      image: './assets/cat-ragdoll.jpg',
      images: ['./assets/cat-ragdoll.jpg', './assets/cat-british.jpg', './assets/cat-orange.jpg'],
      catId: 'cat_2',
      authorId: 'u_partner',
      authorName: '小周',
      authorAvatar: '周',
      authorColor: '#E58238',
      createdAt: '2026-12-09',
      tags: ['美照', '日常'],
      likes: 215,
      liked: true,
      collects: 89,
      collected: true,
      isFollowedAuthor: true,
      visibility: 'public',
      comments: [
        { id: 'c3', author: '林夕', text: '求问平时用什么梳子呀，毛好蓬松！', time: '昨天' }
      ]
    },
    {
      id: 'post_3',
      title: '深秋梧桐树影下偶遇的幸运三花，拍照还会歪头杀',
      body: '下班路过小公园又见到它了，左耳有剪耳说明已经绝育啦，冲着镜头歪头特别亲人。',
      image: './assets/cat-calico.jpg',
      catId: 'cat_3',
      authorId: 'u_me',
      authorName: '椰子冻',
      authorAvatar: '椰',
      authorColor: '#1F5A45',
      createdAt: '2026-12-07',
      tags: ['偶遇', '美照'],
      likes: 164,
      liked: false,
      collects: 51,
      collected: false,
      isFollowedAuthor: false,
      visibility: 'public',
      comments: [
        { id: 'c4', author: '阿橘妈', text: '不暴露具体位置这点太赞了，三花妹妹好漂亮', time: '3天前' }
      ]
    },
    {
      id: 'post_4',
      title: '降温第一天，圆圆把自己封印进了针织毛毯里',
      body: '只露出一双祖母绿大眼睛盯着我开罐头，这谁顶得住啊。欢迎点下方猫卡收藏圆圆的卡片和我换卡！',
      image: './assets/cat-british.jpg',
      images: ['./assets/cat-british.jpg', './assets/cat-ragdoll.jpg', './assets/cat-calico.jpg'],
      catId: 'cat_5',
      authorId: 'u_xiaoman',
      authorName: '小满',
      authorAvatar: '满',
      authorColor: '#6D5BD0',
      createdAt: '2026-12-06',
      tags: ['睡姿', '搞怪'],
      likes: 309,
      liked: false,
      collects: 112,
      collected: false,
      isFollowedAuthor: true,
      visibility: 'public',
      comments: [
        { id: 'c5', author: '椰子冻', text: '已经把圆圆收进我的图鉴卡啦，手感一定超好！', time: '4天前' }
      ]
    },
    {
      id: 'post_5',
      title: '猫界哈士奇今日份拉筋表演：白手套满分',
      body: '家里木地板就是它的个人体操房，每天早晨五点准时开演。',
      image: './assets/cat-tuxedo.jpg',
      catId: 'cat_4',
      authorId: 'u_azhe',
      authorName: '阿哲',
      authorAvatar: '哲',
      authorColor: '#3B6E8C',
      createdAt: '2026-12-05',
      tags: ['搞怪', '日常'],
      likes: 94,
      liked: false,
      collects: 23,
      collected: false,
      isFollowedAuthor: true,
      visibility: 'public',
      comments: []
    },
    {
      id: 'post_6',
      title: '新手养猫三个月总结：挑猫砂和梳毛避坑心得',
      body: '豆腐猫砂混一点膨润土除臭效果最好；长毛猫每天花 3 分钟顺毛，比攒一周再梳轻松很多。',
      image: './assets/cat-lihua.jpg',
      catId: null,
      authorId: 'u_linxi',
      authorName: '林夕',
      authorAvatar: '林',
      authorColor: '#B85D3B',
      createdAt: '2026-12-03',
      tags: ['日常'],
      likes: 182,
      liked: false,
      collects: 97,
      collected: true,
      isFollowedAuthor: false,
      visibility: 'public',
      comments: [
        { id: 'c6', author: '小周', text: '很实用，马上码住！', time: '6天前' }
      ]
    }
  ],

  // 好友赠送体验包（用于 Demo 一键测试“好友把猫卡发给我”的完整闭环）
  incomingFriendGift: {
    id: 'cat_gift_devon', creatorId: 'u_linxi',
    serialNo: 'CAT-0088',
    name: '卷卷',
    breedId: 'devon_rex',
    ownership: 'friend',
    sourceLabel: '好友分享',
    birthDate: '2025-11-03',
    homeDate: '2026-01-20',
    gender: '公 · 家养',
    feature: '超级大耳朵外星小卷毛，每天晚上准时钻进被窝当人形暖宝宝。',
    cover: './assets/cat-british.jpg',
    firstRecorder: '林夕',
    firstRecordDate: '2026-12-08',
    fromFriend: '林夕',
    aiMix: [
      { name: '德文卷毛猫', pct: 92 },
      { name: '隐藏成分：暖炉小精灵', pct: 8 }
    ]
  }
};
