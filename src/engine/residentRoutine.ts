// 1:1 port of Sandrone-focus ResidentRoutine.cs & CityPage.cs Landmark Drawings/Dialogues

export interface LandmarkDef {
  id: number;
  name: string;
  drawings: [string, string, string, string];
  dialogues: [string, string, string, string];
  benefit: string;
  costs: [number, number, number];
}

export const CITY_LANDMARKS: LandmarkDef[] = [
  {
    id: 0,
    name: '齿轮工坊',
    drawings: ['主传动轴', '精密切齿机', '双联飞轮', '工坊全速运转'],
    dialogues: [
      '这座工坊连一盏灯都没有。先替我装上主传动轴吧。给人偶留条能运进零件的轨道，别忘了。',
      '人偶不需要休息，但给它上发条的人需要。给你留的茶，别放凉了。',
      '这批齿的误差小得多了。下一组飞轮，敢不敢试试双联？',
      '听见了？所有齿轮只有一个节拍。这样的声音，值得多听一会儿。',
    ],
    benefit: '工坊每升一级，三条货运线效率提高 4%。',
    costs: [0, 35, 65],
  },
  {
    id: 1,
    name: '报时钟楼',
    drawings: ['第一声钟鸣', '报时机芯', '星芒表盘', '全城同步报时'],
    dialogues: [
      '我想给这座城装一颗心脏。你管好手边的几分钟，剩下的交给我。',
      '听见那一声没有？从今天起，整条街都照你的怀表开工。',
      '快了半拍？把擒纵轮拿来。我的钟楼可不准有这种误差。',
      '分秒不差。好吧，钟楼上那块铭牌，刻你的名字。',
    ],
    benefit: '每级为全城货运校时，三条线路效率提高 3%。',
    costs: [30, 55, 85],
  },
  {
    id: 2,
    name: '玻璃温室',
    drawings: ['玻璃穹顶', '恒温管网', '自动灌溉', '常青花园'],
    dialogues: [
      '人偶送来的花总在半路冻坏。给它们造一座不会落雪的花园吧。',
      '玻璃上结霜了。把工坊的余热引过来，正好试试新管路。',
      '恒温做到了。浇水这件小事，就让人偶自己学吧。',
      '它学会把第一朵花留给你了。哼，我可没写过这样的指令。',
    ],
    benefit: '每级充实温室货源，驳船效率提高 7%。',
    costs: [45, 70, 95],
  },
  {
    id: 3,
    name: '环城车站',
    drawings: ['跨河桥', '蒸汽机车', '夜行专列', '环城线通车'],
    dialogues: [
      '给河对岸送零件还得靠人偶涉水？把桥架起来，图纸在这里。',
      '桥墩受得住。现在，缺一台能把整车黄铜拖上坡的机车。',
      '最后一班车总要等你收工。给车厢添几盏灯吧。',
      '把车票收好。今晚允许你坐在驾驶室，陪我绕城一周。',
    ],
    benefit: '一级开放铁路货运，之后每级效率提高 10%。',
    costs: [60, 85, 115],
  },
  {
    id: 4,
    name: '天文台',
    drawings: ['观星台', '黄铜镜筒', '天球仪', '群星图谱'],
    dialogues: [
      '钟表偶尔也要向星星校时。这里视野最好，就在这儿动工。',
      '底座足够稳了。替我扶住镜架，小心镜片。',
      '再接一组差动齿轮，黄铜也能描出星辰的轨迹。',
      '那颗星星的名字？你来取。我只负责把它记在图上。',
    ],
    benefit: '每级为陆空导航，铁路与飞艇效率提高 4%。',
    costs: [75, 105, 135],
  },
  {
    id: 5,
    name: '飞空港',
    drawings: ['系泊塔', '巡航飞艇', '远航舰队', '云端航线'],
    dialogues: [
      '风向正好。你不会以为我画的这座城只能从地上看吧？',
      '系泊塔完工。把那台轻量引擎抬来，今天试飞。',
      '一艘飞艇可带不走全部人偶。再造两艘，如何？',
      '从云上往下看，每一盏灯都和你有关。这次，的确做得漂亮。',
    ],
    benefit: '一级开放空中货运，之后每级效率提高 10%。',
    costs: [95, 130, 170],
  },
];

