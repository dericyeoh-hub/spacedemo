// Mean physical parameters from NASA fact sheets. Periods are in Earth days.
// Distances for planets are semimajor axes in AU; moon distances are km.
export const SUN = {
  id: 'sun', name: '太阳', en: 'SUN', type: 'G 型主序星', color: '#ffbd6b',
  radius: 696340, distance: 0, period: null, rotation: 25.38, tilt: 7.25,
  temp: '表面约 5,500 °C', texture: 'sun',
  description: '太阳系的中心恒星，占太阳系总质量的约 99.86%。核心的核聚变持续提供光和热；行星的昼夜、季节与影子都由这束太阳光塑造。',
  fact: '太阳不是固体星球，不同纬度的自转速度不同；25.38 天约为其赤道附近的自转周期。',
};

export const PLANETS = [
  {
    id: 'mercury', name: '水星', en: 'MERCURY', type: '类地行星', color: '#a9a29a',
    radius: 2439.7, distance: 0.387, period: 87.969, rotation: 58.646, tilt: 0.034, inclination: 7.0, texture: 'mercury',
    temp: '−173 至 427 °C',
    description: '距离太阳最近、也是最小的行星。几乎没有大气层保存热量，因此昼夜温差极大。表面布满陨石坑，外观与月球有些相似。',
    fact: '水星自转很慢，加上公转的影响，两次日出之间的平均太阳日约为 176 个地球日，比它的一年还长。',
  },
  {
    id: 'venus', name: '金星', en: 'VENUS', type: '类地行星', color: '#d9b875',
    radius: 6051.8, distance: 0.723, period: 224.701, rotation: -243.025, tilt: 177.36, inclination: 3.39, texture: 'venus',
    temp: '平均约 464 °C',
    description: '被浓厚二氧化碳大气和硫酸云覆盖。强烈的温室效应使它成为太阳系表面最热的行星。金星逆向自转，且自转比公转还慢。',
    fact: '在金星上，太阳会从西边升起、东边落下。这里显示的是云层外观，而不是裸露的地表。',
  },
  {
    id: 'earth', name: '地球', en: 'EARTH', type: '类地行星 · 我们的家园', color: '#5c9fd6',
    radius: 6371, distance: 1, period: 365.256, rotation: 0.997269, tilt: 23.4393, inclination: 0, texture: 'earth',
    temp: '平均约 15 °C',
    description: '目前已知唯一存在生命的星球。液态水、富氧大气和适宜的温度共同塑造了活跃的地表。地轴约 23.44° 的倾斜，是四季形成的主要原因。',
    fact: '四季不是地球距离太阳远近造成的，而是正午太阳高度、昼夜长短随纬度和季节变化的结果。',
  },
  {
    id: 'mars', name: '火星', en: 'MARS', type: '类地行星', color: '#c87550',
    radius: 3389.5, distance: 1.524, period: 686.98, rotation: 1.025957, tilt: 25.19, inclination: 1.85, texture: 'mars',
    temp: '平均约 −63 °C',
    description: '富含氧化铁的尘埃让火星呈红色。它拥有太阳系最大的火山和巨大的峡谷，两极存在水冰与干冰，季节变化中还会出现极冠消长。',
    fact: '火星的自转轴倾角与地球接近，因此也有四季；只是一年约为地球的 1.88 倍，每个季节也更长。',
  },
  {
    id: 'jupiter', name: '木星', en: 'JUPITER', type: '气态巨行星', color: '#c8a783',
    radius: 69911, distance: 5.203, period: 4332.589, rotation: 0.41354, tilt: 3.13, inclination: 1.30, texture: 'jupiter',
    temp: '云顶约 −108 °C',
    description: '太阳系最大的行星，主要由氢和氦组成。条纹状云带与大红斑是强劲大气运动的标志。伽利略卫星是它最容易观测的四颗大卫星。',
    fact: '木星自转一周不到 10 小时，是太阳系自转最快的行星；快速自转使云带和赤道隆起更加明显。',
  },
  {
    id: 'saturn', name: '土星', en: 'SATURN', type: '气态巨行星', color: '#d7c18d',
    radius: 58232, distance: 9.537, period: 10759.22, rotation: 0.44401, tilt: 26.73, inclination: 2.49, texture: 'saturn', ring: true,
    temp: '云顶约 −139 °C',
    description: '以壮观的行星环闻名。环主要由无数冰粒和岩屑组成，宽度很大，厚度却通常只有几十米到数百米。土星的平均密度比水还低。',
    fact: '土星环不是一整块固体圆盘，而是许多各自绕土星运行的粒子；环缝与卫星的引力作用密切相关。',
  },
  {
    id: 'uranus', name: '天王星', en: 'URANUS', type: '冰巨行星', color: '#8fd3d8',
    radius: 25362, distance: 19.191, period: 30688.5, rotation: -0.71833, tilt: 97.77, inclination: 0.77, texture: 'uranus', ring: true,
    temp: '云顶约 −197 °C',
    description: '大气中的甲烷吸收红光，使它呈现青蓝色。天王星最特别之处是自转轴几乎躺在轨道平面上，像是侧着身子公转，因此极端季节可持续数十年。',
    fact: '天王星的“侧向”倾斜通常解释为早期巨大撞击等事件的结果；它的自转方向也是逆向的。',
  },
  {
    id: 'neptune', name: '海王星', en: 'NEPTUNE', type: '冰巨行星', color: '#477fd1',
    radius: 24622, distance: 30.069, period: 60182, rotation: 0.67125, tilt: 28.32, inclination: 1.77, texture: 'neptune',
    temp: '云顶约 −201 °C',
    description: '距离太阳最远的行星，拥有太阳系中非常强劲的风。它是先通过数学计算预测位置、随后被观测发现的行星。海王星最大的卫星是海卫一。',
    fact: '海卫一沿逆行轨道绕海王星运行，可能是被捕获的柯伊伯带天体；它有稀薄大气和活跃的氮冰火山活动。',
  },
  {
    id: 'pluto', name: '冥王星', en: 'PLUTO', type: '矮行星 · 传统第九颗', color: '#b8a58f',
    radius: 1188.3, distance: 39.482, period: 90560, rotation: -6.3872, tilt: 122.53, inclination: 17.16, texture: 'pluto',
    temp: '约 −229 °C',
    description: '位于柯伊伯带的矮行星，拥有氮冰平原、冰山和稀薄大气。2015 年新视野号飞掠后，人类才第一次看清它复杂的地貌。卡戎是它最大的卫星。',
    procedural: true,
    fact: '2006 年起，冥王星被国际天文学联合会归类为矮行星。本页保留“九大行星”的传统说法，并不改变这一科学分类。当前表面为近似示意贴图，并非完整实测全球地图。',
  },
];

