import type {
  AgeNumber,
  BuildingType,
  CampaignChapterDef,
  CampaignObjective,
  LocalizedText,
  ResourceType,
  TechId,
  UnitType,
} from './types';

export type IslamicObjectiveSpec =
  | { id: string; kind: 'workers'; target: number; label: LocalizedText }
  | { id: string; kind: 'population'; target: number; label: LocalizedText }
  | { id: string; kind: 'resources_gathered'; target: number; label: LocalizedText }
  | { id: string; kind: 'buildings_level2'; target: number; label: LocalizedText }
  | { id: string; kind: 'total_buildings'; target: number; label: LocalizedText }
  | { id: string; kind: 'survive_with_tc'; target: number; label: LocalizedText }
  | { id: string; kind: 'enemy_military_razed'; target: number; label: LocalizedText }
  | { id: string; kind: 'age'; target: AgeNumber; label: LocalizedText }
  | { id: string; kind: 'kills'; target: number; label: LocalizedText }
  | { id: string; kind: 'units'; unitTypes: UnitType[]; target: number; label: LocalizedText }
  | { id: string; kind: 'generals'; target: number; label: LocalizedText }
  | { id: string; kind: 'buildings_owned'; buildingTypes: BuildingType[]; target: number; label: LocalizedText }
  | { id: string; kind: 'has_buildings'; buildingTypes: BuildingType[]; label: LocalizedText }
  | { id: string; kind: 'resource'; resource: ResourceType; target: number; label: LocalizedText }
  | { id: string; kind: 'tech_count'; target: number; label: LocalizedText }
  | { id: string; kind: 'has_tech'; techs: TechId[]; any?: boolean; label: LocalizedText }
  | { id: string; kind: 'relics_housed'; target: number; label: LocalizedText }
  | { id: string; kind: 'neutral_sites_owned'; target: number; label: LocalizedText }
  | { id: string; kind: 'control_points_owned'; target: number; label: LocalizedText }
  | { id: string; kind: 'enemy_tc_destroyed'; label: LocalizedText }
  | { id: string; kind: 'wonder_or_tc'; label: LocalizedText };

export interface IslamicMissionSetup {
  bonusRes?: { food?: number; wood?: number; stone?: number; gold?: number };
  startAge?: AgeNumber;
  enemyStartAge?: AgeNumber;
  extraPlayerUnits?: UnitType[];
  enemyForwardBuildings?: BuildingType[];
  enemyExtraUnits?: UnitType[];
  objectives: IslamicObjectiveSpec[];
}

