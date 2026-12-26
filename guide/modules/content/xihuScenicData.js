/* Generated from src/content/xihuScenicData.ts by scripts/build_guide.mjs */
export const XIHU_SCENIC_META = {
    schemaVersion: '0.2.0',
    title: '西湖入画 · 西湖十景与环湖地标内容数据包',
    retrievedOn: '2026-12-26',
    crs: 'WGS84 (EPSG:4326)，十进制度',
    coordinateDecimals: 5,
    bounds: {
        latMin: 30.21,
        latMax: 30.28,
        lonMin: 120.11,
        lonMax: 120.18
    },
    lakeSurfaceM: 10,
    counts: {
        tenScenes: 10,
        landmarks: 52,
        poems: 31,
        cameras: 36,
        classicRoutes: 6,
        guideRoutes: 10
    },
    classicalTextDigest: 'sha256:48eb9633d4a025a4907098211497e37d78b9aebb373d359dae9791d71881f083'
};
export const XIHU_PROJECT_FRAME = {
    originLat: 30.245,
    originLon: 120.14,
    metersPerDegLat: 110857,
    metersPerDegLon: 96250,
    axes: 'X 向东、Y 向北、Z 向上，湖面为零；GLB 对应 (X, Z, -Y)'
};
export const XIHU_OUT_OF_BOUNDS_REFERENCES = [
    {
        name: '北高峰',
        note: '维基百科记海拔 314 米。峰顶在本包合法边界以西约 1.7 公里，未收录坐标；自洪春桥双峰插云碑亭望去，方位约 265 度，距离约 2.5 公里。'
    },
    {
        name: '灵隐寺、六和塔',
        note: '均在合法边界之外，本包不收录。'
    }
];
export const XIHU_LOOK_THEORY = [
    {
        id: 'sanyuan',
        author: '郭熙（郭思述）',
        work: '《林泉高致集·山水训》',
        text: '山有三远：自山下而仰山颠，谓之高远；自山前而窥山后，谓之深远；自近山而望远山，谓之平远。',
        source: {
            title: '《林泉高致集》·维基文库',
            url: 'https://zh.wikisource.org/w/index.php?curid=56748'
        }
    },
    {
        id: 'sanyuan-look',
        author: '郭熙（郭思述）',
        work: '《林泉高致集·山水训》',
        text: '高远之色清明，深远之色重晦；平远之色有明有晦；高远之势突兀，深远之意重叠，平远之意冲融而缥缥缈缈。其人物之在三远也，高远者明了，深远者细碎，平远者冲淡。',
        source: {
            title: '《林泉高致集》·维基文库',
            url: 'https://zh.wikisource.org/w/index.php?curid=56748'
        }
    },
    {
        id: 'mountain-four-seasons',
        author: '郭熙（郭思述）',
        work: '《林泉高致集·山水训》',
        text: '真山水之烟岚四时不同，春山淡冶而如笑，夏山苍翠而如滴，秋山明净如妆，冬山惨淡而如睡。',
        source: {
            title: '《林泉高致集》·维基文库',
            url: 'https://zh.wikisource.org/w/index.php?curid=56748'
        }
    },
    {
        id: 'water-sky-four-seasons',
        author: '郭熙（郭思述）',
        work: '《林泉高致集·画诀》',
        text: '水色春绿、夏碧、秋青、冬黑，天色春晃、夏苍、秋净、冬黯。',
        source: {
            title: '《林泉高致集》·维基文库',
            url: 'https://zh.wikisource.org/w/index.php?curid=56748'
        }
    },
    {
        id: 'mountain-needs',
        author: '郭熙（郭思述）',
        work: '《林泉高致集·山水训》',
        text: '山无烟云如春无花草。山无云则不秀，无水则不媚，无道路则不活，无林木则不生，无深远则浅，无平远则近，无高远则下。',
        source: {
            title: '《林泉高致集》·维基文库',
            url: 'https://zh.wikisource.org/w/index.php?curid=56748'
        }
    },
    {
        id: 'dwell-and-roam',
        author: '郭熙（郭思述）',
        work: '《林泉高致集·山水训》',
        text: '画凡至此，皆入妙品。但可行可望不如可居可游之为得。',
        source: {
            title: '《林泉高致集》·维基文库',
            url: 'https://zh.wikisource.org/w/index.php?curid=56748'
        }
    },
    {
        id: 'zongbing-distance',
        author: '宗炳',
        work: '《画山水序》（《历代名画记》卷六引）',
        text: '且夫昆仑山之大、瞳子之小，迫目以寸，则其形莫睹；迥以数里，则可围于寸眸。诚由去之稍阔，则其见弥小。',
        source: {
            title: '《历代名画记》卷六·维基文库',
            url: 'https://zh.wikisource.org/w/index.php?curid=171168'
        }
    },
    {
        id: 'zongbing-scale',
        author: '宗炳',
        work: '《画山水序》（《历代名画记》卷六引）',
        text: '今张绡素以远暎，则昆阆之形，可围于方寸之内。竖划三寸，当千仞之高；横墨数尺，体百里之迥。',
        source: {
            title: '《历代名画记》卷六·维基文库',
            url: 'https://zh.wikisource.org/w/index.php?curid=171168'
        }
    }
];
export const XIHU_PERSPECTIVE_MODES = [
    {
        id: 'gaoyuan',
        name: '高远',
        quote: '自山下而仰山颠，谓之高远',
        hint: '高远之色清明，高远之势突兀。用于自山脚仰望塔与楼阁的仰拍机位。'
    },
    {
        id: 'shenyuan',
        name: '深远',
        quote: '自山前而窥山后，谓之深远',
        hint: '深远之色重晦，深远之意重叠。用于前景之后还有层次叠压的机位。'
    },
    {
        id: 'pingyuan',
        name: '平远',
        quote: '自近山而望远山，谓之平远',
        hint: '平远之色有明有晦，平远之意冲融而缥缥缈缈。用于隔湖远望、留白近半的机位。'
    }
];
export const XIHU_SEASON_LOOKS = [
    {
        season: 'spring',
        mountain: '淡冶而如笑',
        water: '春绿',
        sky: '春晃'
    },
    {
        season: 'summer',
        mountain: '苍翠而如滴',
        water: '夏碧',
        sky: '夏苍'
    },
    {
        season: 'autumn',
        mountain: '明净如妆',
        water: '秋青',
        sky: '秋净'
    },
    {
        season: 'winter',
        mountain: '惨淡而如睡',
        water: '冬黑',
        sky: '冬黯'
    }
];
export const XIHU_WATER_STATES = [
    {
        name: '波蹙金风',
        hint: '夕阳斜照的细碎金波，用于雷峰夕照与晴日傍晚。'
    },
    {
        name: '洞庭风细',
        hint: '微风细浪，用于苏堤春晓、柳浪闻莺的清晨。'
    },
    {
        name: '层波叠浪',
        hint: '风起时的层浪，西湖较少见，仅作风况上限参考。'
    },
    {
        name: '寒塘清浅',
        hint: '冬季澄澈见底，用于断桥残雪。'
    },
    {
        name: '长江万顷',
        hint: '开阔浩渺，用于湖心亭一带的外湖远望。'
    },
    {
        name: '黄河逆流',
        hint: '湍流回旋，西湖无此水势，仅作对照。'
    },
    {
        name: '秋水回波',
        hint: '秋日回澜，用于平湖秋月与三潭印月。'
    },
    {
        name: '云生沧海',
        hint: '水天之间云气生成，用于雨后双峰插云的湖面。'
    },
    {
        name: '湖光潋滟',
        hint: '晴日湖光，苏轼「水光潋滟晴方好」的水态。'
    },
    {
        name: '云舒浪卷',
        hint: '云影舒卷、浪线柔和，用于云量多变的午后。'
    },
    {
        name: '晓日烘山',
        hint: '朝阳映红山体，用于宝石山晨景与苏堤春晓的背景。'
    },
    {
        name: '细浪漂漂',
        hint: '几乎无风的细浪，用于夜湖与月夜。'
    }
];
export const XIHU_TEN_SCENES = [
    {
        id: 'su-di-chun-xiao',
        order: 1,
        name: '苏堤春晓',
        nameEn: 'Spring Dawn at Su Causeway',
        landmarkId: 'su-di-chun-xiao',
        essence: '长堤卧波，晨雾未散，桃柳夹道，六桥渐次醒来。',
        seasons: [
            'spring'
        ],
        weather: [
            'mist',
            'clear'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn'
    },
    {
        id: 'liu-lang-wen-ying',
        order: 2,
        name: '柳浪闻莺',
        nameEn: 'Orioles Singing in the Willows',
        landmarkId: 'liu-lang-wen-ying',
        essence: '柳浪千重，莺声在树，隔水西望雷峰塔。',
        seasons: [
            'spring'
        ],
        weather: [
            'clear',
            'mist'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn'
    },
    {
        id: 'qu-yuan-feng-he',
        order: 3,
        name: '曲院风荷',
        nameEn: 'Wind and Lotus at the Crooked Courtyard',
        landmarkId: 'qu-yuan-feng-he',
        essence: '风过荷池，清香随人，初日映花。',
        seasons: [
            'summer'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn'
    },
    {
        id: 'hua-gang-guan-yu',
        order: 4,
        name: '花港观鱼',
        nameEn: 'Viewing Fish at Flower Pond',
        landmarkId: 'hua-gang-guan-yu',
        essence: '红鲤聚散，柳影浮光，牡丹映春。',
        seasons: [
            'spring',
            'summer'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late'
    },
    {
        id: 'ping-hu-qiu-yue',
        order: 5,
        name: '平湖秋月',
        nameEn: 'Autumn Moon over the Calm Lake',
        landmarkId: 'ping-hu-qiu-yue',
        essence: '天水一色，皓月初升，台上静对。',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'moonrise',
        hourPreset: 'dusk'
    },
    {
        id: 'san-tan-yin-yue',
        order: 6,
        name: '三潭印月',
        nameEn: 'Three Ponds Mirroring the Moon',
        landmarkId: 'san-tan-yin-yue',
        essence: '岛中有湖，三塔鼎立，月影与塔影相叠。',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'moonrise',
        hourPreset: 'dusk'
    },
    {
        id: 'lei-feng-xi-zhao',
        order: 7,
        name: '雷峰夕照',
        nameEn: 'Leifeng Pagoda in Evening Glow',
        landmarkId: 'lei-feng-xi-zhao',
        essence: '落日贴塔，余晖染山，自湖上东望最胜。',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk'
    },
    {
        id: 'shuang-feng-cha-yun',
        order: 8,
        name: '双峰插云',
        nameEn: 'Twin Peaks Piercing the Clouds',
        landmarkId: 'shuang-feng-cha-yun',
        essence: '南北双峰出没云气，雨后初霁最见岚翠。',
        seasons: [
            'spring',
            'autumn'
        ],
        weather: [
            'mist',
            'after-rain'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn'
    },
    {
        id: 'nan-ping-wan-zhong',
        order: 9,
        name: '南屏晚钟',
        nameEn: 'Evening Bell Ringing on Nanping Hill',
        landmarkId: 'nan-ping-wan-zhong',
        essence: '暮色四合，钟声出林，南屏山影沉入湖面。',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear',
            'mist'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk'
    },
    {
        id: 'duan-qiao-can-xue',
        order: 10,
        name: '断桥残雪',
        nameEn: 'Lingering Snow on Broken Bridge',
        landmarkId: 'duan-qiao-can-xue',
        essence: '雪后初霁，桥面向阳先融，自宝石山南望似断非断。',
        seasons: [
            'winter'
        ],
        weather: [
            'snow',
            'clear'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn'
    }
];
export const XIHU_POEMS = [
    {
        id: 'wang-sudi',
        author: '王洧',
        dynasty: '南宋',
        title: '苏堤春晓',
        kind: '诗',
        lines: [
            '孤山落月趁疏钟',
            '画舫参差柳岸风',
            '莺梦初醒人未起',
            '金鸦飞上五云东'
        ],
        excerpt: false,
        gloss: '落月、疏钟、画舫、莺梦，写苏堤拂晓未醒之景。王洧号仙麓，闽人，曾为浙帅参（《宋诗纪事》）。',
        variants: '《宋诗纪事》卷六十七（据《咸淳临安志》）作「孤山夜月」「莺梦乍醒」。',
        sources: [
            {
                title: '《西湖志纂》卷十二（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=224688'
            },
            {
                title: '《古今图书集成·山川典》第二百九十卷',
                url: 'https://zh.wikisource.org/w/index.php?curid=996034'
            },
            {
                title: '《宋诗纪事》卷六十七（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=287466'
            }
        ]
    },
    {
        id: 'yin-sudi',
        author: '尹廷高',
        dynasty: '元',
        title: '苏堤春晓',
        kind: '诗',
        lines: [
            '翰苑仙人去不还',
            '长留遗迹重湖山',
            '一钩残月莺呼梦',
            '诗在烟光柳色间'
        ],
        excerpt: false,
        gloss: '「翰苑仙人」指苏轼；残月、莺声与烟柳，写先生遗迹长留湖山。',
        sources: [
            {
                title: '《玉井樵唱》卷上（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=307993'
            }
        ]
    },
    {
        id: 'su-yinhu',
        author: '苏轼',
        dynasty: '北宋',
        title: '饮湖上初晴后雨二首·其二',
        kind: '诗',
        lines: [
            '水光潋滟晴方好',
            '山色空蒙雨亦奇',
            '欲把西湖比西子',
            '淡妆浓抹总相宜'
        ],
        excerpt: false,
        gloss: '晴雨皆宜的湖山总赞，「淡妆浓抹」自此成为西湖的别称。',
        variants: '维基文库页注：首句「水」一作「湖」，第三句「欲」一作「若」；「空濛」之「濛」今规范作「蒙」。',
        sources: [
            {
                title: '《饮湖上初晴后雨二首》',
                url: 'https://zh.wikisource.org/w/index.php?curid=93692'
            }
        ]
    },
    {
        id: 'yang-wanli',
        author: '杨万里',
        dynasty: '南宋',
        title: '晓出净慈寺送林子方',
        kind: '诗',
        lines: [
            '毕竟西湖六月中',
            '风光不与四时同',
            '接天莲叶无穷碧',
            '映日荷花别样红'
        ],
        excerpt: false,
        gloss: '六月的荷叶荷花，写净慈寺前西湖的盛夏。',
        sources: [
            {
                title: '《晓出净慈寺送林子方》',
                url: 'https://zh.wikisource.org/w/index.php?curid=29656'
            },
            {
                title: '《千家诗》卷三',
                url: 'https://zh.wikisource.org/w/index.php?curid=158438'
            }
        ]
    },
    {
        id: 'wang-quyuan',
        author: '王洧',
        dynasty: '南宋',
        title: '曲院风荷',
        kind: '诗',
        lines: [
            '避暑人归自冷泉',
            '埠头云锦晚凉天',
            '爱渠香阵随人远',
            '行过高桥方买船'
        ],
        excerpt: false,
        gloss: '晚凉荷香，随人行远，写麯院一带的夏日黄昏。',
        variants: '宋人原题「麹院荷风」（今景区名「曲院风荷」）；《宋诗纪事》「埠头」作「步头」。',
        sources: [
            {
                title: '《西湖志纂》卷十二（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=224688'
            },
            {
                title: '《御选四朝诗·宋诗》卷七十三（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=280793'
            },
            {
                title: '《西湖二集》卷十四',
                url: 'https://zh.wikisource.org/w/index.php?curid=324681'
            },
            {
                title: '《宋诗纪事》卷六十七（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=287466'
            }
        ]
    },
    {
        id: 'wang-pinghu',
        author: '王洧',
        dynasty: '南宋',
        title: '平湖秋月',
        kind: '诗',
        lines: [
            '万顷寒光一夕铺',
            '冰轮行处片云无',
            '鹫峰遥度西风冷',
            '桂子纷纷点玉壶'
        ],
        excerpt: false,
        gloss: '寒光万顷，冰轮无碍，桂子落入玉壶般的湖面。',
        variants: '《宋诗纪事》题作「平湖秋」，「一夕」作「一席」。',
        sources: [
            {
                title: '《西湖二集》卷十四',
                url: 'https://zh.wikisource.org/w/index.php?curid=324681'
            },
            {
                title: '《宋诗纪事》卷六十七（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=287466'
            }
        ]
    },
    {
        id: 'su-yefan-5',
        author: '苏轼',
        dynasty: '北宋',
        title: '夜泛西湖五绝·其五',
        kind: '诗',
        lines: [
            '湖光非鬼亦非仙',
            '风恬浪静光满川',
            '须臾两两入寺去',
            '就视不见空茫然'
        ],
        excerpt: false,
        gloss: '风恬浪静，月光满川，恰是「平湖」二字。',
        variants: '《西湖游览志余》卷二十三引此首，「非鬼」脱「鬼」字。',
        sources: [
            {
                title: '《东坡全集》卷三（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=298205'
            },
            {
                title: '《西湖游览志余》卷二十三（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=224765'
            }
        ]
    },
    {
        id: 'zhanghu',
        author: '张祜',
        dynasty: '唐',
        title: '题杭州孤山寺',
        kind: '诗',
        lines: [
            '楼台耸碧岑',
            '一径入湖心',
            '不雨山长润',
            '无云水自阴',
            '断桥荒藓涩',
            '空院落花深',
            '犹忆西窗月',
            '钟声在北林'
        ],
        excerpt: false,
        gloss: '唐人诗中已见「断桥」之名：荒藓、落花与北林钟声，是孤山寺的清寂。',
        sources: [
            {
                title: '《西清诗话》卷下',
                url: 'https://zh.wikisource.org/w/index.php?curid=159138'
            },
            {
                title: '《御定全唐诗录》卷七十（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=278474'
            }
        ]
    },
    {
        id: 'yin-duanqiao',
        author: '尹廷高',
        dynasty: '元',
        title: '断桥残雪',
        kind: '诗',
        lines: [
            '数板琼瑶踏未干',
            '沈吟不度据征鞍',
            '孤山霁色无寻处',
            '笑指梅花隔岁寒'
        ],
        excerpt: false,
        gloss: '琼瑶踏雪、梅影隔岁，写雪后在桥上寻梅的心情。',
        sources: [
            {
                title: '《玉井樵唱》卷上（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=307993'
            }
        ]
    },
    {
        id: 'bai-qiantang',
        author: '白居易',
        dynasty: '唐',
        title: '钱塘湖春行',
        kind: '诗',
        lines: [
            '孤山寺北贾亭西',
            '水面初平云脚低',
            '几处早莺争暖树',
            '谁家新燕啄春泥',
            '乱花渐欲迷人眼',
            '浅草才能没马蹄',
            '最爱湖东行不足',
            '绿杨阴里白沙堤'
        ],
        excerpt: false,
        gloss: '从孤山寺到白沙堤的一路春色；钱塘湖即西湖的旧称。',
        variants: '维基文库《白氏长庆集》题作「钱唐湖春行」。',
        sources: [
            {
                title: '《白氏长庆集》卷二十',
                url: 'https://zh.wikisource.org/w/index.php?curid=175011'
            }
        ]
    },
    {
        id: 'wang-liulang',
        author: '王洧',
        dynasty: '南宋',
        title: '柳浪闻莺',
        kind: '诗',
        lines: [
            '如簧巧啭最高枝',
            '苑树青摇万缕丝',
            '玉辇不来春又老',
            '声声诉与落花知'
        ],
        excerpt: false,
        gloss: '莺啼最高枝，柳丝千万缕，春老而莺声犹在。',
        variants: '《西湖二集》「苑树青摇」作「苑柳青归」；《西湖志纂》作「弱柳新缫」，「玉辇不来」作「翠凤不来」。',
        sources: [
            {
                title: '《宋诗纪事》卷六十七（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=287466'
            },
            {
                title: '《西湖二集》卷十四',
                url: 'https://zh.wikisource.org/w/index.php?curid=324681'
            },
            {
                title: '《西湖志纂》卷十二（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=224688'
            }
        ]
    },
    {
        id: 'wang-huagang',
        author: '王洧',
        dynasty: '南宋',
        title: '花港观鱼',
        kind: '诗',
        lines: [
            '断汊惟余旧姓传',
            '倚栏投饵说当年',
            '沙鸥曾见人兴废',
            '近日游人又玉泉'
        ],
        excerpt: false,
        gloss: '倚栏投饵，说当年兴废；末句写游人又转向玉泉。',
        variants: '《西湖二集》「断汊」作「断汲」，「倚栏」作「倚阑」，「人兴废」作「园兴废」；《西湖志纂》首句脱「汊」字。',
        sources: [
            {
                title: '《宋诗纪事》卷六十七（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=287466'
            },
            {
                title: '《西湖二集》卷十四',
                url: 'https://zh.wikisource.org/w/index.php?curid=324681'
            },
            {
                title: '《西湖志纂》卷十二（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=224688'
            }
        ]
    },
    {
        id: 'yin-leifeng',
        author: '尹廷高',
        dynasty: '元',
        title: '雷峰落照',
        kind: '诗',
        lines: [
            '烟光山色淡溟蒙',
            '千尺浮图兀倚空',
            '湖上画船归欲尽',
            '孤峰犹带夕阳红'
        ],
        excerpt: false,
        gloss: '千尺浮图与孤峰夕照，是「雷峰夕照」最直白的写照。',
        variants: '「淡溟濛」之「濛」今规范作「蒙」。',
        sources: [
            {
                title: '《玉井樵唱》卷上（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=307993'
            }
        ]
    },
    {
        id: 'bai-xihuwangui',
        author: '白居易',
        dynasty: '唐',
        title: '西湖晚归，回望孤山寺，赠诸客',
        kind: '诗',
        lines: [
            '柳湖松岛莲花寺',
            '晚动归桡出道场',
            '卢橘子低山雨重',
            '棕榈叶战水风凉',
            '烟波澹荡摇空碧',
            '楼殿参差倚夕阳',
            '到岸请君回首望',
            '蓬莱宫在海中央'
        ],
        excerpt: false,
        gloss: '晚棹归途回望孤山，「蓬莱宫在海中央」状湖中台榭。「西湖」之名最早见于白居易此诗与《杭州回舫》。',
        variants: '维基文库另本「澹荡」作「淡荡」，「棕榈」作「栟榈」。',
        sources: [
            {
                title: '《全唐诗》卷四四三',
                url: 'https://zh.wikisource.org/w/index.php?curid=334899'
            }
        ]
    },
    {
        id: 'wang-shuangfeng',
        author: '王洧',
        dynasty: '南宋',
        title: '两峰插云',
        kind: '诗',
        lines: [
            '浮屠对峙绝攀跻',
            '积翠浮空霁霭迷',
            '试向凤凰山上望',
            '南峰天近北峰低'
        ],
        excerpt: false,
        gloss: '登凤凰山望双峰，南高北低，是古人给定的观景方位。',
        variants: '《西湖二集》前两句作「浮图对立晓崔嵬」，末句作「南高天近北烟低」。',
        sources: [
            {
                title: '《宋诗纪事》卷六十七（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=287466'
            },
            {
                title: '《西湖二集》卷十四',
                url: 'https://zh.wikisource.org/w/index.php?curid=324681'
            }
        ]
    },
    {
        id: 'bai-taoguang',
        author: '白居易',
        dynasty: '唐',
        title: '寄韬光禅师',
        kind: '诗',
        lines: [
            '一山门作两山门',
            '两寺原从一寺分',
            '东涧水流西涧水',
            '南山云起北山云',
            '前台花发后台见',
            '上界钟声下界闻',
            '遥想吾师行道处',
            '天香桂子落纷纷'
        ],
        excerpt: false,
        gloss: '「南山云起北山云」写南北两山云气相通，可作「双峰插云」的唐人注脚。',
        sources: [
            {
                title: '《白氏长庆集》卷三十九',
                url: 'https://zh.wikisource.org/w/index.php?curid=175030'
            }
        ]
    },
    {
        id: 'wang-nanping',
        author: '王洧',
        dynasty: '南宋',
        title: '南屏晚钟',
        kind: '诗',
        lines: [
            '涑水崖碑半绿苔',
            '春游谁向此山来',
            '晚烟深处蒲牢响',
            '僧自城中应供回'
        ],
        excerpt: false,
        gloss: '「涑水」旧指司马光，句咏山间旧刻半没青苔；蒲牢代指钟声。',
        variants: '《西湖二集》「蒲牢响」作「蒲牢向」；《西湖志纂》作「涑水摩厓」「此中」「僧向」。',
        sources: [
            {
                title: '《宋诗纪事》卷六十七（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=287466'
            },
            {
                title: '《西湖二集》卷十四',
                url: 'https://zh.wikisource.org/w/index.php?curid=324681'
            },
            {
                title: '《西湖志纂》卷十二（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=224688'
            }
        ]
    },
    {
        id: 'wang-santan',
        author: '王洧',
        dynasty: '南宋',
        title: '三潭印月',
        kind: '诗',
        lines: [
            '塔边分占宿湖船',
            '宝鉴开奁水接天',
            '横玉叫云何处起',
            '潭心惊觉老龙眠'
        ],
        excerpt: false,
        gloss: '湖船宿于塔边，水天如镜匣初开，一缕笛声惊起老龙。',
        variants: '《西湖二集》「横玉」作「横笛」，「潭心」作「波心」。',
        sources: [
            {
                title: '《宋诗纪事》卷六十七（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=287466'
            },
            {
                title: '《西湖二集》卷十四',
                url: 'https://zh.wikisource.org/w/index.php?curid=324681'
            }
        ]
    },
    {
        id: 'yin-santan',
        author: '尹廷高',
        dynasty: '元',
        title: '三潭印月',
        kind: '诗',
        lines: [
            '波仙鼎立据平湖',
            '天影清涵水墨图',
            '夜静老龙鳞甲冷',
            '冰壶深处浴明珠'
        ],
        excerpt: false,
        gloss: '「天影清涵水墨图」一句，可作水墨风格渲染的画意依据。',
        sources: [
            {
                title: '《玉井樵唱》卷上（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=307993'
            }
        ]
    },
    {
        id: 'zhangdai-liulang',
        author: '张岱',
        dynasty: '明末清初',
        title: '西湖十景·柳浪闻莺',
        kind: '诗',
        lines: [
            '深柳叫黄鹂',
            '清音入空翠',
            '若果有诗肠',
            '不应比鼓吹'
        ],
        excerpt: false,
        gloss: '深柳黄鹂，清音入翠；张岱以「不应比鼓吹」为莺声翻案。',
        variants: '维基文库题作「又《西湖十景》诗」，逐景系名于诗后。',
        sources: [
            {
                title: '《西湖梦寻·总记》',
                url: 'https://zh.wikisource.org/w/index.php?curid=111987'
            }
        ]
    },
    {
        id: 'zhangdai-huagang',
        author: '张岱',
        dynasty: '明末清初',
        title: '西湖十景·花港观鱼',
        kind: '诗',
        lines: [
            '深恨放生池',
            '无端造鱼狱',
            '今来花港中',
            '肯受人拘束'
        ],
        excerpt: false,
        gloss: '张岱借鱼发论：放生池反成鱼狱，花港之鱼却不受拘束。',
        variants: '维基文库题作「又《西湖十景》诗」，逐景系名于诗后。',
        sources: [
            {
                title: '《西湖梦寻·总记》',
                url: 'https://zh.wikisource.org/w/index.php?curid=111987'
            }
        ]
    },
    {
        id: 'zhangdai-nanping',
        author: '张岱',
        dynasty: '明末清初',
        title: '西湖十景·南屏晚钟',
        kind: '诗',
        lines: [
            '夜气滃南屏',
            '轻岚薄如纸',
            '钟声出上方',
            '夜渡空江水'
        ],
        excerpt: false,
        gloss: '夜气、轻岚、钟声，是一幅近乎水墨的暮色湖山。',
        variants: '维基文库题作「又《西湖十景》诗」，逐景系名于诗后。',
        sources: [
            {
                title: '《西湖梦寻·总记》',
                url: 'https://zh.wikisource.org/w/index.php?curid=111987'
            }
        ]
    },
    {
        id: 'linbu',
        author: '林逋',
        dynasty: '北宋',
        title: '山园小梅二首·其一',
        kind: '诗',
        lines: [
            '众芳摇落独暄妍',
            '占尽风情向小园',
            '疏影横斜水清浅',
            '暗香浮动月黄昏',
            '霜禽欲下先偷眼',
            '粉蝶如知合断魂',
            '幸有微吟可相狎',
            '不须檀板共金尊'
        ],
        excerpt: false,
        gloss: '林逋隐居孤山，咏梅成为千古绝唱。',
        variants: '维基文库页题作「山园小梅·二首」。',
        sources: [
            {
                title: '《山园小梅》（林逋）',
                url: 'https://zh.wikisource.org/w/index.php?curid=24917'
            }
        ]
    },
    {
        id: 'zhangdai-xue',
        author: '张岱',
        dynasty: '明末清初',
        title: '陶庵梦忆·湖心亭看雪',
        kind: '文',
        lines: [
            '雾凇沆砀，天与云、与山、与水，上下一白。',
            '湖上影子，惟长堤一痕，湖心亭一点，与余舟一芥，舟中人两三粒而已。'
        ],
        excerpt: true,
        gloss: '「长堤一痕、湖心亭一点」是极简构图的古典范本。',
        variants: '维基文库页注：「沆砀」之「砀」，现存各本均误作「沅」，据文意改。',
        sources: [
            {
                title: '《湖心亭看雪》（《陶庵梦忆》卷三）',
                url: 'https://zh.wikisource.org/w/index.php?curid=25494'
            }
        ]
    },
    {
        id: 'su-wanghu',
        author: '苏轼',
        dynasty: '北宋',
        title: '六月二十七日望湖楼醉书五首·其一',
        kind: '诗',
        lines: [
            '黑云翻墨未遮山',
            '白雨跳珠乱入船',
            '卷地风来忽吹散',
            '望湖楼下水如天'
        ],
        excerpt: false,
        gloss: '望湖楼上骤雨忽来忽去，是夏日西湖的一场戏。',
        variants: '维基文库《御选四朝诗》题作「六月二十七日望湖楼醉书五绝」。',
        sources: [
            {
                title: '《御选四朝诗·宋诗》卷六十六（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=280774'
            }
        ]
    },
    {
        id: 'bai-yijiangnan',
        author: '白居易',
        dynasty: '唐',
        title: '忆江南三首·其二',
        kind: '词',
        lines: [
            '江南忆，最忆是杭州。',
            '山寺月中寻桂子，郡亭枕上看潮头。',
            '何日更重游。'
        ],
        excerpt: false,
        gloss: '「最忆是杭州」，唐人写给杭州最著名的一句告白。',
        sources: [
            {
                title: '《全唐诗》卷四五七',
                url: 'https://zh.wikisource.org/w/index.php?curid=334915'
            },
            {
                title: '《忆江南》（白居易）',
                url: 'https://zh.wikisource.org/w/index.php?curid=10194'
            }
        ]
    },
    {
        id: 'lin-sheng',
        author: '林升',
        dynasty: '南宋',
        title: '题临安邸',
        kind: '诗',
        lines: [
            '山外青山楼外楼',
            '西湖歌舞几时休',
            '暖风熏得游人醉',
            '直把杭州作汴州'
        ],
        excerpt: false,
        gloss: '山外青山、楼外楼，写南宋临安的湖山与繁华。',
        variants: '《古今图书集成·山川典》第二百九十卷引作《游西湖》，「熏」作「薰」。',
        sources: [
            {
                title: '《题临安邸》',
                url: 'https://zh.wikisource.org/w/index.php?curid=111916'
            },
            {
                title: '《千家诗》卷三',
                url: 'https://zh.wikisource.org/w/index.php?curid=158438'
            },
            {
                title: '《古今图书集成·山川典》第二百九十卷',
                url: 'https://zh.wikisource.org/w/index.php?curid=996034'
            }
        ]
    },
    {
        id: 'bai-chunti',
        author: '白居易',
        dynasty: '唐',
        title: '春题湖上',
        kind: '诗',
        lines: [
            '湖上春来似画图',
            '乱峰围绕水平铺',
            '松排山面千重翠',
            '月点波心一颗珠',
            '碧毯线头抽早稻',
            '青罗裙带展新蒲',
            '未能抛得杭州去',
            '一半勾留是此湖'
        ],
        excerpt: false,
        gloss: '「未能抛得杭州去，一半勾留是此湖」，湖山留人之意尽于此。',
        variants: '维基文库《全唐诗》卷四四六页作「水准铺」「句留」，当为录入之误，今从《唐诗镜》。',
        sources: [
            {
                title: '《唐诗镜》卷四十四（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=275994'
            },
            {
                title: '《全唐诗》卷四四六',
                url: 'https://zh.wikisource.org/w/index.php?curid=334904'
            }
        ]
    },
    {
        id: 'liu-yong',
        author: '柳永',
        dynasty: '北宋',
        title: '望海潮·东南形胜',
        kind: '词',
        lines: [
            '重湖叠巘清嘉。',
            '有三秋桂子，十里荷花。'
        ],
        excerpt: true,
        gloss: '「三秋桂子，十里荷花」写尽杭州的物候之美。',
        variants: '维基文库页注：「清嘉」一作「佳」；《西湖梦寻》引作「清佳」。',
        sources: [
            {
                title: '《望海潮》（柳永）',
                url: 'https://zh.wikisource.org/w/index.php?curid=142528'
            },
            {
                title: '《西湖梦寻·总记》',
                url: 'https://zh.wikisource.org/w/index.php?curid=111987'
            }
        ]
    },
    {
        id: 'su-yefan-4',
        author: '苏轼',
        dynasty: '北宋',
        title: '夜泛西湖五绝·其四',
        kind: '诗',
        lines: [
            '菰蒲无边水茫茫',
            '荷花夜开风露香',
            '渐见灯明出远寺',
            '更待月黑看湖光'
        ],
        excerpt: false,
        gloss: '菰蒲、荷花、远寺灯火，是夜航西湖的嗅觉与视觉。',
        sources: [
            {
                title: '《东坡全集》卷三（四库全书本）',
                url: 'https://zh.wikisource.org/w/index.php?curid=298205'
            },
            {
                title: '《西湖梦寻·总记》',
                url: 'https://zh.wikisource.org/w/index.php?curid=111987'
            }
        ]
    },
    {
        id: 'wen-zi-ziniang',
        author: '闻子将（张岱《西湖梦寻》引）',
        dynasty: '明',
        title: '湖上两浮屠',
        kind: '语',
        lines: [
            '湖上两浮屠',
            '保俶如美人',
            '雷峰如老衲'
        ],
        excerpt: false,
        gloss: '美人、老衲之喻，道出南北两岸双塔的气质之别。',
        sources: [
            {
                title: '《西湖梦寻》卷四',
                url: 'https://zh.wikisource.org/w/index.php?curid=761147'
            }
        ]
    }
];
export const XIHU_LANDMARKS = [
    {
        id: 'su-di-chun-xiao',
        name: '苏堤春晓',
        nameEn: 'Spring Dawn at Su Causeway',
        category: 'ten-scene',
        sceneId: 'su-di-chun-xiao',
        tier: 'core',
        coord: [
            30.24616,
            120.13321
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 4427429075
            },
            wikidata: 'Q135493302',
            wikidataCoord: [
                30.24621,
                120.13326
            ],
            note: '锚点为「苏堤春晓」御碑（historic=memorial），在压堤桥南侧约 20 米。'
        },
        elevation: {
            modelM: 10,
            note: '堤面近水面。'
        },
        feature: '苏堤南起南屏山下花港观鱼，北抵栖霞岭下曲院风荷与岳庙，全长 2.797 公里；六桥自南向北为映波、锁澜、望山、压堤、东浦、跨虹。',
        intro: '北宋元祐年间，苏轼知杭州，疏浚西湖，以淤泥和葑草筑成纵贯南北的长堤，后人以其姓命名。春日拂晓，堤上柳烟带露，六桥在薄雾中渐次醒来。',
        poemIds: [
            'wang-sudi',
            'yin-sudi',
            'su-yinhu'
        ],
        cameraIds: [
            'cam-sudi-lake',
            'cam-sudi-bridge'
        ],
        wiki: {
            title: '维基百科「苏堤」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=124921'
        }
    },
    {
        id: 'qu-yuan-feng-he',
        name: '曲院风荷',
        nameEn: 'Wind and Lotus at the Crooked Courtyard',
        category: 'ten-scene',
        sceneId: 'qu-yuan-feng-he',
        tier: 'core',
        coord: [
            30.25170,
            120.12891
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 975710351
            },
            wikidata: 'Q11090831',
            wikidataCoord: [
                30.25349,
                120.13073
            ],
            note: '锚点为公园面要素的几何中心；Wikidata 坐标偏向公园东南角，相距约 265 米。'
        },
        elevation: {
            modelM: 15
        },
        feature: '北山街 89 号，占地 28 公顷，1983 年整修后开放，有荷花品种 200 多个。御碑立于苏堤北侧跨虹桥畔，太湖石制，通高 2.33 米。',
        intro: '南宋时此地设官家麯院，制麯酿酒，荷花遍地，称「麯院荷风」；清康熙三十八年改题「曲院风荷」。盛夏清晨，风自荷间过，清香随人，红白相望。',
        poemIds: [
            'yang-wanli',
            'wang-quyuan',
            'liu-yong'
        ],
        cameraIds: [
            'cam-quyan-stele',
            'cam-quyan-pond'
        ],
        wiki: {
            title: '维基百科「曲院风荷」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=178805'
        }
    },
    {
        id: 'ping-hu-qiu-yue',
        name: '平湖秋月',
        nameEn: 'Autumn Moon over the Calm Lake',
        category: 'ten-scene',
        sceneId: 'ping-hu-qiu-yue',
        tier: 'core',
        coord: [
            30.25443,
            120.14147
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 13686504507
            },
            wikidata: 'Q11061137',
            wikidataCoord: [
                30.25436,
                120.14151
            ],
            note: '锚点为御碑亭。R63 的 ping 锚点是「孤山东南水院拟合点」，距此约 238 米，属工程拟合，需现场核对。'
        },
        elevation: {
            modelM: 17
        },
        feature: '孤山东南麓、白堤西南端的临水台榭，由御碑亭、八角亭与临湖平台组成，濒临外西湖。',
        intro: '此处旧为湖上赏月之地，清康熙三十八年题名后定为景址。秋夜天水一色，皓月初升，湖光潋滟，最宜凭栏静对。',
        poemIds: [
            'wang-pinghu',
            'su-yefan-5',
            'su-yefan-4'
        ],
        cameraIds: [
            'cam-pinghu-platform',
            'cam-pinghu-baidi',
            'cam-pinghu-lake'
        ],
        guideKey: 'ping',
        projectLocalM: [
            -14.1,
            866
        ],
        wiki: {
            title: '维基百科「平湖秋月」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=1098505'
        }
    },
    {
        id: 'duan-qiao-can-xue',
        name: '断桥残雪',
        nameEn: 'Lingering Snow on Broken Bridge',
        category: 'ten-scene',
        sceneId: 'duan-qiao-can-xue',
        tier: 'core',
        coord: [
            30.26090,
            120.14703
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 28538289
            },
            wikidata: 'Q11080709',
            wikidataCoord: [
                30.26056,
                120.14676
            ],
            note: '锚点为断桥桥段中心。'
        },
        elevation: {
            modelM: 10,
            structureM: 3.05,
            note: 'modelM 为水面像元；structureM 为 R63 工程桥高。'
        },
        feature: '白堤东端的桥，一端接北山街，一端沿白堤通往平湖秋月与孤山；现桥为 1921 年重建。桥畔有「云水光中」水榭和断桥残雪碑亭。',
        intro: '南宋时又名宝祐桥，也称段家桥。雪后初霁，自宝石山南望，向阳的桥面积雪先融，两端仍皑然，桥身似断非断，故名。民间传说中，许仙与白娘子在此相识。',
        poemIds: [
            'zhanghu',
            'yin-duanqiao'
        ],
        cameraIds: [
            'cam-duanqiao-baoshi',
            'cam-duanqiao-north',
            'cam-duanqiao-lake'
        ],
        guideKey: 'duan',
        projectLocalM: [
            676.671,
            1762.721
        ],
        wiki: {
            title: '维基百科「断桥」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=1063929'
        }
    },
    {
        id: 'liu-lang-wen-ying',
        name: '柳浪闻莺',
        nameEn: 'Orioles Singing in the Willows',
        category: 'ten-scene',
        sceneId: 'liu-lang-wen-ying',
        tier: 'core',
        coord: [
            30.24190,
            120.15108
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 1468743758
            },
            wikidata: 'Q11109951',
            wikidataCoord: [
                30.24591,
                120.15299
            ],
            note: '锚点为 OSM 观景节点，在公园中南部；Wikidata 坐标靠近公园北端，相距约 480 米。公园面要素为 relation 13132005。'
        },
        elevation: {
            modelM: 16
        },
        feature: '西湖东南岸的开放园林，南起清波门外，北至涌金门下，占地约 21 公顷；公园北部有钱王祠。',
        intro: '柳浪闻莺前身是南宋的御花园聚景园。沿堤柳丝千缕，风过如浪，黄鹂鸣啭其间，故名。春晓最宜，柳色初黄，莺声乍起。',
        poemIds: [
            'wang-liulang',
            'zhangdai-liulang'
        ],
        cameraIds: [
            'cam-liulang-leifeng',
            'cam-liulang-qianwang'
        ],
        wiki: {
            title: '维基百科「柳浪闻莺」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=176807'
        }
    },
    {
        id: 'hua-gang-guan-yu',
        name: '花港观鱼',
        nameEn: 'Viewing Fish at Flower Pond',
        category: 'ten-scene',
        sceneId: 'hua-gang-guan-yu',
        tier: 'core',
        coord: [
            30.23439,
            120.13739
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 1881729397
            },
            wikidata: 'Q15896666',
            wikidataCoord: [
                30.23436,
                120.13729
            ],
            note: '锚点为 OSM 观景节点。'
        },
        elevation: {
            modelM: 13
        },
        feature: '苏堤映波桥以北、花港公园内的鱼池，红鲤数千尾；公园中心为牡丹亭，侧旁遍植牡丹。',
        intro: '花港本是花家山流下的小溪。清康熙三十八年御题景名，建亭于苏堤映波桥之北。今日游人以投饵观鲤为乐，春时牡丹与柳色相映。',
        poemIds: [
            'wang-huagang',
            'zhangdai-huagang'
        ],
        cameraIds: [
            'cam-huagang-pond',
            'cam-huagang-yingbo'
        ],
        wiki: {
            title: '维基百科「花港观鱼」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=179662'
        }
    },
    {
        id: 'san-tan-yin-yue',
        name: '三潭印月',
        nameEn: 'Three Ponds Mirroring the Moon',
        category: 'ten-scene',
        sceneId: 'san-tan-yin-yue',
        tier: 'core',
        coord: [
            30.24124,
            120.14048
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'relation',
                id: 5740510
            },
            wikidata: 'Q10866444',
            wikidataCoord: [
                30.24161,
                120.13923
            ],
            note: '锚点为小瀛洲岛面要素的几何中心；三塔另见 san-tan-shi-ta；R63 的 san 锚点是小瀛洲东侧码头，见 san-tan-pier。'
        },
        elevation: {
            modelM: 9
        },
        feature: '小瀛洲在外西湖西南水面，占地 7.07 公顷，水域占 60.48%，呈田字形，岛中有湖。岛南水中三座石塔呈等边三角形，边长 62 米。',
        intro: '北宋元祐年间苏轼疏浚西湖，立三塔于湖中；明万历间取葑泥绕潭筑埂为放生池，遂成湖中有岛、岛中有湖的格局。月夜中，塔影、天上之月与湖中之月相互交融。',
        poemIds: [
            'wang-santan',
            'yin-santan'
        ],
        cameraIds: [
            'cam-santan-ting',
            'cam-santan-lake',
            'cam-santan-huagang'
        ],
        wiki: {
            title: '维基百科「三潭印月」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=178950'
        }
    },
    {
        id: 'lei-feng-xi-zhao',
        name: '雷峰夕照',
        nameEn: 'Leifeng Pagoda in Evening Glow',
        category: 'ten-scene',
        sceneId: 'lei-feng-xi-zhao',
        tier: 'core',
        coord: [
            30.23388,
            120.14501
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 229726934
            },
            wikidata: 'Q1155765',
            wikidataCoord: [
                30.23389,
                120.14500
            ],
            note: '锚点为雷峰塔塔基轮廓中心。'
        },
        elevation: {
            modelM: 47,
            structureM: 71.679,
            note: 'structureM 为新塔总高：保护罩 9.7 米、塔身约 45 米、塔刹 16.1 米。'
        },
        feature: '夕照山巅五层八面的楼阁式塔。原塔为五代吴越王钱俶所建，1924 年坍塌；新塔 2002 年 10 月 25 日竣工，覆护旧塔遗址。',
        intro: '雷峰塔与北岸宝石山上的保俶塔南北对峙。夕阳西坠，塔影横空，余晖染赭山体与塔身，自湖上东望最胜。',
        poemIds: [
            'yin-leifeng',
            'wen-zi-ziniang'
        ],
        cameraIds: [
            'cam-leifeng-changqiao',
            'cam-leifeng-lake',
            'cam-leifeng-foot'
        ],
        guideKey: 'lei',
        projectLocalM: [
            482.67,
            -1232.05
        ],
        wiki: {
            title: '维基百科「雷峰塔」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=66055'
        }
    },
    {
        id: 'shuang-feng-cha-yun',
        name: '双峰插云',
        nameEn: 'Twin Peaks Piercing the Clouds',
        category: 'ten-scene',
        sceneId: 'shuang-feng-cha-yun',
        tier: 'core',
        coord: [
            30.24993,
            120.11810
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 1468743763
            },
            wikidata: 'Q10911978',
            wikidataCoord: [
                30.24983,
                120.11795
            ],
            note: '锚点为洪春桥畔景碑亭一带的观景节点。北高峰峰顶在合法边界以西，见 XIHU_OUT_OF_BOUNDS_REFERENCES。'
        },
        elevation: {
            modelM: 22
        },
        feature: '南高峰与北高峰遥相对峙，峰顶古塔早已不存；南高峰海拔 257 米，北高峰海拔 314 米。清康熙帝题名后建景碑亭于洪春桥畔。',
        intro: '「春秋佳日，岚翠雾白，塔尖入云，时隐时显，远望气势甚佳。」雨后初霁，自湖上西北望，双峰出没于云气之间。',
        poemIds: [
            'wang-shuangfeng',
            'bai-taoguang'
        ],
        cameraIds: [
            'cam-shuangfeng-stele',
            'cam-shuangfeng-fenghuang',
            'cam-shuangfeng-lake'
        ],
        wiki: {
            title: '维基百科「双峰插云」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=3200709'
        }
    },
    {
        id: 'nan-ping-wan-zhong',
        name: '南屏晚钟',
        nameEn: 'Evening Bell Ringing on Nanping Hill',
        category: 'ten-scene',
        sceneId: 'nan-ping-wan-zhong',
        tier: 'core',
        coord: [
            30.23143,
            120.14395
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 676314612
            },
            wikidata: 'Q10907489',
            wikidataCoord: [
                30.23175,
                120.14439
            ],
            note: '锚点为「南屏晚钟」景区面要素的几何中心，含净慈寺前碑亭。'
        },
        elevation: {
            modelM: 21
        },
        feature: '净慈寺门右的「南屏晚钟」碑亭。南屏山多空穴怪石，暮钟一击，回荡互激，旧时声闻十余里。',
        intro: '明洪武年间铸巨钟，每日傍晚钟声在群山碧空中回荡；康熙题名后建碑亭于寺门外。日暮沿南山路而行，钟声出林，湖山俱暝。',
        poemIds: [
            'wang-nanping',
            'zhangdai-nanping'
        ],
        cameraIds: [
            'cam-nanping-gate',
            'cam-nanping-yingbo',
            'cam-nanping-lake'
        ],
        wiki: {
            title: '维基百科「净慈寺」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=1122477'
        }
    },
    {
        id: 'san-tan-shi-ta',
        name: '三潭石塔',
        category: 'ten-scene',
        sceneId: 'san-tan-yin-yue',
        tier: 'supporting',
        coord: [
            30.23941,
            120.13974
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 9025997767
            },
            note: 'OSM 以单个 artwork 节点标注塔群；三塔各自塔心未逐一实测。立于水中，步行不可达。'
        },
        elevation: {
            modelM: 10,
            structureM: 2.5,
            note: 'structureM 为塔高，露出水面约 2 米。'
        },
        feature: '小瀛洲以南湖面上的三座石塔，青石砌筑，塔身球形中空，周身开五个圆孔。',
        intro: '三塔仿渔灯之形，旧时塔腹可置烛火。月夜烛光透孔映水，与月影相叠，是为「三潭印月」。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'san-tan-pier',
        name: '三潭印月码头',
        category: 'pier',
        tier: 'supporting',
        coord: [
            30.24097,
            120.14216
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 13207828924
            },
            note: '小瀛洲东侧的游船码头（amenity=ferry_terminal）。'
        },
        elevation: {
            modelM: 7,
            note: '栈桥伸入水面，modelM 为水面像元。'
        },
        feature: '小瀛洲东侧的上岛码头。',
        intro: '由湖滨或花港出发的上岛游船多在此停靠；当日船班与返程码头须现场确认。',
        poemIds: [],
        cameraIds: [],
        guideKey: 'san',
        projectLocalM: [
            204.935,
            -448.372
        ]
    },
    {
        id: 'gu-shan',
        name: '孤山',
        nameEn: 'Solitary Hill',
        category: 'island',
        tier: 'core',
        coord: [
            30.25419,
            120.13778
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 9035381272
            },
            wikidata: 'Q10122551',
            wikidataCoord: [
                30.25300,
                120.13750
            ],
            note: '锚点为 OSM 岛屿标注点；Wikidata 坐标精度较低。'
        },
        elevation: {
            modelM: 35,
            officialM: 35
        },
        feature: '外西湖中最大的岛屿，海拔 35 米，面积约 0.22 平方公里，为栖霞岭的支脉；东以白堤、西以西泠桥与湖岸相连。',
        intro: '孤山不高而古迹密布。北宋隐士林逋葬于山北麓，人称和靖先生，一句「疏影横斜水清浅，暗香浮动月黄昏」使孤山梅影成为千古意象。',
        poemIds: [
            'linbu',
            'bai-xihuwangui'
        ],
        cameraIds: [
            'cam-gushan-xiling',
            'cam-gushan-plum'
        ],
        wiki: {
            title: '维基百科「西湖」孤山一节',
            url: 'https://zh.wikipedia.org/w/index.php?curid=9235'
        }
    },
    {
        id: 'fang-he-ting',
        name: '放鹤亭',
        category: 'pavilion',
        tier: 'supporting',
        coord: [
            30.25569,
            120.13866
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 13325617620
            },
            note: '锚点取亭旁的「林和靖处士之墓」节点。'
        },
        elevation: {
            modelM: 24
        },
        feature: '孤山北麓的亭，亭内《舞鹤赋》刻石为杭州市文物保护单位。',
        intro: '观梅与凭吊和靖先生之所，冬雪初晴时枝影横斜最可入画。',
        poemIds: [
            'linbu'
        ],
        cameraIds: [],
        wiki: {
            title: '维基百科「放鹤亭」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=5003870'
        }
    },
    {
        id: 'xi-ling-yin-she',
        name: '西泠印社',
        category: 'museum',
        tier: 'supporting',
        coord: [
            30.25279,
            120.13550
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 775019817
            },
            wikidata: 'Q6145857',
            wikidataCoord: [
                30.25310,
                120.13500
            ]
        },
        elevation: {
            modelM: 19
        },
        feature: '孤山路 31 号西泠桥旁，1904 年由丁仁、王禔、叶铭、厉良玉、吴隐等创建，吴昌硕为首任社长；全国重点文物保护单位。',
        intro: '「天下第一名社」，研究金石篆刻的百年学术团体，今存名家石刻与摩崖题记。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「西泠印社」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=178944'
        }
    },
    {
        id: 'wen-lan-ge',
        name: '文澜阁',
        category: 'museum',
        tier: 'supporting',
        coord: [
            30.25299,
            120.13822
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 5311551422
            },
            wikidata: 'Q11080062',
            wikidataCoord: [
                30.25330,
                120.13786
            ]
        },
        elevation: {
            modelM: 17
        },
        feature: '孤山南麓、浙江省博物馆孤山馆区西部的藏书阁；始建于清乾隆四十七年（1782 年），是珍藏《四库全书》的南三阁中唯一幸存的一座。',
        intro: '清代为珍藏《四库全书》而建的藏书阁，今属浙江省博物馆孤山馆区，是孤山人文景观的一处静所。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「文澜阁」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=543142'
        }
    },
    {
        id: 'bao-chu-ta',
        name: '保俶塔',
        nameEn: 'Baochu Pagoda',
        category: 'pagoda',
        tier: 'core',
        coord: [
            30.26334,
            120.14338
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 5312284654
            },
            wikidata: 'Q977249',
            wikidataCoord: [
                30.26333,
                120.14361
            ],
            note: 'Wikidata 坐标偏东约 22 米。'
        },
        elevation: {
            modelM: 74,
            structureM: 45.3
        },
        feature: '宝石山山顶的实心塔，八面七级，高 45.3 米，底层边长 3.26 米；始建年代有争议，一般在北宋开宝年间（968 至 976 年）；全国重点文物保护单位。',
        intro: '塔身纤秀，立于赭色岩壁之上。明人有「保俶如美人，雷峰如老衲」之目。清晨或傍晚山岩含霞，最宜从白堤仰望。',
        poemIds: [
            'wen-zi-ziniang'
        ],
        cameraIds: [
            'cam-baochu-baidi',
            'cam-baochu-peak'
        ],
        wiki: {
            title: '维基百科「保俶塔」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=543533'
        }
    },
    {
        id: 'bao-shi-shan',
        name: '宝石山',
        nameEn: 'Baoshi Hill',
        category: 'hill',
        tier: 'core',
        coord: [
            30.26242,
            120.14141
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 5580634142
            },
            wikidata: 'Q10949462',
            wikidataCoord: [
                30.26260,
                120.14172
            ]
        },
        elevation: {
            modelM: 87,
            officialM: 78,
            note: 'officialM 取 Wikidata 标高；维基百科正文称「山高二百米」，与之不符，不采用。'
        },
        feature: '西湖北侧小山，南临西湖，东、北为市区，西接葛岭；山岩含氧化铁呈赭红色，「宝石流霞」列为新西湖十景之一。',
        intro: '自山顶南望，白堤一痕，湖面如镜，是俯瞰断桥与白堤的最佳高处。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「宝石山」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=543507'
        }
    },
    {
        id: 'ge-ling',
        name: '葛岭',
        category: 'hill',
        tier: 'supporting',
        coord: [
            30.26169,
            120.13650
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 5580634141
            },
            note: '锚点为「葛岭（东峰）」山顶节点。'
        },
        elevation: {
            modelM: 113
        },
        feature: '宝石山以西的山岭，是北山街一带的天际线主体。',
        intro: '宝石山西面的山岭，与宝石山同为西湖北侧天际线的主体。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'hu-xin-ting',
        name: '湖心亭',
        nameEn: 'Mid-lake Pavilion',
        category: 'island',
        tier: 'core',
        coord: [
            30.24859,
            120.13966
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 30086285
            },
            wikidata: 'Q28416055',
            wikidataCoord: [
                30.24833,
                120.13972
            ],
            note: '锚点为亭的建筑面要素中心；岛屿标注点为 node 9035381271。'
        },
        elevation: {
            modelM: 10
        },
        feature: '三潭印月以北外西湖中的小岛，面积 0.52 公顷，环岛皆水；不接待大型游船，须雇船或自划船上岛。',
        intro: '明嘉靖三十一年，知府孙孟在湖心寺旧址填湖筑岛建亭，初名振鹭亭。张岱《湖心亭看雪》记「湖上影子，惟长堤一痕，湖心亭一点」，使此亭雪景名传于世。',
        poemIds: [
            'zhangdai-xue'
        ],
        cameraIds: [
            'cam-huxinting-ring',
            'cam-huxinting-snow'
        ],
        wiki: {
            title: '维基百科「湖心亭」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=5519225'
        }
    },
    {
        id: 'qian-tang-men',
        name: '钱塘门',
        category: 'gate',
        tier: 'core',
        coord: [
            30.26027,
            120.15325
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 1254131846
            },
            wikidata: 'Q15939701',
            wikidataCoord: [
                30.26000,
                120.15400
            ],
            note: '锚点为「古钱塘门遗址」节点；门址一带另见公园面要素 way 399028949。'
        },
        elevation: {
            modelM: 15
        },
        feature: '杭州古城西门之一，始建于南宋绍兴十八年（1148 年）。1913 年拆城筑路，门与城墙不存，旧址在今庆春路与湖滨路交叉处。',
        intro: '旧时往灵隐、天竺进香者皆由此出入，故有「钱塘门外香篮儿」之民谣。城门既撤，湖滨一带遂与市区相连。',
        poemIds: [
            'bai-yijiangnan',
            'bai-qiantang'
        ],
        cameraIds: [
            'cam-qiantang-ruin'
        ],
        wiki: {
            title: '维基百科「钱塘门」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=3081982'
        }
    },
    {
        id: 'hu-bin',
        name: '湖滨步行街',
        category: 'district',
        tier: 'core',
        coord: [
            30.25602,
            120.15800
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'relation',
                id: 13161114
            },
            note: '锚点为步行街面要素的几何中心。'
        },
        elevation: {
            modelM: 18
        },
        feature: '西湖东岸的步行街区；自北而南排列着六公园至一公园的滨湖绿地，集贤亭临水而立。',
        intro: '湖滨是城与湖相接之处。西望孤山与保俶塔横于水面，「山外青山楼外楼」写的正是这片湖山。',
        poemIds: [
            'lin-sheng',
            'bai-chunti'
        ],
        cameraIds: [
            'cam-hubin-yigongyuan'
        ]
    },
    {
        id: 'yi-gong-yuan',
        name: '一公园',
        category: 'park',
        tier: 'supporting',
        coord: [
            30.25228,
            120.15688
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'relation',
                id: 13132001
            },
            note: '锚点为公园面要素的几何中心。'
        },
        elevation: {
            modelM: 12
        },
        feature: '湖滨南段的滨湖公园，是隔外湖西望苏堤与雷峰塔的起点。',
        intro: '湖滨诸公园中最靠南的一座，柳荫下石栏临水，晨昏皆宜静看湖面。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'liu-gong-yuan',
        name: '六公园',
        category: 'park',
        tier: 'supporting',
        coord: [
            30.26117,
            120.15230
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'relation',
                id: 13131996
            },
            note: '锚点为公园面要素的几何中心。'
        },
        elevation: {
            modelM: 13
        },
        feature: '湖滨北端的公园，北临圣塘闸亭，西望断桥。',
        intro: '湖滨与北山街在此相接，是环湖步道的转角。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'ji-xian-ting',
        name: '集贤亭',
        category: 'pavilion',
        tier: 'supporting',
        coord: [
            30.25314,
            120.15699
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 5311554022
            }
        },
        elevation: {
            modelM: 15
        },
        feature: '一公园北侧临水的亭。',
        intro: '自亭前西望，外湖开阔，孤山与苏堤依次入画。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'wang-hu-lou',
        name: '望湖楼',
        category: 'building',
        tier: 'supporting',
        coord: [
            30.26230,
            120.14903
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 706867359
            },
            note: '锚点为名为「望湖楼」的建筑面要素中心。'
        },
        elevation: {
            modelM: 17
        },
        feature: '北山街东段、断桥东北的临湖楼房。',
        intro: '苏轼《六月二十七日望湖楼醉书》咏楼前骤雨：「黑云翻墨未遮山，白雨跳珠乱入船。」',
        poemIds: [
            'su-wanghu'
        ],
        cameraIds: [
            'cam-wanghulou'
        ]
    },
    {
        id: 'sheng-tang-zha',
        name: '圣塘闸亭',
        category: 'building',
        tier: 'supporting',
        coord: [
            30.26264,
            120.15182
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 109882463
            },
            note: '锚点为建筑面要素中心。'
        },
        elevation: {
            modelM: 11
        },
        feature: '湖滨最北端的闸亭。',
        intro: '湖滨北口的标志，往西即断桥与白堤。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'xin-xin-fan-dian',
        name: '新新饭店',
        category: 'hotel',
        tier: 'supporting',
        coord: [
            30.25818,
            120.13903
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 706922787
            },
            note: '锚点为建筑面要素中心。'
        },
        elevation: {
            modelM: 16
        },
        feature: '北山街临湖的历史饭店。',
        intro: '自临湖一侧东望断桥，是「沿北山街看断桥」游线的中途停留点。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'yong-jin-men',
        name: '涌金门',
        category: 'gate',
        tier: 'supporting',
        coord: [
            30.24969,
            120.15600
        ],
        proof: {
            status: 'indicative',
            osm: {
                kind: 'relation',
                id: 18768383
            },
            wikidata: 'Q11151794',
            wikidataCoord: [
                30.24649,
                120.16054
            ],
            note: '锚点为名为「涌金门」的公交站路线中心，仅作位置示意，并非城门遗址；Wikidata 坐标在其以东约 560 米。'
        },
        elevation: {
            modelM: 16
        },
        feature: '杭州古城西门之一，1913 年与钱塘门、清波门一同拆城筑路。',
        intro: '柳浪闻莺公园北至涌金门下，门虽不存，其名仍沿用为这一带湖岸的地名。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'qing-bo-men',
        name: '清波门',
        category: 'gate',
        tier: 'supporting',
        coord: [
            30.24071,
            120.15353
        ],
        proof: {
            status: 'indicative',
            osm: {
                kind: 'node',
                id: 12627949112
            },
            wikidata: 'Q15955672',
            wikidataCoord: [
                30.24000,
                120.15400
            ],
            note: '锚点为名为「清波门」的公交站节点，仅作位置示意，并非城门遗址。'
        },
        elevation: {
            modelM: 20
        },
        feature: '杭州古城西门之一，南宋时取「清波」之名；因有暗沟引湖水入城，俗称暗门。1913 年拆城后改建南山路，故址立有石碑。',
        intro: '清波门一带旧为文人墨客与书画家寓居之地。门通南山，古时柴炭多由此运入，故有「清波门外柴担儿」之民谣。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「清波门」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=3081535'
        }
    },
    {
        id: 'bai-di',
        name: '白堤',
        nameEn: 'Bai Causeway',
        category: 'causeway',
        tier: 'core',
        coord: [
            30.25896,
            120.14534
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 28538286
            },
            wikidata: 'Q16935921',
            wikidataCoord: [
                30.25694,
                120.14364
            ],
            note: '锚点为白堤东段的桥面要素中心；Wikidata 坐标在西段。'
        },
        elevation: {
            modelM: 10,
            note: 'modelM 为水面像元。'
        },
        feature: '东起断桥，经锦带桥，西止平湖秋月，长约二里。旧称白沙堤，唐代已见诸吟咏；宋、明又称孤山路、十锦塘。',
        intro: '白居易「最爱湖东行不足，绿杨阴里白沙堤」即咏此堤。后人常把它与白居易在今白沙路一带兴修的白公堤相混，当年的白公堤现已不存。',
        poemIds: [
            'bai-qiantang'
        ],
        cameraIds: [],
        wiki: {
            title: '维基百科「白堤」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=208160'
        }
    },
    {
        id: 'jin-dai-qiao',
        name: '锦带桥',
        category: 'bridge',
        tier: 'supporting',
        coord: [
            30.25701,
            120.14366
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 28538285
            }
        },
        elevation: {
            modelM: 10,
            structureM: 4.2,
            note: 'structureM 为 R63 工程桥高。'
        },
        feature: '白堤中段的桥，白堤上两座桥之一（另一为断桥）。',
        intro: '立桥上东望断桥、西望孤山，是白堤的中点。',
        poemIds: [],
        cameraIds: [],
        projectLocalM: [
            352.2895,
            1331.836
        ]
    },
    {
        id: 'xi-ling-qiao',
        name: '西泠桥',
        category: 'bridge',
        tier: 'supporting',
        coord: [
            30.25405,
            120.13395
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 28538250
            },
            wikidata: 'Q15896266'
        },
        elevation: {
            modelM: 14
        },
        feature: '孤山西侧的石拱桥，连接北山路与孤山；桥北有苏小小墓与慕才亭，桥南有秋瑾墓及汉白玉雕像。',
        intro: '过桥即入孤山，东望孤山，西接北山街。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「西泠桥」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=1079909'
        }
    },
    {
        id: 'kua-hong-qiao',
        name: '跨虹桥',
        category: 'bridge',
        tier: 'supporting',
        coord: [
            30.25278,
            120.13127
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 30072125
            }
        },
        elevation: {
            modelM: 14,
            structureM: 6,
            note: 'structureM 为 R63 工程桥高。'
        },
        feature: '苏堤最北的桥，北侧即曲院风荷与御碑。',
        intro: '自苏堤北端入堤的第一座桥。',
        poemIds: [],
        cameraIds: [],
        projectLocalM: [
            -840.094,
            862.6115
        ]
    },
    {
        id: 'dong-pu-qiao',
        name: '东浦桥',
        category: 'bridge',
        tier: 'supporting',
        coord: [
            30.25061,
            120.13192
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 30075392
            }
        },
        elevation: {
            modelM: 12,
            structureM: 6,
            note: 'structureM 为 R63 工程桥高。'
        },
        feature: '苏堤自北向南第二桥。',
        intro: '清晨在桥上东望，可见日出外湖。',
        poemIds: [],
        cameraIds: [],
        projectLocalM: [
            -777.868,
            622.1405
        ]
    },
    {
        id: 'ya-di-qiao',
        name: '压堤桥',
        category: 'bridge',
        tier: 'supporting',
        coord: [
            30.24638,
            120.13336
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 30072130
            }
        },
        elevation: {
            modelM: 10,
            structureM: 6,
            note: 'structureM 为 R63 工程桥高。'
        },
        feature: '苏堤自北向南第三桥，苏堤春晓御碑亭在其南侧。',
        intro: '苏堤春晓碑亭所在，是纵走苏堤的中点。',
        poemIds: [],
        cameraIds: [],
        projectLocalM: [
            -639.2825,
            152.5835
        ]
    },
    {
        id: 'wang-shan-qiao',
        name: '望山桥',
        category: 'bridge',
        tier: 'supporting',
        coord: [
            30.24140,
            120.13481
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 30072139
            }
        },
        elevation: {
            modelM: 10,
            structureM: 6,
            note: 'structureM 为 R63 工程桥高。'
        },
        feature: '苏堤自北向南第四桥。',
        intro: '在桥上西望西山，苏堤中段的视野至此放开。',
        poemIds: [],
        cameraIds: [],
        projectLocalM: [
            -500.0235,
            -399.307
        ]
    },
    {
        id: 'suo-lan-qiao',
        name: '锁澜桥',
        category: 'bridge',
        tier: 'supporting',
        coord: [
            30.23692,
            120.13636
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 30072144
            }
        },
        elevation: {
            modelM: 10,
            structureM: 6,
            note: 'structureM 为 R63 工程桥高。'
        },
        feature: '苏堤自北向南第五桥。',
        intro: '过桥时东望小瀛洲，堤上柳色与湖中岛影相接。',
        poemIds: [],
        cameraIds: [],
        projectLocalM: [
            -350.634,
            -895.8135
        ]
    },
    {
        id: 'ying-bo-qiao',
        name: '映波桥',
        category: 'bridge',
        tier: 'supporting',
        coord: [
            30.23296,
            120.13868
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 30072147
            }
        },
        elevation: {
            modelM: 10,
            structureM: 6,
            note: 'structureM 为 R63 工程桥高。'
        },
        feature: '苏堤最南的桥，北为花港观鱼亭故址，南接南山路。',
        intro: '自苏堤南端入堤的第一座桥，也是夕照时分回望苏堤的起点。',
        poemIds: [],
        cameraIds: [],
        guideKey: 'su',
        projectLocalM: [
            -126.74,
            -1335.25
        ]
    },
    {
        id: 'xi-zhao-shan',
        name: '夕照山',
        category: 'hill',
        tier: 'supporting',
        coord: [
            30.23397,
            120.14389
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 5580634151
            },
            note: '锚点为山顶节点。'
        },
        elevation: {
            modelM: 48
        },
        feature: '雷峰塔所在的山体，为南屏山支脉。',
        intro: '雷峰塔立于山巅，山北即外湖。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'nan-gao-feng',
        name: '南高峰',
        nameEn: 'South High Peak',
        category: 'hill',
        tier: 'core',
        coord: [
            30.22402,
            120.11759
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 5162287122
            },
            wikidata: 'Q10909348',
            wikidataCoord: [
                30.22408,
                120.11784
            ]
        },
        elevation: {
            modelM: 238,
            officialM: 257,
            note: 'officialM 取 OSM ele 标签与维基百科；SRTM 30 米像元低于峰顶标高。'
        },
        feature: '海拔 257 米，与北高峰合称「双峰」。',
        intro: '登上山巅向东俯瞰，西湖全景历历在目。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「双峰插云」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=3200709'
        }
    },
    {
        id: 'feng-huang-shan',
        name: '凤凰山',
        category: 'hill',
        tier: 'supporting',
        coord: [
            30.22380,
            120.15466
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 4944239421
            },
            note: '锚点为山顶节点。'
        },
        elevation: {
            modelM: 168,
            officialM: 174,
            note: 'officialM 取 OSM ele 标签。'
        },
        feature: '西湖南侧群山之一。',
        intro: '王洧《两峰插云》有「试向凤凰山上望」之句，此处即古人眺望双峰的地点。',
        poemIds: [
            'wang-shuangfeng'
        ],
        cameraIds: []
    },
    {
        id: 'nan-ping-shan',
        name: '南屏山',
        category: 'hill',
        tier: 'supporting',
        coord: [
            30.22878,
            120.14437
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 13805834563
            },
            wikidata: 'Q124289443',
            note: '锚点为山顶节点。'
        },
        elevation: {
            modelM: 94
        },
        feature: '净慈寺后山，多空穴怪石，钟声经石穴回荡互激。',
        intro: '雷峰为南屏山支脉，净慈寺在其北麓。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'jing-ci-si',
        name: '净慈寺',
        category: 'temple',
        tier: 'core',
        coord: [
            30.23132,
            120.14434
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 4427428610
            },
            wikidata: 'Q6202297',
            wikidataCoord: [
                30.23116,
                120.14455
            ]
        },
        elevation: {
            modelM: 23
        },
        feature: '后周显德元年（954 年）吴越王钱弘俶为永明延寿禅师所建，初号慧日永明院；南宋称净慈报恩光孝禅寺，为禅宗五山之一。',
        intro: '杨万里《晓出净慈寺送林子方》咏此处六月荷花。寺门右即「南屏晚钟」碑亭，殿前有运木古井。',
        poemIds: [
            'yang-wanli',
            'wang-nanping'
        ],
        cameraIds: [],
        wiki: {
            title: '维基百科「净慈寺」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=1122477'
        }
    },
    {
        id: 'chang-qiao',
        name: '长桥公园',
        category: 'park',
        tier: 'supporting',
        coord: [
            30.23356,
            120.14964
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 976816615
            },
            note: '锚点为公园面要素的几何中心。'
        },
        elevation: {
            modelM: 12
        },
        feature: '西湖南岸、雷峰塔以东的滨湖公园。',
        intro: '「长桥望塔」自此起步：先隔水西望雷峰塔，再沿南山路走到塔下。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'wu-shan',
        name: '吴山',
        category: 'hill',
        tier: 'supporting',
        coord: [
            30.23911,
            120.16008
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 4944243306
            },
            wikidata: 'Q10919462',
            note: '锚点为山顶节点。'
        },
        elevation: {
            modelM: 72,
            note: '维基百科记吴山最高峰紫阳山海拔 98 米。'
        },
        feature: '西湖南山延伸入城的尾部，山势平缓，由紫阳山、城隍山、伍公山等十多个山头组成。',
        intro: '山上多古树与庙观，「吴山天风」列为西湖新十景之一。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「吴山」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=295797'
        }
    },
    {
        id: 'cheng-huang-ge',
        name: '城隍阁',
        category: 'pavilion',
        tier: 'supporting',
        coord: [
            30.23889,
            120.15993
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 399030896
            },
            wikidata: 'Q10930133',
            note: '锚点为建筑面要素中心。'
        },
        elevation: {
            modelM: 76,
            structureM: 41.6
        },
        feature: '吴山上的七层楼阁，高 41.6 米，建筑面积 3789 平方米。',
        intro: '登阁北望西湖，是南岸俯瞰全湖的观景点。',
        poemIds: [],
        cameraIds: [
            'cam-chenghuang'
        ]
    },
    {
        id: 'qian-wang-ci',
        name: '钱王祠',
        category: 'temple',
        tier: 'supporting',
        coord: [
            30.24525,
            120.15326
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 979207106
            },
            wikidata: 'Q15943594',
            wikidataCoord: [
                30.24500,
                120.15306
            ]
        },
        elevation: {
            modelM: 15
        },
        feature: '柳浪闻莺公园内，始建于北宋熙宁十年（1077 年），原称表忠观；2003 年重建，占地 11300 平方米。',
        intro: '供奉吴越国三世五代国王，苏轼为作《表忠观碑记》。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「钱王祠」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=2850308'
        }
    },
    {
        id: 'qian-wang-ci-pier',
        name: '钱王祠码头',
        category: 'pier',
        tier: 'supporting',
        coord: [
            30.24553,
            120.15195
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 9742547351
            },
            note: '栈桥伸入水面。'
        },
        elevation: {
            modelM: 10,
            note: 'modelM 为水面像元。'
        },
        feature: '柳浪闻莺公园北的游船码头。',
        intro: '湖东南岸的上船点，西望苏堤春晓碑亭一带。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'er-gong-yuan-pier',
        name: '二公园码头',
        category: 'pier',
        tier: 'supporting',
        coord: [
            30.25454,
            120.15749
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 26199636
            }
        },
        elevation: {
            modelM: 15
        },
        feature: '湖滨二公园的游船码头。',
        intro: '湖滨上岛游船的出发码头之一，当日船班须现场确认。',
        poemIds: [],
        cameraIds: []
    },
    {
        id: 'yue-wang-miao',
        name: '岳王庙',
        category: 'temple',
        tier: 'supporting',
        coord: [
            30.25474,
            120.12977
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'way',
                id: 435906176
            },
            wikidata: 'Q579874',
            wikidataCoord: [
                30.25414,
                120.13016
            ]
        },
        elevation: {
            modelM: 21
        },
        feature: '栖霞岭下、苏堤北端西侧，是纪念岳飞的庙宇，亦为岳飞墓所在地。',
        intro: '苏堤北端西侧，自曲院风荷、跨虹桥步行可到。',
        poemIds: [],
        cameraIds: [],
        wiki: {
            title: '维基百科「岳飞庙」',
            url: 'https://zh.wikipedia.org/w/index.php?curid=1469517'
        }
    },
    {
        id: 'guo-zhuang',
        name: '郭庄',
        category: 'garden',
        tier: 'supporting',
        coord: [
            30.24590,
            120.12759
        ],
        proof: {
            status: 'osm',
            osm: {
                kind: 'node',
                id: 4500306808
            },
            wikidata: 'Q15938744',
            wikidataCoord: [
                30.24578,
                120.12747
            ]
        },
        elevation: {
            modelM: 13
        },
        feature: '苏堤以西、曲院风荷以南的一处园林。',
        intro: '自曲院风荷南行即到，可顺路一并游览。',
        poemIds: [],
        cameraIds: []
    }
];
export const XIHU_CAMERAS = [
    {
        id: 'cam-sudi-lake',
        label: '湖上回望苏堤',
        subject: 'su-di-chun-xiao',
        target: 'su-di-chun-xiao',
        eye: [
            30.24920,
            120.13660
        ],
        stand: 'water',
        eyeAltM: 11.2,
        eyeHeightM: 1.2,
        targetAltM: 12,
        distanceM: 469.4,
        yawDeg: 223.9,
        pitchDeg: 0.1,
        fovDeg: 40,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring'
        ],
        weather: [
            'mist',
            'clear'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '自外湖水面西望，桃柳夹堤在逆光晨雾中成剪影，堤后北山层叠。'
    },
    {
        id: 'cam-sudi-bridge',
        label: '压堤桥南望',
        subject: 'su-di-chun-xiao',
        target: 'wang-shan-qiao',
        eye: [
            30.24638,
            120.13336
        ],
        stand: 'bridge',
        eyeAltM: 17.6,
        eyeHeightM: 1.6,
        targetAltM: 13,
        distanceM: 571.0,
        yawDeg: 165.9,
        pitchDeg: -0.5,
        fovDeg: 50,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring'
        ],
        weather: [
            'clear',
            'mist'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '立压堤桥上南望，桥影相接，尽得苏堤纵深感。'
    },
    {
        id: 'cam-quyan-stele',
        label: '跨虹桥畔望荷',
        subject: 'qu-yuan-feng-he',
        target: 'qu-yuan-feng-he',
        eye: [
            30.25278,
            120.13127
        ],
        stand: 'bridge',
        eyeAltM: 17.6,
        eyeHeightM: 1.6,
        targetAltM: 16,
        distanceM: 256.5,
        yawDeg: 242.1,
        pitchDeg: -0.4,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'summer'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '御碑在桥畔。晨光初起时自桥上西南望，荷叶承露，远山为屏。'
    },
    {
        id: 'cam-quyan-pond',
        label: '荷池低机位',
        subject: 'qu-yuan-feng-he',
        target: 'qu-yuan-feng-he',
        eye: [
            30.25161,
            120.12690
        ],
        stand: 'shore',
        eyeAltM: 17.1,
        eyeHeightM: 1.1,
        targetAltM: 16,
        distanceM: 193.3,
        yawDeg: 87.0,
        pitchDeg: -0.3,
        fovDeg: 38,
        aspect: '16:9',
        shot: 'medium',
        yuan: 'pingyuan',
        seasons: [
            'summer'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '镜头贴近水面，取荷花与荷叶，背景虚化成一片青碧。'
    },
    {
        id: 'cam-pinghu-platform',
        label: '临湖平台南望',
        subject: 'ping-hu-qiu-yue',
        target: 'hu-xin-ting',
        eye: [
            30.25443,
            120.14147
        ],
        stand: 'shore',
        eyeAltM: 18.6,
        eyeHeightM: 1.6,
        targetAltM: 11,
        distanceM: 672.2,
        yawDeg: 195.0,
        pitchDeg: -0.6,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'moonrise',
        hourPreset: 'dusk',
        note: '自御碑亭前平台南望湖心亭，月出时水面如练。'
    },
    {
        id: 'cam-pinghu-baidi',
        label: '锦带桥西望',
        subject: 'ping-hu-qiu-yue',
        target: 'ping-hu-qiu-yue',
        eye: [
            30.25701,
            120.14366
        ],
        stand: 'bridge',
        eyeAltM: 15.8,
        eyeHeightM: 1.6,
        targetAltM: 20,
        distanceM: 355.7,
        yawDeg: 216.2,
        pitchDeg: 0.7,
        fovDeg: 42,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring',
            'autumn'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '沿白堤西望，台榭临水，孤山在后，夕阳染色檐角。'
    },
    {
        id: 'cam-pinghu-lake',
        label: '湖上回望台榭',
        subject: 'ping-hu-qiu-yue',
        target: 'ping-hu-qiu-yue',
        eye: [
            30.25330,
            120.14280
        ],
        stand: 'water',
        eyeAltM: 11.2,
        eyeHeightM: 1.2,
        targetAltM: 20,
        distanceM: 179.2,
        yawDeg: 314.5,
        pitchDeg: 2.8,
        fovDeg: 40,
        aspect: '16:9',
        shot: 'medium',
        yuan: 'pingyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'moonrise',
        hourPreset: 'dusk',
        note: '贴水仰拍，水榭、御碑亭与孤山层叠，倒影完整。'
    },
    {
        id: 'cam-duanqiao-baoshi',
        label: '宝石山俯瞰',
        subject: 'duan-qiao-can-xue',
        target: 'duan-qiao-can-xue',
        eye: [
            30.26242,
            120.14141
        ],
        stand: 'hill',
        eyeAltM: 88.6,
        eyeHeightM: 1.6,
        targetAltM: 13,
        distanceM: 565.6,
        yawDeg: 107.4,
        pitchDeg: -7.6,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'aerial',
        yuan: 'pingyuan',
        seasons: [
            'winter'
        ],
        weather: [
            'snow',
            'clear'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '雪后初晴自宝石山南望，桥面向阳先融，白堤横卧如银链，是断桥残雪的定名胜景。'
    },
    {
        id: 'cam-duanqiao-north',
        label: '北山街侧望',
        subject: 'duan-qiao-can-xue',
        target: 'duan-qiao-can-xue',
        eye: [
            30.26160,
            120.14790
        ],
        stand: 'shore',
        eyeAltM: 17.6,
        eyeHeightM: 1.6,
        targetAltM: 13,
        distanceM: 114.2,
        yawDeg: 227.0,
        pitchDeg: -2.3,
        fovDeg: 50,
        aspect: '16:9',
        shot: 'medium',
        yuan: 'pingyuan',
        seasons: [
            'winter',
            'spring'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '自桥东北侧沿北山街侧望桥拱，暮色中桥身轮廓分明。'
    },
    {
        id: 'cam-duanqiao-lake',
        label: '湖上望桥',
        subject: 'duan-qiao-can-xue',
        target: 'duan-qiao-can-xue',
        eye: [
            30.25930,
            120.14640
        ],
        stand: 'water',
        eyeAltM: 11.2,
        eyeHeightM: 1.2,
        targetAltM: 13,
        distanceM: 187.9,
        yawDeg: 18.8,
        pitchDeg: 0.5,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'winter',
            'spring'
        ],
        weather: [
            'snow',
            'clear'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '自湖面北望，断桥、白堤与保俶塔同框，是流传最广的断桥取景角度。'
    },
    {
        id: 'cam-liulang-leifeng',
        label: '柳浪西望雷峰',
        subject: 'liu-lang-wen-ying',
        target: 'lei-feng-xi-zhao',
        eye: [
            30.24190,
            120.15108
        ],
        stand: 'shore',
        eyeAltM: 17.6,
        eyeHeightM: 1.6,
        targetAltM: 83,
        distanceM: 1065.5,
        yawDeg: 213.2,
        pitchDeg: 3.5,
        fovDeg: 40,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring'
        ],
        weather: [
            'clear',
            'mist'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '隔外湖西南望，前景柳丝摇曳，远景雷峰塔高出南屏山脊。'
    },
    {
        id: 'cam-liulang-qianwang',
        label: '钱王祠码头南望',
        subject: 'liu-lang-wen-ying',
        target: 'liu-lang-wen-ying',
        eye: [
            30.24553,
            120.15195
        ],
        stand: 'pier',
        eyeAltM: 13.6,
        eyeHeightM: 1.6,
        targetAltM: 18,
        distanceM: 412.2,
        yawDeg: 191.7,
        pitchDeg: 0.6,
        fovDeg: 50,
        aspect: '16:9',
        shot: 'medium',
        yuan: 'pingyuan',
        seasons: [
            'spring'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '沿东岸南望，柳浪层层，晨光斜穿柳隙。'
    },
    {
        id: 'cam-huagang-pond',
        label: '红鱼池畔',
        subject: 'hua-gang-guan-yu',
        target: 'hua-gang-guan-yu',
        eye: [
            30.23400,
            120.13720
        ],
        stand: 'shore',
        eyeAltM: 14.1,
        eyeHeightM: 1.1,
        targetAltM: 14,
        distanceM: 47.1,
        yawDeg: 22.8,
        pitchDeg: -0.1,
        fovDeg: 40,
        aspect: '16:9',
        shot: 'medium',
        yuan: 'pingyuan',
        seasons: [
            'spring',
            'summer'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '俯身近拍红鲤聚散，水面浮光与柳影交叠。'
    },
    {
        id: 'cam-huagang-yingbo',
        label: '映波桥西北望',
        subject: 'hua-gang-guan-yu',
        target: 'hua-gang-guan-yu',
        eye: [
            30.23296,
            120.13868
        ],
        stand: 'bridge',
        eyeAltM: 17.6,
        eyeHeightM: 1.6,
        targetAltM: 14,
        distanceM: 201.6,
        yawDeg: 322.1,
        pitchDeg: -1.0,
        fovDeg: 50,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '自苏堤南端第一桥西北望花港，水面倒影带入园林纵深。'
    },
    {
        id: 'cam-leifeng-changqiao',
        label: '长桥望塔',
        subject: 'lei-feng-xi-zhao',
        target: 'lei-feng-xi-zhao',
        eye: [
            30.23356,
            120.14964
        ],
        stand: 'shore',
        eyeAltM: 13.6,
        eyeHeightM: 1.6,
        targetAltM: 83,
        distanceM: 446.2,
        yawDeg: 274.6,
        pitchDeg: 8.8,
        fovDeg: 40,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk',
        note: '隔长桥水面西望，落日贴近塔刹，是雷峰夕照的正机位。'
    },
    {
        id: 'cam-leifeng-lake',
        label: '湖上东南望塔',
        subject: 'lei-feng-xi-zhao',
        target: 'lei-feng-xi-zhao',
        eye: [
            30.23600,
            120.14300
        ],
        stand: 'water',
        eyeAltM: 11.2,
        eyeHeightM: 1.2,
        targetAltM: 83,
        distanceM: 304.7,
        yawDeg: 140.7,
        pitchDeg: 13.3,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'gaoyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk',
        note: '贴水仰拍，塔身与山体同沐夕照，水面拉出金色反光。'
    },
    {
        id: 'cam-leifeng-foot',
        label: '塔下仰望',
        subject: 'lei-feng-xi-zhao',
        target: 'lei-feng-xi-zhao',
        eye: [
            30.23495,
            120.14495
        ],
        stand: 'hill',
        eyeAltM: 22.6,
        eyeHeightM: 1.6,
        targetAltM: 95,
        distanceM: 119.1,
        yawDeg: 177.2,
        pitchDeg: 31.3,
        fovDeg: 55,
        aspect: '9:16',
        shot: 'close',
        yuan: 'gaoyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk',
        note: '竖画幅自山脚仰望，檐角层叠入云，是为「高远」。'
    },
    {
        id: 'cam-shuangfeng-stele',
        label: '洪春桥碑亭南望',
        subject: 'shuang-feng-cha-yun',
        target: 'nan-gao-feng',
        eye: [
            30.24993,
            120.11810
        ],
        stand: 'shore',
        eyeAltM: 23.6,
        eyeHeightM: 1.6,
        targetAltM: 238,
        distanceM: 2881.5,
        yawDeg: 181.0,
        pitchDeg: 4.3,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring',
            'autumn'
        ],
        weather: [
            'mist',
            'after-rain'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '碑亭前南望南高峰，雨后岚气自山腰升起；北高峰在同一视线的左侧远处。'
    },
    {
        id: 'cam-shuangfeng-fenghuang',
        label: '凤凰山西望双峰',
        subject: 'shuang-feng-cha-yun',
        target: 'nan-gao-feng',
        eye: [
            30.22380,
            120.15466
        ],
        stand: 'hill',
        eyeAltM: 169.6,
        eyeHeightM: 1.6,
        targetAltM: 238,
        distanceM: 3561.8,
        yawDeg: 270.4,
        pitchDeg: 1.1,
        fovDeg: 40,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring',
            'autumn'
        ],
        weather: [
            'mist',
            'after-rain'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '循王洧「试向凤凰山上望」取景：自凤凰山巅西望，南高峰近在眼前。'
    },
    {
        id: 'cam-shuangfeng-lake',
        label: '湖上西北望双峰',
        subject: 'shuang-feng-cha-yun',
        target: 'nan-gao-feng',
        eye: [
            30.24600,
            120.14100
        ],
        stand: 'water',
        eyeAltM: 11.2,
        eyeHeightM: 1.2,
        targetAltM: 238,
        distanceM: 3321.3,
        yawDeg: 222.6,
        pitchDeg: 3.9,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring',
            'autumn'
        ],
        weather: [
            'mist'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '湖面低机位，双峰前后错落出没于云气，湖面留白近半。'
    },
    {
        id: 'cam-nanping-gate',
        label: '净慈寺山门',
        subject: 'nan-ping-wan-zhong',
        target: 'nan-ping-wan-zhong',
        eye: [
            30.23180,
            120.14445
        ],
        stand: 'shore',
        eyeAltM: 20.6,
        eyeHeightM: 1.6,
        targetAltM: 30,
        distanceM: 63.2,
        yawDeg: 229.4,
        pitchDeg: 8.5,
        fovDeg: 55,
        aspect: '16:9',
        shot: 'medium',
        yuan: 'gaoyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear',
            'mist'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk',
        note: '隔南山路仰取山门与碑亭，暮色里屋脊起翘。'
    },
    {
        id: 'cam-nanping-yingbo',
        label: '映波桥东南望南屏',
        subject: 'nan-ping-wan-zhong',
        target: 'nan-ping-wan-zhong',
        eye: [
            30.23296,
            120.13868
        ],
        stand: 'bridge',
        eyeAltM: 17.6,
        eyeHeightM: 1.6,
        targetAltM: 30,
        distanceM: 534.1,
        yawDeg: 108.6,
        pitchDeg: 1.3,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'shenyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'mist',
            'clear'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk',
        note: '自苏堤东南望，净慈寺屋宇隐于林表，南屏山在后，是为「深远」。'
    },
    {
        id: 'cam-nanping-lake',
        label: '湖上闻钟',
        subject: 'nan-ping-wan-zhong',
        target: 'nan-ping-wan-zhong',
        eye: [
            30.23760,
            120.14360
        ],
        stand: 'water',
        eyeAltM: 11.2,
        eyeHeightM: 1.2,
        targetAltM: 30,
        distanceM: 686.9,
        yawDeg: 177.2,
        pitchDeg: 1.6,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'mist'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk',
        note: '自湖面正南望南屏山，夕霭沉沉，钟声自林间出。'
    },
    {
        id: 'cam-santan-ting',
        label: '岛南望三塔',
        subject: 'san-tan-yin-yue',
        target: 'san-tan-shi-ta',
        eye: [
            30.24060,
            120.13974
        ],
        stand: 'island',
        eyeAltM: 10.6,
        eyeHeightM: 1.6,
        targetAltM: 11,
        distanceM: 132.3,
        yawDeg: 180.0,
        pitchDeg: 0.2,
        fovDeg: 42,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'moonrise',
        hourPreset: 'dusk',
        note: '自小瀛洲南岸南望三塔，月夜塔影与月影相叠。'
    },
    {
        id: 'cam-santan-lake',
        label: '湖上回望三塔',
        subject: 'san-tan-yin-yue',
        target: 'san-tan-shi-ta',
        eye: [
            30.23770,
            120.14320
        ],
        stand: 'water',
        eyeAltM: 11.2,
        eyeHeightM: 1.2,
        targetAltM: 11,
        distanceM: 382.9,
        yawDeg: 299.8,
        pitchDeg: 0.0,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'moonrise',
        hourPreset: 'dusk',
        note: '自东南水面西北望，三塔与岛南曲桥依次入画。'
    },
    {
        id: 'cam-santan-huagang',
        label: '花港码头东望',
        subject: 'san-tan-yin-yue',
        target: 'san-tan-yin-yue',
        eye: [
            30.24103,
            120.13890
        ],
        stand: 'pier',
        eyeAltM: 11.6,
        eyeHeightM: 1.6,
        targetAltM: 12,
        distanceM: 153.6,
        yawDeg: 81.3,
        pitchDeg: 0.1,
        fovDeg: 50,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'summer',
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '自花港一侧东望小瀛洲，岛影横卧水面。'
    },
    {
        id: 'cam-baochu-baidi',
        label: '白堤仰望保俶',
        subject: 'bao-chu-ta',
        target: 'bao-chu-ta',
        eye: [
            30.25896,
            120.14534
        ],
        stand: 'causeway',
        eyeAltM: 13.6,
        eyeHeightM: 1.6,
        targetAltM: 96.6,
        distanceM: 522.1,
        yawDeg: 338.9,
        pitchDeg: 9.0,
        fovDeg: 42,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'gaoyuan',
        seasons: [
            'spring',
            'autumn'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '沿白堤仰望，塔尖高出宝石山绿意之上。'
    },
    {
        id: 'cam-baochu-peak',
        label: '宝石山近观塔身',
        subject: 'bao-chu-ta',
        target: 'bao-chu-ta',
        eye: [
            30.26242,
            120.14141
        ],
        stand: 'hill',
        eyeAltM: 88.6,
        eyeHeightM: 1.6,
        targetAltM: 96.6,
        distanceM: 215.1,
        yawDeg: 61.6,
        pitchDeg: 2.1,
        fovDeg: 55,
        aspect: '16:9',
        shot: 'medium',
        yuan: 'pingyuan',
        seasons: [
            'spring',
            'autumn'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '山脊平视塔身，赭色岩壁为前景。'
    },
    {
        id: 'cam-gushan-xiling',
        label: '西泠桥望孤山',
        subject: 'gu-shan',
        target: 'fang-he-ting',
        eye: [
            30.25470,
            120.13360
        ],
        stand: 'shore',
        eyeAltM: 19.6,
        eyeHeightM: 1.6,
        targetAltM: 27,
        distanceM: 498.3,
        yawDeg: 77.2,
        pitchDeg: 0.9,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'winter',
            'spring'
        ],
        weather: [
            'clear',
            'mist'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '自桥北东望孤山，林木与放鹤亭所在的山阜连成一片。'
    },
    {
        id: 'cam-gushan-plum',
        label: '放鹤亭梅影',
        subject: 'gu-shan',
        target: 'fang-he-ting',
        eye: [
            30.25535,
            120.13835
        ],
        stand: 'hill',
        eyeAltM: 30.5,
        eyeHeightM: 1.5,
        targetAltM: 26,
        distanceM: 48.1,
        yawDeg: 38.2,
        pitchDeg: -5.3,
        fovDeg: 40,
        aspect: '16:9',
        shot: 'close',
        yuan: 'pingyuan',
        seasons: [
            'winter'
        ],
        weather: [
            'clear',
            'snow'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '近景取「疏影横斜」，留白背景衬枝干。'
    },
    {
        id: 'cam-huxinting-ring',
        label: '湖心亭南望雷峰',
        subject: 'hu-xin-ting',
        target: 'lei-feng-xi-zhao',
        eye: [
            30.24859,
            120.13966
        ],
        stand: 'island',
        eyeAltM: 11.6,
        eyeHeightM: 1.6,
        targetAltM: 83,
        distanceM: 1714.5,
        yawDeg: 162.6,
        pitchDeg: 2.4,
        fovDeg: 45,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear',
            'mist'
        ],
        goldenHour: 'sunset',
        hourPreset: 'dusk',
        note: '四面皆水，南望雷峰塔如出水面，是「平远」的极致。'
    },
    {
        id: 'cam-huxinting-snow',
        label: '雪夜看湖心亭',
        subject: 'hu-xin-ting',
        target: 'hu-xin-ting',
        eye: [
            30.24770,
            120.13910
        ],
        stand: 'water',
        eyeAltM: 11.2,
        eyeHeightM: 1.2,
        targetAltM: 14,
        distanceM: 112.6,
        yawDeg: 28.5,
        pitchDeg: 1.4,
        fovDeg: 50,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'winter'
        ],
        weather: [
            'snow'
        ],
        goldenHour: 'night',
        hourPreset: 'dusk',
        note: '雪后湖面，近取亭影一点，远取长堤一痕。'
    },
    {
        id: 'cam-hubin-yigongyuan',
        label: '一公园西望',
        subject: 'hu-bin',
        target: 'bao-chu-ta',
        eye: [
            30.25228,
            120.15688
        ],
        stand: 'shore',
        eyeAltM: 13.6,
        eyeHeightM: 1.6,
        targetAltM: 96.6,
        distanceM: 1787.1,
        yawDeg: 313.5,
        pitchDeg: 2.7,
        fovDeg: 38,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'spring',
            'summer'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '隔外湖西北望，孤山、白堤与保俶塔层层退远。'
    },
    {
        id: 'cam-wanghulou',
        label: '望湖楼看骤雨',
        subject: 'wang-hu-lou',
        target: 'duan-qiao-can-xue',
        eye: [
            30.26230,
            120.14903
        ],
        stand: 'building',
        eyeAltM: 24.0,
        eyeHeightM: 7,
        targetAltM: 13,
        distanceM: 247.2,
        yawDeg: 231.0,
        pitchDeg: -2.5,
        fovDeg: 50,
        aspect: '16:9',
        shot: 'wide',
        yuan: 'pingyuan',
        seasons: [
            'summer'
        ],
        weather: [
            'rain',
            'after-rain'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '楼上凭窗西南望，夏雨骤来骤去，云脚低垂。'
    },
    {
        id: 'cam-chenghuang',
        label: '城隍阁俯瞰',
        subject: 'cheng-huang-ge',
        target: 'hu-xin-ting',
        eye: [
            30.23889,
            120.15993
        ],
        stand: 'building',
        eyeAltM: 106.0,
        eyeHeightM: 30,
        targetAltM: 11,
        distanceM: 2225.9,
        yawDeg: 299.0,
        pitchDeg: -2.4,
        fovDeg: 40,
        aspect: '16:9',
        shot: 'aerial',
        yuan: 'pingyuan',
        seasons: [
            'autumn'
        ],
        weather: [
            'clear',
            'after-rain'
        ],
        goldenHour: 'sunset',
        hourPreset: 'late',
        note: '自吴山高处西北俯瞰全湖，苏堤、白堤如双线交叠。'
    },
    {
        id: 'cam-qiantang-ruin',
        label: '钱塘门遗址',
        subject: 'qian-tang-men',
        target: 'qian-tang-men',
        eye: [
            30.26045,
            120.15290
        ],
        stand: 'shore',
        eyeAltM: 16.6,
        eyeHeightM: 1.6,
        targetAltM: 17,
        distanceM: 39.1,
        yawDeg: 120.8,
        pitchDeg: 0.6,
        fovDeg: 50,
        aspect: '16:9',
        shot: 'close',
        yuan: 'pingyuan',
        seasons: [
            'spring'
        ],
        weather: [
            'clear'
        ],
        goldenHour: 'sunrise',
        hourPreset: 'dawn',
        note: '近取遗址标记，背景是湖滨的春日绿意。'
    }
];
export const XIHU_CLASSIC_ROUTES = [
    {
        id: 'route-lake-loop-walk',
        name: '环湖漫步线',
        mode: 'walk',
        loop: true,
        nodes: [
            {
                name: '一公园',
                landmarkId: 'yi-gong-yuan',
                coord: [
                    30.25228,
                    120.15688
                ],
                status: 'osm'
            },
            {
                name: '六公园',
                landmarkId: 'liu-gong-yuan',
                coord: [
                    30.26117,
                    120.15230
                ],
                status: 'osm'
            },
            {
                name: '断桥',
                landmarkId: 'duan-qiao-can-xue',
                coord: [
                    30.26090,
                    120.14703
                ],
                status: 'osm'
            },
            {
                name: '锦带桥',
                landmarkId: 'jin-dai-qiao',
                coord: [
                    30.25701,
                    120.14366
                ],
                status: 'osm'
            },
            {
                name: '平湖秋月',
                landmarkId: 'ping-hu-qiu-yue',
                coord: [
                    30.25443,
                    120.14147
                ],
                status: 'osm'
            },
            {
                name: '放鹤亭',
                landmarkId: 'fang-he-ting',
                coord: [
                    30.25569,
                    120.13866
                ],
                status: 'osm'
            },
            {
                name: '西泠桥',
                landmarkId: 'xi-ling-qiao',
                coord: [
                    30.25405,
                    120.13395
                ],
                status: 'osm'
            },
            {
                name: '岳王庙',
                landmarkId: 'yue-wang-miao',
                coord: [
                    30.25474,
                    120.12977
                ],
                status: 'osm'
            },
            {
                name: '曲院风荷',
                landmarkId: 'qu-yuan-feng-he',
                coord: [
                    30.25170,
                    120.12891
                ],
                status: 'osm'
            },
            {
                name: '跨虹桥（苏堤北端）',
                landmarkId: 'kua-hong-qiao',
                coord: [
                    30.25278,
                    120.13127
                ],
                status: 'osm'
            },
            {
                name: '东浦桥',
                landmarkId: 'dong-pu-qiao',
                coord: [
                    30.25061,
                    120.13192
                ],
                status: 'osm'
            },
            {
                name: '压堤桥',
                landmarkId: 'ya-di-qiao',
                coord: [
                    30.24638,
                    120.13336
                ],
                status: 'osm'
            },
            {
                name: '苏堤春晓御碑亭',
                landmarkId: 'su-di-chun-xiao',
                coord: [
                    30.24616,
                    120.13321
                ],
                status: 'osm'
            },
            {
                name: '望山桥',
                landmarkId: 'wang-shan-qiao',
                coord: [
                    30.24140,
                    120.13481
                ],
                status: 'osm'
            },
            {
                name: '锁澜桥',
                landmarkId: 'suo-lan-qiao',
                coord: [
                    30.23692,
                    120.13636
                ],
                status: 'osm'
            },
            {
                name: '映波桥（苏堤南端）',
                landmarkId: 'ying-bo-qiao',
                coord: [
                    30.23296,
                    120.13868
                ],
                status: 'osm'
            },
            {
                name: '花港观鱼',
                landmarkId: 'hua-gang-guan-yu',
                coord: [
                    30.23439,
                    120.13739
                ],
                status: 'osm'
            },
            {
                name: '雷峰塔',
                landmarkId: 'lei-feng-xi-zhao',
                coord: [
                    30.23388,
                    120.14501
                ],
                status: 'osm'
            },
            {
                name: '净慈寺',
                landmarkId: 'jing-ci-si',
                coord: [
                    30.23132,
                    120.14434
                ],
                status: 'osm'
            },
            {
                name: '长桥公园',
                landmarkId: 'chang-qiao',
                coord: [
                    30.23356,
                    120.14964
                ],
                status: 'osm'
            },
            {
                name: '柳浪闻莺',
                landmarkId: 'liu-lang-wen-ying',
                coord: [
                    30.24190,
                    120.15108
                ],
                status: 'osm'
            },
            {
                name: '钱王祠',
                landmarkId: 'qian-wang-ci',
                coord: [
                    30.24525,
                    120.15326
                ],
                status: 'osm'
            },
            {
                name: '涌金门（位置示意）',
                landmarkId: 'yong-jin-men',
                coord: [
                    30.24969,
                    120.15600
                ],
                status: 'indicative',
                note: '以公交站节点示意已拆除城门的位置。'
            }
        ],
        polylineKm: 10.64,
        seasons: [
            'spring',
            'autumn'
        ],
        goldenHour: 'sunset',
        note: '自一公园逆时针绕湖一周回到起点。节点直线距离合计约 10.6 公里，实际步道更长；沿途通行情况需现场核实。'
    },
    {
        id: 'route-bai-di-morning',
        name: '白堤晨步线',
        mode: 'walk',
        loop: false,
        nodes: [
            {
                name: '断桥',
                landmarkId: 'duan-qiao-can-xue',
                coord: [
                    30.26090,
                    120.14703
                ],
                status: 'osm'
            },
            {
                name: '锦带桥',
                landmarkId: 'jin-dai-qiao',
                coord: [
                    30.25701,
                    120.14366
                ],
                status: 'osm'
            },
            {
                name: '平湖秋月',
                landmarkId: 'ping-hu-qiu-yue',
                coord: [
                    30.25443,
                    120.14147
                ],
                status: 'osm'
            },
            {
                name: '放鹤亭',
                landmarkId: 'fang-he-ting',
                coord: [
                    30.25569,
                    120.13866
                ],
                status: 'osm'
            },
            {
                name: '西泠桥',
                landmarkId: 'xi-ling-qiao',
                coord: [
                    30.25405,
                    120.13395
                ],
                status: 'osm'
            },
            {
                name: '岳王庙',
                landmarkId: 'yue-wang-miao',
                coord: [
                    30.25474,
                    120.12977
                ],
                status: 'osm'
            }
        ],
        polylineKm: 2.10,
        seasons: [
            'spring'
        ],
        goldenHour: 'sunrise',
        note: '自断桥西行，过白堤、孤山至岳庙，与 R63「从断桥走上白堤」「从孤山到湖面」两线相接。'
    },
    {
        id: 'route-su-di-cross',
        name: '苏堤纵走线',
        mode: 'walk',
        loop: false,
        nodes: [
            {
                name: '跨虹桥',
                landmarkId: 'kua-hong-qiao',
                coord: [
                    30.25278,
                    120.13127
                ],
                status: 'osm'
            },
            {
                name: '东浦桥',
                landmarkId: 'dong-pu-qiao',
                coord: [
                    30.25061,
                    120.13192
                ],
                status: 'osm'
            },
            {
                name: '压堤桥',
                landmarkId: 'ya-di-qiao',
                coord: [
                    30.24638,
                    120.13336
                ],
                status: 'osm'
            },
            {
                name: '苏堤春晓御碑亭',
                landmarkId: 'su-di-chun-xiao',
                coord: [
                    30.24616,
                    120.13321
                ],
                status: 'osm'
            },
            {
                name: '望山桥',
                landmarkId: 'wang-shan-qiao',
                coord: [
                    30.24140,
                    120.13481
                ],
                status: 'osm'
            },
            {
                name: '锁澜桥',
                landmarkId: 'suo-lan-qiao',
                coord: [
                    30.23692,
                    120.13636
                ],
                status: 'osm'
            },
            {
                name: '映波桥',
                landmarkId: 'ying-bo-qiao',
                coord: [
                    30.23296,
                    120.13868
                ],
                status: 'osm'
            },
            {
                name: '花港观鱼',
                landmarkId: 'hua-gang-guan-yu',
                coord: [
                    30.23439,
                    120.13739
                ],
                status: 'osm'
            }
        ],
        polylineKm: 2.53,
        seasons: [
            'spring'
        ],
        goldenHour: 'sunrise',
        note: '自北向南纵贯苏堤六桥，节点直线距离约 2.5 公里，与苏堤全长 2.797 公里相当。'
    },
    {
        id: 'route-south-shore-dusk',
        name: '南岸夕照线',
        mode: 'walk',
        loop: false,
        nodes: [
            {
                name: '映波桥',
                landmarkId: 'ying-bo-qiao',
                coord: [
                    30.23296,
                    120.13868
                ],
                status: 'osm'
            },
            {
                name: '花港观鱼',
                landmarkId: 'hua-gang-guan-yu',
                coord: [
                    30.23439,
                    120.13739
                ],
                status: 'osm'
            },
            {
                name: '雷峰塔',
                landmarkId: 'lei-feng-xi-zhao',
                coord: [
                    30.23388,
                    120.14501
                ],
                status: 'osm'
            },
            {
                name: '净慈寺',
                landmarkId: 'jing-ci-si',
                coord: [
                    30.23132,
                    120.14434
                ],
                status: 'osm'
            },
            {
                name: '长桥公园',
                landmarkId: 'chang-qiao',
                coord: [
                    30.23356,
                    120.14964
                ],
                status: 'osm'
            },
            {
                name: '柳浪闻莺',
                landmarkId: 'liu-lang-wen-ying',
                coord: [
                    30.24190,
                    120.15108
                ],
                status: 'osm'
            },
            {
                name: '钱王祠',
                landmarkId: 'qian-wang-ci',
                coord: [
                    30.24525,
                    120.15326
                ],
                status: 'osm'
            }
        ],
        polylineKm: 3.16,
        seasons: [
            'autumn'
        ],
        goldenHour: 'sunset',
        note: '自苏堤南端沿南山东行，雷峰塔至长桥一段与 R63「长桥望塔」相接。'
    },
    {
        id: 'route-hubin-gates',
        name: '湖滨城门线',
        mode: 'walk',
        loop: false,
        nodes: [
            {
                name: '圣塘闸亭',
                landmarkId: 'sheng-tang-zha',
                coord: [
                    30.26264,
                    120.15182
                ],
                status: 'osm'
            },
            {
                name: '古钱塘门遗址',
                landmarkId: 'qian-tang-men',
                coord: [
                    30.26027,
                    120.15325
                ],
                status: 'osm'
            },
            {
                name: '六公园',
                landmarkId: 'liu-gong-yuan',
                coord: [
                    30.26117,
                    120.15230
                ],
                status: 'osm'
            },
            {
                name: '湖滨步行街',
                landmarkId: 'hu-bin',
                coord: [
                    30.25602,
                    120.15800
                ],
                status: 'osm'
            },
            {
                name: '集贤亭',
                landmarkId: 'ji-xian-ting',
                coord: [
                    30.25314,
                    120.15699
                ],
                status: 'osm'
            },
            {
                name: '一公园',
                landmarkId: 'yi-gong-yuan',
                coord: [
                    30.25228,
                    120.15688
                ],
                status: 'osm'
            },
            {
                name: '钱王祠',
                landmarkId: 'qian-wang-ci',
                coord: [
                    30.24525,
                    120.15326
                ],
                status: 'osm'
            },
            {
                name: '清波门（位置示意）',
                landmarkId: 'qing-bo-men',
                coord: [
                    30.24071,
                    120.15353
                ],
                status: 'indicative',
                note: '以公交站节点示意已拆除城门的位置。'
            }
        ],
        polylineKm: 3.02,
        seasons: [
            'spring'
        ],
        goldenHour: 'sunset',
        note: '自湖北端沿东岸南行，串起钱塘门、涌金门、清波门三座已拆除古城门的故址一带。'
    },
    {
        id: 'route-boat-san-tan',
        name: '湖滨—三潭印月船线',
        mode: 'boat',
        loop: true,
        nodes: [
            {
                name: '二公园码头',
                landmarkId: 'er-gong-yuan-pier',
                coord: [
                    30.25454,
                    120.15749
                ],
                status: 'osm'
            },
            {
                name: '外湖航段（示意航点）',
                coord: [
                    30.25000,
                    120.15000
                ],
                status: 'indicative',
                note: '去程航线中点的示意落点，实际航道以运营方为准。'
            },
            {
                name: '三潭印月码头',
                landmarkId: 'san-tan-pier',
                coord: [
                    30.24097,
                    120.14216
                ],
                status: 'osm'
            },
            {
                name: '三潭石塔（岛上南望）',
                landmarkId: 'san-tan-shi-ta',
                coord: [
                    30.23941,
                    120.13974
                ],
                status: 'osm',
                note: '塔在水中，须登岛后于南岸远观，不可步行抵达。'
            },
            {
                name: '三潭印月码头（返程）',
                landmarkId: 'san-tan-pier',
                coord: [
                    30.24097,
                    120.14216
                ],
                status: 'osm'
            },
            {
                name: '湖心亭',
                landmarkId: 'hu-xin-ting',
                coord: [
                    30.24859,
                    120.13966
                ],
                status: 'osm',
                note: '岛不接待大型游船，上岛须雇船或自划船；大型游船只在近旁水面经过。'
            },
            {
                name: '二公园码头（返航）',
                landmarkId: 'er-gong-yuan-pier',
                coord: [
                    30.25454,
                    120.15749
                ],
                status: 'osm'
            }
        ],
        polylineKm: 5.43,
        seasons: [
            'autumn'
        ],
        goldenHour: 'moonrise',
        note: '经典的上岛游线：湖滨出发，登小瀛洲观三塔，回程经湖心亭水面。当天船班、票价与返程码头须现场确认。'
    }
];
export const XIHU_GUIDE_ROUTES = [
    {
        id: 'guide-duan-1',
        name: '从断桥走上白堤',
        mode: 'walk',
        loop: false,
        guideScene: 'duan',
        guideRouteIndex: 1,
        nodes: [
            {
                name: '断桥',
                landmarkId: 'duan-qiao-can-xue',
                coord: [
                    30.26090,
                    120.14703
                ],
                status: 'osm'
            },
            {
                name: '锦带桥',
                landmarkId: 'jin-dai-qiao',
                coord: [
                    30.25701,
                    120.14366
                ],
                status: 'osm'
            },
            {
                name: '平湖秋月',
                landmarkId: 'ping-hu-qiu-yue',
                coord: [
                    30.25443,
                    120.14147
                ],
                status: 'osm'
            },
            {
                name: '平湖秋月北桥口',
                coord: [
                    30.25304,
                    120.13962
                ],
                status: 'project',
                note: 'R63 路线终点（mapEnd）。'
            }
        ],
        polylineKm: 1.13,
        seasons: [
            'spring'
        ],
        goldenHour: 'sunrise',
        note: 'R63 duan 第 1 线：断桥、锦带桥、平湖秋月，步行到平湖秋月北桥口止。'
    },
    {
        id: 'guide-duan-2',
        name: '沿北山街看断桥',
        mode: 'walk',
        loop: false,
        guideScene: 'duan',
        guideRouteIndex: 2,
        nodes: [
            {
                name: '西泠桥',
                landmarkId: 'xi-ling-qiao',
                coord: [
                    30.25405,
                    120.13395
                ],
                status: 'osm',
                note: '自桥北端出发。'
            },
            {
                name: '新新饭店',
                landmarkId: 'xin-xin-fan-dian',
                coord: [
                    30.25818,
                    120.13903
                ],
                status: 'osm'
            },
            {
                name: '断桥',
                landmarkId: 'duan-qiao-can-xue',
                coord: [
                    30.26090,
                    120.14703
                ],
                status: 'osm'
            }
        ],
        polylineKm: 1.50,
        seasons: [
            'spring',
            'winter'
        ],
        goldenHour: 'sunset',
        note: 'R63 duan 第 2 线：沿北山街东行，在新新饭店临湖一侧停留，再到断桥。'
    },
    {
        id: 'guide-ping-1',
        name: '从孤山到湖面',
        mode: 'walk',
        loop: false,
        guideScene: 'ping',
        guideRouteIndex: 1,
        nodes: [
            {
                name: '西泠桥孤山端',
                coord: [
                    30.25389,
                    120.13412
                ],
                status: 'project',
                note: 'R63 路线起点。'
            },
            {
                name: '孤山',
                landmarkId: 'gu-shan',
                coord: [
                    30.25419,
                    120.13778
                ],
                status: 'osm'
            },
            {
                name: '平湖秋月北桥口',
                coord: [
                    30.25304,
                    120.13962
                ],
                status: 'project',
                note: 'R63 路线终点（mapEnd）。'
            }
        ],
        polylineKm: 0.57,
        seasons: [
            'autumn'
        ],
        goldenHour: 'moonrise',
        note: 'R63 ping 第 1 线：由西泠桥孤山一端出发，地图止于北桥口。'
    },
    {
        id: 'guide-ping-2',
        name: '从御碑亭到锦带桥',
        mode: 'walk',
        loop: false,
        guideScene: 'ping',
        guideRouteIndex: 2,
        nodes: [
            {
                name: '平湖秋月御碑亭',
                landmarkId: 'ping-hu-qiu-yue',
                coord: [
                    30.25443,
                    120.14147
                ],
                status: 'osm'
            },
            {
                name: '平湖秋月临湖平台',
                coord: [
                    30.25420,
                    120.14161
                ],
                status: 'osm',
                note: 'OSM 观景节点，位于伸入水面的平台。'
            },
            {
                name: '锦带桥',
                landmarkId: 'jin-dai-qiao',
                coord: [
                    30.25701,
                    120.14366
                ],
                status: 'osm'
            }
        ],
        polylineKm: 0.40,
        seasons: [
            'autumn'
        ],
        goldenHour: 'sunset',
        note: 'R63 ping 第 2 线：院内路线未核实，图线从北桥口起。'
    },
    {
        id: 'guide-su-1',
        name: '南段望山',
        mode: 'walk',
        loop: false,
        guideScene: 'su',
        guideRouteIndex: 1,
        nodes: [
            {
                name: '苏堤南端',
                coord: [
                    30.23094,
                    120.13970
                ],
                status: 'project',
                note: 'R63 路线起点。'
            },
            {
                name: '映波桥',
                landmarkId: 'ying-bo-qiao',
                coord: [
                    30.23296,
                    120.13868
                ],
                status: 'osm'
            },
            {
                name: '锁澜桥',
                landmarkId: 'suo-lan-qiao',
                coord: [
                    30.23692,
                    120.13636
                ],
                status: 'osm'
            },
            {
                name: '望山桥',
                landmarkId: 'wang-shan-qiao',
                coord: [
                    30.24140,
                    120.13481
                ],
                status: 'osm'
            },
            {
                name: '苏堤春晓御碑亭',
                landmarkId: 'su-di-chun-xiao',
                coord: [
                    30.24616,
                    120.13321
                ],
                status: 'osm'
            }
        ],
        polylineKm: 1.81,
        seasons: [
            'spring'
        ],
        goldenHour: 'sunrise',
        note: 'R63 su 第 1 线：从南往北，过锁澜桥时看小瀛洲，在望山桥望向西山。'
    },
    {
        id: 'guide-su-2',
        name: '北段看晨光',
        mode: 'walk',
        loop: false,
        guideScene: 'su',
        guideRouteIndex: 2,
        nodes: [
            {
                name: '跨虹桥',
                landmarkId: 'kua-hong-qiao',
                coord: [
                    30.25278,
                    120.13127
                ],
                status: 'osm'
            },
            {
                name: '东浦桥',
                landmarkId: 'dong-pu-qiao',
                coord: [
                    30.25061,
                    120.13192
                ],
                status: 'osm'
            },
            {
                name: '压堤桥',
                landmarkId: 'ya-di-qiao',
                coord: [
                    30.24638,
                    120.13336
                ],
                status: 'osm'
            },
            {
                name: '苏堤春晓御碑亭',
                landmarkId: 'su-di-chun-xiao',
                coord: [
                    30.24616,
                    120.13321
                ],
                status: 'osm'
            }
        ],
        polylineKm: 0.77,
        seasons: [
            'spring'
        ],
        goldenHour: 'sunrise',
        note: 'R63 su 第 2 线：从北往南，清晨可在东浦桥朝东看日出。'
    },
    {
        id: 'guide-san-1',
        name: '从湖滨上岛',
        mode: 'boat',
        loop: false,
        guideScene: 'san',
        guideRouteIndex: 1,
        nodes: [
            {
                name: '一公园码头',
                coord: [
                    30.25240,
                    120.15603
                ],
                status: 'project',
                note: 'R63 路线起点，泊位示意。'
            },
            {
                name: '小瀛洲东码头（三潭印月码头）',
                landmarkId: 'san-tan-pier',
                coord: [
                    30.24097,
                    120.14216
                ],
                status: 'osm'
            },
            {
                name: '三潭印月御碑亭',
                coord: null,
                status: 'text-only',
                note: '岛上，过三折曲桥可至；位置未落图。'
            },
            {
                name: '我心相印亭',
                coord: null,
                status: 'text-only',
                note: '亭外即三潭石塔；位置未落图。'
            }
        ],
        polylineKm: 1.84,
        seasons: [
            'autumn'
        ],
        goldenHour: 'moonrise',
        note: 'R63 san 第 1 线：图上只画去程船段。'
    },
    {
        id: 'guide-san-2',
        name: '从花港上岛',
        mode: 'boat',
        loop: false,
        guideScene: 'san',
        guideRouteIndex: 2,
        nodes: [
            {
                name: '花港观鱼码头',
                coord: [
                    30.23413,
                    120.13819
                ],
                status: 'project',
                note: 'R63 路线起点，泊位未核实。'
            },
            {
                name: '小瀛洲西码头',
                coord: [
                    30.24095,
                    120.13890
                ],
                status: 'project',
                note: 'R63 路线终点，与 OSM 无名渡口节点 26391615 相邻。'
            },
            {
                name: '小瀛洲内湖',
                coord: null,
                status: 'text-only',
                note: '岛上内湖，位置未落图。'
            },
            {
                name: '我心相印亭',
                coord: null,
                status: 'text-only',
                note: '位置未落图。'
            }
        ],
        polylineKm: 0.76,
        seasons: [
            'autumn'
        ],
        goldenHour: 'sunset',
        note: 'R63 san 第 2 线：只标去程船段。'
    },
    {
        id: 'guide-lei-1',
        name: '长桥望塔',
        mode: 'walk',
        loop: false,
        guideScene: 'lei',
        guideRouteIndex: 1,
        nodes: [
            {
                name: '长桥公园',
                coord: [
                    30.23276,
                    120.14946
                ],
                status: 'project',
                note: 'R63 路线起点。'
            },
            {
                name: '南山路',
                coord: null,
                status: 'text-only',
                note: '沿湖南岸的街道，图线即行经此路。'
            },
            {
                name: '雷峰塔景区',
                coord: [
                    30.23281,
                    120.14465
                ],
                status: 'project',
                note: 'R63 路线终点，止于景区入口外。'
            }
        ],
        polylineKm: 0.46,
        seasons: [
            'autumn'
        ],
        goldenHour: 'sunset',
        note: 'R63 lei 第 1 线：图线止于景区外。'
    },
    {
        id: 'guide-lei-2',
        name: '从苏堤走到净寺',
        mode: 'walk',
        loop: false,
        guideScene: 'lei',
        guideRouteIndex: 2,
        nodes: [
            {
                name: '苏堤南端',
                coord: [
                    30.23094,
                    120.13970
                ],
                status: 'project',
                note: 'R63 路线起点。'
            },
            {
                name: '苏东坡纪念馆',
                coord: null,
                status: 'text-only',
                note: 'R63 仅标方位。'
            },
            {
                name: '雷峰塔景区',
                coord: [
                    30.23281,
                    120.14465
                ],
                status: 'project'
            },
            {
                name: '净寺',
                coord: [
                    30.23169,
                    120.14426
                ],
                status: 'project',
                note: 'R63 路线终点。'
            }
        ],
        polylineKm: 0.65,
        seasons: [
            'autumn'
        ],
        goldenHour: 'sunset',
        note: 'R63 lei 第 2 线：过街处待现场确认。'
    }
];