const moon = (id, name, en, parent, radius, distance, period, rotation, color, kind, description, extra = {}) => ({
  id, name, en, parent, radius, distance, period, rotation, color, kind,
  type: `${parent}的卫星`, tilt: extra.tilt ?? 0.1, inclination: extra.inclination ?? 0,
  texture: id === 'moon' ? 'moon' : null,
  description,
  fact: extra.fact || '这里按同步自转处理：自转周期与公转周期相同，因此几乎总以同一面朝向母行星。',
  procedural: id !== 'moon',
});

export const MOONS = [
  moon('moon', '月球', 'MOON', 'earth', 1737.4, 384400, 27.3217, 27.3217, '#b9b7ae', 'rocky', '地球唯一的天然卫星，也是日食、月食现象的主角。它的引力造成地球海洋潮汐，并通过长期作用稳定地球自转轴。', { inclination: 5.145, fact: '月球绕地球的轨道与地球绕太阳的黄道面约有 5.14° 夹角，所以并非每个月都会发生交食。' }),
  moon('phobos', '火卫一', 'PHOBOS', 'mars', 11.1, 9376, 0.31891, 0.31891, '#8d8177', 'dark', '火星较大的内侧卫星，形状不规则，表面有巨大的斯蒂克尼撞击坑。它正缓慢靠近火星。', { fact: '火卫一绕火星一周仅约 7 小时 39 分，比火星自转还快，因此在火星天空中西升东落。' }),
  moon('deimos', '火卫二', 'DEIMOS', 'mars', 6.2, 23463, 1.26244, 1.26244, '#a29585', 'dark', '火星较小的外侧卫星，表面较平滑，覆盖着松散的表岩屑。'),
  moon('io', '木卫一 · 伊奥', 'IO', 'jupiter', 1821.6, 421700, 1.769138, 1.769138, '#d6bd55', 'io', '太阳系火山活动最活跃的天体之一。木星与其他伽利略卫星的引力潮汐加热了它的内部，表面不断被火山喷发物更新。', { fact: '木卫一的黄色、橙色与黑色主要与硫、二氧化硫及火山沉积物有关；本页未使用实测全球纹理。' }),
  moon('europa', '木卫二 · 欧罗巴', 'EUROPA', 'jupiter', 1560.8, 671034, 3.551181, 3.551181, '#d3c6a9', 'europa', '冰壳下可能存在全球性液态水海洋，是寻找地外生命线索的重要目标。表面布满长长的暗色裂纹，撞击坑相对较少。'),
  moon('ganymede', '木卫三 · 盖尼米得', 'GANYMEDE', 'jupiter', 2634.1, 1070412, 7.154553, 7.154553, '#9c9282', 'ganymede', '太阳系最大的卫星，甚至比水星还大。它是已知唯一拥有自身磁场的卫星，冰壳下也可能存在海洋。'),
  moon('callisto', '木卫四 · 卡利斯托', 'CALLISTO', 'jupiter', 2410.3, 1882709, 16.689018, 16.689018, '#756e65', 'callisto', '伽利略卫星中最外侧的一颗，表面古老且撞击坑密集。它受到的木星辐射较弱，是未来探测的重要候选目标。'),
  moon('mimas', '土卫一 · 米玛斯', 'MIMAS', 'saturn', 198.2, 185539, 0.942422, 0.942422, '#a8a8a2', 'icy', '以巨大的赫歇尔撞击坑闻名，外观常让人联想到“死星”。它的引力与土星环中的卡西尼缝有关。'),
  moon('enceladus', '土卫二 · 恩克拉多斯', 'ENCELADUS', 'saturn', 252.1, 237948, 1.370218, 1.370218, '#e4edf0', 'ice', '明亮的冰封卫星。南极附近的“虎纹”裂缝喷出水冰、蒸汽和有机分子，表明冰壳下可能存在全球性海洋。'),
  moon('tethys', '土卫三 · 忒堤斯', 'TETHYS', 'saturn', 531.1, 294672, 1.887802, 1.887802, '#c8c9c4', 'icy', '主要由水冰构成，拥有巨大的奥德修斯撞击坑和漫长的伊萨卡峡谷。'),
  moon('dione', '土卫四 · 狄俄涅', 'DIONE', 'saturn', 561.4, 377396, 2.736915, 2.736915, '#b9bab6', 'icy', '表面有明亮的冰崖与纤细的条纹，古老撞击坑和较年轻地形并存。'),
  moon('rhea', '土卫五 · 瑞亚', 'RHEA', 'saturn', 763.8, 527108, 4.517503, 4.517503, '#b7b7b1', 'icy', '土星第二大卫星，主要由冰和岩石组成，表面撞击坑密集。'),
  moon('titan', '土卫六 · 泰坦', 'TITAN', 'saturn', 2574.7, 1221870, 15.945, 15.945, '#c88b43', 'titan', '太阳系唯一拥有浓厚大气层的卫星。大气以氮为主，表面有液态甲烷和乙烷形成的湖泊、河流与云雨循环。', { fact: '这里显示的是浓厚雾霾笼罩下的近似外观；可见光下无法直接看到清晰的地表。' }),
  moon('iapetus', '土卫八 · 伊阿珀托斯', 'IAPETUS', 'saturn', 734.5, 3560820, 79.3215, 79.3215, '#9b9387', 'iapetus', '以强烈的双色表面著称：一个半球明亮，另一个半球非常暗。它还拥有沿赤道延伸的巨大山脊。'),
  moon('miranda', '天卫五 · 米兰达', 'MIRANDA', 'uranus', 235.8, 129390, 1.413479, 1.413479, '#a7aaa9', 'icy', '天王星较大卫星中最小的一颗，拥有巨大的断崖、沟槽和奇怪的冕状地形，显示其经历过复杂的地质历史。'),
  moon('ariel', '天卫一 · 艾瑞尔', 'ARIEL', 'uranus', 578.9, 191020, 2.520379, 2.520379, '#c2c8c8', 'ice', '天王星卫星中较明亮的一颗，表面有峡谷、断裂和较年轻的冰质平原。'),
  moon('umbriel', '天卫二 · 乌姆柏里厄尔', 'UMBRIEL', 'uranus', 584.7, 266000, 4.144176, 4.144176, '#777b7c', 'dark', '天王星大卫星中最暗的一颗，表面古老，撞击坑众多。'),
  moon('titania', '天卫三 · 泰坦妮亚', 'TITANIA', 'uranus', 788.9, 435910, 8.705947, 8.705947, '#a7a6a0', 'icy', '天王星最大的卫星，表面既有撞击坑，也有峡谷和断层，说明过去曾发生构造活动。'),
  moon('oberon', '天卫四 · 奥伯龙', 'OBERON', 'uranus', 761.4, 583520, 13.463234, 13.463234, '#96918a', 'dark', '天王星最外侧的大卫星，表面古老且布满撞击坑，一些坑底存在暗色物质。'),
  moon('triton', '海卫一 · 特里同', 'TRITON', 'neptune', 1353.4, 354759, -5.876854, -5.876854, '#d1b9b4', 'triton', '海王星最大的卫星，沿逆行轨道运行。它可能来自柯伊伯带，表面有氮冰、间歇泉和年轻的地质地形。', { fact: '海卫一的公转方向与海王星自转方向相反，是大型卫星中少见的逆行轨道。' }),
  moon('charon', '冥卫一 · 卡戎', 'CHARON', 'pluto', 606, 19570, 6.38723, 6.38723, '#96928c', 'charon', '冥王星最大的卫星。冥王星与卡戎互相潮汐锁定，并共同围绕两者之外的质心运动，常被称为双矮行星系统。'),
];