export const ISLAMIC_CALIPHATE_CHAPTERS: CampaignChapterDef[] = [
  // === PART I: THE UMAYYAD CALIPHATE (661–750) — CHAPTERS 1 TO 15 ===
  {
    id: 201,
    track: 'islamic_caliphate',
    chapterNumber: 1,
    title: { ar: 'الفصل 1: حاضرة الخلافة في دمشق (661)', en: 'Ch. 1: Capital of Damascus (661)' },
    subtitle: { ar: 'تنظيم الدواوين، استقطاب العمال، وإنعاش الحصاد', en: 'Organize bureaus, mobilize workers & thrive' },
    storyPrologue: {
      ar: 'مع قيام الخلافة الأموية في دمشق، تبدأ مرحلة بناء الدولة المركزية وتأمين طرق الشام. اجمع الموارد بسرعة، وزد عدد العمال لتأهيل العاصمة وارتقِ للعصر الإقطاعي.',
      en: 'As Damascus rises as the Umayyad seat of power, state-building begins. Mobilize your workforce, expand granaries and storehouses, and step into the Feudal Age.',
    },
    brief: {
      ar: 'درب 9 عمال، ابنِ طاحونة ومستودعاً، اجمع 550 مورداً إجمالياً، وارتقِ للعصر الإقطاعي.',
      en: 'Maintain 9 Workers, build a Mill & Warehouse, gather 550 total resources, and reach Feudal Age.',
    },
    civId: 'umayyad',
    enemyCivId: 'byzantine',
    difficulty: 'easy',
    seed: 66101,
    mapType: 'desert_oasis',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'معاوية بن أبي سفيان', en: 'Muawiya ibn Abi Sufyan' },
        speakerTitle: { ar: 'الخليفة الأموي الأول', en: 'First Umayyad Caliph' },
        text: {
          ar: 'دمشق اليوم قلب الدولة الجديدة. قبل أن نُسيّر الجيوش، لا بد من اقتصاد متين، وطواحين عامرة، وعمال لا يكلّون.',
          en: 'Damascus is the beating heart of our new realm. Before marching armies, build a tireless workforce, mills, and storehouses.',
        },
      },
      {
        speaker: { ar: 'سرجون الدمشقي', en: 'Sargun of Damascus' },
        speakerTitle: { ar: 'صاحب الدواوين', en: 'Chief Scribe' },
        text: {
          ar: 'الخراج منتظم يا أمير المؤمنين، وبناء المستودع والطاحونة سيضاعف تدفق الحبوب والخشب نحو الخزانة.',
          en: 'The tax rolls are ready, Commander. Raising a Mill and Warehouse will double our grain and timber intake.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'معاوية بن أبي سفيان', en: 'Muawiya ibn Abi Sufyan' },
        text: {
          ar: 'قوافل الشام بدأت تملأ المستودعات. الآن حان وقت الارتقاء وتأمين الثغور الشمالية.',
          en: 'Syrian caravans fill our depots. Now advance our realm and prepare the northern frontier.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'ترسخت دعائم دمشق وازدهرت الدواوين! تتجه الأنظار الآن غرباً نحو إفريقية لتأسيس مدينة القيروان.',
      en: 'Damascus stands prosperous and organized! All eyes now turn west toward Ifriqiya to found Kairouan.',
    },
  },
  {
    id: 202,
    track: 'islamic_caliphate',
    chapterNumber: 2,
    title: { ar: 'الفصل 2: تأسيس القيروان — عقبة بن نافع (670)', en: 'Ch. 2: Founding of Kairouan (670)' },
    subtitle: { ar: 'تعمير الثغور المغاربية وتأمين مراكز النفوذ', en: 'Colonize North Africa & claim frontier sites' },
    storyPrologue: {
      ar: 'انطلق عقبة بن نافع إلى سهول إفريقية ليشيد قاعدة ثابتة تمنع تراجع الحملات. عليك بناء برج مراقبة ومستودع، وترقية أحد مبانيك، والسيطرة على معقل محايد بفرسانك السريعين.',
      en: 'Uqba ibn Nafi marches into Ifriqiya to build a permanent garrison city. Erect forward defenses, upgrade a city building, claim a Neutral Site, and muster Light Cavalry.',
    },
    brief: {
      ar: 'ابنِ برج مراقبة ومستودعاً، رقِّ مبنى للمستوى 2، سيطر على معقل محايد، ودرّب 6 فرسان خفاف.',
      en: 'Build a Guard Tower & Warehouse, upgrade 1 building to Lv.2, claim 1 Neutral Site, and train 6 Light Cavalry.',
    },
    civId: 'umayyad',
    enemyCivId: 'byzantine',
    difficulty: 'easy',
    seed: 67002,
    mapType: 'desert_oasis',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'عقبة بن نافع', en: 'Uqba ibn Nafi' },
        speakerTitle: { ar: 'فاتح إفريقية', en: 'Conqueror of Ifriqiya' },
        text: {
          ar: 'لن نكتفي بغارات عابرة؛ سنبني هنا في القيروان حاضرة حصينة بأبراج مراقبة متينة وخيالة تفرض هيبتها على السهل.',
          en: 'Fleeting raids are not enough. Here at Kairouan we raise a permanent fortress city guarded by swift horsemen.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'عقبة بن نافع', en: 'Uqba ibn Nafi' },
        text: {
          ar: 'ارتفع البنيان في القيروان! انطلقوا بالخيالة الخفيفة لانتزاع المعاقل القريبة وتثبيت أقدامنا.',
          en: 'Kairouan’s walls rise! Ride out with Light Cavalry to seize the surrounding frontier strongholds.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'أصبحت القيروان منارة المغرب العربي ومنطلق الفتوحات نحو الأندلس والمحيط!',
      en: 'Kairouan stands as the anchor of the Maghreb! Meanwhile, a daring expedition prepares to strike across the Aegean.',
    },
  },
  {
    id: 203,
    track: 'islamic_caliphate',
    chapterNumber: 3,
    title: { ar: 'الفصل 3: حصار القسطنطينية الأول (674)', en: 'Ch. 3: First Siege of Constantinople (674)' },
    subtitle: { ar: 'كسر الثكنات البيزنطية على ضفاف البوسفور', en: 'Shatter Byzantine forward garrisons' },
    storyPrologue: {
      ar: 'بلغت طلائع الأمويين مضيق البوسفور ووضعت أسوار القسطنطينية تحت الضغط. درّب الرماة والخيالة، وأتمّ بحث الحدادة أو السهام، وهدم المنشآت العسكرية للعدو.',
      en: 'Umayyad forces cross into Thrace to pressure the Byzantine capital. Research military steel or fletching, field archers and cavalry, and raze enemy military structures.',
    },
    brief: {
      ar: 'ابحث الحدادة أو ريش السهام، درّب 10 رماة وفرسان، دمّر مبنيين عسكريين للعدو، واهزم 16 عدواً.',
      en: 'Research Forging or Fletching, field 10 Archers/Cavalry, raze 2 enemy military buildings, and defeat 16 foes.',
    },
    civId: 'umayyad',
    enemyCivId: 'byzantine',
    difficulty: 'easy',
    seed: 67403,
    mapType: 'twin_rivers',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'سفيان بن عوف', en: 'Sufyan ibn Awf' },
        speakerTitle: { ar: 'قائد الحملة الشامية', en: 'Syrian Expedition Commander' },
        text: {
          ar: 'الأسوار أمامنا شامخة ونيران البيزنطيين لا تهدأ. أضعفوا ثكناتهم وأبراجهم المتقدمة أولاً قبل الاشتباك الكبير.',
          en: 'Their seawalls tower high. Break their outer barracks and forward watchtowers first to starve their defense.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'أبو أيوب الأنصاري', en: 'Abu Ayyub al-Ansari' },
        text: {
          ar: 'اثبتوا في الميدان! كل معسكر تسقطونه يقرّب الراية خطوة من بوابات المدينة.',
          en: 'Hold steady! Every garrison you dismantle breaks their grip along the strait.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تصدّعت تحصينات الثغور البيزنطية وأثبتت القوات قدرتها على محاصرة أعظم عواصم العالم القديم.',
      en: 'Byzantine outer defenses crumble under pressure! In the East, Umayyad banners now eye the mighty Oxus River.',
    },
  },
  {
    id: 204,
    track: 'islamic_caliphate',
    chapterNumber: 4,
    title: { ar: 'الفصل 4: عبور نهر جيحون إلى بخارى (676)', en: 'Ch. 4: Across the Oxus to Bukhara (676)' },
    subtitle: { ar: 'قوافل التجارة وبسط السيطرة على معابر المشرق', en: 'Caravan logistics & Oxus crossings' },
    storyPrologue: {
      ar: 'عبر عبيد الله بن زياد نهر جيحون نحو واحات بلاد ما وراء النهر. يتطلب التمدد في تلك المسافات قوافل تجارية نشطة، ومدينة مكتملة المرافق، وسيطرةً على معالم الطريق.',
      en: 'Crossing the Oxus into Transoxiana demands reliable supply lines. Deploy Trade Carts, expand your civic infrastructure, gather 950 total resources, and capture two Landmarks.',
    },
    brief: {
      ar: 'شغّل 3 عربات تجارة، امتلك 8 مبانٍ مدنية/عسكرية، اجمع 950 مورداً، وسيطر على معلمين.',
      en: 'Operate 3 Trade Carts, own 8 non-wall buildings, gather 950 resources, and hold 2 Control Points.',
    },
    civId: 'umayyad',
    enemyCivId: 'persian',
    difficulty: 'normal',
    seed: 67604,
    mapType: 'river_crossing',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'عبيد الله بن زياد', en: 'Ubaydullah ibn Ziyad' },
        speakerTitle: { ar: 'والي خراسان', en: 'Governor of Khorasan' },
        text: {
          ar: 'من يملك معابر جيحون يملك طريق الحرير. أرسلوا عربات التجارة وأحكموا قبضتكم على المعالم الإستراتيجية.',
          en: 'He who controls the Oxus fords commands the Silk Road. Dispatch Trade Carts and seize the river landmarks.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'عبيد الله بن زياد', en: 'Ubaydullah ibn Ziyad' },
        text: {
          ar: 'الذهب يتدفق من المحطات التجارية وبخارى باتت على مرمى حجر!',
          en: 'Gold pours in from the trading posts, and Bukhara lies within reach!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'خضعت بخارى وساد الأمان على ضفاف جيحون، لتبدأ مسيرة طموحة نحو أقصى الغرب.',
      en: 'Bukhara submits and Oxus trade flourishes! Far to the west, Uqba prepares an unforgettable march to the Atlantic.',
    },
  },
  {
    id: 205,
    track: 'islamic_caliphate',
    chapterNumber: 5,
    title: { ar: 'الفصل 5: مسيرة الأطلسي — إلى بحر الظلمات (682)', en: 'Ch. 5: March to the Atlantic (682)' },
    subtitle: { ar: 'استطلاع الصحراء الكبرى وحشد جيش متحرك سريع', en: 'Rapid desert reconnaissance & mobilization' },
    storyPrologue: {
      ar: 'شق عقبة بن نافع طريقه عبر جبال الأطلس حتى لامست خيوله أمواج المحيط الأطلسي. وظّف الكشافين لكشف المسالك والفخاخ، وارفع تعداد السكان واستولِ على معقلين محايدين.',
      en: 'Uqba rides across the Maghreb until the Atlantic waves meet his stirrups. Train Scouts to sweep trails, grow your population to 26, and claim two Neutral Sites.',
    },
    brief: {
      ar: 'درّب 3 كشافين، ارفع السكان إلى 26، سيطر على معقلين محايدين، واهزم 20 عدواً.',
      en: 'Train 3 Scouts, reach 26 Population, capture 2 Neutral Sites, and defeat 20 enemies.',
    },
    civId: 'umayyad',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 68205,
    mapType: 'desert_oasis',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'عقبة بن نافع', en: 'Uqba ibn Nafi' },
        text: {
          ar: 'الصحراء لا ترحم الغافلين؛ ليسبقنا الكشافون لكشف الكمائن وفتح الطريق نحو الساحل الغربي.',
          en: 'The desert punishes the blind. Send Scouts ahead to clear traps and chart our path to the ocean.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'زهير بن قيس', en: 'Zuhayr ibn Qays' },
        text: {
          ar: 'القبائل تنضم لصفوفنا والمعاقل تتساقط تباعاً. واصلوا الزحف حتى الأفق!',
          en: 'Local tribes rally to our banners and outposts are ours. Ride on toward the western horizon!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'دخلت خيول عقبة مياه الأطلسي شاهدةً على وصول الراية الأموية إلى أقصى الغرب!',
      en: 'Uqba’s steeds wade into the Atlantic, marking the farthest western reach of the early Caliphate!',
    },
  },
  {
    id: 206,
    track: 'islamic_caliphate',
    chapterNumber: 6,
    title: { ar: 'الفصل 6: إصلاحات عبد الملك والعمارة الأموية (692)', en: 'Ch. 6: Abd al-Malik’s Reforms (692)' },
    subtitle: { ar: 'تعريب الدواوين، سك الدينار، وتطوير العمارة والعلوم', en: 'Mint gold coinage, upgrade structures & research' },
    storyPrologue: {
      ar: 'أعاد الخليفة عبد الملك بن مروان توحيد الدولة، فعرّب الدواوين وسكّ أول عملة ذهبية إسلامية، وأمر ببناء الصروح العمرانية. طوّر مبانيك للمستوى الثاني وازدهر علمياً.',
      en: 'Caliph Abd al-Malik unifies administration, mints the first Islamic gold dinar, and sparks monumental architecture. Raise a University & Blacksmith, upgrade 3 buildings, and amass 850 Gold.',
    },
    brief: {
      ar: 'ابنِ جامعة وحداداً، رقِّ 3 مبانٍ للمستوى 2، أتمّ 4 أبحاث، واجمع 850 ذهباً.',
      en: 'Build a University & Blacksmith, upgrade 3 buildings to Lv.2, complete 4 techs, and hold 850 Gold.',
    },
    civId: 'umayyad',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 69206,
    mapType: 'desert_oasis',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'عبد الملك بن مروان', en: 'Abd al-Malik ibn Marwan' },
        speakerTitle: { ar: 'مجدد الدولة الأموية', en: 'Reformer Caliph' },
        text: {
          ar: 'آن الأوان لعملة ذهبية خاصة بدولتنا وعلوم تُدرس في جامعاتنا. حصّنوا البنيان وارتقوا بمستوى كل مرفق.',
          en: 'The hour has come for our own golden currency and proud scholarship. Upgrade our monuments and stock the mint!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'عبد الملك بن مروان', en: 'Abd al-Malik ibn Marwan' },
        text: {
          ar: 'الدينار الذهبي يلمع في الأسواق والمباني تتعالى بطرازها الحجري المهيب!',
          en: 'Gold dinars gleam in the markets and dressed-stone halls rise across the city!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'توحّدت الدولة إدارياً ومالياً تحت قيادة عبد الملك، وباتت جاهزة لحسم معركة إفريقية الكبرى.',
      en: 'Financially and administratively unified, the Caliphate turns to secure Carthage once and for all.',
    },
  },
  {
    id: 207,
    track: 'islamic_caliphate',
    chapterNumber: 7,
    title: { ar: 'الفصل 7: فتح قرطاج واستقرار إفريقية (698)', en: 'Ch. 7: Defense & Capture of Carthage (698)' },
    subtitle: { ar: 'صمود القاعدة الأموية أمام الهجمات المضادة المتواصلة', en: 'Hold your Town Center against relentless raids' },
    storyPrologue: {
      ar: 'مع تقدم حسان بن النعمان نحو قرطاج، تشن الحاميات البيزنطية وحلفاؤها هجمات مضادة شرسة. دافع عن مركز مدينتك لـ210 ثانية بينما ترقي التحصينات وتدمر ثكناتهم.',
      en: 'As Hassan ibn al-Nu’man presses Carthage, counter-offensives strike from sea and hill. Keep your Town Center standing for 210s, reinforce 2 structures to Lv.2, and raze 3 enemy military buildings.',
    },
    brief: {
      ar: 'اصمد مع بقاء مركز مدينتك 210 ثوانٍ، رقِّ مبنيين للمستوى 2، دمّر 3 مبانٍ عسكرية للعدو، واهزم 20 عدواً.',
      en: 'Survive 210s with Town Center intact, upgrade 2 buildings to Lv.2, raze 3 military buildings, and defeat 20 foes.',
    },
    civId: 'umayyad',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 69807,
    mapType: 'twin_rivers',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'حسان بن النعمان', en: 'Hassan ibn al-Nu’man' },
        speakerTitle: { ar: 'أمير إفريقية', en: 'Commander of Ifriqiya' },
        text: {
          ar: 'إذا سقط مركز مدينتنا ضاع تعب السنين. حصّنوا الأسوار والأبراج أولاً ثم اطرقوا معسكراتهم!',
          en: 'If our Town Center falls, the campaign falters. Fortify the gates and towers, then crush their forward barracks!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'حسان بن النعمان', en: 'Hassan ibn al-Nu’man' },
        text: {
          ar: 'موجتهم الأولى تكسرت على أسوارنا! رُدّوا الهجوم واجعلوا قواعدهم أنقاضاً.',
          en: 'Their first assault shattered on our battlements! Counter-strike their camps now!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'انتهى النفوذ البيزنطي في شمال إفريقيا واستقر الميناء في تونس! المحطة التالية: عبور المضيق نحو الأندلس.',
      en: 'Carthage is pacified and North Africa secured! Across the narrow strait waits the Iberian Peninsula.',
    },
  },
  {
    id: 208,
    track: 'islamic_caliphate',
    chapterNumber: 8,
    title: { ar: 'الفصل 8: معركة وادي لكة — عبور طارق (711)', en: 'Ch. 8: Crossing of Tariq — Guadalete (711)' },
    subtitle: { ar: 'العبور التاريخي لجبل طارق ومواجهة جيش القوط', en: 'Establish the Iberian bridgehead & win the valley' },
    storyPrologue: {
      ar: 'عبر طارق بن زياد المضيق وتمركز عند الجبل الذي خُلد باسمه. تقدّم لعصر القلاع، جنّد قائداً عسكرياً يقود الميمنة، وسيطر على معابر وادي لكة.',
      en: 'Tariq ibn Ziyad crosses the strait to Gibraltar and meets a vast Visigothic host. Reach Castle Age, recruit a General, hold 2 Control Points, and defeat 22 armored knights.',
    },
    brief: {
      ar: 'تقدّم لعصر القلاع، جنّد قائداً عسكرياً، سيطر على معلمين في الوادي، واهزم 22 مقاتلاً.',
      en: 'Reach Castle Age, recruit 1 General, seize 2 Control Points, and defeat 22 enemies.',
    },
    civId: 'umayyad',
    enemyCivId: 'english',
    difficulty: 'normal',
    seed: 71108,
    mapType: 'river_crossing',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'طارق بن زياد', en: 'Tariq ibn Ziyad' },
        speakerTitle: { ar: 'قائد الفتح', en: 'Conqueror of Hispania' },
        text: {
          ar: 'العدو يفوقنا عدداً على ضفة النهر، ولكن بالإيمان والقيادة الحازمة نفتح أبواب الأندلس اليوم.',
          en: 'They outnumber us along the riverbank, yet discipline and bold command will unlock all of Hispania today.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'طارق بن زياد', en: 'Tariq ibn Ziyad' },
        text: {
          ar: 'رايات القوط تتراجع عن المعبر! تقدموا خلف القائد وأحكموا السيطرة على التلال.',
          en: 'Their lines buckle at the ford! Follow your General and lock down the river landmarks!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تشتّت جيش القوط في وادي لكة، وانفتح الطريق أمام طارق وموسى بن نصير لضم مدائن الأندلس!',
      en: 'Guadalete is won! With the valley cleared, Tariq and Musa ibn Nusayr march straight for Toledo.',
    },
  },
  {
    id: 209,
    track: 'islamic_caliphate',
    chapterNumber: 9,
    title: { ar: 'الفصل 9: فتح طليطلة وإقليم الأندلس (712)', en: 'Ch. 9: Liberation of Toledo (712)' },
    subtitle: { ar: 'بناء حواضر الأندلس، نشر المغاور، واستعادة المخطوطات', en: 'Expand cities, train Skirmishers & claim relics' },
    storyPrologue: {
      ar: 'دخلت قوات الفتح إلى قلب الأندلس ووصلت أسوار طليطلة. ابسط السيطرة العمرانية ببناء 10 مبانٍ، ودرّب المغاور الأندلسي، وأودع أثراً في مركز العلاج، وأسقط حصن الحاكم.',
      en: 'Toledo opens the interior of al-Andalus. Build 10 civic/military structures, train 6 Andalusian Skirmishers, house 1 Relic, and break the enemy Town Center.',
    },
    brief: {
      ar: 'امتلك 10 مبانٍ (غير الأسوار)، درّب 6 من المغاور الأندلسي، أودع أثراً بمركز العلاج، وأسقط معقل العدو.',
      en: 'Own 10 non-wall buildings, train 6 Almogavars, house 1 Relic, and raze the Enemy Town Center.',
    },
    civId: 'andalusian',
    enemyCivId: 'french',
    difficulty: 'normal',
    seed: 71209,
    mapType: 'black_forest',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'موسى بن نصير', en: 'Musa ibn Nusayr' },
        speakerTitle: { ar: 'والي المغرب والأندلس', en: 'Viceroy of the West' },
        text: {
          ar: 'طليطلة مدينة الحصون والنفائس. لنبنِ مرافقنا في الإقليم ونجمع الآثار النفيسة قبل الاقتحام الحاسم.',
          en: 'Toledo guards priceless treasures behind strong stone. Establish our city works, recover the Relic, and strike the citadel.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'موسى بن نصير', en: 'Musa ibn Nusayr' },
        text: {
          ar: 'المغاور الأندلسي يطارد خيالتهم بين الأشجار! اضربوا الآن قلب الحصن.',
          en: 'Our Skirmishers are shredding their horsemen among the oaks! Press into the stronghold now!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'دانت طليطلة وقرطبة وإشبيلية للأندلس! وفي المشرق الأقصى، كان قائد شاب يفتح أبواب السند.',
      en: 'Toledo falls and al-Andalus rises! Simultaneously in the East, young Muhammad ibn al-Qasim marches on the Indus.',
    },
  },
  {
    id: 210,
    track: 'islamic_caliphate',
    chapterNumber: 10,
    title: { ar: 'الفصل 10: فتح السند والملتان — ابن القاسم (712)', en: 'Ch. 10: Indus & Multan — Ibn al-Qasim (712)' },
    subtitle: { ar: 'مواجهة فيلة الحرب برماح المشاة ونشاب القلاع', en: 'Counter War Elephants with pikes & heavy bolts' },
    storyPrologue: {
      ar: 'قاد محمد بن القاسم الثقفي حملة منظمة عبر مكران إلى وادي السند والملتان، حيث واجه أفيال الحرب بالرماح والنشاب والدروع المحصنة. اخترق خطوطهم وهدم منشآتهم العسكرية.',
      en: 'Muhammad ibn al-Qasim crosses the Indus to face armored forces and War Elephants. Equip Scale Armor & Bodkin Bolts, muster Spearmen & Crossbowmen, and raze 3 military buildings.',
    },
    brief: {
      ar: 'درّب 6 رماح و5 رماة نشاب، ابحث الدروع الحرشفية والنصال الخارقة، ودمّر 3 مبانٍ عسكرية للعدو.',
      en: 'Train 6 Spearmen & 5 Crossbowmen, research Scale Armor & Bodkin Bolts, and raze 3 enemy military buildings.',
    },
    civId: 'umayyad',
    enemyCivId: 'persian',
    difficulty: 'normal',
    seed: 71210,
    mapType: 'twin_rivers',
    aiPersonality: 'siege_master',
    openingDialogue: [
      {
        speaker: { ar: 'محمد بن القاسم', en: 'Muhammad ibn al-Qasim' },
        speakerTitle: { ar: 'فاتح السند', en: 'Commander of the Sind Campaign' },
        text: {
          ar: 'الخصم يزجّ بالأفيال المدرعة في المقدمة. ثبّتوها بالرماح وامطروها بالنشاب الخارق للدروع!',
          en: 'Their armored beasts charge the front! Lock them down with Spearmen and unleash piercing Crossbow volleys!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'محمد بن القاسم', en: 'Muhammad ibn al-Qasim' },
        text: {
          ar: 'النصال والدروع الحرشفية أوقفت اندفاعهم! تقدموا نحو إسطبلاتهم وثكناتهم.',
          en: 'Our bolts and steel armor broke their charge! Advance on their military camps now!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'فُتحت الديبل والملتان وبُنيت أولى حواضر السند، بينما بلغ قتيبة بن مسلم أسوار سمرقند!',
      en: 'Multan and the Indus valley join the realm! Farther north, Qutayba ibn Muslim stands before Samarkand.',
    },
  },
  {
    id: 211,
    track: 'islamic_caliphate',
    chapterNumber: 11,
    title: { ar: 'الفصل 11: فتح سمرقند — قتيبة بن مسلم (712)', en: 'Ch. 11: Conquest of Samarkand (712)' },
    subtitle: { ar: 'تأمين شريان الحرير ودك الأسوار بكباش الحصار', en: 'Secure Silk Road trade & breach Samarkand walls' },
    storyPrologue: {
      ar: 'عام الفتوحات الكبرى! في نفس السنة يحاصر قتيبة بن مسلم درة طريق الحرير: سمرقند. أمّن تدفق القوافل التجارية واجمع 1450 مورداً، ثم اصنع كباش الحصار لاقتحام المدينة.',
      en: 'In 712, Qutayba ibn Muslim besieges jewel-like Samarkand. Maintain 4 Trade Carts, gather 1,450 total resources, forge 2 Battering Rams, and topple the citadel.',
    },
    brief: {
      ar: 'شغّل 4 عربات تجارة، اجمع 1450 مورداً، اصنع كبشي حصار، وأسقط مركز مدينة العدو.',
      en: 'Operate 4 Trade Carts, gather 1,450 total resources, build 2 Battering Rams, and destroy Enemy TC.',
    },
    civId: 'umayyad',
    enemyCivId: 'chinese',
    difficulty: 'normal',
    seed: 71211,
    mapType: 'siege_arena',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'قتيبة بن مسلم', en: 'Qutayba ibn Muslim' },
        speakerTitle: { ar: 'قائد المشرق', en: 'Conqueror of Transoxiana' },
        text: {
          ar: 'سمرقند محصّنة بأسوار عالية وأقواس سريعة. استعينوا بكباش الحصار المدرعة ولا تغفلوا عن قوافل الإمداد.',
          en: 'Samarkand sits behind thick stone and rapid crossbows. Roll up armored Battering Rams while keeping our trade caravans moving!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'قتيبة بن مسلم', en: 'Qutayba ibn Muslim' },
        text: {
          ar: 'الكباش تدق البوابة الرئيسية! ادفعوا بالفرسان فور انفتاح الثغرة!',
          en: 'The rams are splintering the main gate! Pour through the breach!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'أصبحت سمرقند مركزاً للعلم والصناعة في المشرق الإسلامي! وبات كل جهد الخلافة يتجه الآن نحو حملة القسطنطينية الكبرى.',
      en: 'Samarkand enters the Caliphate and flourishes into a center of craft and learning! Next comes the colossal siege of 717.',
    },
  },
  {
    id: 212,
    track: 'islamic_caliphate',
    chapterNumber: 12,
    title: { ar: 'الفصل 12: الحصار الكبير للقسطنطينية (717)', en: 'Ch. 12: Great Siege of Constantinople (717)' },
    subtitle: { ar: 'حصار الشتاء القاسي ودك التحصينات بالمجانيق', en: 'Endure the winter blockade & deploy Siege Engineers' },
    storyPrologue: {
      ar: 'زحف مسلمة بن عبد الملك بجيش بري وأسطول نحو القسطنطينية في حصار تاريخي قاسٍ. حافظ على مركز قيادتك صامداً لـ240 ثانية، وطوّر هندسة الحصار لتدمير 4 قواعد عسكرية.',
      en: 'Maslama ibn Abd al-Malik leads the massive 717 siege. Keep your command TC standing for 240s through counter-raids, research Siege Engineers, build 2 Catapults, and raze 4 military structures.',
    },
    brief: {
      ar: 'حافظ على مركز مدينتك 240 ثانية، درّب منجنيقين، ابحث مهندسي الحصار، ودمّر 4 مبانٍ عسكرية للعدو.',
      en: 'Survive 240s with TC intact, build 2 Catapults, research Siege Engineers, and raze 4 military buildings.',
    },
    civId: 'umayyad',
    enemyCivId: 'byzantine',
    difficulty: 'hard',
    seed: 71712,
    mapType: 'siege_arena',
    aiPersonality: 'siege_master',
    openingDialogue: [
      {
        speaker: { ar: 'مسلمة بن عبد الملك', en: 'Maslama ibn Abd al-Malik' },
        speakerTitle: { ar: 'قائد الحصار الأعظم', en: 'Commander of the Grand Siege' },
        text: {
          ar: 'الشتاء شديد والبيزنطيون يهاجمون معسكرنا ليلاً ونهاراً. اثبتوا حول القاعدة ودكّوا أبراجهم بالمجانيق.',
          en: 'Winter bites deep and sorties strike our camp relentlessly. Hold the command camp and hammer their towers with Catapults!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'مسلمة بن عبد الملك', en: 'Maslama ibn Abd al-Malik' },
        text: {
          ar: 'مهندسو الحصار ضاعفوا مدى القصف! لم يبقَ في معسكراتهم الأمامية حجرٌ على حجر.',
          en: 'Our Siege Engineers have extended our range! Reduce their remaining forward forts to rubble!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تعلّم المسلمون من حصار 717 دروس اللوجستيات والتحصينات، لتعود الحملة الأندلسية إلى جبال الشمال.',
      en: 'The hard campaign of 717 ends with hard-won experience. Back in Iberia, frontier forces face rugged mountain passes.',
    },
  },
  {
    id: 213,
    track: 'islamic_caliphate',
    chapterNumber: 13,
    title: { ar: 'الفصل 13: ثغور الشمال الأندلسي (722)', en: 'Ch. 13: Northern Andalusian Marches (722)' },
    subtitle: { ar: 'التطبيب الميداني وتحصين المعاقل الجبلية', en: 'Field medicine, fortified garrisons & ridge control' },
    storyPrologue: {
      ar: 'في الممرات الجبلية الباردة شمال إسبانيا، تصطدم الطلائع بحاميات مدرعة وكمائن متتالية. ابنِ مركز العلاج ودرّب المسعفين لإدامة قوة جيشك، ورقِّ 3 مبانٍ وسيطر على معلمين.',
      en: 'Across the rugged northern marches of Spain, tight mountain passes demand sustained healing and fortified outposts. Train 3 Medics, upgrade 3 buildings to Lv.2, and hold 2 Control Points.',
    },
    brief: {
      ar: 'ابنِ مركز علاج ودرّب 3 مسعفين، رقِّ 3 مبانٍ للمستوى 2، وسيطر على معلمين في الميدان.',
      en: 'Build a Healing Center & train 3 Medics, upgrade 3 buildings to Lv.2, and capture 2 Control Points.',
    },
    civId: 'andalusian',
    enemyCivId: 'teutonic',
    difficulty: 'hard',
    seed: 72213,
    mapType: 'black_forest',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'السمح بن مالك الخولاني', en: 'Al-Samh ibn Malik' },
        speakerTitle: { ar: 'والي الأندلس', en: 'Governor of al-Andalus' },
        text: {
          ar: 'القتال في المضايق يستنزف الجرحى. لا تتقدموا دون مسعفين يلازمون الصفوف، وحصّنوا القواعد الخلفية.',
          en: 'Mountain skirmishes bleed our ranks. Never advance without Medics beside the line, and reinforce our frontier halls.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'عبد الرحمن الغافقي', en: 'Abd al-Rahman al-Ghafiqi' },
        text: {
          ar: 'المسعفون أعادوا الروح للمقاتلين! المعبر الجبلي الأول في قبضتنا.',
          en: 'Our Medics kept the vanguard whole! The first mountain landmark is ours.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'استقرت ثغور الأندلس الشمالية، ليستعد عبد الرحمن الغافقي للمعركة الحاسمة وراء جبال البرانس.',
      en: 'The mountain marches hold firm! Abd al-Rahman al-Ghafiqi now prepares to cross the Pyrenees.',
    },
  },
  {
    id: 214,
    track: 'islamic_caliphate',
    chapterNumber: 14,
    title: { ar: 'الفصل 14: معركة بلاط الشهداء — تور (732)', en: 'Ch. 14: Battle of Tours (732)' },
    subtitle: { ar: 'ركاب الصحراء في مواجهة جدار الدروع الفرنجية', en: 'Unleash Desert Stirrups & Mamluks vs Frankish steel' },
    storyPrologue: {
      ar: 'في سهول تور وبواتييه بقلب فرنسا، يلتقي فرسان الأمويين بمشاة شارل مارتل المتراصة. بلغ العصر الإمبراطوري، وابحث تقنية التاج "ركاب الصحراء الخاطف"، واكسر جبهتهم.',
      en: 'On the plains near Tours, fast Islamic cavalry meets a wall of Frankish iron. Reach Imperial Age, unlock Crown Tech Desert Stirrups, field 6 Mamluks, and defeat 30 warriors.',
    },
    brief: {
      ar: 'ارتقِ للعصر الإمبراطوري، ابحث ركاب الصحراء الخاطف، درّب 6 من فرسان المملوك، واهزم 30 عدواً.',
      en: 'Reach Imperial Age, research Desert Stirrups, train 6 Mamluks, and defeat 30 enemies.',
    },
    civId: 'umayyad',
    enemyCivId: 'french',
    difficulty: 'hard',
    seed: 73214,
    mapType: 'black_forest',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'عبد الرحمن الغافقي', en: 'Abd al-Rahman al-Ghafiqi' },
        speakerTitle: { ar: 'أمير الجيوش بالأندلس', en: 'Commander at Tours' },
        text: {
          ar: 'الفرنجة يتراصون كالبنيان على التل. طوّروا ركاب الصحراء الخاطف كي يلتف فرسان المملوك حول صفوفهم دون توقف!',
          en: 'The Franks stand locked like a wall of stone. Unlock Desert Stirrups so our Mamluks can wheel and shatter their flanks!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'عبد الرحمن الغافقي', en: 'Abd al-Rahman al-Ghafiqi' },
        text: {
          ar: 'السيوف المدارة تمزق دروعهم! واصلوا المناورة ولا تصطدموا بالرماح وجهاً لوجه.',
          en: 'Flying blades are piercing their ranks! Keep wheeling around their heavy spears!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'عادت القوة الأندلسية مهيبةً تحفظ ثغور الجنوب! وفي المشرق البعيد، تشتعل رايات التغيير الكبرى في خراسان.',
      en: 'Your cavalry triumphs at Tours! Yet in the distant East, black banners are rising across Khorasan.',
    },
  },
  {
    id: 215,
    track: 'islamic_caliphate',
    chapterNumber: 15,
    title: { ar: 'الفصل 15: أزمة خراسان وختام الحقبة الأموية (747)', en: 'Ch. 15: Khorasan Crisis — End of an Era (747)' },
    subtitle: { ar: 'خاتمة النصف الأموي ومعركة الحسم في المشرق', en: 'Final Umayyad imperial stand on the eastern frontier' },
    storyPrologue: {
      ar: 'بلغت الدولة الأموية ذروة اتساعها، لكن الحروب الداخلية والحدودية في خراسان تبلغ أشدها. ارتقِ للعصر الإمبراطوري، رقِّ 4 مبانٍ، جنّد قائدين، وأسقط معقل الخصوم.',
      en: 'At maximum imperial reach, rebellion and war converge in Khorasan. Reach Imperial Age, upgrade 4 structures to Lv.2, recruit 2 Generals, and break the rival citadel.',
    },
    brief: {
      ar: 'ارتقِ للعصر الإمبراطوري، رقِّ 4 مبانٍ للمستوى 2، جنّد قائدين عسكريين، وأسقط مركز مدينة العدو.',
      en: 'Reach Imperial Age, upgrade 4 buildings to Lv.2, recruit 2 Generals, and destroy the Enemy TC.',
    },
    civId: 'umayyad',
    enemyCivId: 'persian',
    difficulty: 'hard',
    seed: 74715,
    mapType: 'desert_oasis',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'نصر بن سيار', en: 'Nasr ibn Sayyar' },
        speakerTitle: { ar: 'والي خراسان المخضرم', en: 'Veteran Governor of Khorasan' },
        text: {
          ar: 'خراسان تموج بالرايات المسلحة! اجمعوا القادة الكبار وحصّنوا القواعد قبل الزحف الأخير.',
          en: 'Khorasan burns with rival banners! Muster two Generals and reinforce every fortress before the final clash.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'نصر بن سيار', en: 'Nasr ibn Sayyar' },
        text: {
          ar: 'القادة في قلب الميدان والمباني المطوّرة صامدة. اضربوا مقر قيادتهم!',
          en: 'Our Generals command the line and our upgraded halls stand firm. Strike their citadel!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تنتهي الحقبة الأموية بعد قرن من الفتوحات المذهلة من الأندلس إلى السند! والآن تنبثق فجر الخلافة العباسية عند نهر الزاب.',
      en: 'A century of Umayyad conquest closes! Now dawns the Abbasid Caliphate on the banks of the Zab River.',
    },
  },

  // === PART II: THE ABBASID CALIPHATE (750–1258) — CHAPTERS 16 TO 30 ===
  {
    id: 216,
    track: 'islamic_caliphate',
    chapterNumber: 16,
    title: { ar: 'الفصل 16: معركة نهر الزاب وبزوغ العباسيين (750)', en: 'Ch. 16: Battle of the Zab (750)' },
    subtitle: { ar: 'هجانة الرماح العباسية وكسر صفوف الخيالة', en: 'Abbasid Camel Lancers smash opposing cavalry' },
    storyPrologue: {
      ar: 'على ضفاف نهر الزاب الكبير، ترفع الرايات السوداء لإقامة الدولة العباسية. درّب هجانة الرماح العباسية، وانتزع معلمي المعبر، ودمر 3 مبانٍ عسكرية ومركز قيادة الخصم.',
      en: 'Along the Great Zab River, black banners rise to usher in the Abbasid dynasty. Field 6 Camel Lancers, hold 2 Control Points, raze 3 military buildings, and defeat the Enemy TC.',
    },
    brief: {
      ar: 'درّب 6 من هجانة الرماح، سيطر على معلمين، دمّر 3 مبانٍ عسكرية، وأسقط مركز مدينة العدو.',
      en: 'Train 6 Camel Lancers, hold 2 Control Points, raze 3 military buildings, and destroy Enemy TC.',
    },
    civId: 'abbasid',
    enemyCivId: 'umayyad',
    difficulty: 'normal',
    seed: 75016,
    mapType: 'river_crossing',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'عبد الله بن علي العباسي', en: 'Abdallah ibn Ali' },
        speakerTitle: { ar: 'قائد الرايات السوداء', en: 'Abbasid Field Commander' },
        text: {
          ar: 'الخصم يعتمد على خيالته الثقيلة عند النهر. استعدوا بهجانة الرماح العباسية؛ فهي سُمّ الخيول وقاهرة الفرسان!',
          en: 'Their heavy cavalry guards the riverbanks. Send forth Camel Lancers—they shatter mounted charges and claim the crossings!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'أبو مسلم الخراساني', en: 'Abu Muslim al-Khurasani' },
        text: {
          ar: 'صفوفهم تتراجع عبر نهر الزاب! لا تدعوهم يعيدون التنظيم في الضفة الأخرى.',
          en: 'Their ranks are breaking across the Zab! Drive them from their command camp!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'انتصرت الرايات السوداء في الزاب وقامت الدولة العباسية! وفي أقصى المشرق، يلتقي الجيش العباسي بجيش التانغ عند نهر طلاس.',
      en: 'The Abbasid Caliphate is born at the Zab! Far east, two giant empires are about to meet at Talas River.',
    },
  },
  {
    id: 217,
    track: 'islamic_caliphate',
    chapterNumber: 17,
    title: { ar: 'الفصل 17: معركة نهر طلاس (751)', en: 'Ch. 17: Battle of Talas (751)' },
    subtitle: { ar: 'حملة الدروع الكبيرة ضد رماة الشرق وبداية صناعة الورق', en: 'Large Shield Bearers vs rapid bolts & Silk Road scholarship' },
    storyPrologue: {
      ar: 'عند نهر طلاس في آسيا الوسطى، تتواجه القوة العباسية مع جيش أسرة تانغ المزود بأقواس التشو كو نو. ابنِ الجامعة والسوق، وتصدَّ لوابل السهام بحاملي الدروع الكبيرة.',
      en: 'At Talas River, Abbasid armies clash with Tang China. Build a University & Market, complete 5 technologies, deploy 6 Large Shield Bearers against rapid crossbows, and defeat 24 foes.',
    },
    brief: {
      ar: 'ابنِ جامعة وسوقاً، أتمّ 5 أبحاث، درّب 6 من حاملي الدرع الكبير، واهزم 24 عدواً.',
      en: 'Build University & Market, research 5 techs, train 6 Large Shield Bearers, and defeat 24 enemies.',
    },
    civId: 'abbasid',
    enemyCivId: 'chinese',
    difficulty: 'normal',
    seed: 75117,
    mapType: 'river_crossing',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'زياد بن صالح الحارثي', en: 'Ziyad ibn Salih' },
        speakerTitle: { ar: 'قائد معركة طلاس', en: 'Commander at Talas' },
        text: {
          ar: 'رماة الشرق يطلقون السهام كالمطر! قدّموا حاملي الدرع الكبير لحماية الجيش واستفيدوا من علوم الجامعة والسوق.',
          en: 'Eastern archers loose bolts like rain! Advance with Large Shield Bearers to protect your line and back them with University tech!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'زياد بن صالح الحارثي', en: 'Ziyad ibn Salih' },
        text: {
          ar: 'الدروع تكسّر وابلهم! اقتربوا واضربوا قلب صفوفهم عند النهر.',
          en: 'Our shields are absorbing their volleys! Close the distance and rout them!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'فتح انتصار طلاس عصر صناعة الورق وانتشار الكتب! وبات على الخليفة المنصور بناء عاصمة تليق بهذا المجد.',
      en: 'Victory at Talas sparks the paper revolution across the Islamic world! Now Caliph al-Mansur plans a new capital: Baghdad.',
    },
  },
  {
    id: 218,
    track: 'islamic_caliphate',
    chapterNumber: 18,
    title: { ar: 'الفصل 18: تشييد مدينة السلام — بغداد المدورة (762)', en: 'Ch. 18: Round City of Baghdad (762)' },
    subtitle: { ar: 'المشروع العمراني الأعظم على ضفاف دجلة', en: 'Monumental urban construction on the Tigris' },
    storyPrologue: {
      ar: 'اختار أبو جعفر المنصور ضفة دجلة ليشيد "مدينة السلام" الدائرية بتصميم هندسي فريد. حشد العمال، ووسّع العاصمة لتضم 13 مبنى، وطوّر 4 صروح ووفّر 950 حجراً للبناء.',
      en: 'Caliph al-Mansur lays out the Circular City of Baghdad on the Tigris. Mobilize 13 Workers, construct 13 non-wall buildings, upgrade 4 buildings to Lv.2, and store 950 Stone.',
    },
    brief: {
      ar: 'امتلك 13 عاملاً و13 مبنىً (غير الأسوار)، رقِّ 4 مبانٍ للمستوى 2، واحتفظ بـ 950 حجراً.',
      en: 'Maintain 13 Workers & 13 non-wall buildings, upgrade 4 buildings to Lv.2, and hold 950 Stone.',
    },
    civId: 'abbasid',
    enemyCivId: 'persian',
    difficulty: 'normal',
    seed: 76218,
    mapType: 'twin_rivers',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'أبو جعفر المنصور', en: 'Caliph al-Mansur' },
        speakerTitle: { ar: 'باني بغداد', en: 'Founder of Baghdad' },
        text: {
          ar: 'ستكون بغداد قلب الدنيا وملتقى التجار والعلماء. استقدموا الحجارة والعمال لبناء أبهى حاضرة عرفها التاريخ.',
          en: 'Baghdad shall become the crossroads of the world. Quarry the finest stone, summon engineers, and raise the City of Peace!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'الربيع بن يونس', en: 'Al-Rabi ibn Yunus' },
        text: {
          ar: 'القصر الذهبي والدواوين ترتفع في قلب الدائرة الكبرى! لم يبقَ إلا إتمام القواعد الحجرية.',
          en: 'The Golden Gate halls rise at the circle’s heart! Only the final stone reserves and upgrades remain.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تألقت بغداد لؤلؤةً على دجلة! ومع اعتلاء هارون الرشيد، تدخل الخلافة عصر الازدهار التجاري والدبلوماسي.',
      en: 'Baghdad gleams beside the Tigris! Under Caliph Harun al-Rashid, trade and diplomacy reach dazzling heights.',
    },
  },
  {
    id: 219,
    track: 'islamic_caliphate',
    chapterNumber: 19,
    title: { ar: 'الفصل 19: عصر هارون الرشيد وطرق القوافل (786)', en: 'Ch. 19: Age of Harun al-Rashid (786)' },
    subtitle: { ar: 'النهضة التجارية العالمية والبلوغ الإمبراطوري', en: 'Global caravan wealth & Imperial Golden Age' },
    storyPrologue: {
      ar: 'في بلاط هارون الرشيد، تتصل قوافل الشرق بالغرب عبر الأسواق والمحطات التجارية. أطلق 5 عربات تجارة، واجمع 2000 مورد إجمالي، وتملّك معقلين، وبلغ العصر الإمبراطوري.',
      en: 'Under Harun al-Rashid, Baghdad’s caravans link East and West. Run 5 Trade Carts, gather 2,000 total resources, control 2 Neutral Sites, and ascend to the Imperial Age.',
    },
    brief: {
      ar: 'شغّل 5 عربات تجارة، اجمع 2000 مورداً، سيطر على معقلين محايدين، وارتقِ للعصر الإمبراطوري.',
      en: 'Run 5 Trade Carts, gather 2,000 resources, capture 2 Neutral Sites, and reach Imperial Age.',
    },
    civId: 'abbasid',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 78619,
    mapType: 'twin_rivers',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'هارون الرشيد', en: 'Harun al-Rashid' },
        speakerTitle: { ar: 'خليفة العصر الذهبي', en: 'Caliph of the Golden Age' },
        text: {
          ar: 'امضِي أيتها السحابة حيث شئتِ فسيأتيني خراجك! أطلقوا القوافل التجارية نحو المعاقل وارتقوا ببغداد للعصر الإمبراطوري.',
          en: 'Send forth our merchants across every crossing! Let caravan gold carry our Caliphate into the Imperial Age.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'يحيى البرمكي', en: 'Yahya al-Barmaki' },
        text: {
          ar: 'العربات تجوب الخريطة دون انقطاع، وخزائن العاصمة تفيض بالذهب والفضة!',
          en: 'Trade Carts roll unbroken along the roads, and Baghdad’s treasury overflows!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'بلغت بغداد ذروة مجدها الذهبي! ولكن نقض البيزنطيين للهدنة يستدعي رداً عسكرياً حاسماً في هرقلة.',
      en: 'Baghdad shines at the peak of wealth! Yet a broken Byzantine truce forces Harun al-Rashid to march on Heraclea.',
    },
  },
  {
    id: 220,
    track: 'islamic_caliphate',
    chapterNumber: 20,
    title: { ar: 'الفصل 20: حملة هرقلة وأنقرة — رد الرشيد (806)', en: 'Ch. 20: Expedition of Heraclea (806)' },
    subtitle: { ar: 'سحق القلاع الأناضولية بالمجانيق وعلم المقذوفات', en: 'Shatter Anatolian fortresses with Ballistics & Siege' },
    storyPrologue: {
      ar: 'رداً على نقض الإمبراطور نقفور للعهود، قاد هارون الرشيد أضخم حملة حصار عباسية نحو هرقلة وأنقرة. اجمع 3 مجانيق، وابحث علم المقذوفات ومهندسي الحصار، ودمر 5 مبانٍ عسكرية وقلعتهم.',
      en: 'When Nicephorus breaks the truce, Harun al-Rashid leads a punitive siege into Anatolia. Field 3 Catapults, research Ballistics & Siege Engineers, raze 5 military buildings, and destroy Enemy TC.',
    },
    brief: {
      ar: 'اصنع 3 مجانيق، ابحث علم المقذوفات ومهندسي الحصار، دمّر 5 مبانٍ عسكرية، وأسقط معقل العدو.',
      en: 'Build 3 Catapults, research Ballistics & Siege Engineers, raze 5 military buildings, and destroy Enemy TC.',
    },
    civId: 'abbasid',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 80620,
    mapType: 'siege_arena',
    aiPersonality: 'siege_master',
    openingDialogue: [
      {
        speaker: { ar: 'هارون الرشيد', en: 'Harun al-Rashid' },
        text: {
          ar: 'الجواب ما ترى لا ما تسمع يا نقفور! قدّموا المجانيق واطووا أبراج هرقلة دكّاً بالصخور.',
          en: 'The answer is what you shall see, not what you hear! Roll forward the Catapults and smash Heraclea’s towers!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'هرثمة بن أعين', en: 'Harthama ibn A’yan' },
        text: {
          ar: 'الصخور تتساقط بدقة قاتلة على أبراجهم! واصلوا القصف حتى تنهار البوابة الرئيسية.',
          en: 'Boulders are landing squarely on their keeps! Keep hammering until their main gate collapses!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'سقطت هرقلة وأذعن الإمبراطور للسلام! وبعد الرشيد، يشعل الخليفة المأمون ثورة العلم والفلك في بيت الحكمة.',
      en: 'Heraclea falls and the border is secured! Next, Caliph al-Ma’mun ignites the scientific renaissance of the House of Wisdom.',
    },
  },
  {
    id: 221,
    track: 'islamic_caliphate',
    chapterNumber: 21,
    title: { ar: 'الفصل 21: مراصد المأمون وبيت الحكمة (820)', en: 'Ch. 21: Al-Ma’mun’s Observatories (820)' },
    subtitle: { ar: 'عصر الترجمة، الفلك، وصون الآثار العلمية', en: 'Celestial Observatories, 7 technologies & sacred Relics' },
    storyPrologue: {
      ar: 'حوّل الخليفة المأمون بغداد إلى مركز العلم العالمي ببيت الحكمة ومراصد الشماسية وقاسيون. ارتقِ للعصر الإمبراطوري، وابحث تاج مراصد الفلك، وأتمّ 7 أبحاث، وأودع أثرين.',
      en: 'Caliph al-Ma’mun transforms Baghdad into Earth’s capital of astronomy and translation. Reach Imperial Age, unlock Celestial Observatories, complete 7 technologies, and house 2 Relics.',
    },
    brief: {
      ar: 'ارتقِ للعصر الإمبراطوري، ابحث مراصد الفلك والعلوم، أتمّ 7 أبحاث، وأودع أثرين بمركز العلاج.',
      en: 'Reach Imperial Age, research Celestial Observatories, complete 7 techs, and house 2 Relics.',
    },
    civId: 'islamic',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 82021,
    mapType: 'desert_oasis',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'الخليفة المأمون', en: 'Caliph al-Ma’mun' },
        speakerTitle: { ar: 'راعي بيت الحكمة', en: 'Patron of Wisdom' },
        text: {
          ar: 'العلماء في بيت الحكمة يزنون الكتب ذهباً ويقيسون محيط الأرض! شيّدوا المراصد واجمعوا المخطوطات والآثار.',
          en: 'Scholars measure the Earth and chart the heavens! Unlock Celestial Observatories and recover ancient Relics for Baghdad.',
        },
      },
      {
        speaker: { ar: 'الخوارزمي', en: 'Al-Khwarizmi' },
        speakerTitle: { ar: 'عالم الجبر والفلك', en: 'Master of Algebra' },
        text: {
          ar: 'جداولنا الفلكية تمنح الكشافين والعلماء بصيرة ثاقبة وموارداً لا تنضب للجامعة!',
          en: 'Our astronomical tables grant every unit clearer sight while Universities generate steady gold!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'الخوارزمي', en: 'Al-Khwarizmi' },
        text: {
          ar: 'سبعة علوم أُتقنت ومراصد بغداد تضيء الليل! لم يبقَ سوى استقرار الآثار في مراكز العلم والعلاج.',
          en: 'Knowledge flourishes across our halls! Ensure our Relics are safely enshrined.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'انطلقت علوم الجبر والبصريات والطب من بغداد لتنير العالم أجمع! وبنمو الجيش المنظم تُبنى حاضرة سامراء.',
      en: 'Algebra, optics, and medicine radiate from Baghdad to the world! Next, a vast imperial guard forms at Samarra.',
    },
  },
  {
    id: 222,
    track: 'islamic_caliphate',
    chapterNumber: 22,
    title: { ar: 'الفصل 22: حاضرة سامراء وتنظيم الحرس (836)', en: 'Ch. 22: Fortress City of Samarra (836)' },
    subtitle: { ar: 'حشد جيش نظامي ضخم من الهجانة والحامية', en: 'Mobilize 44 Population & upgrade imperial barracks' },
    storyPrologue: {
      ar: 'أسس الخليفة المعتصم بالله مدينة سامراء لتكون مقر الجند النظامي الجديد. ارفع تعداد السكان إلى 44، ورقِّ 4 مبانٍ للمستوى الثاني، ودرّب هجانة الرماح، واهزم المغيرين.',
      en: 'Caliph al-Mu’tasim builds Samarra to house a standing professional army. Reach 44 Population, upgrade 4 structures to Lv.2, field 6 Camel Lancers, and defeat 28 enemies.',
    },
    brief: {
      ar: 'ارفع السكان إلى 44، درّب 6 من هجانة الرماح، رقِّ 4 مبانٍ للمستوى 2، واهزم 28 عدواً.',
      en: 'Reach 44 Population, train 6 Camel Lancers, upgrade 4 buildings to Lv.2, and defeat 28 enemies.',
    },
    civId: 'abbasid',
    enemyCivId: 'persian',
    difficulty: 'normal',
    seed: 83622,
    mapType: 'river_crossing',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'المعتصم بالله', en: 'Caliph al-Mu’tasim' },
        speakerTitle: { ar: 'قائد جيش سامراء', en: 'Builder of Samarra' },
        text: {
          ar: 'جيشُ دولةٍ كبرى لا يُدار بالارتجال! وسّعوا المساكن، رقّوا الثكنات، واحشدوا فيالق الهجانة والفرسان.',
          en: 'A great empire demands a standing army! Expand housing, upgrade our halls, and muster our Camel Lancers.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'الأفشين', en: 'Al-Afshin' },
        text: {
          ar: 'صفوف الحرس الجديد انتظمت على ضفاف دجلة وهي متعطشة للقاء العدو!',
          en: 'The new imperial regiments stand marshaled and eager to engage!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'اكتمل بناء القوة الضاربة في سامراء! وما إن يصل استغاثة أسيرة من الثغور حتى يزحف المعتصم لفتح عمورية.',
      en: 'Samarra’s legions are ready! When a cry for help echoes from the Byzantine frontier, al-Mu’tasim vows to march on Amorium.',
    },
  },
  {
    id: 223,
    track: 'islamic_caliphate',
    chapterNumber: 23,
    title: { ar: 'الفصل 23: فتح عمورية — تلبية النداء (838)', en: 'Ch. 23: Sack of Amorium (838)' },
    subtitle: { ar: 'اقتحام أعتى قلاع الأناضول بكباش الحصار والقادة', en: 'Breach fortified walls with 3 Rams & 2 Generals' },
    storyPrologue: {
      ar: '"السيف أصدق أنباءً من الكتب!" زحف المعتصم إلى قلب الأناضول لكسر أسوار عمورية المنيعة. قدّم 3 كباش حصار، وجنّد قائدين، وهدم 6 منشآت عسكرية، وأسقط الحصن الرئيسي.',
      en: 'Al-Mu’tasim marches deep into Anatolia to storm heavily walled Amorium. Roll forward 3 Battering Rams, recruit 2 Generals, raze 6 enemy military buildings, and shatter Enemy TC.',
    },
    brief: {
      ar: 'اصنع 3 كباش حصار، جنّد قائدين عسكريين، دمّر 6 مبانٍ عسكرية للعدو، وأسقط معقل عمورية.',
      en: 'Build 3 Battering Rams, recruit 2 Generals, raze 6 military buildings, and destroy Enemy TC.',
    },
    civId: 'abbasid',
    enemyCivId: 'byzantine',
    difficulty: 'hard',
    seed: 83823,
    mapType: 'siege_arena',
    aiPersonality: 'siege_master',
    openingDialogue: [
      {
        speaker: { ar: 'المعتصم بالله', en: 'Caliph al-Mu’tasim' },
        text: {
          ar: 'قد زعم المنجمون أن أسوار عمورية لا تُخرق! ادفعوا بكباش الحصار الثلاثة والقادة لاقتحام البقعة المحصنة!',
          en: 'They claim Amorium’s walls are unbreakable! Send three Battering Rams and our finest Generals right through their gates!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'أبو تمام', en: 'Abu Tammam' },
        speakerTitle: { ar: 'شاعر الملحمة', en: 'Chronicler of the Campaign' },
        text: {
          ar: 'السيف أصدق أنباءً من الكتبِ! أبراجهم تتهاوى والراية السوداء تعلو فوق الأسوار المحطمة.',
          en: 'Steel speaks truer than omens! Their towers crumble as our banners crest the breached walls.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'دانت عمورية وتردد صدى الفتح في كل أرجاء الخلافة! لكن في الداخل، يتطلب السواد العراقي حماية وإصلاحاً زراعياً.',
      en: 'Amorium is conquered! Yet at home, the fertile Sawad marshes require steady agricultural restoration and protection.',
    },
  },
  {
    id: 224,
    track: 'islamic_caliphate',
    chapterNumber: 24,
    title: { ar: 'الفصل 24: استقرار السواد وإصلاح السدود (869)', en: 'Ch. 24: Stabilization of the Sawad (869)' },
    subtitle: { ar: 'حماية الأرياف المنتجة وتأمين الإمداد الغذائي', en: 'Rebuild 6 Farms, collect 2,300 resources & defend TC' },
    storyPrologue: {
      ar: 'هدّدت الاضطرابات سهول السواد الخصبة جنوب العراق وشبكات القنوات المائية. أعد بناء 6 مزارع، واجمع 2300 مورداً، واصمد 230 ثانية محافظاً على مركز المدينة ومعلمين.',
      en: 'Unrest threatens the rich agricultural plains of southern Iraq. Restore 6 Farms, gather 2,300 total resources, hold 2 Control Points, and keep your TC standing for 230s.',
    },
    brief: {
      ar: 'امتلك 6 مزارع مبنية، اجمع 2300 مورداً، سيطر على معلمين، وحافظ على مركز مدينتك 230 ثانية.',
      en: 'Own 6 built Farms, gather 2,300 resources, hold 2 Control Points, and defend your TC for 230s.',
    },
    civId: 'abbasid',
    enemyCivId: 'persian',
    difficulty: 'hard',
    seed: 86924,
    mapType: 'twin_rivers',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'أبو أحمد الموفق', en: 'Al-Muwaffaq' },
        speakerTitle: { ar: 'قائد الاستقرار', en: 'Prince Regent' },
        text: {
          ar: 'أرض السواد هي سلة خبز بغداد. شيدوا المزارع وأمّنوا القنوات ولا تسمحوا للمغيرين بالوصول لمركز القيادة.',
          en: 'The Sawad feeds the entire Caliphate. Replant our Farms, guard the river crossings, and keep the Town Center secure!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'أبو أحمد الموفق', en: 'Al-Muwaffaq' },
        text: {
          ar: 'الحقول تخضر من جديد ومستودعاتنا تمتلئ! اصمدوا في المعابر حتى يندحر التمرد.',
          en: 'Green fields bloom again and reserves swell! Hold the river landmarks until their raids break.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'عادت الزراعة إلى دجلة والفرات ونجت الخلافة من التفكك! والآن يبرز سيف الدولة الحمداني في ثغور حلب.',
      en: 'Iraq’s farmlands recover and the realm endures! On the Syrian border, Sayf al-Dawla rises to shield Aleppo.',
    },
  },
  {
    id: 225,
    track: 'islamic_caliphate',
    chapterNumber: 25,
    title: { ar: 'الفصل 25: ثغور حلب — سيف الدولة (945)', en: 'Ch. 25: Marches of Aleppo — Sayf al-Dawla (945)' },
    subtitle: { ar: 'الدفاع البطولي عن الشام والسيطرة على جميع المعالم', en: 'Field Medics, hold 3 Landmarks & defend 250s' },
    storyPrologue: {
      ar: 'حمل سيف الدولة الحمداني لواء الدفاع عن حلب وثغور الشام ضد الحملات البيزنطية المتجددة. احتفظ بـ 5 مسعفين، وسيطر على 3 معالم، وحافظ على مدينتك صامدة 250 ثانية.',
      en: 'Sayf al-Dawla defends Aleppo across decades of frontier warfare. Keep 5 Medics supporting your troops, seize all 3 Control Points, hold your TC for 250s, and defeat 34 invaders.',
    },
    brief: {
      ar: 'امتلك 5 مسعفين، سيطر على 3 معالم، اصمد مع مركز مدينتك 250 ثانية، واهزم 34 عدواً.',
      en: 'Maintain 5 Medics, hold 3 Control Points, keep TC alive 250s, and defeat 34 enemies.',
    },
    civId: 'abbasid',
    enemyCivId: 'byzantine',
    difficulty: 'hard',
    seed: 94525,
    mapType: 'black_forest',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'سيف الدولة الحمداني', en: 'Sayf al-Dawla' },
        speakerTitle: { ar: 'حامي ثغور حلب', en: 'Shield of Aleppo' },
        text: {
          ar: 'على قدر أهل العزم تأتي العزائم! لن نترك شبراً من ثغور حلب، والمسعفون والفرسان سيبقون خطنا منيعاً.',
          en: 'Great resolves match great perils! Keep Medics behind our vanguard and lock down every landmark around Aleppo!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'المتنبي', en: 'Al-Mutanabbi' },
        speakerTitle: { ar: 'شاعر البلاط', en: 'Court Poet' },
        text: {
          ar: 'الخيل والليل والبيداء تعرفنا! المعالم الثلاثة تهتف باسم حلب والصمود يقهر عدونا.',
          en: 'Steed, night, and desert know us well! All three landmarks fly our banner—hold firm!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'بقيت حلب عصيّةً منيعة! وفي القرن الحادي عشر، تنتقل النهضة إلى شبكة المدارس النظامية في بغداد وخراسان.',
      en: 'Aleppo stands unconquered! In the next century, Nizamiyya academies revitalize administration across the East.',
    },
  },
  {
    id: 226,
    track: 'islamic_caliphate',
    chapterNumber: 26,
    title: { ar: 'الفصل 26: مدارس النظامية وتجديد العمران (1065)', en: 'Ch. 26: Nizamiyya Revival (1065)' },
    subtitle: { ar: 'حكماء بيت الحكمة وتشييد صروح العلم الكبرى', en: 'Unlock Scholars of Wisdom, build 15 structures & house 2 Relics' },
    storyPrologue: {
      ar: 'أعاد الوزير نظام الملك إحياء النسيج المؤسسي بإنشاء المدارس النظامية وتنظيم الاقتصاد. ارتقِ للعصر الإمبراطوري، وابحث تقنية التاج "حكماء بيت الحكمة"، وشيد 15 مبنىً وأودع أثرين.',
      en: 'Nizam al-Mulk revitalizes cities with grand Nizamiyya colleges. Reach Imperial Age, unlock Crown Tech Scholars of Wisdom, maintain 15 non-wall buildings, and house 2 Relics.',
    },
    brief: {
      ar: 'ارتقِ للعصر الإمبراطوري، ابحث حكماء بيت الحكمة، امتلك 15 مبنىً (غير الأسوار)، وأودع أثرين.',
      en: 'Reach Imperial Age, research Scholars of Wisdom, own 15 non-wall buildings, and house 2 Relics.',
    },
    civId: 'abbasid',
    enemyCivId: 'byzantine',
    difficulty: 'hard',
    seed: 106526,
    mapType: 'desert_oasis',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'نظام الملك', en: 'Nizam al-Mulk' },
        speakerTitle: { ar: 'مهندس المدارس النظامية', en: 'Grand Vizier' },
        text: {
          ar: 'بالعلم والإدارة الحكيمة تُصان الدول من الضعف. فعّلوا تاج حكماء بيت الحكمة واجمعوا المخطوطات في عاصمتنا.',
          en: 'Knowledge and strong institutions preserve empires. Research Scholars of Wisdom, build 15 city halls, and secure two Relics!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'أبو حامد الغزالي', en: 'Al-Ghazali' },
        speakerTitle: { ar: 'عالم النظامية', en: 'Scholar of Nizamiyya' },
        text: {
          ar: 'المدارس مكتظة بالطلاب والدخل يتضاعف من كل صرح اقتصادي بنيناه.',
          en: 'Our lecture halls thrive and every economic hall yields extra wealth!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'استعاد المشرق عافيته الإدارية! لكن جحافل الحملات الصليبية تلوح في أفق الشام.',
      en: 'The eastern realm is revitalized! Yet across Syria, heavily armored Crusader columns now appear.',
    },
  },
  {
    id: 227,
    track: 'islamic_caliphate',
    chapterNumber: 27,
    title: { ar: 'الفصل 27: صد الحملات الأولى على الشام (1098)', en: 'Ch. 27: Defense of Syria (1098)' },
    subtitle: { ar: 'كسر فرسان الهيكل بالرماح واستعادة معاقل الإمداد', en: 'Stop heavy knights with Spearmen & Neutral Sites' },
    storyPrologue: {
      ar: 'وصل فرسان الصليبيين المدرعون إلى تخوم أنطاكية وحلب. أوقف اندفاعهم بصفوف متراصة من الرماح، واستولِ على معقلين محايدين لقطع المرتزقة عنهم، ودمّر 5 مبانٍ عسكرية.',
      en: 'Heavy Crusader columns advance into northern Syria. Anchor your battle line with 8 Spearmen, deny them supplies by holding 2 Neutral Sites, raze 5 military buildings, and defeat 35 foes.',
    },
    brief: {
      ar: 'درّب 8 رماح، سيطر على معقلين محايدين، دمّر 5 مبانٍ عسكرية للعدو، واهزم 35 مقاتلاً.',
      en: 'Train 8 Spearmen, hold 2 Neutral Sites, raze 5 military buildings, and defeat 35 enemies.',
    },
    civId: 'abbasid',
    enemyCivId: 'crusader',
    difficulty: 'hard',
    seed: 109827,
    mapType: 'black_forest',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'كربوغا الموصلي', en: 'Kerbogha of Mosul' },
        speakerTitle: { ar: 'قائد نجدة الشام', en: 'Coalition Commander' },
        text: {
          ar: 'دروع فرسان الهيكل صلبة كالصخر، فواجهوهم بالرماح وامنَعوهم من معسكرات المرتزقة والمناجم.',
          en: 'Their Templars strike hard! Anchor the line with Spearmen and seize the Neutral Sites to cut their reinforcement!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'كربوغا الموصلي', en: 'Kerbogha of Mosul' },
        text: {
          ar: 'توقفت طلائعهم عند خط الرماح! ازحفوا على معسكراتهم الأمامية واحرقوها.',
          en: 'Their vanguard broke against our spears! Push out and burn their forward barracks!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تعلّم قادة الشام كيف يُهزم الخصم المدرع بالوحدة والتطويق، مما مهّد الطريق لعصر نور الدين وصلاح الدين.',
      en: 'Syria learns the value of unity and encirclement—paving the way for Nur al-Din and Saladin!',
    },
  },
  {
    id: 228,
    track: 'islamic_caliphate',
    chapterNumber: 28,
    title: { ar: 'الفصل 28: أصداء حطين واستعادة الحصون (1187)', en: 'Ch. 28: Echoes of Hattin (1187)' },
    subtitle: { ar: 'تطويق العدو بفرسان الفتح واسترداد الآثار المقدسة', en: 'Ghazi Champions, 2 Generals & reclaiming sacred Relics' },
    storyPrologue: {
      ar: 'تتوّجت عقود الجهاد الموحد تحت راية الحضارة الإسلامية بملحمة حطين الفاصلة. قد 7 من فرسان الفتح مع قائدين، واستعد أثرين لمركز العلاج، وأسقط معقل الصليبيين.',
      en: 'Decades of united Syrian-Egyptian resolve culminate on the dry plateau of Hattin. Lead 7 Ghazi Champions and 2 Generals, recover 2 Relics, and topple the Crusader citadel.',
    },
    brief: {
      ar: 'درّب 7 من فرسان الفتح، جنّد قائدين، أودع أثرين بمركز العلاج، وأسقط معقل العدو.',
      en: 'Train 7 Ghazi Champions, recruit 2 Generals, house 2 Relics, and destroy Enemy TC.',
    },
    civId: 'islamic',
    enemyCivId: 'crusader',
    difficulty: 'hard',
    seed: 118728,
    mapType: 'desert_oasis',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'صلاح الدين الأيوبي', en: 'Saladin' },
        speakerTitle: { ar: 'ناصر الشام ومصر', en: 'Sultan of Unity' },
        text: {
          ar: 'قطعنا عنهم الماء والممرات، وبقيت الكلمة الفصل لفرسان الفتح والقادة! استردوا الآثار وأسقطوا قلعتهم.',
          en: 'We have cut off their water and sealed the passes! Send our Ghazi Champions and Generals to recover the Relics and take their fortress!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'صلاح الدين الأيوبي', en: 'Saladin' },
        text: {
          ar: 'الصحراء والحرّ والفرسان أطبقوا على خصمنا! الموعد الآن داخل حصنهم المنهار.',
          en: 'Our horsemen have encircled their host! Strike straight into their crumbling citadel!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'ارتفعت راية الوحدة في الشام والقدس وعادت المخطوطات والآثار لأهلها! لكن في أفق آسيا، يقترب الإعصار المغولي.',
      en: 'Unity triumphs across the Levant! Yet from the eastern steppes, a hurricane of Mongol riders gathers.',
    },
  },
  {
    id: 229,
    track: 'islamic_caliphate',
    chapterNumber: 29,
    title: { ar: 'الفصل 29: طلائع الغزو المغولي في خراسان (1220)', en: 'Ch. 29: Mongol Vanguard in Khorasan (1220)' },
    subtitle: { ar: 'حشد 48 مقاتلاً وصمود القلاع أمام رماة السهوب', en: 'Muster 48 Population, Lv.2 fortresses & endure Mangudai' },
    storyPrologue: {
      ar: 'اجتاحت طلائع المغول ما وراء النهر بهجمات رماة السهوب السريعة. ارفع سكانك إلى 48، وطوّر 5 مبانٍ للمستوى الثاني لتصمد أسوارك، ودافع عن مدينتك 260 ثانية مهلكاً 38 مغيرين.',
      en: 'Swift Mangudai horse archers sweep into Khorasan. Mobilize 48 Population, upgrade 5 structures to Lv.2 to withstand the storm, keep your TC alive 260s, and defeat 38 raiders.',
    },
    brief: {
      ar: 'ارفع السكان إلى 48، رقِّ 5 مبانٍ للمستوى 2، حافظ على مركز مدينتك 260 ثانية، واهزم 38 مغولياً.',
      en: 'Reach 48 Population, upgrade 5 buildings to Lv.2, survive 260s with TC intact, and defeat 38 Mongols.',
    },
    civId: 'abbasid',
    enemyCivId: 'mongol',
    difficulty: 'hard',
    seed: 122029,
    mapType: 'desert_oasis',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'جلال الدين الخوارزمي', en: 'Jalal al-Din' },
        speakerTitle: { ar: 'المدافع عن خراسان', en: 'Defender of the East' },
        text: {
          ar: 'رماة السهوب يضربون كالصاعقة ثم يتوارون! رقّوا الأبراج والمباني، واحشدوا الجيش لصدّهم أمام القاعدة.',
          en: 'Mongol horse archers strike like lightning! Upgrade our defenses, rally a full army, and shield the Town Center!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'جلال الدين الخوارزمي', en: 'Jalal al-Din' },
        text: {
          ar: 'لم يقدروا على كسر خطوطنا المطوّرة! حاصروا طلائعهم وادفعوهم بعيداً عن السور.',
          en: 'They cannot break our reinforced bastions! Trap their forward squadrons!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'صمدت الحامية الخراسانية وأعطت العالم الإسلامي دروساً ثمينة! والمشهد الأخير يُكتب الآن على أسوار بغداد.',
      en: 'Your eastern bastion endures the first steppe tide! Everything now leads to the final epic stand at Baghdad.',
    },
  },
  {
    id: 230,
    track: 'islamic_caliphate',
    chapterNumber: 30,
    title: { ar: 'الفصل 30: الدفاع الأخير وإرث الحكمة في بغداد (1258)', en: 'Ch. 30: Last Stand & Legacy of Baghdad (1258)' },
    subtitle: { ar: 'إعادة كتابة التاريخ: إنقاذ حاضرة العلم وصد المغول', en: 'Rewrite history: Defend Baghdad, unlock Crown Tech & triumph' },
    storyPrologue: {
      ar: 'على ضفتي دجلة، يحاصر جيش هولاكو أسوار بغداد. في هذه الخاتمة الكبرى، حشد أعظم القادة وعلماء بيت الحكمة، وأهلك 42 من الغزاة، ثم شيد العجيبة الخالدة أو حطّم مقر القيادة المغولي!',
      en: 'Beside the Tigris, Hulagu’s host closes in on Baghdad. Unlock Scholars of Wisdom & Conscription, recruit 2 Generals, defeat 42 invaders, and build the Royal Wonder or shatter the Mongol stronghold!',
    },
    brief: {
      ar: 'ابحث حكماء بيت الحكمة والتجنيد، جنّد قائدين، اهزم 42 عدواً، وابنِ العجيبة أو أسقط معقل العدو.',
      en: 'Research Scholars of Wisdom & Conscription, recruit 2 Generals, defeat 42 foes, and build Wonder or raze Enemy TC.',
    },
    civId: 'abbasid',
    enemyCivId: 'mongol',
    difficulty: 'hard',
    seed: 125830,
    mapType: 'twin_rivers',
    aiPersonality: 'siege_master',
    openingDialogue: [
      {
        speaker: { ar: 'المستعصم بالله', en: 'Caliph al-Musta’sim' },
        speakerTitle: { ar: 'آخر خلفاء بغداد', en: 'Guardian of Baghdad' },
        text: {
          ar: 'جيش السهوب يحيط بدجلة ويريد إطفاء نور بيت الحكمة! اليوم نُحشد القادة، ونُفعّل كل علم وسلاح لصون مدينة السلام.',
          en: 'The steppe host surrounds the Tigris to extinguish the House of Wisdom! Rally every General, unlock our utmost doctrines, and save Baghdad!',
        },
      },
      {
        speaker: { ar: 'مجاهد الدين أيبك', en: 'Mujahid al-Din Aybak' },
        speakerTitle: { ar: 'حامي أسوار بغداد', en: 'Defender of Baghdad' },
        text: {
          ar: 'الجسور والأسوار مملوءة بالمقاتلين، والقادة بانتظار إشارتك. لن تسقط بغداد اليوم!',
          en: 'The bridges and ramparts stand manned, my Caliph! Baghdad will not fall on our watch!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'مجاهد الدين أيبك', en: 'Mujahid al-Din Aybak' },
        text: {
          ar: 'ردّدنا طلائع المغول عبر الجسر! شيّدوا صرح العجيبة أو ارفعوا الراية السوداء فوق معسكرهم المهزوم!',
          en: 'We have hurled their vanguard back across the river! Raise the eternal Wonder or storm their camp!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'صمدت بغداد وأنقذت إرث بيت الحكمة والفتوحات من دمشق والأندلس إلى سمرقند! تهانينا بإتمام الفصول الثلاثين الكاملة لحملة الفتوحات الإسلامية.',
      en: 'Baghdad endures and preserves centuries of heritage from Damascus and Cordoba to Samarkand! Congratulations on completing all 30 chapters of the Islamic Conquests Saga.',
    },
  },
];

export const ISLAMIC_MISSION_SETUPS: Record<number, IslamicMissionSetup> = {
  201: {
    bonusRes: { food: 120, wood: 140, stone: 40, gold: 40 },
    startAge: 1,
    enemyStartAge: 1,
    extraPlayerUnits: ['worker', 'light_infantry'],
    objectives: [
      { id: 'i201_w', kind: 'workers', target: 9, label: { ar: 'امتلك 9 عمال', en: 'Maintain 9 Workers' } },
      { id: 'i201_b', kind: 'has_buildings', buildingTypes: ['mill', 'warehouse'], label: { ar: 'ابنِ طاحونة ومستودعاً', en: 'Build Mill & Warehouse' } },
      { id: 'i201_g', kind: 'resources_gathered', target: 550, label: { ar: 'اجمع 550 مورداً إجمالياً', en: 'Gather 550 Total Resources' } },
      { id: 'i201_a', kind: 'age', target: 2, label: { ar: 'تقدّم للعصر الإقطاعي', en: 'Reach Feudal Age' } },
    ],
  },
  202: {
    bonusRes: { food: 160, wood: 180, stone: 130, gold: 90 },
    startAge: 2,
    enemyStartAge: 2,
    extraPlayerUnits: ['light_cavalry', 'light_cavalry'],
    enemyForwardBuildings: ['watchtower'],
    objectives: [
      { id: 'i202_b', kind: 'has_buildings', buildingTypes: ['guard_tower', 'warehouse'], label: { ar: 'ابنِ برج حراسة ومستودعاً', en: 'Build Guard Tower & Warehouse' } },
      { id: 'i202_l2', kind: 'buildings_level2', target: 1, label: { ar: 'رقِّ مبنىً للمستوى 2', en: 'Upgrade 1 Building to Lv.2' } },
      { id: 'i202_ns', kind: 'neutral_sites_owned', target: 1, label: { ar: 'سيطر على معقل محايد', en: 'Capture 1 Neutral Site' } },
      { id: 'i202_u', kind: 'units', unitTypes: ['light_cavalry'], target: 6, label: { ar: 'درّب 6 فرسان خفاف', en: 'Train 6 Light Cavalry' } },
    ],
  },
  203: {
    bonusRes: { food: 160, wood: 180, stone: 80, gold: 130 },
    startAge: 2,
    enemyStartAge: 2,
    extraPlayerUnits: ['archer', 'archer', 'light_cavalry'],
    enemyForwardBuildings: ['barracks', 'watchtower'],
    enemyExtraUnits: ['light_infantry', 'spearman', 'archer'],
    objectives: [
      { id: 'i203_t', kind: 'has_tech', techs: ['forging', 'fletching'], any: true, label: { ar: 'ابحث الحدادة أو ريش السهام', en: 'Research Forging or Fletching' } },
      { id: 'i203_u', kind: 'units', unitTypes: ['archer', 'light_cavalry'], target: 10, label: { ar: 'امتلك 10 رماة وفرسان', en: 'Field 10 Archers/Light Cav' } },
      { id: 'i203_mr', kind: 'enemy_military_razed', target: 2, label: { ar: 'دمّر مبنيين عسكريين للعدو', en: 'Raze 2 Enemy Military Bldgs' } },
      { id: 'i203_k', kind: 'kills', target: 16, label: { ar: 'اهزم 16 مقاتلاً', en: 'Defeat 16 Enemies' } },
    ],
  },
  204: {
    bonusRes: { food: 160, wood: 240, stone: 90, gold: 140 },
    startAge: 2,
    enemyStartAge: 2,
    extraPlayerUnits: ['trade_cart', 'light_cavalry', 'spearman'],
    enemyForwardBuildings: ['stable'],
    objectives: [
      { id: 'i204_tc', kind: 'units', unitTypes: ['trade_cart'], target: 3, label: { ar: 'شغّل 3 عربات تجارة', en: 'Operate 3 Trade Carts' } },
      { id: 'i204_tb', kind: 'total_buildings', target: 8, label: { ar: 'امتلك 8 مبانٍ (غير الأسوار)', en: 'Own 8 Non-Wall Buildings' } },
      { id: 'i204_rg', kind: 'resources_gathered', target: 950, label: { ar: 'اجمع 950 مورداً إجمالياً', en: 'Gather 950 Total Resources' } },
      { id: 'i204_cp', kind: 'control_points_owned', target: 2, label: { ar: 'سيطر على معلمين', en: 'Hold 2 Control Points' } },
    ],
  },
  205: {
    bonusRes: { food: 200, wood: 160, stone: 80, gold: 140 },
    startAge: 2,
    enemyStartAge: 2,
    extraPlayerUnits: ['scout', 'light_cavalry', 'light_cavalry'],
    enemyExtraUnits: ['light_cavalry', 'archer'],
    objectives: [
      { id: 'i205_sc', kind: 'units', unitTypes: ['scout'], target: 3, label: { ar: 'درّب 3 كشافين', en: 'Train 3 Scouts' } },
      { id: 'i205_pop', kind: 'population', target: 26, label: { ar: 'ارفع السكان إلى 26', en: 'Reach 26 Population' } },
      { id: 'i205_ns', kind: 'neutral_sites_owned', target: 2, label: { ar: 'سيطر على معقلين محايدين', en: 'Capture 2 Neutral Sites' } },
      { id: 'i205_k', kind: 'kills', target: 20, label: { ar: 'اهزم 20 عدواً', en: 'Defeat 20 Enemies' } },
    ],
  },
  206: {
    bonusRes: { food: 180, wood: 240, stone: 240, gold: 240 },
    startAge: 3,
    enemyStartAge: 2,
    objectives: [
      { id: 'i206_b', kind: 'has_buildings', buildingTypes: ['university', 'blacksmith'], label: { ar: 'ابنِ جامعة وحداداً', en: 'Build University & Blacksmith' } },
      { id: 'i206_l2', kind: 'buildings_level2', target: 3, label: { ar: 'رقِّ 3 مبانٍ للمستوى 2', en: 'Upgrade 3 Buildings to Lv.2' } },
      { id: 'i206_tc', kind: 'tech_count', target: 4, label: { ar: 'أتمّ 4 أبحاث علمية', en: 'Research 4 Technologies' } },
      { id: 'i206_g', kind: 'resource', resource: 'gold', target: 850, label: { ar: 'امتلك 850 ذهباً بالخزينة', en: 'Hold 850 Gold' } },
    ],
  },
  207: {
    bonusRes: { food: 180, wood: 220, stone: 220, gold: 160 },
    startAge: 2,
    enemyStartAge: 2,
    extraPlayerUnits: ['spearman', 'spearman', 'archer', 'archer'],
    enemyForwardBuildings: ['barracks', 'archery_range', 'watchtower'],
    enemyExtraUnits: ['light_infantry', 'light_infantry', 'archer'],
    objectives: [
      { id: 'i207_surv', kind: 'survive_with_tc', target: 210, label: { ar: 'اصمد مع مركز مدينتك 210ث', en: 'Survive 210s with TC Intact' } },
      { id: 'i207_l2', kind: 'buildings_level2', target: 2, label: { ar: 'رقِّ مبنيين للمستوى 2', en: 'Upgrade 2 Buildings to Lv.2' } },
      { id: 'i207_mr', kind: 'enemy_military_razed', target: 3, label: { ar: 'دمّر 3 مبانٍ عسكرية للعدو', en: 'Raze 3 Military Buildings' } },
      { id: 'i207_k', kind: 'kills', target: 20, label: { ar: 'اهزم 20 عدواً', en: 'Defeat 20 Enemies' } },
    ],
  },
  208: {
    bonusRes: { food: 240, wood: 220, stone: 160, gold: 220 },
    startAge: 2,
    enemyStartAge: 3,
    extraPlayerUnits: ['cavalry', 'cavalry', 'spearman', 'spearman'],
    enemyForwardBuildings: ['guard_tower'],
    enemyExtraUnits: ['heavy_infantry', 'heavy_infantry', 'archer'],
    objectives: [
      { id: 'i208_a3', kind: 'age', target: 3, label: { ar: 'تقدّم لعصر القلاع', en: 'Reach Castle Age' } },
      { id: 'i208_gen', kind: 'generals', target: 1, label: { ar: 'جنّد قائداً عسكرياً', en: 'Recruit 1 General' } },
      { id: 'i208_cp', kind: 'control_points_owned', target: 2, label: { ar: 'سيطر على معلمين في الوادي', en: 'Hold 2 Control Points' } },
      { id: 'i208_k', kind: 'kills', target: 22, label: { ar: 'اهزم 22 مقاتلاً', en: 'Defeat 22 Enemies' } },
    ],
  },
  209: {
    bonusRes: { food: 220, wood: 260, stone: 160, gold: 220 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['monk', 'almogavar', 'almogavar'],
    enemyForwardBuildings: ['guard_tower', 'barracks'],
    objectives: [
      { id: 'i209_tb', kind: 'total_buildings', target: 10, label: { ar: 'امتلك 10 مبانٍ (غير الأسوار)', en: 'Own 10 Non-Wall Buildings' } },
      { id: 'i209_u', kind: 'units', unitTypes: ['almogavar'], target: 6, label: { ar: 'درّب 6 من المغاور الأندلسي', en: 'Train 6 Almogavars' } },
      { id: 'i209_rel', kind: 'relics_housed', target: 1, label: { ar: 'أودع أثراً بمركز العلاج', en: 'House 1 Relic' } },
      { id: 'i209_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط معقل العدو', en: 'Destroy Enemy TC' } },
    ],
  },
  210: {
    bonusRes: { food: 240, wood: 240, stone: 140, gold: 240 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['spearman', 'spearman', 'crossbowman'],
    enemyForwardBuildings: ['stable', 'barracks', 'guard_tower'],
    enemyExtraUnits: ['war_elephant', 'spearman', 'archer'],
    objectives: [
      { id: 'i210_sp', kind: 'units', unitTypes: ['spearman'], target: 6, label: { ar: 'درّب 6 رماح', en: 'Train 6 Spearmen' } },
      { id: 'i210_cb', kind: 'units', unitTypes: ['crossbowman'], target: 5, label: { ar: 'درّب 5 رماة نشاب', en: 'Train 5 Crossbowmen' } },
      { id: 'i210_tech', kind: 'has_tech', techs: ['scale_armor', 'bodkin_bolts'], label: { ar: 'ابحث الدروع الحرشفية والنصال الخارقة', en: 'Research Scale Armor & Bodkin Bolts' } },
      { id: 'i210_mr', kind: 'enemy_military_razed', target: 3, label: { ar: 'دمّر 3 مبانٍ عسكرية للعدو', en: 'Raze 3 Military Buildings' } },
    ],
  },
  211: {
    bonusRes: { food: 220, wood: 300, stone: 160, gold: 260 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['trade_cart', 'mamluk', 'mamluk'],
    enemyForwardBuildings: ['archery_range', 'guard_tower'],
    enemyExtraUnits: ['chukonu', 'chukonu', 'heavy_infantry'],
    objectives: [
      { id: 'i211_tr', kind: 'units', unitTypes: ['trade_cart'], target: 4, label: { ar: 'شغّل 4 عربات تجارة', en: 'Operate 4 Trade Carts' } },
      { id: 'i211_rg', kind: 'resources_gathered', target: 1450, label: { ar: 'اجمع 1450 مورداً إجمالياً', en: 'Gather 1,450 Total Resources' } },
      { id: 'i211_ram', kind: 'units', unitTypes: ['battering_ram'], target: 2, label: { ar: 'اصنع كبشي حصار', en: 'Build 2 Battering Rams' } },
      { id: 'i211_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط مركز مدينة سمرقند', en: 'Destroy Enemy TC' } },
    ],
  },
  212: {
    bonusRes: { food: 240, wood: 280, stone: 220, gold: 280 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['catapult', 'heavy_infantry', 'heavy_infantry'],
    enemyForwardBuildings: ['keep', 'guard_tower', 'barracks', 'archery_range'],
    enemyExtraUnits: ['cataphract', 'cataphract', 'crossbowman'],
    objectives: [
      { id: 'i212_surv', kind: 'survive_with_tc', target: 240, label: { ar: 'حافظ على مركز قيادتك 240ث', en: 'Survive 240s with TC Intact' } },
      { id: 'i212_cat', kind: 'units', unitTypes: ['catapult'], target: 2, label: { ar: 'اصنع منجنيقين', en: 'Build 2 Catapults' } },
      { id: 'i212_tech', kind: 'has_tech', techs: ['siege_engineers'], label: { ar: 'ابحث مهندسي الحصار', en: 'Research Siege Engineers' } },
      { id: 'i212_mr', kind: 'enemy_military_razed', target: 4, label: { ar: 'دمّر 4 مبانٍ عسكرية للعدو', en: 'Raze 4 Military Buildings' } },
    ],
  },
  213: {
    bonusRes: { food: 220, wood: 240, stone: 240, gold: 220 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['medic', 'almogavar', 'almogavar'],
    enemyForwardBuildings: ['guard_tower', 'barracks'],
    enemyExtraUnits: ['teutonic_knight', 'teutonic_knight', 'crossbowman'],
    objectives: [
      { id: 'i213_hb', kind: 'has_buildings', buildingTypes: ['healing_center'], label: { ar: 'ابنِ مركز العلاج', en: 'Build Healing Center' } },
      { id: 'i213_med', kind: 'units', unitTypes: ['medic'], target: 3, label: { ar: 'درّب 3 مسعفين', en: 'Train 3 Medics' } },
      { id: 'i213_l2', kind: 'buildings_level2', target: 3, label: { ar: 'رقِّ 3 مبانٍ للمستوى 2', en: 'Upgrade 3 Buildings to Lv.2' } },
      { id: 'i213_cp', kind: 'control_points_owned', target: 2, label: { ar: 'سيطر على معلمين', en: 'Hold 2 Control Points' } },
    ],
  },
  214: {
    bonusRes: { food: 320, wood: 260, stone: 200, gold: 340 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['mamluk', 'mamluk', 'cavalry', 'cavalry'],
    enemyForwardBuildings: ['keep', 'stable'],
    enemyExtraUnits: ['paladin', 'paladin', 'heavy_infantry'],
    objectives: [
      { id: 'i214_a4', kind: 'age', target: 4, label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' } },
      { id: 'i214_tech', kind: 'has_tech', techs: ['desert_stirrups'], label: { ar: 'ابحث ركاب الصحراء الخاطف', en: 'Research Desert Stirrups' } },
      { id: 'i214_mam', kind: 'units', unitTypes: ['mamluk'], target: 6, label: { ar: 'درّب 6 من فرسان المملوك', en: 'Train 6 Mamluks' } },
      { id: 'i214_k', kind: 'kills', target: 30, label: { ar: 'اهزم 30 من الفرنجة', en: 'Defeat 30 Enemies' } },
    ],
  },
  215: {
    bonusRes: { food: 340, wood: 300, stone: 300, gold: 380 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['mamluk', 'mamluk', 'heavy_cavalry', 'heavy_cavalry'],
    enemyForwardBuildings: ['keep', 'guard_tower', 'stable'],
    enemyExtraUnits: ['war_elephant', 'heavy_cavalry', 'crossbowman'],
    objectives: [
      { id: 'i215_a4', kind: 'age', target: 4, label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' } },
      { id: 'i215_l2', kind: 'buildings_level2', target: 4, label: { ar: 'رقِّ 4 مبانٍ للمستوى 2', en: 'Upgrade 4 Buildings to Lv.2' } },
      { id: 'i215_gen', kind: 'generals', target: 2, label: { ar: 'جنّد قائدين عسكريين', en: 'Recruit 2 Generals' } },
      { id: 'i215_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط معقل العدو في خراسان', en: 'Destroy Enemy Citadel' } },
    ],
  },

  // === PART II: ABBASID CALIPHATE (216–230) ===
  216: {
    bonusRes: { food: 240, wood: 220, stone: 140, gold: 240 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['camel_lancer', 'camel_lancer', 'spearman', 'spearman'],
    enemyForwardBuildings: ['stable', 'barracks', 'watchtower'],
    enemyExtraUnits: ['mamluk', 'mamluk', 'cavalry'],
    objectives: [
      { id: 'i216_cl', kind: 'units', unitTypes: ['camel_lancer'], target: 6, label: { ar: 'درّب 6 من هجانة الرماح', en: 'Train 6 Camel Lancers' } },
      { id: 'i216_cp', kind: 'control_points_owned', target: 2, label: { ar: 'سيطر على معلمين', en: 'Hold 2 Control Points' } },
      { id: 'i216_mr', kind: 'enemy_military_razed', target: 3, label: { ar: 'دمّر 3 مبانٍ عسكرية للعدو', en: 'Raze 3 Military Buildings' } },
      { id: 'i216_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط مركز مدينة العدو', en: 'Destroy Enemy TC' } },
    ],
  },
  217: {
    bonusRes: { food: 220, wood: 260, stone: 160, gold: 240 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['large_shield_bearer', 'large_shield_bearer', 'crossbowman'],
    enemyForwardBuildings: ['archery_range', 'guard_tower'],
    enemyExtraUnits: ['chukonu', 'chukonu', 'chukonu'],
    objectives: [
      { id: 'i217_b', kind: 'has_buildings', buildingTypes: ['university', 'market'], label: { ar: 'ابنِ جامعة وسوقاً', en: 'Build University & Market' } },
      { id: 'i217_tc', kind: 'tech_count', target: 5, label: { ar: 'أتمّ 5 أبحاث علمية', en: 'Research 5 Technologies' } },
      { id: 'i217_lsb', kind: 'units', unitTypes: ['large_shield_bearer'], target: 6, label: { ar: 'درّب 6 من حاملي الدرع الكبير', en: 'Train 6 Large Shield Bearers' } },
      { id: 'i217_k', kind: 'kills', target: 24, label: { ar: 'اهزم 24 مقاتلاً', en: 'Defeat 24 Enemies' } },
    ],
  },
  218: {
    bonusRes: { food: 260, wood: 320, stone: 320, gold: 220 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['worker', 'worker', 'spearman'],
    objectives: [
      { id: 'i218_w', kind: 'workers', target: 13, label: { ar: 'امتلك 13 عاملاً', en: 'Maintain 13 Workers' } },
      { id: 'i218_tb', kind: 'total_buildings', target: 13, label: { ar: 'امتلك 13 مبنىً (غير الأسوار)', en: 'Own 13 Non-Wall Buildings' } },
      { id: 'i218_l2', kind: 'buildings_level2', target: 4, label: { ar: 'رقِّ 4 مبانٍ للمستوى 2', en: 'Upgrade 4 Buildings to Lv.2' } },
      { id: 'i218_s', kind: 'resource', resource: 'stone', target: 950, label: { ar: 'احفظ 950 حجراً للبناء', en: 'Hold 950 Stone' } },
    ],
  },
  219: {
    bonusRes: { food: 280, wood: 340, stone: 240, gold: 340 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['trade_cart', 'trade_cart', 'camel_lancer'],
    objectives: [
      { id: 'i219_tr', kind: 'units', unitTypes: ['trade_cart'], target: 5, label: { ar: 'شغّل 5 عربات تجارة', en: 'Operate 5 Trade Carts' } },
      { id: 'i219_rg', kind: 'resources_gathered', target: 2000, label: { ar: 'اجمع 2000 مورداً إجمالياً', en: 'Gather 2,000 Total Resources' } },
      { id: 'i219_ns', kind: 'neutral_sites_owned', target: 2, label: { ar: 'سيطر على معقلين محايدين', en: 'Capture 2 Neutral Sites' } },
      { id: 'i219_a4', kind: 'age', target: 4, label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' } },
    ],
  },
  220: {
    bonusRes: { food: 260, wood: 340, stone: 240, gold: 340 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['catapult', 'heavy_infantry', 'camel_lancer'],
    enemyForwardBuildings: ['keep', 'guard_tower', 'archer_tower', 'barracks'],
    enemyExtraUnits: ['cataphract', 'cataphract', 'crossbowman'],
    objectives: [
      { id: 'i220_cat', kind: 'units', unitTypes: ['catapult'], target: 3, label: { ar: 'اصنع 3 مجانيق', en: 'Build 3 Catapults' } },
      { id: 'i220_tech', kind: 'has_tech', techs: ['ballistics', 'siege_engineers'], label: { ar: 'ابحث علم المقذوفات ومهندسي الحصار', en: 'Research Ballistics & Siege Engineers' } },
      { id: 'i220_mr', kind: 'enemy_military_razed', target: 5, label: { ar: 'دمّر 5 مبانٍ عسكرية للعدو', en: 'Raze 5 Military Buildings' } },
      { id: 'i220_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط قلعة هرقلة', en: 'Destroy Enemy TC' } },
    ],
  },
  221: {
    bonusRes: { food: 300, wood: 320, stone: 260, gold: 380 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['monk', 'monk', 'ghazi'],
    objectives: [
      { id: 'i221_a4', kind: 'age', target: 4, label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' } },
      { id: 'i221_obs', kind: 'has_tech', techs: ['observatory_science'], label: { ar: 'ابحث مراصد الفلك والعلوم', en: 'Research Celestial Observatories' } },
      { id: 'i221_tc', kind: 'tech_count', target: 7, label: { ar: 'أتمّ 7 أبحاث علمية', en: 'Research 7 Technologies' } },
      { id: 'i221_rel', kind: 'relics_housed', target: 2, label: { ar: 'أودع أثرين بمركز العلاج', en: 'House 2 Relics' } },
    ],
  },
  222: {
    bonusRes: { food: 340, wood: 280, stone: 280, gold: 320 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['camel_lancer', 'camel_lancer', 'heavy_infantry'],
    enemyForwardBuildings: ['stable', 'guard_tower'],
    enemyExtraUnits: ['war_elephant', 'heavy_cavalry', 'archer'],
    objectives: [
      { id: 'i222_pop', kind: 'population', target: 44, label: { ar: 'ارفع السكان إلى 44', en: 'Reach 44 Population' } },
      { id: 'i222_cl', kind: 'units', unitTypes: ['camel_lancer'], target: 6, label: { ar: 'درّب 6 من هجانة الرماح', en: 'Train 6 Camel Lancers' } },
      { id: 'i222_l2', kind: 'buildings_level2', target: 4, label: { ar: 'رقِّ 4 مبانٍ للمستوى 2', en: 'Upgrade 4 Buildings to Lv.2' } },
      { id: 'i222_k', kind: 'kills', target: 28, label: { ar: 'اهزم 28 عدواً', en: 'Defeat 28 Enemies' } },
    ],
  },
  223: {
    bonusRes: { food: 300, wood: 360, stone: 240, gold: 380 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['battering_ram', 'heavy_infantry', 'heavy_infantry', 'camel_lancer'],
    enemyForwardBuildings: ['keep', 'guard_tower', 'guard_tower', 'barracks'],
    enemyExtraUnits: ['cataphract', 'cataphract', 'crossbowman', 'crossbowman'],
    objectives: [
      { id: 'i223_ram', kind: 'units', unitTypes: ['battering_ram'], target: 3, label: { ar: 'اصنع 3 كباش حصار', en: 'Build 3 Battering Rams' } },
      { id: 'i223_gen', kind: 'generals', target: 2, label: { ar: 'جنّد قائدين عسكريين', en: 'Recruit 2 Generals' } },
      { id: 'i223_mr', kind: 'enemy_military_razed', target: 6, label: { ar: 'دمّر 6 مبانٍ عسكرية للعدو', en: 'Raze 6 Military Buildings' } },
      { id: 'i223_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط معقل عمورية', en: 'Destroy Enemy TC' } },
    ],
  },
  224: {
    bonusRes: { food: 260, wood: 340, stone: 240, gold: 240 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['worker', 'worker', 'spearman', 'archer'],
    enemyForwardBuildings: ['barracks', 'stable'],
    enemyExtraUnits: ['light_cavalry', 'light_cavalry', 'heavy_infantry'],
    objectives: [
      { id: 'i224_f', kind: 'buildings_owned', buildingTypes: ['farm'], target: 6, label: { ar: 'امتلك 6 مزارع مبنية', en: 'Own 6 Built Farms' } },
      { id: 'i224_rg', kind: 'resources_gathered', target: 2300, label: { ar: 'اجمع 2300 مورداً إجمالياً', en: 'Gather 2,300 Total Resources' } },
      { id: 'i224_cp', kind: 'control_points_owned', target: 2, label: { ar: 'سيطر على معلمين', en: 'Hold 2 Control Points' } },
      { id: 'i224_surv', kind: 'survive_with_tc', target: 230, label: { ar: 'اصمد مع مركز مدينتك 230ث', en: 'Survive 230s with TC Intact' } },
    ],
  },
  225: {
    bonusRes: { food: 300, wood: 260, stone: 240, gold: 320 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['medic', 'medic', 'heavy_cavalry', 'camel_lancer'],
    enemyForwardBuildings: ['keep', 'archer_tower', 'stable'],
    enemyExtraUnits: ['cataphract', 'cataphract', 'crossbowman'],
    objectives: [
      { id: 'i225_med', kind: 'units', unitTypes: ['medic'], target: 5, label: { ar: 'امتلك 5 مسعفين', en: 'Maintain 5 Medics' } },
      { id: 'i225_cp', kind: 'control_points_owned', target: 3, label: { ar: 'سيطر على 3 معالم', en: 'Hold 3 Control Points' } },
      { id: 'i225_surv', kind: 'survive_with_tc', target: 250, label: { ar: 'اصمد مع مركز مدينتك 250ث', en: 'Survive 250s with TC Intact' } },
      { id: 'i225_k', kind: 'kills', target: 34, label: { ar: 'اهزم 34 عدواً', en: 'Defeat 34 Enemies' } },
    ],
  },
  226: {
    bonusRes: { food: 320, wood: 360, stone: 280, gold: 400 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['monk', 'monk', 'camel_lancer'],
    objectives: [
      { id: 'i226_a4', kind: 'age', target: 4, label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' } },
      { id: 'i226_tech', kind: 'has_tech', techs: ['baghdad_scholars'], label: { ar: 'ابحث حكماء بيت الحكمة', en: 'Research Scholars of Wisdom' } },
      { id: 'i226_tb', kind: 'total_buildings', target: 15, label: { ar: 'امتلك 15 مبنىً (غير الأسوار)', en: 'Own 15 Non-Wall Buildings' } },
      { id: 'i226_rel', kind: 'relics_housed', target: 2, label: { ar: 'أودع أثرين بمركز العلاج', en: 'House 2 Relics' } },
    ],
  },
  227: {
    bonusRes: { food: 320, wood: 300, stone: 220, gold: 320 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['spearman', 'spearman', 'spearman', 'camel_lancer'],
    enemyForwardBuildings: ['keep', 'barracks', 'stable'],
    enemyExtraUnits: ['templar', 'templar', 'heavy_cavalry'],
    objectives: [
      { id: 'i227_sp', kind: 'units', unitTypes: ['spearman'], target: 8, label: { ar: 'درّب 8 رماح', en: 'Train 8 Spearmen' } },
      { id: 'i227_ns', kind: 'neutral_sites_owned', target: 2, label: { ar: 'سيطر على معقلين محايدين', en: 'Capture 2 Neutral Sites' } },
      { id: 'i227_mr', kind: 'enemy_military_razed', target: 5, label: { ar: 'دمّر 5 مبانٍ عسكرية للعدو', en: 'Raze 5 Military Buildings' } },
      { id: 'i227_k', kind: 'kills', target: 35, label: { ar: 'اهزم 35 عدواً', en: 'Defeat 35 Enemies' } },
    ],
  },
  228: {
    bonusRes: { food: 340, wood: 280, stone: 240, gold: 380 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['ghazi', 'ghazi', 'monk'],
    enemyForwardBuildings: ['keep', 'guard_tower', 'barracks'],
    enemyExtraUnits: ['templar', 'templar', 'templar'],
    objectives: [
      { id: 'i228_gh', kind: 'units', unitTypes: ['ghazi'], target: 7, label: { ar: 'درّب 7 من فرسان الفتح', en: 'Train 7 Ghazi Champions' } },
      { id: 'i228_gen', kind: 'generals', target: 2, label: { ar: 'جنّد قائدين عسكريين', en: 'Recruit 2 Generals' } },
      { id: 'i228_rel', kind: 'relics_housed', target: 2, label: { ar: 'أودع أثرين بمركز العلاج', en: 'House 2 Relics' } },
      { id: 'i228_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط قلعة العدو', en: 'Destroy Enemy TC' } },
    ],
  },
  229: {
    bonusRes: { food: 360, wood: 340, stone: 340, gold: 340 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['camel_lancer', 'camel_lancer', 'crossbowman', 'crossbowman'],
    enemyForwardBuildings: ['stable', 'archery_range', 'guard_tower'],
    enemyExtraUnits: ['mangudai', 'mangudai', 'mangudai', 'light_cavalry'],
    objectives: [
      { id: 'i229_pop', kind: 'population', target: 48, label: { ar: 'ارفع السكان إلى 48', en: 'Reach 48 Population' } },
      { id: 'i229_l2', kind: 'buildings_level2', target: 5, label: { ar: 'رقِّ 5 مبانٍ للمستوى 2', en: 'Upgrade 5 Buildings to Lv.2' } },
      { id: 'i229_surv', kind: 'survive_with_tc', target: 260, label: { ar: 'حافظ على مركز مدينتك 260ث', en: 'Survive 260s with TC Intact' } },
      { id: 'i229_k', kind: 'kills', target: 38, label: { ar: 'اهزم 38 من المغول', en: 'Defeat 38 Mongols' } },
    ],
  },
  230: {
    bonusRes: { food: 450, wood: 450, stone: 480, gold: 520 },
    startAge: 4,
    enemyStartAge: 4,
    extraPlayerUnits: ['camel_lancer', 'camel_lancer', 'heavy_cavalry', 'large_shield_bearer', 'crossbowman'],
    enemyForwardBuildings: ['keep', 'cannon_tower', 'archery_range', 'stable'],
    enemyExtraUnits: ['mangudai', 'mangudai', 'heavy_cavalry', 'catapult'],
    objectives: [
      { id: 'i230_t', kind: 'has_tech', techs: ['baghdad_scholars', 'conscription'], label: { ar: 'ابحث حكماء بيت الحكمة والتجنيد', en: 'Research Scholars of Wisdom & Conscription' } },
      { id: 'i230_gen', kind: 'generals', target: 2, label: { ar: 'جنّد قائدين عسكريين', en: 'Recruit 2 Generals' } },
      { id: 'i230_k', kind: 'kills', target: 42, label: { ar: 'اهزم 42 غازياً', en: 'Defeat 42 Enemies' } },
      { id: 'i230_win', kind: 'wonder_or_tc', label: { ar: 'ابنِ العجيبة أو أسقط معقل المغول', en: 'Build Wonder or Raze Mongol Citadel' } },
    ],
  },
};

export interface IslamicEvalContext {
  time: number;
  playerAge: AgeNumber;
  playerPop: number;
  workerCount: number;
  resourcesGathered: number;
  buildingsLevel2Count: number;
  totalBuiltBuildings: number;
  playerTcAlive: boolean;
  enemyMilitaryDestroyed: number;
  playerResources: Record<ResourceType, number>;
  playerTechs: TechId[];
  playerKills: number;
  enemyMainAlive: boolean;
  countUnits: (types: UnitType[]) => number;
  countGenerals: () => number;
  hasBuilding: (type: BuildingType) => boolean;
  countBuiltBuildings: (types: BuildingType[]) => number;
  relicsHousedPlayer: number;
  neutralSitesPlayer: number;
  controlPointsPlayer: number;
  hasBuiltWonder: boolean;
}

export function createInitialIslamicObjectives(id: number): CampaignObjective[] {
  const setup = ISLAMIC_MISSION_SETUPS[id];
  if (!setup) return [];
  return setup.objectives.map((spec) => {
    let target = 1;
    if (
      spec.kind === 'workers' ||
      spec.kind === 'population' ||
      spec.kind === 'resources_gathered' ||
      spec.kind === 'buildings_level2' ||
      spec.kind === 'total_buildings' ||
      spec.kind === 'survive_with_tc' ||
      spec.kind === 'enemy_military_razed' ||
      spec.kind === 'age' ||
      spec.kind === 'kills' ||
      spec.kind === 'units' ||
      spec.kind === 'generals' ||
      spec.kind === 'buildings_owned' ||
      spec.kind === 'resource' ||
      spec.kind === 'tech_count' ||
      spec.kind === 'relics_housed' ||
      spec.kind === 'neutral_sites_owned' ||
      spec.kind === 'control_points_owned'
    ) {
      target = spec.target;
    } else if (spec.kind === 'has_buildings') {
      target = spec.buildingTypes.length;
    } else if (spec.kind === 'has_tech') {
      target = spec.any ? 1 : spec.techs.length;
    }
    return {
      id: spec.id,
      label: spec.label,
      progress: spec.kind === 'age' ? setup.startAge || 1 : 0,
      target,
      done: false,
    };
  });
}

export function updateIslamicMissionObjectives(
  id: number,
  objectives: CampaignObjective[],
  ctx: IslamicEvalContext
): void {
  const setup = ISLAMIC_MISSION_SETUPS[id];
  if (!setup) return;

  const setObj = (oid: string, val: number, preserveMax = false, forceDone = false) => {
    const o = objectives.find((x) => x.id === oid);
    if (!o || o.done) return;
    const nextVal = preserveMax ? Math.max(o.progress, val) : val;
    o.progress = Math.min(o.target, Math.max(0, Math.floor(nextVal)));
    if (forceDone || o.progress >= o.target) {
      o.progress = o.target;
      o.done = true;
    }
  };

  for (const spec of setup.objectives) {
    switch (spec.kind) {
      case 'workers':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.workerCount);
        break;
      case 'population':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.playerPop, true);
        break;
      case 'resources_gathered':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.resourcesGathered, true);
        break;
      case 'buildings_level2':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.buildingsLevel2Count, true);
        break;
      case 'total_buildings':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.totalBuiltBuildings, true);
        break;
      case 'survive_with_tc':
        setObj(
          spec.id,
          !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.playerTcAlive ? ctx.time : 0
        );
        break;
      case 'enemy_military_razed':
        setObj(
          spec.id,
          !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.enemyMilitaryDestroyed,
          true
        );
        break;
      case 'age':
        setObj(spec.id, ctx.playerAge);
        break;
      case 'kills':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.playerKills, true);
        break;
      case 'units':
        setObj(
          spec.id,
          !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.countUnits(spec.unitTypes),
          true
        );
        break;
      case 'generals':
        setObj(spec.id, ctx.countGenerals(), true);
        break;
      case 'buildings_owned':
        setObj(spec.id, ctx.countBuiltBuildings(spec.buildingTypes));
        break;
      case 'has_buildings': {
        const count = spec.buildingTypes.filter((bt) => ctx.hasBuilding(bt)).length;
        setObj(spec.id, count, true);
        break;
      }
      case 'resource':
        setObj(spec.id, ctx.playerResources[spec.resource], true);
        break;
      case 'tech_count':
        setObj(spec.id, ctx.playerTechs.length, true);
        break;
      case 'has_tech': {
        const doneCount = spec.techs.filter((tid) => ctx.playerTechs.includes(tid)).length;
        setObj(spec.id, spec.any ? (doneCount > 0 ? 1 : 0) : doneCount, true);
        break;
      }
      case 'relics_housed':
        setObj(spec.id, ctx.relicsHousedPlayer, true);
        break;
      case 'neutral_sites_owned':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.neutralSitesPlayer);
        break;
      case 'control_points_owned':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.controlPointsPlayer);
        break;
      case 'enemy_tc_destroyed':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? 1 : 0, true);
        break;
      case 'wonder_or_tc':
        setObj(spec.id, ctx.hasBuiltWonder || (!ctx.enemyMainAlive && ctx.time > 4) ? 1 : 0, true);
        break;
    }
  }
}
