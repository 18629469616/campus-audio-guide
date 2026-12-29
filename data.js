window.CAMPUS_DATA = {
  schoolName: '校园语音导览 Demo',
  schoolSubtitle: '扫码 / NFC 碰一碰 · 校内电子围栏导览',
  defaultFence: {
    lat: 34.265,
    lng: 108.954,
    radiusMeters: 500,
    coordSystem: 'GCJ02',
    label: '示例校园中心（请在定位实验室一键校准为您当前位置）'
  },
  fallbackPasscode: '2026',
  spots: [
    {
      id: 'gym',
      code: '01',
      name: '体育馆',
      subtitle: '文体活动与赛事中心',
      englishName: 'CAMPUS GYMNASIUM',
      locationHint: '南区文体广场东侧',
      audioUrl: 'assets/audio/gym.mp3',
      durationLabel: '00:39',
      tags: ['双标准训练场', '一二层活动看台', '大型赛事与文化活动'],
      transcriptSegments: [
        {
          start: 0,
          end: 10.5,
          text: '体育馆有两个标准训练场地，有一层和二层活动看台，配备有先进的体育设施设备，能够满足学生不同体育项目的需求。'
        },
        {
          start: 10.5,
          end: 24.0,
          text: '体育馆不仅用于体育比赛和训练，还常用于举办各种文化活动、展览和演出，比如本学期举行的国际教育展、社团纳新、桥梁大赛、艺术节等等。'
        },
        {
          start: 24.0,
          end: 31.0,
          text: '我们还会举办很多的大型体育活动，比如排球赛，羽毛球赛还有班级篮球赛。'
        },
        {
          start: 31.0,
          end: 40.0,
          text: '它给学校同学们提供了一个健康、积极的休闲和娱乐场所，有助于促进身心健康发展。'
        }
      ],
      previewNote: null
    },
    {
      id: 'library',
      code: '02',
      name: '图书馆',
      subtitle: '阅读探索与自习空间',
      englishName: 'LEARNING LIBRARY',
      locationHint: '中心湖畔北侧',
      audioUrl: null,
      durationLabel: '示例点位',
      tags: ['开放式阅览区', '静思自习舱', '电子文献检索'],
      transcriptSegments: [
        {
          start: 0,
          end: 10,
          text: '图书馆设有阶梯阅读区、学科阅览室和小组研讨间，是同学们课后自主学习、拓展视野与查阅资料的核心空间。'
        },
        {
          start: 10,
          end: 20,
          text: '（此为集章演示占位点位，正式上线时可替换为图书馆实拍图与专属讲解音频。）'
        }
      ],
      previewNote: '演示占位点位：暂无音频，仅用于预览多点位导览与集章流程。'
    },
    {
      id: 'lab',
      code: '03',
      name: '科技实验楼',
      subtitle: '理化生与科创实践基地',
      englishName: 'SCIENCE & INNOVATION',
      locationHint: '教学区西翼',
      audioUrl: null,
      durationLabel: '示例点位',
      tags: ['数字化实验室', '机器人创客角', '课题研究工坊'],
      transcriptSegments: [
        {
          start: 0,
          end: 10,
          text: '科技实验楼汇聚理化生探究实验室与创客空间，支持学生开展动手实验、机器人编程、物理建模等跨学科项目。'
        },
        {
          start: 10,
          end: 20,
          text: '（此为集章演示占位点位，正式上线时可替换为科技实验楼专属讲解音频。）'
        }
      ],
      previewNote: '演示占位点位：暂无音频，仅用于预览多点位导览与集章流程。'
    },
    {
      id: 'art',
      code: '04',
      name: '艺术中心',
      subtitle: '美育排练与展演殿堂',
      englishName: 'ARTS CENTER',
      locationHint: '东侧银杏大道旁',
      audioUrl: null,
      durationLabel: '示例点位',
      tags: ['合唱与管弦排练厅', '书画作品长廊', '戏剧黑匣子'],
      transcriptSegments: [
        {
          start: 0,
          end: 10,
          text: '艺术中心集音乐排练、美术展览与戏剧表演于一体，每学期定期举办学生个人画展、器乐专场与校园文化展演。'
        },
        {
          start: 10,
          end: 20,
          text: '（此为集章演示占位点位，正式上线时可替换为艺术中心专属讲解音频。）'
        }
      ],
      previewNote: '演示占位点位：暂无音频，仅用于预览多点位导览与集章流程。'
    },
    {
      id: 'history',
      code: '05',
      name: '校史馆',
      subtitle: '校园文脉与荣誉档案',
      englishName: 'HERITAGE MUSEUM',
      locationHint: '主校门中轴广场',
      audioUrl: null,
      durationLabel: '示例点位',
      tags: ['办学历程展陈', '师生荣誉墙', '校友寄语影像'],
      transcriptSegments: [
        {
          start: 0,
          end: 10,
          text: '校史馆记录着学校自建校以来的重要节点与育人故事，珍贵的图文档案与实物展品见证了一届又一届师生的成长足迹。'
        },
        {
          start: 10,
          end: 20,
          text: '（此为集章演示占位点位，正式上线时可替换为校史馆专属讲解音频。）'
        }
      ],
      previewNote: '演示占位点位：暂无音频，仅用于预览多点位导览与集章流程。'
    }
  ]
};