export const BODIES = [SUN, ...PLANETS, ...MOONS];
export const BODY_MAP = Object.fromEntries(BODIES.map(body => [body.id, body]));
export const PLANET_MAP = Object.fromEntries(PLANETS.map(body => [body.id, body]));
export const MOONS_BY_PARENT = Object.fromEntries(PLANETS.map(p => [p.id, MOONS.filter(m => m.parent === p.id)]));

export const SEASONS = [
  { id: 'march', name: '春分', en: 'MARCH EQUINOX', date: '3 月 20 日前后', angle: Math.PI / 2, description: '太阳直射赤道，全球大部分地区昼夜近乎等长。此后北半球昼渐长，南半球昼渐短。' },
  { id: 'june', name: '夏至', en: 'JUNE SOLSTICE', date: '6 月 21 日前后', angle: Math.PI, description: '北极倾向太阳，北回归线附近正午太阳高度达到一年中的较大值；北半球昼最长，北极圈内出现极昼。' },
  { id: 'september', name: '秋分', en: 'SEPTEMBER EQUINOX', date: '9 月 22 日前后', angle: Math.PI * 1.5, description: '太阳再次直射赤道，昼夜近乎等长。此后南半球逐渐倾向太阳，南极圈内进入极昼。' },
  { id: 'december', name: '冬至', en: 'DECEMBER SOLSTICE', date: '12 月 21 日前后', angle: 0, description: '北极背向太阳，北半球昼最短、夜最长，北极圈内出现极夜；南半球则进入夏季。' },
];