export interface ScheduledStop {
  kind: 'camp' | 'landmark' | 'room' | 'deck';
  id: number;
  place: string;
  activity: string;
  line: string;
  timeSlot: string;
}

// 1:1 port of ResidentRoutine.Anchor(hour)
export function getCurrentScheduledStop(now: Date = new Date(), founded = true): ScheduledStop {
  const hour = now.getHours();
  const minSlot = Math.floor(now.getMinutes() / 10) * 10;
  const timeSlot = `${String(hour).padStart(2, '0')}:${String(minSlot).padStart(2, '0')}`;

  if (!founded) {
    return {
      kind: 'camp',
      id: 0,
      place: '河心岛西侧检修台',
      activity: '核对第一张工坊图纸',
      line: '「这座工坊连一盏灯都没有。先替我装上主传动轴吧。」',
      timeSlot,
    };
  }

  // Exact 15:10 Research Institute appointment from ResidentRoutine.cs
  if (hour === 15 && minSlot === 10) {
    return {
      kind: 'deck',
      id: 5,
      place: '高架研究院',
      activity: '复核发条核心参数',
      line: '「下午茶喝完了。回研究院看看那组差动齿轮的误差。」',
      timeSlot,
    };
  }

  switch (hour) {
    case 0:
    case 2:
    case 4:
    case 5:
      return { kind: 'room', id: 0, place: '私邸 · 卧室', activity: '灯下小憩', line: '「夜深了。发条松一圈，别把自己拧太紧。」', timeSlot };
    case 1:
    case 21:
    case 23:
      return { kind: 'room', id: 5, place: '私邸 · 藏书室', activity: '翻阅手稿与星图', line: '「这卷古老的擒纵图谱，倒还有点意思。」', timeSlot };
    case 3:
    case 22:
      return { kind: 'landmark', id: 4, place: '天文台', activity: '用星辰校准钟表', line: '「今晚云少，正好替全城的钟楼校一次时。」', timeSlot };
    case 6:
    case 11:
      return { kind: 'landmark', id: 2, place: '玻璃温室', activity: '巡查恒温花圃', line: '「人偶刚学会照看山茶，我去验收一下。」', timeSlot };
    case 7:
    case 15:
    case 20:
      return { kind: 'room', id: 4, place: '私邸 · 茶会厅', activity: '享用红茶与点心', line: '「红茶刚温好。要专心做完这一轮，才有蛋糕。」', timeSlot };
    case 8:
      return { kind: 'landmark', id: 1, place: '报时钟楼', activity: '核对整点报时机芯', line: '「分秒不差。整座工坊都该照这个节拍开工。」', timeSlot };
    case 9:
      return { kind: 'room', id: 1, place: '私邸 · 制图工坊', activity: '修订新街区蓝图', line: '「图纸我先画好了，剩下的看你今天的专注表现。」', timeSlot };
    case 10:
    case 14:
      return { kind: 'deck', id: 5, place: '高架研究院', activity: '调试精密机芯', line: '「把这组齿轮啮合调准，误差不许超过千分之一。」', timeSlot };
    case 12:
    case 19:
      return { kind: 'room', id: 3, place: '私邸 · 音乐休息室', activity: '聆听黄铜留声机', line: '「工作间隙听一段小步舞曲，思路会顺畅些。」', timeSlot };
    case 16:
      return { kind: 'room', id: 2, place: '私邸 · 实验室', activity: '检测晶簇感应环炉', line: '「动力炉的输出曲线稳得很，继续保持你的节奏。」', timeSlot };
    case 17:
      return { kind: 'landmark', id: 3, place: '环城车站', activity: '查看云轨发车班次', line: '「最后一班专列会等你收工的，别磨蹭。」', timeSlot };
    case 18:
      return { kind: 'landmark', id: 5, place: '飞空港', activity: '巡检系泊塔与飞艇', line: '「风向正好，从云端俯瞰全城的灯火吧。」', timeSlot };
    default:
      return { kind: 'landmark', id: 0, place: '齿轮工坊', activity: '检查主传动轴', line: '「所有齿轮只有一个节拍。你手头的工序呢？」', timeSlot };
  }
}
