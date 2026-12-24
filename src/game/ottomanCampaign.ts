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

export type OttomanObjectiveSpec =
  | { id: string; kind: 'sheep'; target: number; label: LocalizedText }
  | { id: string; kind: 'age'; target: AgeNumber; label: LocalizedText }
  | { id: string; kind: 'army_or_kills'; armyTarget: number; killsTarget: number; label: LocalizedText }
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
  | { id: string; kind: 'survive_time'; target: number; label: LocalizedText }
  | { id: string; kind: 'enemy_buildings_destroyed'; target: number; label: LocalizedText }
  | { id: string; kind: 'enemy_tc_destroyed'; label: LocalizedText }
  | { id: string; kind: 'wonder_or_tc'; label: LocalizedText };

export interface OttomanMissionSetup {
  bonusRes?: { food?: number; wood?: number; stone?: number; gold?: number };
  startAge?: AgeNumber;
  enemyStartAge?: AgeNumber;
  extraPlayerUnits?: UnitType[];
  extraSheep?: number;
  enemyForwardBuildings?: BuildingType[];
  enemyExtraUnits?: UnitType[];
  objectives: OttomanObjectiveSpec[];
}

export const OTTOMAN_CHAPTERS: CampaignChapterDef[] = [
  {
    id: 101,
    track: 'ottoman',
    chapterNumber: 1,
    title: { ar: 'الفصل 1: إمارة الثغور في سوغوت (1299)', en: 'Ch. 1: Frontier Principality of Sogut (1299)' },
    subtitle: { ar: 'البداية: تأسيس القرية وصد المغيرين', en: 'The Beginning: Establish the Beylik & repel raiders' },
    storyPrologue: {
      ar: 'في سفوح الأناضول الغربية، ورث عثمان بن أرطغرل إمارة صغيرة على حدود بيزنطة. الأراضي خصبة لكن المغيرين يتربصون بالرعاة. اجمع القطعان وشيد أساس الدولة الناشئة.',
      en: 'In the western Anatolian foothills, Osman son of Ertugrul inherits a modest frontier beylik bordering Byzantium. Gather your herds and lay the first stones of a rising empire.',
    },
    brief: {
      ar: 'امتلك 4 أغنام، ابنِ منشرة خشب وبيتين، تقدّم للعصر الإقطاعي، ودرّب 5 مقاتلين أو اهزم 6 مغيرين.',
      en: 'Herd 4 Sheep, build a Lumber Mill & 2 Houses, reach Feudal Age, and muster 5 soldiers or defeat 6 raiders.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'easy',
    seed: 12991,
    mapType: 'black_forest',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'عثمان غازي', en: 'Osman Ghazi' },
        speakerTitle: { ar: 'أمير الثغور', en: 'Bey of the Frontier' },
        text: {
          ar: 'يا رفاق الدرب، سوغوت اليوم إمارة صغيرة بين الغابات، لكن غداً ستبلغ رايتنا الآفاق. لنبدأ بجمع القطعان وتأمين الأخشاب.',
          en: 'Companions, Sogut is only a small borderland today, yet tomorrow our banner will span horizons. Gather the herds and secure timber first.',
        },
      },
      {
        speaker: { ar: 'أقجة قوجة', en: 'Akca Koca' },
        speakerTitle: { ar: 'رفيق عثمان', en: 'Veteran Companion' },
        text: {
          ar: 'حاميات التكفور البيزنطي تراقب تلالنا يا سيدي. إذا بنينا المنازل والمنشرة سريعاً فسنرد أي غارة قبل حلول المساء.',
          en: 'Byzantine border patrols watch our ridges, my Bey. Raise houses and a lumber mill swiftly so we can crush any raid before dusk.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'عثمان غازي', en: 'Osman Ghazi' },
        speakerTitle: { ar: 'أمير الثغور', en: 'Bey of the Frontier' },
        text: {
          ar: 'أحسنتم! الخشب يتدفق والبيوت تتسع للمهاجرين. استعدوا الآن لتطوير الإمارة وردع طلائع العدو.',
          en: 'Well done! Timber flows and our village grows. Ready the warriors now to advance our realm and turn back their vanguard.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'صمدت سوغوت وثبتت أركان الإمارة الأولى! لكن حاكم نيقية وحلفاءه يحشدون جيشاً نظامياً لملاقاتنا عند سهل بافيوس.',
      en: 'Sogut stands proud and the first Beylik is forged! Yet Byzantine governors now muster a field army to meet us at Bapheus.',
    },
  },
  {
    id: 102,
    track: 'ottoman',
    chapterNumber: 2,
    title: { ar: 'الفصل 2: معركة بافيوس (1302)', en: 'Ch. 2: Battle of Bapheus (1302)' },
    subtitle: { ar: 'أول انتصار ميداني أمام الجيش البيزنطي', en: 'First major field victory over Byzantium' },
    storyPrologue: {
      ar: 'بعد أن استشعر البيزنطيون خطر توسع سوغوت، أرسل الإمبراطور جيشاً لقطع الطريق نحو الساحل. يقود عثمان فرسان الثغور الخفاف لخوض أول مواجهة كبرى.',
      en: 'Alarmed by Sogut’s rise, Constantinople dispatches a field army to block the coast. Osman leads swift frontier horsemen into his first pitched battle.',
    },
    brief: {
      ar: 'ابنِ برج مراقبة عند المعبر، ودرّب 5 فرسان خفاف و5 رماح، واهزم 14 مقاتلاً بيزنطياً.',
      en: 'Build a Watchtower, train 5 Light Cavalry & 5 Spearmen, and defeat 14 Byzantine fighters.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'easy',
    seed: 13022,
    mapType: 'river_crossing',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'عثمان غازي', en: 'Osman Ghazi' },
        speakerTitle: { ar: 'قائد الغزاة', en: 'Commander of the Ghazis' },
        text: {
          ar: 'العدو يعبر النهر في صفوف ثقيلة، لكن سهول بافيوس ملكٌ لخيالتنا السريعة. شيّدوا برج مراقبة واضربوا أجنحتهم!',
          en: 'The enemy crosses the river in heavy ranks, yet Bapheus belongs to swift riders. Raise a Watchtower and strike their flanks!',
        },
      },
      {
        speaker: { ar: 'قونور ألب', en: 'Konur Alp' },
        speakerTitle: { ar: 'قائد الفرسان', en: 'Cavalry Captain' },
        text: {
          ar: 'رماح المشاة ستثبّت خيولهم على الضفة بينما تطبق الخيالة الخفيفة من الجناح الأيمن!',
          en: 'Our Spearmen will pin their knights at the ford while Light Cavalry sweeps from the right wing!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'قونور ألب', en: 'Konur Alp' },
        text: {
          ar: 'صفوفهم بدأت تتفكك عند المعبر! واصلوا الضغط ولا تتركوا لهم فرصة للانسحاب المنظم.',
          en: 'Their battle line is fracturing at the ford! Keep pressing before they can regroup!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'انتصار بافيوس فتح أبواب بيثينيا أمامنا! لم تعد إمارة عثمان مجرد قبيلة، بل قوة يخشاها الجميع. الوجهة التالية: أسوار بورصة الحصينة.',
      en: 'Victory at Bapheus opens all of Bithynia! Osman’s realm is now a true state. Next lies the walled jewel of Bursa.',
    },
  },
  {
    id: 103,
    track: 'ottoman',
    chapterNumber: 3,
    title: { ar: 'الفصل 3: حصار بورصة الطويل (1326)', en: 'Ch. 3: Siege of Bursa (1326)' },
    subtitle: { ar: 'أورخان غازي وفتح أول عاصمة عثمانية', en: 'Orhan Ghazi claims the first Ottoman capital' },
    storyPrologue: {
      ar: 'استمر حصار بورصة سنوات طويلة حتى آلت القيادة إلى أورخان بن عثمان. بقطع الإمدادات وإنعاش أسواق القوافل والمزارع حول المدينة، تنهار مقاومة الحامية.',
      en: 'After years of blockade around Bursa, command passes to Orhan. Starve the walled city by mastering trade and farms around its approaches, then seize the citadel.',
    },
    brief: {
      ar: 'أنشئ سوقاً و4 مزارع، اجمع 650 ذهباً لتمويل الحصار، ثم أسقط مركز مدينة العدو.',
      en: 'Build a Market & 4 Farms, hold 650 Gold to fund the siege, and destroy the Enemy Town Center.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'easy',
    seed: 13263,
    mapType: 'twin_rivers',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'أورخان غازي', en: 'Orhan Ghazi' },
        speakerTitle: { ar: 'سلطان الدولة الناشئة', en: 'Bey of the Ottomans' },
        text: {
          ar: 'عهدت إلى أبي أن تدخل بورصة تحت رايتنا. أسوارها متينة، لذا سنحاصرها بالصبر والذهب والمزارع قبل أن نقتحم بواباتها.',
          en: 'I vowed to my father that Bursa would become our capital. Its walls are thick—strangle them through prosperous farms and markets, then strike the core.',
        },
      },
      {
        speaker: { ar: 'علاء الدين باشا', en: 'Alaeddin Pasha' },
        speakerTitle: { ar: 'أول وزير عثماني', en: 'First Ottoman Vizier' },
        text: {
          ar: 'تنشيط السوق وجمع الذهب سيؤمن أجور الجند والمجانيق طوال الحصار.',
          en: 'Opening a Market and filling our treasury with gold will keep our army supplied throughout the long siege.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'أورخان غازي', en: 'Orhan Ghazi' },
        text: {
          ar: 'خزائننا عامرة والإمدادات مقطوعة عنهم. حان وقت الزحف إلى قلب بورصة!',
          en: 'Our granaries and coffers overflow while their garrison starves. March on the heart of Bursa!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'دخل أورخان بورصة وجعلها أول عاصمة رسمية للدولة العثمانية! لكن بيزنطة تحشد في إزنيق لاسترداد ما فقدته.',
      en: 'Bursa falls and becomes the first Ottoman capital! Yet Byzantium still clings to Nicaea along the Marmara coast.',
    },
  },
  {
    id: 104,
    track: 'ottoman',
    chapterNumber: 4,
    title: { ar: 'الفصل 4: فتح إزنيق ونيقوميديا (1331)', en: 'Ch. 4: Fall of Nicaea & Nicomedia (1331)' },
    subtitle: { ar: 'تثبيت السيطرة على سواحل مرمرة', en: 'Securing the Sea of Marmara shores' },
    storyPrologue: {
      ar: 'بعد اتخاذ بورصة عاصمةً، تقدمت جيوش أورخان نحو إزنيق، درة بيزنطة التاريخية. يجب تحصين خطوط الإمداد بالأسوار والأبراج والارتقاء إلى عصر القلاع.',
      en: 'From the new capital of Bursa, Orhan marches on historic Nicaea. Fortify your supply lines with stone walls and towers and advance to the Castle Age.',
    },
    brief: {
      ar: 'امتلك 8 من الأسوار أو الأبراج، أتمّ 3 أبحاث، تقدّم لعصر القلاع، واهزم 16 مقاتلاً معادياً.',
      en: 'Own 8 Walls or Towers, research 3 Technologies, reach Castle Age, and defeat 16 enemies.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 13314,
    mapType: 'river_crossing',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'أورخان غازي', en: 'Orhan Ghazi' },
        text: {
          ar: 'إزنيق هي مفتاح بحر مرمرة. الإمبراطور أندرونيكوس يزحف لفك الحصار عنها؛ حصّنوا المعسكرات وتسلّحوا بالعلم والحديد.',
          en: 'Nicaea is the key to Marmara. Emperor Andronikos marches to lift our siege—fortify our camps and advance our craft of war.',
        },
      },
      {
        speaker: { ar: 'قائد الحامية', en: 'Garrison Commander' },
        text: {
          ar: 'سنقيم خطوط الأسوار وأبراج الحراسة أمام كل ممر، وسنجهز الحدادين لتطوير الدروع والسيوف.',
          en: 'We will seal the crossings with walls and guard towers while our blacksmiths temper steel.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'أورخان غازي', en: 'Orhan Ghazi' },
        text: {
          ar: 'الكتائب البيزنطية المرتدة تتقهقر! طاردوهم حتى تفتح إزنيق أبوابها.',
          en: 'Their relief force wavers! Press the counterattack until Nicaea opens its gates.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'بسقوط إزنيق ثم إزميد، بات الشاطئ الآسيوي بأكمله عثمانياً. والآن تنظر الأعين عبر المضيق الأزرق نحو القارة الأوروبية!',
      en: 'With Nicaea and Nicomedia secured, the Asian shore is Ottoman. Now eyes turn across the blue strait toward Europe!',
    },
  },
  {
    id: 105,
    track: 'ottoman',
    chapterNumber: 5,
    title: { ar: 'الفصل 5: عبور الدردنيل — وطأة الروميلي (1354)', en: 'Ch. 5: Crossing the Dardanelles (1354)' },
    subtitle: { ar: 'سليمان باشا ونزول العثمانيين في غاليبولي', en: 'Suleyman Pasha establishes the Rumelia foothold' },
    storyPrologue: {
      ar: 'أثناء ليلة عاصفة، عبر الأمير سليمان باشا بن أورخان مضيق الدردنيل ليستولي على قلعة تزمبي وغاليبولي. حان وقت تثبيت الجسور والسيطرة على المعابر الأوروبية.',
      en: 'On a stormy night, Prince Suleyman Pasha crosses the Dardanelles to seize Gallipoli. Secure the river crossings and crush Byzantine counterattacks in Rumelia.',
    },
    brief: {
      ar: 'سيطر على نقطتي معبر (رايات السيطرة)، درّب 6 مشاة ثقال، ودمّر 4 مبانٍ بيزنطية.',
      en: 'Control 2 Banner Crossings, train 6 Heavy Infantry, and destroy 4 Byzantine buildings.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 13545,
    mapType: 'twin_rivers',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'سليمان باشا', en: 'Suleyman Pasha' },
        speakerTitle: { ar: 'ابن السلطان أورخان', en: 'Son of Orhan' },
        text: {
          ar: 'لقد وضعنا أقدامنا على تراب الروميلي! إذا فقدنا المعابر فسنُرمى إلى البحر. أرسلوا المشاة لتثبيت رايات الجسور!',
          en: 'We stand on Rumelian soil at last! Lose the crossings and we are cast back into the sea. Send Heavy Infantry to secure the banners!',
        },
      },
      {
        speaker: { ar: 'إيفرينوس بك', en: 'Evrenos Bey' },
        speakerTitle: { ar: 'قائد الطليعة', en: 'Vanguard Commander' },
        text: {
          ar: 'قلاعهم الخلفية تمدّ هجماتهم بالجنود. بعد تأمين المعبرين سنقتحم ثكناتهم مباشرة.',
          en: 'Their forts feed continuous sorties. Once the crossings hold, we storm their forward bases directly.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'سليمان باشا', en: 'Suleyman Pasha' },
        text: {
          ar: 'الرايات العثمانية ترفرف فوق أوروبا! لا تتوقفوا حتى تسقط حصونهم على الضفة الأخرى.',
          en: 'Ottoman banners fly over Europe! Drive onward until their bastions across the water crumble.',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تثبّت موطئ القدم في غاليبولي للأبد. وبعد وفاة أورخان، تولى السلطان مراد الأول الراية ليزحف نحو قلب تراقيا: أدرنة!',
      en: 'The foothold at Gallipoli is permanent. Under Sultan Murad I, the Ottoman banner now turns inland toward Adrianople!',
    },
  },
  {
    id: 106,
    track: 'ottoman',
    chapterNumber: 6,
    title: { ar: 'الفصل 6: فتح أدرنة — عاصمة البلقان (1362)', en: 'Ch. 6: Conquest of Adrianople (1362)' },
    subtitle: { ar: 'السلطان مراد الأول وحصار المدينة الكبرى', en: 'Sultan Murad I storms the key to Thrace' },
    storyPrologue: {
      ar: 'على طريق القسطنطينية، تقف أدرنة حصناً عظيماً يعوق التوسع في البلقان. حشد السلطان مراد الأول قادة الحرب والمجانيق لدكّ أسوارها واتخاذها عاصمة أوروبية جديدة.',
      en: 'Adrianople commands every road across Thrace. Sultan Murad I summons seasoned Generals and heavy Catapults to crack its bastions and establish a European capital.',
    },
    brief: {
      ar: 'جنّد قائداً عسكرياً، ابنِ ورشة حصار ودرّب منجنيقين، ثم أسقط مركز مدينة أدرنة.',
      en: 'Recruit a General, build a Siege Workshop, train 2 Catapults, and raze the Enemy Town Center.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 13626,
    mapType: 'river_crossing',
    aiPersonality: 'siege_master',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان مراد الأول', en: 'Sultan Murad I' },
        speakerTitle: { ar: 'فاتح الروميلي', en: 'Conqueror of Rumelia' },
        text: {
          ar: 'أدرنة هي قلب البلقان. استدعوا قادة الميدان وانصبوا المجانيق؛ متى سقطت أسوارها فستصبح عاصمتنا الجديدة!',
          en: 'Adrianople is the heart of the Balkans. Summon our Generals and roll out the Catapults—when its walls fall, it becomes our new capital!',
        },
      },
      {
        speaker: { ar: 'لالا شاهين باشا', en: 'Lala Shahin Pasha' },
        speakerTitle: { ar: 'القائد العام', en: 'Beylerbey of Rumelia' },
        text: {
          ar: 'حامية المدينة محصنة خلف أبراج المراقبة. احموا المجانيق بالمشاة والخيالة حتى تفتح ثغرة في قلعتهم.',
          en: 'Their garrison hides behind thick towers. Screen the Catapults with infantry until the breaches open.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'لالا شاهين باشا', en: 'Lala Shahin Pasha' },
        text: {
          ar: 'صخور المجانيق تمزق أسوار أدرنة! التقدم العام نحو مركز المدينة!',
          en: 'Catapult boulders are shattering the outer walls! General advance to the city center!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'صارت أدرنة عاصمة الدولة العثمانية في أوروبا، واهتزت ممالك البلقان كلها فشكّلت حلفاً ضخماً لمباغتتنا عند نهر ماريستا!',
      en: 'Adrianople becomes the Ottoman European capital! Shocked Balkan kingdoms quickly assemble a vast coalition along the Maritsa River.',
    },
  },
  {
    id: 107,
    track: 'ottoman',
    chapterNumber: 7,
    title: { ar: 'الفصل 7: معركة نهر ماريستا الليلية (1371)', en: 'Ch. 7: Night Battle of Maritsa (1371)' },
    subtitle: { ar: 'الصمود أمام الحلف الصربي والهجوم الليلي المباغت', en: 'Withstand the coalition surge & strike by night' },
    storyPrologue: {
      ar: 'زحف جيش متحالف ضخم من البلقان لاسترداد أدرنة قبل أن يستكمل السلطان حشده. تحت جنح الظلام والغابات الكثيفة، يتعين عليك الصمود ثم كسر موجات الفرسان المدرعين.',
      en: 'A massive Balkan coalition marches to retake Adrianople before the main Ottoman army returns. Amid dark forests, endure their shock waves and counterstrike.',
    },
    brief: {
      ar: 'اصمد لمدة 140 ثانية، ابحث الحدادة والدروع الحرشفية، واهزم 20 فارساً ومقاتلاً معادياً.',
      en: 'Survive for 140 seconds, research Forging & Scale Armor, and defeat 20 enemy fighters.',
    },
    civId: 'ottoman',
    enemyCivId: 'crusader',
    difficulty: 'normal',
    seed: 13717,
    mapType: 'black_forest',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'لالا شاهين باشا', en: 'Lala Shahin Pasha' },
        text: {
          ar: 'أعدادهم تفوقنا أضعافاً والليل يخيّم على الغابة! عززوا الدروع والسيوف في الحداد، واثبتوا على الضفة حتى يربكهم الظلام!',
          en: 'They outnumber us heavily as night falls over the woods! Temper blades and armor at the Blacksmith and hold the riverbank!',
        },
      },
      {
        speaker: { ar: 'الحاج إيلبيكي', en: 'Haci Ilbeyi' },
        speakerTitle: { ar: 'قائد الطليعة', en: 'Scouting Commander' },
        text: {
          ar: 'إذا صمدنا أمام هجمتهم الأولى، سنباغتهم بالطبول والمشاعل وسط الغابة ليتشتت شملهم!',
          en: 'Once we weather their opening storm, we will strike their camp in the dark with war drums and torches!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'الحاج إيلبيكي', en: 'Haci Ilbeyi' },
        text: {
          ar: 'لقد اختلط حابلهم بنابلهم بين الأشجار! اضربوا فرسانهم الآن وحوّلوا الدفاع إلى مطاردة!',
          en: 'Panic sweeps their forest camp! Strike their knights now and turn defense into rout!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'نجت أدرنة بانتصار مذهل في ليلة ماريستا! وأدرك السلطان مراد حاجة الدولة إلى جيش نظامي دائم الولاء؛ فكان ميلاد فيلق الإنكشارية.',
      en: 'Adrianople is saved at Maritsa! Seeing the need for a permanent, disciplined standing army, Murad I creates the Janissary Corps.',
    },
  },
  {
    id: 108,
    track: 'ottoman',
    chapterNumber: 8,
    title: { ar: 'الفصل 8: تأسيس فيلق الإنكشارية (1380)', en: 'Ch. 8: Birth of the Janissary Corps (1380)' },
    subtitle: { ar: 'تنظيم الجيش النظامي الأول للدولة العثمانية', en: 'Forging the elite standing corps of the Sultan' },
    storyPrologue: {
      ar: 'أسس السلطان مراد الأول والوزير جاندرلي خليل باشا فيلق "يني جري" (الجنود الجدد) كجيش محترف لا يعرف الهزيمة. اختبر كفاءة الفيلق الجديد في ساحة الحصار ضد القلاع الحدودية.',
      en: 'Sultan Murad I and Vizier Candarli establish the elite "Yeni Ceri"—the Janissaries. Put the new professional corps through its baptism of fire against border fortresses.',
    },
    brief: {
      ar: 'ابنِ ميدان الرماية والحداد، درّب 8 من الإنكشارية، واهزم 18 مقاتلاً معادياً.',
      en: 'Build an Archery Range & Blacksmith, train 8 Janissaries, and defeat 18 enemy troops.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 13808,
    mapType: 'siege_arena',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'جاندرلي قره خليل', en: 'Candarli Kara Halil' },
        speakerTitle: { ar: 'الصدر الأعظم', en: 'Grand Vizier' },
        text: {
          ar: 'الإمارات المتفرقة لا تصنع إمبراطورية. الإنكشاري يتدرب على النظام والطاعة والنار المنضبطة. جهزوا 8 وحدات إنكشارية وأثبتوا قوتهم!',
          en: 'Scattered levies cannot forge an empire. The Janissary trains in iron discipline and devastating volleys. Muster 8 Janissaries and prove their mettle!',
        },
      },
      {
        speaker: { ar: 'آغا الإنكشارية', en: 'Agha of the Janissaries' },
        text: {
          ar: 'نيرانهم تخترق أسمك دروع الكاتافراكت البيزنطية! احموا صفوفهم برماح المشاة.',
          en: 'Their volleys punch straight through Byzantine Cataphract plate! Screen them with steady pikemen.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'آغا الإنكشارية', en: 'Agha of the Janissaries' },
        text: {
          ar: 'وابل الفيلق الجديد يحصد الميدان! تقدّموا بصفوف متراصة!',
          en: 'The new corps’ volleys sweep the field! Advance in locked formation!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'صار للسلطان جيش محترف لا يشق له غبار! وسرعان ما استُدعي هذا الفيلق إلى أكبر ملحمة شهدها البلقان: سهل كوسوفو.',
      en: 'The Sultan now commands an unmatched professional corps! Soon they march to the greatest clash in Balkan history: Kosovo.',
    },
  },
  {
    id: 109,
    track: 'ottoman',
    chapterNumber: 9,
    title: { ar: 'الفصل 9: معركة كوسوفو الأولى (1389)', en: 'Ch. 9: First Battle of Kosovo (1389)' },
    subtitle: { ar: 'مراد الأول وبايزيد في الملحمة الكبرى', en: 'Murad I & Bayezid clash on the Field of Blackbirds' },
    storyPrologue: {
      ar: 'في سهل كوسوفو الفسيح، احتشدت جيوش البلقان بقيادة الأمير لازار لوقف المد العثماني. يقف السلطان مراد الأول في القلب، بينما يقود الأمير بايزيد الجناح بقوة الصاعقة.',
      en: 'On the plain of Kosovo, a grand Balkan alliance under Prince Lazar faces Murad I. With Bayezid leading the wing, shatter the armored knights and their central Keep.',
    },
    brief: {
      ar: 'جنّد قائداً عسكرياً، درّب 6 فرسان ثقال و6 من الإنكشارية، ودمّر قلعة ومركز العدو.',
      en: 'Recruit a General, train 6 Heavy Cavalry & 6 Janissaries, and destroy the Enemy Keep/TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'crusader',
    difficulty: 'normal',
    seed: 13899,
    mapType: 'river_crossing',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان مراد الأول', en: 'Sultan Murad I' },
        text: {
          ar: 'هذا هو اليوم الذي يتحدد فيه مصير البلقان لقرون. قف يا بايزيد في الميمنة، ولتحصد نيران الإنكشارية قلوب فرسانهم!',
          en: 'Today decides the fate of the Balkans for centuries. Hold the right wing, Bayezid, and let Janissary volleys break their armored charge!',
        },
      },
      {
        speaker: { ar: 'الأمير بايزيد', en: 'Prince Bayezid' },
        speakerTitle: { ar: 'قائد الميمنة', en: 'Commander of the Right Wing' },
        text: {
          ar: 'بأمرك يا مولاي! عندما تشتبك الخيالة الثقيلة في القلب، سأطبق عليهم كالصاعقة!',
          en: 'At your command, Father! When heavy cavalry locks the center, I shall crash upon them like a thunderbolt!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'الأمير بايزيد', en: 'Prince Bayezid' },
        text: {
          ar: 'ثبت الجناح العثماني! الآن نحو حصن قيادتهم لحسم المعركة!',
          en: 'The Ottoman line holds firm! Now strike their command stronghold to decide the day!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'انتصر العثمانيون في كوسوفو، غير أن السلطان مراد الأول استُشهد في ختام المعركة. تسلم بايزيد الأول الراية بلقب "يلدريم" — الصاعقة!',
      en: 'Kosovo is won, though Murad I falls as a martyr at victory’s hour. Bayezid I takes the throne—earning the name Yildirim, the Thunderbolt!',
    },
  },
  {
    id: 110,
    track: 'ottoman',
    chapterNumber: 10,
    title: { ar: 'الفصل 10: صاعقة الأناضول — بايزيد الأول (1391)', en: 'Ch. 10: Thunderbolt of Anatolia (1391)' },
    subtitle: { ar: 'سرعة الحركة وتوحيد إمارات الشرق', en: 'Bayezid Yildirim’s rapid eastern campaign' },
    storyPrologue: {
      ar: 'بينما انشغلت الدولة في كوسوفو، تمردت إمارات الأناضول الشرقية بدعم إقليمي. عبر السلطان بايزيد الأول المضائق بسرعة قياسية ليفرض الوحدة ويستولي على المناجم الشرقية.',
      en: 'Seeing Kosovo’s toll, rival Anatolian lords revolt. Bayezid I crosses back at breathtaking speed to seize rich mines and crush eastern resistance.',
    },
    brief: {
      ar: 'سيطر على موقع محايد (منجم قديم)، درّب 8 فرسان خفاف، ودمّر 6 مبانٍ معادية.',
      en: 'Capture a Neutral Site, train 8 Light Cavalry, and destroy 6 enemy buildings.',
    },
    civId: 'ottoman',
    enemyCivId: 'persian',
    difficulty: 'normal',
    seed: 13910,
    mapType: 'desert_oasis',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان بايزيد الصاعقة', en: 'Sultan Bayezid I (Yildirim)' },
        speakerTitle: { ar: 'سلطان العثمانيين', en: 'Sultan of the Ottomans' },
        text: {
          ar: 'ظنوا أن وفاة أبي ستفرق جمعنا! سنقطع الصحراء كالبرق، نستولي على مناجم الذهب، ونسحق تمردهم قبل أن يستعدوا.',
          en: 'They thought my father’s death would scatter us! We ride like lightning—seize the ancient mines and crush their forts before they form ranks!',
        },
      },
      {
        speaker: { ar: 'تيمورتاش باشا', en: 'Timurtas Pasha' },
        text: {
          ar: 'الخيالة الخفيفة جاهزة للانطلاق يا مولاي. السرعة هي سلاحنا الأول في هذا السهل.',
          en: 'Light Cavalry stands ready to gallop, Sultan. Speed is our sharpest blade across these plains.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان بايزيد الصاعقة', en: 'Sultan Bayezid I (Yildirim)' },
        text: {
          ar: 'كالصاعقة لا نترك لهم مهلة! أحرقوا ثكناتهم ومستودعاتهم!',
          en: 'Give them not a moment’s breath! Tear down their camps and granaries!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'توحد الأناضول تحت صولجان بايزيد بسرعة أذهلت العالم. فارتعدت أوروبا وأعلن ملوكها حملة صليبية جرارة زحفت نحو نيقوبوليس على الدانوب.',
      en: 'Anatolia unites at lightning pace! Alarmed, European monarchs launch a massive crusade down the Danube toward Nicopolis.',
    },
  },
  {
    id: 111,
    track: 'ottoman',
    chapterNumber: 11,
    title: { ar: 'الفصل 11: ملحمة نيقوبوليس (1396)', en: 'Ch. 11: Battle of Nicopolis (1396)' },
    subtitle: { ar: 'سحق آخر الحملات الصليبية الكبرى على الدانوب', en: 'Crushing the grand European Crusade on the Danube' },
    storyPrologue: {
      ar: 'فرسان الفرنجة والبالادين الملكيون حاصروا قلعة نيقوبوليس متبجحين بالانتصار السهل. قطع بايزيد حصار القسطنطينية وزحف بإنكشاريته ورماحه ليسحق خيرة فرسان أوروبا.',
      en: 'Proud Frankish Royal Paladins besiege Nicopolis, boasting of swift conquest. Bayezid races northward with Spearmen and Janissaries to break the last great crusade.',
    },
    brief: {
      ar: 'ابنِ قلعة كبرى، درّب 6 رماح و8 إنكشارية، واهزم 24 مقاتلاً صليبياً.',
      en: 'Build a Keep, train 6 Spearmen & 8 Janissaries, and defeat 24 Crusader warriors.',
    },
    civId: 'ottoman',
    enemyCivId: 'french',
    difficulty: 'normal',
    seed: 13961,
    mapType: 'river_crossing',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان بايزيد الصاعقة', en: 'Sultan Bayezid I' },
        text: {
          ar: 'تركنا القسطنطينية مؤقتاً لنلقّن فرسان أوروبا درساً لا يُنسى! رماحنا في المقدمة لكبح بالادينهم، والإنكشارية على التلال!',
          en: 'We left Constantinople’s walls to teach these boastful knights a lesson! Plant Spearmen ahead to halt their Paladins while Janissaries fire from the ridge!',
        },
      },
      {
        speaker: { ar: 'أورينوس بك', en: 'Evrenos Bey' },
        text: {
          ar: 'أقيموا قلعة كبرى لتأمين ظهرنا، واستدرجوا فرسانهم الثقيلة إلى كمين الرماح!',
          en: 'Raise a commanding Keep behind our lines and lure their heavy knights into our pike hedge!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان بايزيد الصاعقة', en: 'Sultan Bayezid I' },
        text: {
          ar: 'تكسّر هجوم البالادين المتهور! أطلقوا خيالتنا الاحتياطية لحصارهم!',
          en: 'Their reckless Paladin charge is broken! Unleash the reserve horse to surround them!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'انتصار نيقوبوليس جعل السلطان بايزيد أرهب ملوك الأرض! لكن بينما يستعد لإسقاط القسطنطينية، هبّت عاصفة رهيبة من سهوب الشرق: جحافل تيمورلنك!',
      en: 'Victory at Nicopolis echoes across Christendom! Yet as Bayezid turns to take Constantinople, a tempest rises from the East: Timur’s steppe horde!',
    },
  },
  {
    id: 112,
    track: 'ottoman',
    chapterNumber: 12,
    title: { ar: 'الفصل 12: عاصفة أنقرة (1402)', en: 'Ch. 12: Tempest at Ankara (1402)' },
    subtitle: { ar: 'الصمود الملحمي أمام جحافل السهوب التيمورية', en: 'Desperate stand against the Timurid steppe storm' },
    storyPrologue: {
      ar: 'في صيف أنقرة اللاهب، واجهت الدولة العثمانية أصعب امتحان في تاريخها أمام فرسان السهوب ورماة المانغوداي. لا سبيل إلا الثبات حول الراية وحماية ما تبقى من الجيش.',
      en: 'In the scorching heat of Ankara, the Ottoman state faces its gravest trial against relentless Steppe horse archers. Hold the line against overwhelming raids.',
    },
    brief: {
      ar: 'اصمد بمركز مدينتك 170 ثانية، ابنِ 3 أبراج دفاعية، درّب 6 إنكشارية، واهزم 24 من فرسان السهوب.',
      en: 'Hold out 170 seconds with your TC intact, build 3 Towers, train 6 Janissaries, and defeat 24 Steppe foes.',
    },
    civId: 'ottoman',
    enemyCivId: 'mongol',
    difficulty: 'hard',
    seed: 14022,
    mapType: 'desert_oasis',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان بايزيد الصاعقة', en: 'Sultan Bayezid I' },
        text: {
          ar: 'الماء شحيح والشمس تحرق الدروع، وجحافل الشرق تحيط بالتل! لن أتراجع شبراً؛ انصبوا الأبراج وثبتوا الصفوف!',
          en: 'Water is scarce, the sun scorches steel, and steppe hordes ring the hills! I will not yield an inch—build towers and lock ranks!',
        },
      },
      {
        speaker: { ar: 'الأمير محمد جلبي', en: 'Prince Mehmed Celebi' },
        speakerTitle: { ar: 'قائد الاحتياط', en: 'Reserve Commander' },
        text: {
          ar: 'إنكشاريتنا تصمد فوق الهضبة يا أبي! إذا كسرنا موجاتهم وحفظنا النواة فستُبعث الدولة من جديد!',
          en: 'The Janissaries hold the crest, Father! Break their waves and preserve the core so our dynasty endures!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'الأمير محمد جلبي', en: 'Prince Mehmed Celebi' },
        text: {
          ar: 'موجات رماة السهوب تتساقط تحت نيران الأبراج والإنكشارية! اثبتوا في مواقعكم!',
          en: 'Steppe horse-archers drop under tower and musket crossfire! Hold your ground!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'رغم جراح أنقرة وفترة الانقسام العصيبة، استطاع الأمير محمد جلبي حماية شعلة الدولة ليبدأ عهد لمّ الشمل والاستعادة!',
      en: 'Despite Ankara’s ordeal and years of civil strife, Mehmed Celebi preserves the flame of the realm and begins the Great Restoration!',
    },
  },
  {
    id: 113,
    track: 'ottoman',
    chapterNumber: 13,
    title: { ar: 'الفصل 13: عهد الاستعادة — محمد جلبي (1413)', en: 'Ch. 13: The Restoration — Mehmed I (1413)' },
    subtitle: { ar: 'توحيد البلاد بعد عاصفة الشرق وإعادة البناء', en: 'Reuniting the shattered Ottoman realm' },
    storyPrologue: {
      ar: 'عشر سنوات من التمزق كادت تنهي الدولة لولا حكمة السلطان محمد الأول "جلبي". أعد إحياء الاقتصاد والشفاء والآثار المقدسة، واجمع شمل الأقاليم المتمردة تحت تاج واحد.',
      en: 'A decade of civil war nearly extinguished the empire until Mehmed I "Celebi" stepped forth. Rebuild prosperity, recover a sacred Relic, and reunite the fractured realm.',
    },
    brief: {
      ar: 'ابنِ مركز علاج وأودع أثراً مقدساً، اجمع 800 ذهب و700 طعام، واهزم 16 متمرداً.',
      en: 'Build a Healing Center & house 1 Relic, hold 800 Gold & 700 Food, and defeat 16 foes.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 14133,
    mapType: 'twin_rivers',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان محمد الأول (جلبي)', en: 'Sultan Mehmed I (Celebi)' },
        speakerTitle: { ar: 'المؤسس الثاني للدولة', en: 'Second Founder of the Empire' },
        text: {
          ar: 'كادت الفتن أن تمزق ما بناه عثمان وأورخان. اليوم نضمد الجراح، نملأ الخزائن، ونستعيد راياتنا وآثارنا ليعود النظام.',
          en: 'Strife nearly tore apart all Osman and Orhan built. Today we heal our wounds, fill our granaries, and recover lost relics to restore unity.',
        },
      },
      {
        speaker: { ar: 'بايزيد باشا', en: 'Bayezid Pasha' },
        speakerTitle: { ar: 'الصدر الأعظم', en: 'Grand Vizier' },
        text: {
          ar: 'أرسلتُ رهباناً وحراساً نحو المعبر لاسترجاع الأثر المقدس، بينما ينشط الفلاحون والتجار.',
          en: 'Healers and escorts head toward the ridge to secure the Relic while farmers and merchants rebuild our strength.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان محمد الأول (جلبي)', en: 'Sultan Mehmed I (Celebi)' },
        text: {
          ar: 'الإمدادات عادت إلى بورصة وأدرنة. ردّوا آخر المعتدين على ثغورنا!',
          en: 'Prosperity returns to Bursa and Adrianople. Drive back the last border opportunists!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'نجح السلطان محمد جلبي في توحيد الدولة كأن لم تصبها نكسة. وعندما اعتلى ابنه مراد الثاني العرش، عادت القلاع والأسوار لتتحدى تحالفات أوروبا.',
      en: 'Mehmed I restores the empire as whole as before! When his son Murad II takes the throne, Ottoman forts once more brace against European alliances.',
    },
  },
  {
    id: 114,
    track: 'ottoman',
    chapterNumber: 14,
    title: { ar: 'الفصل 14: درع البلقان — مراد الثاني (1430)', en: 'Ch. 14: Shield of the Balkans (1430)' },
    subtitle: { ar: 'تحصين سالونيك وصد الجيوش المدرعة الجرمانية', en: 'Fortify frontiers against armored Teutonic knights' },
    storyPrologue: {
      ar: 'تصدى السلطان مراد الثاني لمحاولات القوى الأوروبية استغلال الثغور الشمالية. حصّن المدن بالأسوار المحصنة والمدافع، وواجه فرسان التيوتون الفولاذيين.',
      en: 'Murad II marches to lock down the Balkan borders and seize Salonica. Raise fortified stone walls and break the heavy armor of Teutonic hosts.',
    },
    brief: {
      ar: 'امتلك 12 قطعة سور وقلعتين/برجي حراسة، طوّر الأسوار المحصنة، واهزم 20 فارساً مدرعاً.',
      en: 'Own 12 Wall segments & 2 Keeps/Guard Towers, research Fortified Walls, and defeat 20 enemies.',
    },
    civId: 'ottoman',
    enemyCivId: 'teutonic',
    difficulty: 'normal',
    seed: 14304,
    mapType: 'black_forest',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان مراد الثاني', en: 'Sultan Murad II' },
        speakerTitle: { ar: 'سلطان العثمانيين', en: 'Sultan of the Ottomans' },
        text: {
          ar: 'العدو يتدرّع بالحديد الخالص، لكن أسوارنا المحصّنة ونيران إنكشاريتنا ستذيب غرورهم. شيّدوا خط دفاع متيناً!',
          en: 'Their knights ride in thick iron plate, yet fortified walls and Janissary fire will break them. Seal every forest pass!',
        },
      },
      {
        speaker: { ar: 'خليل باشا جاندرلي', en: 'Halil Pasha Candarli' },
        text: {
          ar: 'بمجرد بلوغ عصر القلاع وتطوير الأسوار المحصنة في الجامعة، لن يجرؤ أي كبش حصار على الاقتراب!',
          en: 'Once we research Fortified Walls at the University, no battering ram will break through!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان مراد الثاني', en: 'Sultan Murad II' },
        text: {
          ar: 'أسوارنا تصدّت لهجمتهم! حان وقت الخروج من البوابات وملاحقة فلولهم!',
          en: 'Our ramparts held firm! Throw open the gates and scatter their retreating columns!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تأمنت سالونيك وتحصّن البلقان، لكن حلفاً صليبياً جديداً يقوده يانوش هونيادي والملك فلاديسلاف تسلّل نحو ساحل البحر الأسود: إلى فارنا!',
      en: 'Salonica and the borders stand secure—until a mighty crusade led by Hunyadi and King Wladyslaw marches down the Black Sea coast toward Varna!',
    },
  },
  {
    id: 115,
    track: 'ottoman',
    chapterNumber: 15,
    title: { ar: 'الفصل 15: معركة فارنا الفاصلة (1444)', en: 'Ch. 15: Decisive Battle of Varna (1444)' },
    subtitle: { ar: 'عودة مراد الثاني وكسر الحملة الصليبية الكبرى', en: 'Murad II returns to shatter the Crusade of Varna' },
    storyPrologue: {
      ar: 'استدعي السلطان مراد الثاني من عزلته على عجل لمواجهة خطر يهدد أدرنة نفسها. في سهل فارنا، تُحسم المعركة بقيادة القادة والوصول إلى العصر الإمبراطوري.',
      en: 'Recalled urgently to save Adrianople itself, Murad II meets the grand crusade at Varna. Advance to Imperial power with seasoned Generals and crush their stronghold.',
    },
    brief: {
      ar: 'ارتقِ للعصر الإمبراطوري، جنّد قائدين، اهزم 26 مقاتلاً، وأسقط قلعة أو مركز العدو.',
      en: 'Reach Imperial Age, recruit 2 Generals, defeat 26 enemies, and destroy Enemy Keep/TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'crusader',
    difficulty: 'hard',
    seed: 14445,
    mapType: 'river_crossing',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان مراد الثاني', en: 'Sultan Murad II' },
        text: {
          ar: 'نقضوا العهد وظنوا أن الشاب محمداً لن يثبت! اليوم يعود السيف إلى غمده الحقيقي في فارنا. استدعوا القادة وارفعوا راية الدولة!',
          en: 'They broke the truce, thinking young Mehmed could not hold! Today we teach them what Ottoman steel means at Varna!',
        },
      },
      {
        speaker: { ar: 'الأمير محمد (الشاب)', en: 'Young Prince Mehmed' },
        text: {
          ar: 'أبي! الجيش كله وراءك في قلب المعركة. عندما يندفع ملكهم نحو القلب، سنطوّقه من الجناحين!',
          en: 'Father! The entire army stands behind your banner. If their king charges the center, we shall close both wings!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان مراد الثاني', en: 'Sultan Murad II' },
        text: {
          ar: 'انكسر قلب جيشهم وسقطت رايتهم! اقتحموا معسكرهم عند النهر!',
          en: 'Their center is shattered and their royal banner falls! Storm their river camp!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'سحقت فارنا الحلم الصليبي في استعادة البلقان. وبقيت محاولة أخيرة يائسة من هونيادي بعد أربع سنوات في كوسوفو الثانية!',
      en: 'Varna shatters the crusade’s dream! Only one final desperate gamble remains for Hunyadi four years later on the field of Kosovo.',
    },
  },
  {
    id: 116,
    track: 'ottoman',
    chapterNumber: 16,
    title: { ar: 'الفصل 16: كوسوفو الثانية — تثبيت السيادة (1448)', en: 'Ch. 16: Second Battle of Kosovo (1448)' },
    subtitle: { ar: 'معركة استنزاف لثلاثة أيام تحسم مصير أوروبا الشرقية', en: 'Three-day battle sealing Ottoman mastery of the Balkans' },
    storyPrologue: {
      ar: 'بعد هزيمة فارنا، حاول يانوش هونيادي الثأر في سهل كوسوفو نفسه. قاتل السلطان مراد الثاني وابنه محمد جنباً إلى جنب بسلاح النيران والمجانيق ومعسكرات المرتزقة.',
      en: 'Seeking vengeance for Varna, Hunyadi marches back onto Kosovo’s plain. Murad II and Prince Mehmed fight side by side with heavy Janissary volleys and artillery.',
    },
    brief: {
      ar: 'درّب 10 إنكشارية ومنجنيقين، سيطر على موقعين محايدين أو دمّر 7 مبانٍ معادية.',
      en: 'Train 10 Janissaries & 2 Catapults, capture 2 Neutral Sites or destroy 7 enemy buildings.',
    },
    civId: 'ottoman',
    enemyCivId: 'teutonic',
    difficulty: 'hard',
    seed: 14486,
    mapType: 'siege_arena',
    aiPersonality: 'siege_master',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان مراد الثاني', en: 'Sultan Murad II' },
        text: {
          ar: 'هنا قاتل جدي مراد الأول، وهنا سنختم السيادة نهائياً! حصّنوا صفوف الإنكشارية واجلبوا المجانيق ومعسكرات الإمداد.',
          en: 'Here my grandfather fought, and here we seal our rule forever! Mass Janissary volleys, bring up Catapults, and seize the flank camps!',
        },
      },
      {
        speaker: { ar: 'الأمير محمد الثاني', en: 'Prince Mehmed II' },
        text: {
          ar: 'تكتيكات البارود والمجانيق ستكسر عرباتهم المدرعة في الميدان المفتوح.',
          en: 'Concentrated gunpowder and catapult fire will smash their wagon forts in the open!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'الأمير محمد الثاني', en: 'Prince Mehmed II' },
        text: {
          ar: 'الإنكشارية تمطرهم بالنار والمجانيق تدك حصونهم! النصر يلوح في الأفق!',
          en: 'Janissary smoke blankets the field while boulders breach their lines! Victory nears!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تُوفّي مراد الثاني راضياً، وتولّى السلطان الشاب محمد الثاني العرش بعزم لا يلين: "إما أن أفتح القسطنطينية، أو تفتحني هي!"',
      en: 'Murad II passes in peace, and young Sultan Mehmed II ascends with one burning vow: Constantinople shall be his!',
    },
  },
  {
    id: 117,
    track: 'ottoman',
    chapterNumber: 17,
    title: { ar: 'الفصل 17: المدفع السلطاني — تحضير الحصار (1453)', en: 'Ch. 17: The Great Bombard (1453)' },
    subtitle: { ar: 'صناعة أضخم مدافع التاريخ وتطويق أسوار المدينة العتيقة', en: 'Forging Orban’s giant cannons outside Constantinople' },
    storyPrologue: {
      ar: 'قبل دكّ أسوار ثيودوسيوس المنيعة، بنى السلطان محمد الثاني قلعة روملي حصار واستعان بالمهندس أوربان لصب مدافع البرونز العملاقة وتطوير علم المقذوفات والحصار.',
      en: 'Before the Triple Walls can fall, Mehmed II raises fortresses and commissions Orban to forge colossal bronze bombards and master siege ballistics.',
    },
    brief: {
      ar: 'ابنِ الجامعة وورشة الحصار وبرجي مدفع، ابحث المقذوفات ومهندسي الحصار، ودرّب كبشي حصار و6 إنكشارية.',
      en: 'Build University, Siege Workshop & 2 Cannon Towers, research Ballistics & Siege Engineers, train 2 Rams & 6 Janissaries.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 14537,
    mapType: 'siege_arena',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان محمد الفاتح', en: 'Sultan Mehmed II' },
        speakerTitle: { ar: 'السلطان الشاب', en: 'The Young Sultan' },
        text: {
          ar: 'استعصت هذه الأسوار ألف عام على الجيوش. لكن مدافع البرونز والهندسة العسكرية ستجعل الحجارة تنهار كالرمال!',
          en: 'These walls defied armies for a thousand years. Yet bronze bombards and true siege science will turn their stone to dust!',
        },
      },
      {
        speaker: { ar: 'المهندس أوربان', en: 'Orban the Engineer' },
        speakerTitle: { ar: 'صانع المدافع', en: 'Master Gunfounder' },
        text: {
          ar: 'مولاي، نحتاج الجامعة لتطوير المقذوفات ومهندسي الحصار، ثم نصبّ أبراج المدافع وكباش الاقتحام!',
          en: 'Sire, give me a University for Ballistics and Siege Engineers, and I shall forge Cannon Towers and Battering Rams to crack the gates!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'المهندس أوربان', en: 'Orban the Engineer' },
        text: {
          ar: 'المدفع السلطاني جاهز وهديره يهز الأرض! الاختبار نجح بامتياز!',
          en: 'The Great Bombard thunders! Our artillery calibration is ready for the final assault!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'اكتمَل الحصار وتجهّزت المدافع العملاقة! غير أن سلسلة القرن الذهبي أغلقت الميناء أمام أسطولنا — فابتكر الفاتح خطة لم تخطر ببال بشر: تسيير السفن فوق البر!',
      en: 'The bombards stand primed! Yet the Golden Horn chain blocks our fleet—so Mehmed conceives an impossible stroke: hauling ships overland!',
    },
  },
  {
    id: 118,
    track: 'ottoman',
    chapterNumber: 18,
    title: { ar: 'الفصل 18: نقل السفن وفتح القسطنطينية (1453)', en: 'Ch. 18: Conquest of Constantinople (1453)' },
    subtitle: { ar: 'نقل الأسطول فوق البر وسقوط آخر معقل بيزنطي', en: 'Haul ships overland & claim the City of the World’s Desire' },
    storyPrologue: {
      ar: 'في ليلة تاريخية، زحفت السفن العثمانية على الزلاقات الخشبية فوق التلال لتنزل في القرن الذهبي وتُطْبِق على المدينة من كل جانب. حانت ساعة الفتح الأعظم!',
      en: 'By night, Ottoman vessels glide over greased timber tracks into the Golden Horn, encircling the Queen of Cities. Unleash the final Imperial assault!',
    },
    brief: {
      ar: 'ارتقِ للعصر الإمبراطوري، درّب 10 إنكشارية ومنجنيقين وبرج حصار، اهزم 30 مدافعاً، وأسقط مركز/قلعة العدو.',
      en: 'Reach Imperial Age, train 10 Janissaries, 2 Catapults & 1 Siege Tower, defeat 30 foes, and raze Enemy TC/Keep.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'hard',
    seed: 14538,
    mapType: 'twin_rivers',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان محمد الفاتح', en: 'Sultan Mehmed the Conqueror' },
        speakerTitle: { ar: 'فاتح القسطنطينية', en: 'Conqueror of Constantinople' },
        text: {
          ar: 'إذا عجزت السفن عن عبور السلسلة، فلتسِرْ فوق الجبال! اليوم تشرق شمس إسلامبول، ويتحقق وعد المجد!',
          en: 'If ships cannot pass the iron chain, they shall march over the hills! Today Constantinople falls and becomes our Imperial capital!',
        },
      },
      {
        speaker: { ar: 'زغانوس باشا', en: 'Zaganos Pasha' },
        speakerTitle: { ar: 'القائد العام', en: 'Grand Commander' },
        text: {
          ar: 'أبراج الحصار والمجانيق تصوب على الثغرة الكبرى، والإنكشارية ينتظرون إشارة الهجوم الأخير!',
          en: 'Siege Towers and Catapults lock onto the great breach, and the Janissaries await your final signal!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان محمد الفاتح', en: 'Sultan Mehmed the Conqueror' },
        text: {
          ar: 'الثغرة اتسعت عند باب طوب قابي! يا إنكشارية، ادخلوا المدينة وارفعوا الراية فوق القصر!',
          en: 'The breach widens at Topkapi Gate! Forward, Janissaries—plant our crescent atop the citadel!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'سقطت القسطنطينية وتحولت إلى إسلامبول، عاصمة الخلافة العثمانية! دوّى صدى الفتح في كل العالم، وبدأت حملات تأمين نهر الدانوب والبحر الأسود.',
      en: 'Constantinople falls and rises anew as Istanbul, the Imperial capital! Now the Conqueror turns north to secure the Danube and Black Sea.',
    },
  },
  {
    id: 119,
    track: 'ottoman',
    chapterNumber: 19,
    title: { ar: 'الفصل 19: فتح طرابزون وتجارة البحر الأسود (1461)', en: 'Ch. 19: Fall of Trebizond (1461)' },
    subtitle: { ar: 'تحويل البحر الأسود إلى بحيرة تجارية عثمانية', en: 'Securing the Black Sea trade & final Byzantine bastion' },
    storyPrologue: {
      ar: 'ظلت إمبراطورية طرابزون الساحلية آخر بقايا البيزنطيين وممر التجارة الشمالية. قاد الفاتح جيشه عبر الجبال الوعرة ليضم الثروة المعدنية والتجارية إلى إسلامبول.',
      en: 'Perched along the Black Sea cliffs, Trebizond remains Byzantium’s last outpost and a vital trade hub. Seize its gold routes and extinguish the final rival hold.',
    },
    brief: {
      ar: 'ابنِ السوق و4 عربات تجارة، سيطر على موقع محايد، اجمع 1100 ذهب، وأسقط مركز مدينة طرابزون.',
      en: 'Build a Market & 4 Trade Carts, capture 1 Neutral Site, hold 1100 Gold, and raze Enemy TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'byzantine',
    difficulty: 'normal',
    seed: 14619,
    mapType: 'black_forest',
    aiPersonality: 'boomer',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان محمد الفاتح', en: 'Sultan Mehmed the Conqueror' },
        text: {
          ar: 'لن تبقى راية بيزنطية واحدة على البحر الأسود! أمّنوا طرق القوافل والمناجم ثم اهبطوا على طرابزون.',
          en: 'Not a single Byzantine banner shall remain on the Black Sea! Secure the mines and caravan markets, then descend upon Trebizond.',
        },
      },
      {
        speaker: { ar: 'محمود باشا أنجلوفيتش', en: 'Mahmud Pasha' },
        speakerTitle: { ar: 'الصدر الأعظم', en: 'Grand Vizier' },
        text: {
          ar: 'عربات التجارة ستتدفق بالذهب إلى خزينة إسلامبول ما إن نربط السوق بمحطات التجارة.',
          en: 'Trade Carts will pour gold into Istanbul’s treasury once our Market connects with the trading posts.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'محمود باشا أنجلوفيتش', en: 'Mahmud Pasha' },
        text: {
          ar: 'الخزينة فاضت بالذهب والطريق الساحلي مفتوح. أسقطوا قلعة طرابزون الأخيرة!',
          en: 'Gold overflows our coffers and the coastal pass lies open. Take the final citadel of Trebizond!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'بات البحر الأسود بحيرة عثمانية خالصة! لكن على الضفة الشمالية للدانوب، اشتعل تمرد دامٍ في غابات الأفلاق المظلمة.',
      en: 'The Black Sea becomes an Ottoman lake! Yet north of the Danube, fierce guerrilla raids erupt out of Wallachia’s dark woods.',
    },
  },
  {
    id: 120,
    track: 'ottoman',
    chapterNumber: 20,
    title: { ar: 'الفصل 20: حملة الأفلاق والغابات السوداء (1462)', en: 'Ch. 20: Wallachia & the Dark Woods (1462)' },
    subtitle: { ar: 'كشف الكمائن بأبراج الإشارة وكسر حرب العصابات', en: 'Detect hidden traps with Beacon Towers & crush night raids' },
    storyPrologue: {
      ar: 'في غابات الأفلاق الكثيفة، زرع الخصوم الكمائن والفخاخ وشنّوا غارات ليلية على معسكرات الإمداد. استخدم أبراج الإشارة والكشافة لكشف الفخاخ وتطهير الغابة.',
      en: 'Inside Wallachia’s dense forests, foes plant hidden traps and launch night raids. Raise Beacon Towers and dispatch Scouts to expose ambushes and purge their forts.',
    },
    brief: {
      ar: 'ابنِ برجي إشارة (Beacon Towers)، درّب 4 كشافة و8 مشاة ثقال، واهزم 25 عدواً.',
      en: 'Build 2 Beacon Towers, train 4 Scouts & 8 Heavy Infantry, and defeat 25 foes.',
    },
    civId: 'ottoman',
    enemyCivId: 'crusader',
    difficulty: 'hard',
    seed: 14620,
    mapType: 'black_forest',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان محمد الفاتح', en: 'Sultan Mehmed the Conqueror' },
        text: {
          ar: 'العدو يخشى المواجهة الصريحة فيختبئ خلف الأشجار والفخاخ! ابنوا أبراج الإشارة وأرسلوا الكشافة قبل تحريك الجيش الثقيل!',
          en: 'They dare not meet us in open battle, hiding behind forest traps! Raise Beacon Towers and send Scouts ahead before advancing heavy infantry!',
        },
      },
      {
        speaker: { ar: 'أحمد بك ميهال أوغلو', en: 'Mihaloglu Ali Bey' },
        speakerTitle: { ar: 'قائد الآقينجي', en: 'Commander of the Akinci Raiders' },
        text: {
          ar: 'مشاعل أبراج الإشارة تكشف كل فخ مدفون في الغابة. لن تنطلي خدعهم على طلائعنا!',
          en: 'Beacon Towers expose every buried trap in the woods. Their ambushes will fail!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'أحمد بك ميهال أوغلو', en: 'Mihaloglu Ali Bey' },
        text: {
          ar: 'طهرنا الممرات من الفخاخ! المشاة الثقال يتقدمون لسحق معاقلهم في الغابة!',
          en: 'The forest traps are cleared! Heavy Infantry advances to crush their woodland camps!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'خضعت ضفاف الدانوب واستقرت الجبهة الأوروبية. غير أن زحفاً شرقياً كبيراً بقيادة آق قويونلو يهدد الأناضول — فيتجه الفاتح إلى سهل أوتلوك بلي.',
      en: 'The Danube frontier stabilizes—just as a powerful eastern host marches toward eastern Anatolia, drawing Mehmed to Otlukbeli.',
    },
  },
  {
    id: 121,
    track: 'ottoman',
    chapterNumber: 21,
    title: { ar: 'الفصل 21: صدام أوتلوك بلي (1473)', en: 'Ch. 21: Battle of Otlukbeli (1473)' },
    subtitle: { ar: 'تفوق نيران البارود والمدافع على جحافل الشرق', en: 'Ottoman gunpowder superiority crushes eastern armies' },
    storyPrologue: {
      ar: 'حشد أوزون حسن جيشاً جراراً في شرق الأناضول مدعوماً بأفيال الحرب والخيالة التقليدية. أثبت الفاتح أن تكنولوجيا البارود والتنظيم الناري هما مستقبل الحروب.',
      en: 'Uzun Hasan rallies a massive traditional host backed by armored beasts in eastern Anatolia. Prove that Ottoman firearms and artillery dominate the new age of war.',
    },
    brief: {
      ar: 'درّب 10 إنكشارية و6 رماح، طوّر الرماية النخبوية أو المدفعية الإمبراطورية، اهزم 28 عدواً ودمّر 5 مبانٍ.',
      en: 'Train 10 Janissaries & 6 Spearmen, research Elite Archers or Imperial Bombard, defeat 28 foes & raze 5 buildings.',
    },
    civId: 'ottoman',
    enemyCivId: 'persian',
    difficulty: 'hard',
    seed: 14731,
    mapType: 'desert_oasis',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان محمد الفاتح', en: 'Sultan Mehmed the Conqueror' },
        text: {
          ar: 'جاؤونا بالرماح القديمة والأفيال، ونحن نلاقيهم بالبارود والمدافع! رماحنا تحمي الصفوف والإنكشارية تمزق وحوشهم بالرصاص!',
          en: 'They bring old lances and war elephants against our gunpowder! Plant Spearmen ahead while Janissaries tear their giants apart with lead!',
        },
      },
      {
        speaker: { ar: 'مصطفى الأمير', en: 'Prince Mustafa' },
        text: {
          ar: 'تطوير المدفعية الإمبراطورية والرماية النخبوية سيمنح نيراننا مدىً وفتكاً مضاعفاً!',
          en: 'Researching Imperial Bombard and Elite Archers will double our firepower on these ridges!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'مصطفى الأمير', en: 'Prince Mustafa' },
        text: {
          ar: 'أفيالهم تفرّ مذعورة من دويّ البارود! انطلقوا نحو خيام قيادتهم!',
          en: 'Their War Elephants panic before the thunder of gunpowder! Push on to their command tents!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'تأمن شرق الأناضول لسنوات، ورحل محمد الفاتح تاركاً إمبراطورية عظيمة. وبوصول السلطان سليم الأول "ياوز" إلى العرش، اندفع الفتح نحو الشرق بقوة لا تُقهر.',
      en: 'Eastern Anatolia is won! Years later, fierce Sultan Selim I "the Grim" ascends the throne and turns his gaze toward the vast empires of the East.',
    },
  },
  {
    id: 122,
    track: 'ottoman',
    chapterNumber: 22,
    title: { ar: 'الفصل 22: معركة جالديران — سليم الأول (1514)', en: 'Ch. 22: Battle of Chaldiran (1514)' },
    subtitle: { ar: 'السلطان سليم الأول وحسم الجبهة الشرقية بالمدافع', en: 'Selim I shatters the Persian host with chained artillery' },
    storyPrologue: {
      ar: 'بعد مسيرة شاقة عبر جبال أرمينيا، التقى السلطان سليم الأول مع الجيش الصفوي في سهل جالديران. ربط العثمانيون مدافعهم بالسلاسل خلف عربات المشاة وسحقوا هجمات الفرسان.',
      en: 'After a grueling march east, Sultan Selim I confronts the Persian army at Chaldiran. Anchor your line with Cannon Towers, Janissaries, and Catapults to shatter their charge.',
    },
    brief: {
      ar: 'ابنِ برجي مدفع، درّب 12 إنكشارياً ومنجنيقين، ثم دمّر قلعة ومركز مدينة العدو.',
      en: 'Build 2 Cannon Towers, train 12 Janissaries & 2 Catapults, and raze Enemy TC & Keep.',
    },
    civId: 'ottoman',
    enemyCivId: 'persian',
    difficulty: 'hard',
    seed: 15142,
    mapType: 'desert_oasis',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان سليم الأول (ياوز)', en: 'Sultan Selim I (the Grim)' },
        speakerTitle: { ar: 'سلطان العثمانيين', en: 'Sultan of the Ottomans' },
        text: {
          ar: 'من يخشى طول الطريق فليعد إلى إسلامبول! اليوم يُحسم الشرق في جالديران؛ اربطوا المدافع ونظّموا صفوف الإنكشارية المتراصة!',
          en: 'Whoever fears the march may go home! Today the East is decided at Chaldiran—set the Cannon Towers and lock Janissary ranks!',
        },
      },
      {
        speaker: { ar: 'سنان باشا الخادم', en: 'Hadim Sinan Pasha' },
        speakerTitle: { ar: 'قائد الميدان', en: 'Field Commander' },
        text: {
          ar: 'مولاي، متى انكسر هجومهم الأول أمام نيران المدافع والإنكشارية، فستنهار قلاعهم بلا مقاومة!',
          en: 'Sire, once their charge breaks upon our cannon line, their fortresses will collapse!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان سليم الأول (ياوز)', en: 'Sultan Selim I (the Grim)' },
        text: {
          ar: 'دويّ المدافع أسكت طبولهم! دكّوا مراكزهم ولا تبقوا حصناً قائماً!',
          en: 'Our cannons silence their war drums! Level their strongholds to the ground!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'دخل سليم الأول تبريز بعد جالديران وأمّن ظهر الدولة. ثم التفت جنوباً نحو بلاد الشام لفتح الطريق إلى الحرمين الشريفين في سهل مرج دابق!',
      en: 'Tabriz falls after Chaldiran! Securing his eastern flank, Selim I now marches south toward the Levant at Marj Dabiq.',
    },
  },
  {
    id: 123,
    track: 'ottoman',
    chapterNumber: 23,
    title: { ar: 'الفصل 23: مرج دابق — بوابة الشام (1516)', en: 'Ch. 23: Battle of Marj Dabiq (1516)' },
    subtitle: { ar: 'الزحف نحو حلب ودمشق وتوحيد طرق القوافل', en: 'Entering Syria & unifying the historic caravan roads' },
    storyPrologue: {
      ar: 'عند مرج دابق شمال حلب، التقت المدافع العثمانية بفرسان المماليك الشجعان. وبانتصار المدفعية والانضباط، فتحت حلب ودمشق أبوابهما ليعم الاستقرار والأمان طرق القوافل.',
      en: 'North of Aleppo at Marj Dabiq, Ottoman artillery clashes with gallant Mamluk cavalry. Secure sacred relics, build wealth, and open the road to Damascus.',
    },
    brief: {
      ar: 'اجمع 1200 ذهب، أودع أثرين مقدسين (أو أثراً وقلعة)، اهزم 24 مقاتلاً، وأسقط مركز مدينة العدو.',
      en: 'Hold 1200 Gold, house 2 Relics (or 1 Relic & Keep), defeat 24 enemies, and raze Enemy TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'umayyad',
    difficulty: 'normal',
    seed: 15163,
    mapType: 'desert_oasis',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان سليم الأول', en: 'Sultan Selim I' },
        text: {
          ar: 'فرسانهم أشجع الناس في المبارزة، لكن الحرب اليوم علم ومدفع ونظام. حافظوا على التشكيل المتماسك وافتحوا أبواب حلب ودمشق!',
          en: 'Their riders are masters of blade and horse, yet modern war belongs to cannon and discipline. Hold formation and open the road to Aleppo!',
        },
      },
      {
        speaker: { ar: 'يونس باشا', en: 'Yunus Pasha' },
        text: {
          ar: 'الطرق التجارية للشام مليئة بالخيرات والآثار؛ سنجمعها لتعزيز خزينة الجيش قبل عبور صحراء سيناء.',
          en: 'Syria’s caravan trails hold rich gold and sacred relics—secure them before the Sinai crossing!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان سليم الأول', en: 'Sultan Selim I' },
        text: {
          ar: 'لقد فتحت الشام ذراعيها! الآن أحكموا السيطرة على مركزهم لنواصل المسير نحو مصر!',
          en: 'The Levant opens before us! Shatter their final camp so we may march on Egypt!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'دانت بلاد الشام للسلطان سليم في أيام معدودة، ووصلت مفاتيح الحلب والشام والقدس. وبقي التحدي الأكبر: عبور صحراء سيناء والوقوف على أبواب القاهرة!',
      en: 'Aleppo, Damascus, and Jerusalem welcome Ottoman rule! Now awaits the greatest desert gamble: crossing Sinai to the gates of Cairo!',
    },
  },
  {
    id: 124,
    track: 'ottoman',
    chapterNumber: 24,
    title: { ar: 'الفصل 24: الريدانية — عبور الصحراء للقاهرة (1517)', en: 'Ch. 24: Battle of Ridaniya (1517)' },
    subtitle: { ar: 'الالتفاف على التحصينات ودخول مصر والحجاز', en: 'Outflanking desert forts to unite Egypt & the Hijaz' },
    storyPrologue: {
      ar: 'حصّن طومان باي خطوط الريدانية أمام القاهرة بمدافع ثابتة وخنادق. غير أن سليم الأول التفت بجيشه حول جبل المقطم ليباغت التحصينات من الخلف بآلات الحصار والإنكشارية.',
      en: 'Tuman Bay fortifies Ridaniya before Cairo with entrenched batteries. Outflank their lines with siege engines and Janissaries to bring Egypt and the Hijaz under Ottoman protection.',
    },
    brief: {
      ar: 'درّب 3 آلات حصار (منجنيق أو كبش) و10 إنكشارية، اهزم 28 مدافعاً، وأسقط مركز مدينة العدو.',
      en: 'Train 3 Siege Engines (Catapults/Rams) & 10 Janissaries, defeat 28 foes, and destroy Enemy TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'abbasid',
    difficulty: 'hard',
    seed: 15174,
    mapType: 'desert_oasis',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان سليم الأول', en: 'Sultan Selim I' },
        text: {
          ar: 'عبرنا صحراء سيناء في ثمانية أيام فقط رغم العطش! لا تهاجموا متاريسهم من الأمام؛ التفّوا حول التل ودكّوها بالمجانيق!',
          en: 'We crossed the Sinai desert in eight days! Do not charge their front trenches blindly—flank the ridge with Siege Engines and Janissaries!',
        },
      },
      {
        speaker: { ar: 'سنان باشا الصدر الأعظم', en: 'Grand Vizier Sinan Pasha' },
        text: {
          ar: 'طلائع الفرسان تغطي جناح آلات الحصار. سنسقط دفاعات الريدانية وندخل القاهرة منتصرين!',
          en: 'Our cavalry guards the siege train’s flank. We shall break Ridaniya and enter Cairo victorious!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان سليم الأول', en: 'Sultan Selim I' },
        text: {
          ar: 'انكسر خط الريدانية من الخلف! تقدموا نحو القاهرة وارفعوا راية الخلافة!',
          en: 'The Ridaniya line is flanked! Advance into Cairo and raise the Imperial standard!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'بضم مصر وتسلم مفاتيح مكة والمدينة المنورة، نال السلطان لقب خادم الحرمين الشريفين! وبعد رحيل سليم، تسلم ابنه سليمان القانوني إمبراطورية عملاقة تتهيأ لعصرها الذهبي.',
      en: 'Egypt and the Two Holy Cities join the Empire! Upon Selim’s passing, his son Suleiman the Magnificent inherits a superpower ready for its Golden Age.',
    },
  },
  {
    id: 125,
    track: 'ottoman',
    chapterNumber: 25,
    title: { ar: 'الفصل 25: سليمان القانوني وفتح بلغراد (1521)', en: 'Ch. 25: Suleiman Takes Belgrade (1521)' },
    subtitle: { ar: 'اقتحام البوابة الحديدية التي استعصت على الفاتح', en: 'Storming the Danube fortress that defied even Mehmed II' },
    storyPrologue: {
      ar: 'في مستهل عهده، حقق السلطان سليمان القانوني ما عجز عنه أسلافه: عبور نهري الدانوب والسافا واقتحام قلعة بلغراد الأسطورية بأبراج الحصار والكباش.',
      en: 'At the dawn of his reign, Suleiman the Magnificent targets the unconquered bastion of Belgrade. Cross twin rivers with Siege Towers and Rams to open the road to Central Europe.',
    },
    brief: {
      ar: 'سيطر على معبري النهر، اصنع برجي حصار وكبشي اقتحام، وأسقط قلعة ومركز مدينة العدو.',
      en: 'Control 2 River Crossings, train 2 Siege Towers & 2 Battering Rams, and destroy Enemy Keep & TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'teutonic',
    difficulty: 'normal',
    seed: 15215,
    mapType: 'twin_rivers',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان سليمان القانوني', en: 'Sultan Suleiman the Magnificent' },
        speakerTitle: { ar: 'سلطان العصر الذهبي', en: 'Lawgiver & Emperor' },
        text: {
          ar: 'استعصت بلغراد على جدي الفاتح، واليوم نفتح باب أوروبا الأوسط! ابنوا أبراج الحصار لتسلّق أسوارهم، واعبروا النهرين بثبات!',
          en: 'Belgrade defied even my great-grandfather the Conqueror. Today we unlock Central Europe—bring Siege Towers and Rams across both rivers!',
        },
      },
      {
        speaker: { ar: 'بيري محمد باشا', en: 'Piri Mehmed Pasha' },
        speakerTitle: { ar: 'الصدر الأعظم', en: 'Grand Vizier' },
        text: {
          ar: 'اركبوا الإنكشارية داخل أبراج الحصار لتقترب من الأسوار بأمان وتُمطر حاميتهم بالنار!',
          en: 'Board Janissaries inside Siege Towers to deliver them straight up to their battlements!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان سليمان القانوني', en: 'Sultan Suleiman the Magnificent' },
        text: {
          ar: 'أبراجنا التقت بأسوارهم والكباش تفتح البوابة الحديدية! ادخلوا قلعة بلغراد!',
          en: 'Our Siege Towers meet their ramparts and Rams crack the iron gate! Storm Belgrade Keep!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'سقطت بلغراد، مفتاح الدانوب! ولم يكد سليمان يفرغ من احتفالات النصر حتى وجّه أسطوله وجيوشه إلى قلعة بحرية أشد حصانة في المتوسط: جزيرة رودس.',
      en: 'Belgrade—key to the Danube—is Ottoman! Next, Suleiman sails to crush the Mediterranean pirate fortress guarding the sea lanes: Rhodes.',
    },
  },
  {
    id: 126,
    track: 'ottoman',
    chapterNumber: 26,
    title: { ar: 'الفصل 26: حصار جزيرة رودس المنيعة (1522)', en: 'Ch. 26: Siege of Fortress Rhodes (1522)' },
    subtitle: { ar: 'أصعب حصار هندسي ضد الأسوار المتعددة الطبقات', en: 'Engineering mastery cracks multi-layered island bastions' },
    storyPrologue: {
      ar: 'كانت رودس شوكة في طريق الأساطيل التجارية والحجاج، محمية بثلاثة صفوف من الأسوار. خاض مهندسو الحصار والمدفعية حرب ألغام وقصف متواصل حتى استسلمت القلعة.',
      en: 'Rhodes choked sea trade between Istanbul and Alexandria behind triple stone walls. Master Siege Engineers and Imperial Bombards to dismantle every bastion one by one.',
    },
    brief: {
      ar: 'ابحث مهندسي الحصار والمدفعية الإمبراطورية، دمّر 10 مبانٍ دفاعية وعسكرية، وأسقط قلعة العدو.',
      en: 'Research Siege Engineers & Imperial Bombard, destroy 10 enemy structures, and raze Enemy Keep/TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'crusader',
    difficulty: 'hard',
    seed: 15226,
    mapType: 'siege_arena',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان سليمان القانوني', en: 'Sultan Suleiman the Magnificent' },
        text: {
          ar: 'أقف بنفسي هنا حتى تسقط أسوار رودس ولو بقينا الشتاء كله! استنزفوا قلاعهم بالمدفعية الإمبراطورية ومهندسي الحصار!',
          en: 'I shall remain on these shores until Rhodes falls, even through winter! Research Siege Engineers and Imperial Bombard and grind every bastion to rubble!',
        },
      },
      {
        speaker: { ar: 'مصطفى باشا', en: 'Mustafa Pasha' },
        text: {
          ar: 'الإنكشاريون يحفرون الخنادق والمدافع تدك الأبراج. كل حصن يسقط يفتح الطريق نحو القلب!',
          en: 'Our sappers dig forward trenches while cannon fire pounds their towers. Every wall breached opens the core!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان سليمان القانوني', en: 'Sultan Suleiman the Magnificent' },
        text: {
          ar: 'تهدّمت الخطوط الخارجية لفرسان رودس! صوبوا كل القوة نحو قلعتهم الرئيسية!',
          en: 'Their outer bastions lie in ruins! Direct all firepower onto their Grand Citadel!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'سقطت رودس بعد حصار بطولي وتأمن شرق المتوسط. والآن يزحف سليمان شمالاً عبر بلغراد المفتوحة لملاقاة مملكة المجر في سهل موهاج!',
      en: 'Rhodes surrenders and the eastern sea routes clear! Now Suleiman marches north from Belgrade to decide Hungary’s fate on the field of Mohacs.',
    },
  },
  {
    id: 127,
    track: 'ottoman',
    chapterNumber: 27,
    title: { ar: 'الفصل 27: معركة موهاج الخاطفة (1526)', en: 'Ch. 27: Battle of Mohacs (1526)' },
    subtitle: { ar: 'أقصر معركة حاسمة فتحت أبواب المجر وبودا', en: 'Shattering a European kingdom in two decisive hours' },
    storyPrologue: {
      ar: 'في سهل موهاج الممطر، اندفع فرسان المجر المدرعون نحو فخ مدبر بإحكام: تراجعت خيالة الروميلي لتنكشف أمام صفوف مدافع سليمان و12 كتيبة إنكشارية.',
      en: 'On the rain-soaked plain of Mohacs, heavy knights charge into a masterfully layered ambush of retreating cavalry, Generals, and massed Janissary fire.',
    },
    brief: {
      ar: 'جنّد قائدين، درّب 12 إنكشارياً و8 فرسان ثقال، اهزم 32 مقاتلاً، وأسقط مركز مدينة العدو.',
      en: 'Recruit 2 Generals, train 12 Janissaries & 8 Heavy Cavalry, defeat 32 enemies, and raze Enemy TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'french',
    difficulty: 'hard',
    seed: 15267,
    mapType: 'river_crossing',
    aiPersonality: 'rusher',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان سليمان القانوني', en: 'Sultan Suleiman the Magnificent' },
        text: {
          ar: 'إذا هاجمت خيالتهم الثقيلة طلائعنا، فلْتتراجع بانتظام حتى تصبح وجهاً لوجه أمام مدافعنا والإنكشارية، ثم ينقض الفرسان على الجناحين!',
          en: 'When their heavy knights charge our vanguard, draw them straight into our Janissary gunfire—then let our Generals and Heavy Cavalry crush their flanks!',
        },
      },
      {
        speaker: { ar: 'إبراهيم باشا الفرنجي', en: 'Pargali Ibrahim Pasha' },
        speakerTitle: { ar: 'الصدر الأعظم', en: 'Grand Vizier' },
        text: {
          ar: 'الجيش على أتم جاهزية يا مولاي. ساعات قليلة وسندخل عاصمة المجر بودا!',
          en: 'The army stands poised, Sire. Within hours the road to Buda will stand wide open!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'إبراهيم باشا الفرنجي', en: 'Pargali Ibrahim Pasha' },
        text: {
          ar: 'انطبق الفخ على فرسانهم الثقيلة بالكامل! اندفعوا لإسقاط معسكرهم!',
          en: 'The trap has snapped shut on their knights! Surge forward and overrun their camp!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'حُسمت موهاج في ساعتين ودخل العثمانيون بودا! وبذلك وقف سليمان القانوني عند بوابة الإمبراطورية الرومانية المقدسة: أسوار فيينا!',
      en: 'Mohacs is won in two lightning hours and Buda opens its gates! Nothing now stands between Suleiman and the walls of Vienna!',
    },
  },
  {
    id: 128,
    track: 'ottoman',
    chapterNumber: 28,
    title: { ar: 'الفصل 28: أسوار فيينا — اختبار قلب أوروبا (1529)', en: 'Ch. 28: Walls of Vienna (1529)' },
    subtitle: { ar: 'حصار أقصى حدود الشمال في أمطار الخريف القاسية', en: 'Testing the heart of Europe beneath autumn storm clouds' },
    storyPrologue: {
      ar: 'بعد مسيرة مئات الأميال وسط الأمطار الغزيرة، نصب سليمان معسكراته أمام فيينا. أقِم قلعة أمامية وأبراج مدافع، وحشد 4 آلات حصار لكسر أقوى خطوط الدفاع النمساوية.',
      en: 'After marching hundreds of miles through autumn storms, Suleiman faces Vienna’s walls. Establish a forward Keep, Cannon Towers, and 4 Siege Engines to crack their bulwarks.',
    },
    brief: {
      ar: 'ابنِ قلعة كبرى و3 أبراج مدفع، درّب 4 آلات حصار، دمّر 8 مبانٍ معادية وأسقط قلعة/مركز العدو.',
      en: 'Build a Keep & 3 Cannon Towers, train 4 Siege Units, destroy 8 enemy buildings & Enemy Keep/TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'teutonic',
    difficulty: 'hard',
    seed: 15298,
    mapType: 'siege_arena',
    aiPersonality: 'defender',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان سليمان القانوني', en: 'Sultan Suleiman the Magnificent' },
        text: {
          ar: 'وصلنا قلب أوروبا رغم الطين والأمطار! أقيموا قلعة إمداد وأبراج المدافع أمام الأسوار، ولا تجعلوا العدو يلتقط أنفاسه!',
          en: 'Through mud and storms we stand before Vienna! Erect a forward Keep and Cannon Towers, and keep Siege Engines hammering their walls!',
        },
      },
      {
        speaker: { ar: 'يحيى باشا زاده بالي بك', en: 'Bali Bey' },
        text: {
          ar: 'حاميتهم تقاتل بشراسة خلف الأسوار. غطّوا كباش الحصار والمجانيق بصفوف الإنكشارية.',
          en: 'Their garrison fights fiercely behind thick bastions. Guard our Rams and Catapults with steady Janissary cover.',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'يحيى باشا زاده بالي بك', en: 'Bali Bey' },
        text: {
          ar: 'الأبراج الأمامية تتحطم! واصلوا القصف حتى تنهار قلاعهم الداخلية!',
          en: 'Their outer towers are falling! Keep firing until their inner Keep breaks!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'ارتجفت أوروبا من بأس الجيش العثماني عند أسوار فيينا. وفي ذات الحقبة اشتعل الصراع على سيادة البحر المتوسط؛ فبرز أعظم قادة البحار: خير الدين بربروس!',
      en: 'All Europe trembles at the Ottoman surge to Vienna. Meanwhile, mastery of the Mediterranean demands the rise of a legendary admiral: Hayreddin Barbarossa!',
    },
  },
  {
    id: 129,
    track: 'ottoman',
    chapterNumber: 29,
    title: { ar: 'الفصل 29: معركة بروزة — سيادة المتوسط (1538)', en: 'Ch. 29: Battle of Preveza (1538)' },
    subtitle: { ar: 'خير الدين بربروس وتأمين الموانئ وطرق التجارة', en: 'Barbarossa secures Mediterranean & coastal supremacy' },
    storyPrologue: {
      ar: 'اجتمعت أساطيل العصبة المقدسة لكسر النفوذ البحري العثماني عند خليج بروزة. بعبقرية القائد البحري خير الدين بربروس، استولِ على الموانئ والمواقع المحايدة وحقق السيادة التجارية والعسكرية.',
      en: 'The Holy League gathers a vast armada at Preveza to break Ottoman sea power. Command coastal crossings under Hayreddin Barbarossa, seize strategic sites, and crush their bases.',
    },
    brief: {
      ar: 'سيطر على موقعين محايدين، اجمع 1500 ذهب من التجارة والمناجم، اهزم 30 عدواً، وأسقط مركز العدو.',
      en: 'Own 2 Neutral Sites, hold 1500 Gold, defeat 30 foes, and raze the Enemy TC.',
    },
    civId: 'ottoman',
    enemyCivId: 'crusader',
    difficulty: 'hard',
    seed: 15389,
    mapType: 'twin_rivers',
    aiPersonality: 'balanced',
    openingDialogue: [
      {
        speaker: { ar: 'خير الدين بربروس', en: 'Hayreddin Barbarossa' },
        speakerTitle: { ar: 'قبودان باشا الأسطول', en: 'Grand Admiral of the Fleet' },
        text: {
          ar: 'من يملك الموانئ والمعابر يملك البحر المتوسط! استولوا على معسكرات المرتزقة والمناجم في الأجنحة واكسروا حلف أندريا دوريا!',
          en: 'He who controls the crossings rules the sea! Seize the Mercenary Camps and Mines along both flanks and shatter the League’s offensive!',
        },
      },
      {
        speaker: { ar: 'طرغود رئيس', en: 'Turgut Reis' },
        speakerTitle: { ar: 'قائد الميسرة', en: 'Admiral of the Left Wing' },
        text: {
          ar: 'حواجزهم تتهاوى مع تدفق الذهب لقواتنا! تحرّكوا لتدمير مركز قيادتهم الساحلي!',
          en: 'Their blockade crumbles as gold feeds our fleets! Drive into their coastal command post!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'خير الدين بربروس', en: 'Hayreddin Barbarossa' },
        text: {
          ar: 'الرياح العثمانية تدفعنا للنصر! اسحقوا ما تبقى من حصونهم الساحلية!',
          en: 'The wind fills Ottoman sails! Crush their remaining coastal strongholds!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'أصبح البحر المتوسط بحيرة عثمانية لأجيال! وبلغت الدولة ذروة مجدها في القارات الثلاث، لتنطلق الخاتمة الكبرى: إرث السليمانية والإمبراطورية الخالدة.',
      en: 'For generations the Mediterranean becomes an Ottoman lake! Now the Empire reaches its supreme apex across three continents in the Grand Finale.',
    },
  },
  {
    id: 130,
    track: 'ottoman',
    chapterNumber: 30,
    title: { ar: 'الفصل 30: إمبراطورية القارات الثلاث — الخاتمة العظمى (1566)', en: 'Ch. 30: Empire of Three Continents (1566)' },
    subtitle: { ar: 'ذروة المجد العثماني وبناء العجيبة أو إسقاط آخر المعاقل', en: 'Golden Age zenith: build the Imperial Wonder or conquer all' },
    storyPrologue: {
      ar: 'من إمارة صغيرة في سوغوت إلى إمبراطورية تمتد من بوابة فيينا إلى بغداد والقاهرة والجزائر. في الفصل الختامي، أظهر كامل قوة العصر الذهبي: بالمدفعية الإمبراطورية والقادة، وبناء الصرح الخالد أو إسقاط آخر القلاع.',
      en: 'From a small frontier town in Sogut to an empire spanning three continents. In this grand finale, unleash Imperial Bombards and Generals to build an eternal Wonder or conquer the final Citadel!',
    },
    brief: {
      ar: 'ارتقِ للعصر الإمبراطوري، طوّر المدفعية الإمبراطورية، جنّد قائدين، اهزم 35 عدواً، ثم ابنِ العجيبة أو أسقط حصن العدو.',
      en: 'Reach Imperial Age, research Imperial Bombard, recruit 2 Generals, defeat 35 foes, and build a Wonder or raze Enemy Citadel.',
    },
    civId: 'ottoman',
    enemyCivId: 'teutonic',
    difficulty: 'hard',
    seed: 15660,
    mapType: 'river_crossing',
    aiPersonality: 'siege_master',
    openingDialogue: [
      {
        speaker: { ar: 'السلطان سليمان القانوني', en: 'Sultan Suleiman the Magnificent' },
        text: {
          ar: 'تذكّروا سوغوت يوم بدأ جدنا عثمان ببضع خيام. اليوم تقف إمبراطوريتنا على ثلاث قارات! ارفعوا صرح العجيبة الخالدة أو أسقطوا آخر قلاع الخصوم!',
          en: 'Remember Sogut when our ancestor Osman held but a handful of tents. Today our Empire spans three continents—raise an eternal Wonder or bring down their last Citadel!',
        },
      },
      {
        speaker: { ar: 'سوكولو محمد باشا', en: 'Sokollu Mehmed Pasha' },
        speakerTitle: { ar: 'الصدر الأعظم', en: 'Grand Vizier' },
        text: {
          ar: 'المعماري سنان جاهز لتشييد الصرح الأعظم، والإنكشارية والمدافع ينتظرون أمرك على الجبهة!',
          en: 'Architect Sinan stands ready to raise the Great Wonder, while Janissaries and Bombards await your final order!',
        },
      },
    ],
    midDialogue: [
      {
        speaker: { ar: 'السلطان سليمان القانوني', en: 'Sultan Suleiman the Magnificent' },
        text: {
          ar: 'قادة الحرب والمدافع الإمبراطورية يزلزلون السهل! خطوة أخيرة وتُختم الملحمة العثمانية بالمجد الخالد!',
          en: 'Our Generals and Imperial Bombards shake the plains! One final stroke completes the Ottoman Saga!',
        },
      },
    ],
    victoryDialogue: {
      ar: 'مبارك أيها السلطان! اكتملت فصول الملحمة العثمانية الثلاثون: من سوغوت إلى القسطنطينية والقاهرة وبغداد وبلغراد، خُطّ التاريخ بالعدل والقوة والبناء!',
      en: 'Hail, Glorious Sultan! All 30 chapters of the Ottoman Empire Saga stand complete—from humble Sogut to Constantinople, Cairo, and Belgrade, history is forged!',
    },
  },
];

export const OTTOMAN_MISSION_SETUPS: Record<number, OttomanMissionSetup> = {
  101: {
    extraSheep: 2,
    objectives: [
      { id: 'o101_sheep', kind: 'sheep', target: 4, label: { ar: 'امتلك 4 أغنام', en: 'Herd 4 Sheep' } },
      {
        id: 'o101_bld',
        kind: 'has_buildings',
        buildingTypes: ['lumber_mill', 'house'],
        label: { ar: 'ابنِ منشرة خشب ومنزلاً', en: 'Build Lumber Mill & House' },
      },
      { id: 'o101_age2', kind: 'age', target: 2, label: { ar: 'تقدّم للعصر الإقطاعي', en: 'Reach Feudal Age' } },
      {
        id: 'o101_army',
        kind: 'army_or_kills',
        armyTarget: 5,
        killsTarget: 6,
        label: { ar: 'درّب 5 مقاتلين أو اهزم 6 غزاة', en: 'Have 5 Soldiers or 6 Kills' },
      },
    ],
  },
  102: {
    bonusRes: { food: 120, wood: 140, gold: 80 },
    startAge: 2,
    extraPlayerUnits: ['light_cavalry', 'spearman'],
    objectives: [
      {
        id: 'o102_wt',
        kind: 'has_buildings',
        buildingTypes: ['watchtower'],
        label: { ar: 'ابنِ برج مراقبة (Watchtower)', en: 'Build a Watchtower' },
      },
      {
        id: 'o102_lc',
        kind: 'units',
        unitTypes: ['light_cavalry'],
        target: 5,
        label: { ar: 'درّب 5 فرسان خفاف', en: 'Train 5 Light Cavalry' },
      },
      {
        id: 'o102_sp',
        kind: 'units',
        unitTypes: ['spearman'],
        target: 5,
        label: { ar: 'درّب 5 رماح', en: 'Train 5 Spearmen' },
      },
      { id: 'o102_kills', kind: 'kills', target: 14, label: { ar: 'اهزم 14 مقاتلاً بيزنطياً', en: 'Defeat 14 Enemies' } },
    ],
  },
  103: {
    bonusRes: { food: 100, wood: 160, gold: 120 },
    startAge: 2,
    enemyForwardBuildings: ['watchtower'],
    objectives: [
      {
        id: 'o103_mkt',
        kind: 'has_buildings',
        buildingTypes: ['market'],
        label: { ar: 'ابنِ السوق (Market)', en: 'Build a Market' },
      },
      {
        id: 'o103_farms',
        kind: 'buildings_owned',
        buildingTypes: ['farm'],
        target: 4,
        label: { ar: 'امتلك 4 مزارع عامرة', en: 'Own 4 Built Farms' },
      },
      { id: 'o103_gold', kind: 'resource', resource: 'gold', target: 650, label: { ar: 'اجمع 650 ذهباً بالخزينة', en: 'Hold 650 Gold' } },
      { id: 'o103_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط مركز مدينة بورصة', en: 'Destroy Enemy TC' } },
    ],
  },
  104: {
    bonusRes: { food: 120, wood: 150, stone: 140, gold: 120 },
    startAge: 2,
    enemyForwardBuildings: ['watchtower', 'barracks'],
    objectives: [
      {
        id: 'o104_defs',
        kind: 'buildings_owned',
        buildingTypes: ['wall', 'watchtower', 'guard_tower', 'archer_tower', 'keep'],
        target: 8,
        label: { ar: 'امتلك 8 أسوار أو أبراج', en: 'Own 8 Walls or Towers' },
      },
      { id: 'o104_tech', kind: 'tech_count', target: 3, label: { ar: 'أتمّ 3 أبحاث علمية', en: 'Research 3 Technologies' } },
      { id: 'o104_age3', kind: 'age', target: 3, label: { ar: 'تقدّم لعصر القلاع', en: 'Reach Castle Age' } },
      { id: 'o104_kills', kind: 'kills', target: 16, label: { ar: 'اهزم 16 مقاتلاً معادياً', en: 'Defeat 16 Enemies' } },
    ],
  },
  105: {
    bonusRes: { food: 140, wood: 140, gold: 120 },
    startAge: 2,
    extraPlayerUnits: ['heavy_infantry', 'heavy_infantry'],
    enemyForwardBuildings: ['watchtower'],
    objectives: [
      {
        id: 'o105_cp',
        kind: 'control_points_owned',
        target: 2,
        label: { ar: 'سيطر على معبرين بالخريطة', en: 'Control 2 Banner Crossings' },
      },
      {
        id: 'o105_hi',
        kind: 'units',
        unitTypes: ['heavy_infantry'],
        target: 6,
        label: { ar: 'درّب 6 مشاة ثقال', en: 'Train 6 Heavy Infantry' },
      },
      {
        id: 'o105_destroy',
        kind: 'enemy_buildings_destroyed',
        target: 4,
        label: { ar: 'دمّر 4 مبانٍ بيزنطية', en: 'Destroy 4 Enemy Buildings' },
      },
    ],
  },
  106: {
    bonusRes: { food: 180, wood: 220, stone: 120, gold: 200 },
    startAge: 3,
    enemyStartAge: 3,
    enemyForwardBuildings: ['guard_tower', 'wall'],
    objectives: [
      { id: 'o106_gen', kind: 'generals', target: 1, label: { ar: 'جنّد قائداً عسكرياً', en: 'Recruit a General' } },
      {
        id: 'o106_sw',
        kind: 'has_buildings',
        buildingTypes: ['siege_workshop'],
        label: { ar: 'ابنِ ورشة حصار', en: 'Build a Siege Workshop' },
      },
      {
        id: 'o106_cat',
        kind: 'units',
        unitTypes: ['catapult'],
        target: 2,
        label: { ar: 'درّب منجنيقين (2)', en: 'Train 2 Catapults' },
      },
      { id: 'o106_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط مركز مدينة أدرنة', en: 'Destroy Enemy TC' } },
    ],
  },
  107: {
    bonusRes: { food: 160, wood: 140, stone: 100, gold: 160 },
    startAge: 2,
    extraPlayerUnits: ['spearman', 'spearman', 'archer'],
    enemyExtraUnits: ['heavy_cavalry', 'light_infantry', 'light_infantry'],
    objectives: [
      { id: 'o107_surv', kind: 'survive_time', target: 140, label: { ar: 'اصمد لمدة 140 ثانية', en: 'Survive 140 Seconds' } },
      {
        id: 'o107_tech',
        kind: 'has_tech',
        techs: ['forging', 'scale_armor'],
        label: { ar: 'ابحث الحدادة والدروع الحرشفية', en: 'Research Forging & Scale Armor' },
      },
      { id: 'o107_kills', kind: 'kills', target: 20, label: { ar: 'اهزم 20 مقاتلاً معادياً', en: 'Defeat 20 Enemies' } },
    ],
  },
  108: {
    bonusRes: { food: 180, wood: 180, gold: 220 },
    startAge: 3,
    enemyStartAge: 3,
    enemyForwardBuildings: ['guard_tower'],
    objectives: [
      {
        id: 'o108_bld',
        kind: 'has_buildings',
        buildingTypes: ['archery_range', 'blacksmith'],
        label: { ar: 'ابنِ ميدان الرماية والحداد', en: 'Build Archery Range & Blacksmith' },
      },
      {
        id: 'o108_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 8,
        label: { ar: 'درّب 8 من الإنكشارية', en: 'Train 8 Janissaries' },
      },
      { id: 'o108_kills', kind: 'kills', target: 18, label: { ar: 'اهزم 18 مقاتلاً معادياً', en: 'Defeat 18 Enemies' } },
    ],
  },
  109: {
    bonusRes: { food: 220, wood: 200, stone: 140, gold: 240 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['janissary', 'janissary'],
    enemyForwardBuildings: ['keep'],
    objectives: [
      { id: 'o109_gen', kind: 'generals', target: 1, label: { ar: 'جنّد قائداً عسكرياً', en: 'Recruit a General' } },
      {
        id: 'o109_hc',
        kind: 'units',
        unitTypes: ['heavy_cavalry'],
        target: 6,
        label: { ar: 'درّب 6 فرسان ثقال', en: 'Train 6 Heavy Cavalry' },
      },
      {
        id: 'o109_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 6,
        label: { ar: 'درّب 6 من الإنكشارية', en: 'Train 6 Janissaries' },
      },
      { id: 'o109_tc', kind: 'enemy_tc_destroyed', label: { ar: 'دمّر قلعة ومركز العدو', en: 'Destroy Enemy Keep / TC' } },
    ],
  },
  110: {
    bonusRes: { food: 180, wood: 160, gold: 180 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['light_cavalry', 'light_cavalry'],
    objectives: [
      {
        id: 'o110_site',
        kind: 'neutral_sites_owned',
        target: 1,
        label: { ar: 'سيطر على موقع محايد (منجم أو معسكر)', en: 'Capture 1 Neutral Site' },
      },
      {
        id: 'o110_lc',
        kind: 'units',
        unitTypes: ['light_cavalry'],
        target: 8,
        label: { ar: 'درّب 8 فرسان خفاف', en: 'Train 8 Light Cavalry' },
      },
      {
        id: 'o110_destroy',
        kind: 'enemy_buildings_destroyed',
        target: 6,
        label: { ar: 'دمّر 6 مبانٍ معادية', en: 'Destroy 6 Enemy Buildings' },
      },
    ],
  },
  111: {
    bonusRes: { food: 220, wood: 220, stone: 220, gold: 240 },
    startAge: 3,
    enemyStartAge: 3,
    enemyForwardBuildings: ['guard_tower', 'stable'],
    objectives: [
      {
        id: 'o111_keep',
        kind: 'has_buildings',
        buildingTypes: ['keep'],
        label: { ar: 'ابنِ قلعة كبرى (Keep)', en: 'Build a Keep' },
      },
      {
        id: 'o111_sp',
        kind: 'units',
        unitTypes: ['spearman'],
        target: 6,
        label: { ar: 'درّب 6 من حاملي الرماح', en: 'Train 6 Spearmen' },
      },
      {
        id: 'o111_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 8,
        label: { ar: 'درّب 8 من الإنكشارية', en: 'Train 8 Janissaries' },
      },
      { id: 'o111_kills', kind: 'kills', target: 24, label: { ar: 'اهزم 24 مقاتلاً صليبياً', en: 'Defeat 24 Enemies' } },
    ],
  },
  112: {
    bonusRes: { food: 220, wood: 220, stone: 240, gold: 260 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['janissary', 'janissary', 'spearman', 'spearman'],
    enemyExtraUnits: ['mangudai', 'mangudai', 'light_cavalry', 'light_cavalry'],
    objectives: [
      { id: 'o112_surv', kind: 'survive_time', target: 170, label: { ar: 'اصمد 170 ثانية', en: 'Survive 170 Seconds' } },
      {
        id: 'o112_towers',
        kind: 'buildings_owned',
        buildingTypes: ['watchtower', 'guard_tower', 'archer_tower', 'cannon_tower'],
        target: 3,
        label: { ar: 'امتلك 3 أبراج دفاعية', en: 'Own 3 Defensive Towers' },
      },
      {
        id: 'o112_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 6,
        label: { ar: 'درّب 6 من الإنكشارية', en: 'Train 6 Janissaries' },
      },
      { id: 'o112_kills', kind: 'kills', target: 24, label: { ar: 'اهزم 24 من فرسان السهوب', en: 'Defeat 24 Steppe Foes' } },
    ],
  },
  113: {
    bonusRes: { food: 180, wood: 180, gold: 180 },
    startAge: 2,
    extraPlayerUnits: ['monk'],
    objectives: [
      {
        id: 'o113_relic',
        kind: 'relics_housed',
        target: 1,
        label: { ar: 'أودع أثراً مقدساً في مركز العلاج', en: 'House 1 Relic in Healing Center' },
      },
      { id: 'o113_gold', kind: 'resource', resource: 'gold', target: 800, label: { ar: 'اجمع 800 ذهب', en: 'Hold 800 Gold' } },
      { id: 'o113_food', kind: 'resource', resource: 'food', target: 700, label: { ar: 'اجمع 700 طعام', en: 'Hold 700 Food' } },
      { id: 'o113_kills', kind: 'kills', target: 16, label: { ar: 'اهزم 16 متمرداً', en: 'Defeat 16 Enemies' } },
    ],
  },
  114: {
    bonusRes: { food: 220, wood: 240, stone: 280, gold: 240 },
    startAge: 3,
    enemyStartAge: 3,
    enemyForwardBuildings: ['guard_tower', 'barracks'],
    objectives: [
      {
        id: 'o114_walls',
        kind: 'buildings_owned',
        buildingTypes: ['wall'],
        target: 12,
        label: { ar: 'امتلك 12 قطعة سور', en: 'Own 12 Wall Segments' },
      },
      {
        id: 'o114_towers',
        kind: 'buildings_owned',
        buildingTypes: ['keep', 'guard_tower'],
        target: 2,
        label: { ar: 'ابنِ قلعتين أو برجي حراسة', en: 'Own 2 Keeps / Guard Towers' },
      },
      {
        id: 'o114_tech',
        kind: 'has_tech',
        techs: ['fortified_walls'],
        label: { ar: 'طوّر الأسوار المحصنة', en: 'Research Fortified Walls' },
      },
      { id: 'o114_kills', kind: 'kills', target: 20, label: { ar: 'اهزم 20 فارساً مدرعاً', en: 'Defeat 20 Enemies' } },
    ],
  },
  115: {
    bonusRes: { food: 260, wood: 240, stone: 220, gold: 320 },
    startAge: 3,
    enemyStartAge: 3,
    enemyForwardBuildings: ['keep', 'guard_tower'],
    objectives: [
      { id: 'o115_age4', kind: 'age', target: 4, label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' } },
      { id: 'o115_gen', kind: 'generals', target: 2, label: { ar: 'جنّد قائدين عسكريين', en: 'Recruit 2 Generals' } },
      { id: 'o115_kills', kind: 'kills', target: 26, label: { ar: 'اهزم 26 مقاتلاً', en: 'Defeat 26 Enemies' } },
      { id: 'o115_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط قلعة أو مركز العدو', en: 'Destroy Enemy Keep / TC' } },
    ],
  },
  116: {
    bonusRes: { food: 240, wood: 240, stone: 160, gold: 280 },
    startAge: 3,
    enemyStartAge: 3,
    enemyForwardBuildings: ['guard_tower', 'guard_tower', 'barracks'],
    objectives: [
      {
        id: 'o116_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 10,
        label: { ar: 'درّب 10 من الإنكشارية', en: 'Train 10 Janissaries' },
      },
      {
        id: 'o116_cat',
        kind: 'units',
        unitTypes: ['catapult'],
        target: 2,
        label: { ar: 'درّب منجنيقين (2)', en: 'Train 2 Catapults' },
      },
      {
        id: 'o116_sites',
        kind: 'neutral_sites_owned',
        target: 2,
        label: { ar: 'سيطر على موقعين محايدين', en: 'Capture 2 Neutral Sites' },
      },
      {
        id: 'o116_destroy',
        kind: 'enemy_buildings_destroyed',
        target: 7,
        label: { ar: 'دمّر 7 مبانٍ معادية', en: 'Destroy 7 Enemy Buildings' },
      },
    ],
  },
  117: {
    bonusRes: { food: 260, wood: 260, stone: 320, gold: 340 },
    startAge: 4,
    enemyStartAge: 3,
    enemyForwardBuildings: ['keep', 'wall', 'guard_tower'],
    objectives: [
      {
        id: 'o117_blds',
        kind: 'has_buildings',
        buildingTypes: ['university', 'siege_workshop'],
        label: { ar: 'ابنِ الجامعة وورشة الحصار', en: 'Build University & Siege Workshop' },
      },
      {
        id: 'o117_ct',
        kind: 'buildings_owned',
        buildingTypes: ['cannon_tower'],
        target: 2,
        label: { ar: 'ابنِ برجي مدفع (2)', en: 'Own 2 Cannon Towers' },
      },
      {
        id: 'o117_tech',
        kind: 'has_tech',
        techs: ['ballistics', 'siege_engineers'],
        label: { ar: 'ابحث المقذوفات ومهندسي الحصار', en: 'Research Ballistics & Siege Engineers' },
      },
      {
        id: 'o117_units',
        kind: 'units',
        unitTypes: ['battering_ram'],
        target: 2,
        label: { ar: 'درّب كبشي حصار (2)', en: 'Train 2 Battering Rams' },
      },
    ],
  },
  118: {
    bonusRes: { food: 280, wood: 280, stone: 240, gold: 360 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['janissary', 'janissary', 'janissary'],
    enemyForwardBuildings: ['keep', 'guard_tower', 'guard_tower'],
    objectives: [
      { id: 'o118_age4', kind: 'age', target: 4, label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' } },
      {
        id: 'o118_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 10,
        label: { ar: 'درّب 10 من الإنكشارية', en: 'Train 10 Janissaries' },
      },
      {
        id: 'o118_siege',
        kind: 'units',
        unitTypes: ['catapult', 'siege_tower'],
        target: 3,
        label: { ar: 'درّب 3 آلات حصار (منجنيق/برج)', en: 'Train 3 Catapults / Siege Towers' },
      },
      { id: 'o118_kills', kind: 'kills', target: 30, label: { ar: 'اهزم 30 مدافعاً', en: 'Defeat 30 Defenders' } },
      { id: 'o118_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط قلعة ومركز القسطنطينية', en: 'Destroy Enemy TC / Keep' } },
    ],
  },
  119: {
    bonusRes: { food: 200, wood: 260, gold: 220 },
    startAge: 3,
    enemyStartAge: 3,
    enemyForwardBuildings: ['guard_tower'],
    objectives: [
      {
        id: 'o119_mkt',
        kind: 'has_buildings',
        buildingTypes: ['market'],
        label: { ar: 'ابنِ السوق (Market)', en: 'Build a Market' },
      },
      {
        id: 'o119_carts',
        kind: 'units',
        unitTypes: ['trade_cart'],
        target: 4,
        label: { ar: 'درّب 4 عربات تجارة', en: 'Train 4 Trade Carts' },
      },
      { id: 'o119_gold', kind: 'resource', resource: 'gold', target: 1100, label: { ar: 'اجمع 1100 ذهب', en: 'Hold 1100 Gold' } },
      { id: 'o119_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط مركز طرابزون', en: 'Destroy Enemy TC' } },
    ],
  },
  120: {
    bonusRes: { food: 220, wood: 240, stone: 140, gold: 240 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['scout', 'scout'],
    enemyForwardBuildings: ['watchtower', 'watchtower'],
    objectives: [
      {
        id: 'o120_beacon',
        kind: 'buildings_owned',
        buildingTypes: ['beacon_tower'],
        target: 2,
        label: { ar: 'ابنِ برجي إشارة (2)', en: 'Own 2 Beacon Towers' },
      },
      {
        id: 'o120_scouts',
        kind: 'units',
        unitTypes: ['scout'],
        target: 4,
        label: { ar: 'امتلك 4 كشافة', en: 'Have 4 Scouts' },
      },
      {
        id: 'o120_hi',
        kind: 'units',
        unitTypes: ['heavy_infantry'],
        target: 8,
        label: { ar: 'درّب 8 مشاة ثقال', en: 'Train 8 Heavy Infantry' },
      },
      { id: 'o120_kills', kind: 'kills', target: 25, label: { ar: 'اهزم 25 عدواً', en: 'Defeat 25 Enemies' } },
    ],
  },
  121: {
    bonusRes: { food: 260, wood: 220, stone: 180, gold: 340 },
    startAge: 4,
    enemyStartAge: 4,
    enemyForwardBuildings: ['stable', 'guard_tower'],
    objectives: [
      {
        id: 'o121_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 10,
        label: { ar: 'درّب 10 من الإنكشارية', en: 'Train 10 Janissaries' },
      },
      {
        id: 'o121_sp',
        kind: 'units',
        unitTypes: ['spearman'],
        target: 6,
        label: { ar: 'درّب 6 من حاملي الرماح', en: 'Train 6 Spearmen' },
      },
      {
        id: 'o121_tech',
        kind: 'has_tech',
        techs: ['imperial_bombard', 'elite_archers'],
        any: true,
        label: { ar: 'ابحث المدفعية الإمبراطورية أو الرماية النخبوية', en: 'Research Imperial Bombard or Elite Archers' },
      },
      { id: 'o121_kills', kind: 'kills', target: 28, label: { ar: 'اهزم 28 عدواً', en: 'Defeat 28 Enemies' } },
      {
        id: 'o121_destroy',
        kind: 'enemy_buildings_destroyed',
        target: 5,
        label: { ar: 'دمّر 5 مبانٍ معادية', en: 'Destroy 5 Enemy Buildings' },
      },
    ],
  },
  122: {
    bonusRes: { food: 280, wood: 260, stone: 280, gold: 360 },
    startAge: 4,
    enemyStartAge: 4,
    extraPlayerUnits: ['janissary', 'janissary', 'janissary'],
    enemyForwardBuildings: ['keep', 'stable'],
    objectives: [
      {
        id: 'o122_ct',
        kind: 'buildings_owned',
        buildingTypes: ['cannon_tower'],
        target: 2,
        label: { ar: 'ابنِ برجي مدفع (2)', en: 'Own 2 Cannon Towers' },
      },
      {
        id: 'o122_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 12,
        label: { ar: 'درّب 12 من الإنكشارية', en: 'Train 12 Janissaries' },
      },
      {
        id: 'o122_cat',
        kind: 'units',
        unitTypes: ['catapult'],
        target: 2,
        label: { ar: 'درّب منجنيقين (2)', en: 'Train 2 Catapults' },
      },
      { id: 'o122_tc', kind: 'enemy_tc_destroyed', label: { ar: 'دمّر قلعة ومركز العدو', en: 'Destroy Enemy TC & Keep' } },
    ],
  },
  123: {
    bonusRes: { food: 220, wood: 240, stone: 200, gold: 280 },
    startAge: 3,
    enemyStartAge: 3,
    extraPlayerUnits: ['monk', 'janissary', 'janissary'],
    enemyForwardBuildings: ['guard_tower', 'stable'],
    objectives: [
      { id: 'o123_gold', kind: 'resource', resource: 'gold', target: 1200, label: { ar: 'اجمع 1200 ذهب', en: 'Hold 1200 Gold' } },
      {
        id: 'o123_relic',
        kind: 'relics_housed',
        target: 1,
        label: { ar: 'أودع أثراً مقدساً بمركز العلاج', en: 'House 1 Relic in Healing Center' },
      },
      { id: 'o123_kills', kind: 'kills', target: 24, label: { ar: 'اهزم 24 مقاتلاً', en: 'Defeat 24 Enemies' } },
      { id: 'o123_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط مركز مدينة العدو', en: 'Destroy Enemy TC' } },
    ],
  },
  124: {
    bonusRes: { food: 260, wood: 260, stone: 220, gold: 320 },
    startAge: 4,
    enemyStartAge: 4,
    enemyForwardBuildings: ['guard_tower', 'guard_tower', 'keep'],
    objectives: [
      {
        id: 'o124_siege',
        kind: 'units',
        unitTypes: ['catapult', 'battering_ram'],
        target: 3,
        label: { ar: 'درّب 3 آلات حصار (منجنيق أو كبش)', en: 'Train 3 Siege Units' },
      },
      {
        id: 'o124_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 10,
        label: { ar: 'درّب 10 من الإنكشارية', en: 'Train 10 Janissaries' },
      },
      { id: 'o124_kills', kind: 'kills', target: 28, label: { ar: 'اهزم 28 مدافعاً', en: 'Defeat 28 Enemies' } },
      { id: 'o124_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط مركز العدو في القاهرة', en: 'Destroy Enemy TC' } },
    ],
  },
  125: {
    bonusRes: { food: 240, wood: 280, stone: 200, gold: 300 },
    startAge: 3,
    enemyStartAge: 4,
    enemyForwardBuildings: ['keep', 'guard_tower'],
    objectives: [
      {
        id: 'o125_cp',
        kind: 'control_points_owned',
        target: 2,
        label: { ar: 'سيطر على معبري النهرين', en: 'Control 2 River Crossings' },
      },
      {
        id: 'o125_st',
        kind: 'units',
        unitTypes: ['siege_tower'],
        target: 2,
        label: { ar: 'اصنع برجي حصار (2)', en: 'Train 2 Siege Towers' },
      },
      {
        id: 'o125_ram',
        kind: 'units',
        unitTypes: ['battering_ram'],
        target: 2,
        label: { ar: 'اصنع كبشي اقتحام (2)', en: 'Train 2 Battering Rams' },
      },
      { id: 'o125_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط قلعة ومركز بلغراد', en: 'Destroy Enemy Keep & TC' } },
    ],
  },
  126: {
    bonusRes: { food: 280, wood: 280, stone: 300, gold: 360 },
    startAge: 4,
    enemyStartAge: 4,
    enemyForwardBuildings: ['keep', 'guard_tower', 'guard_tower', 'wall'],
    objectives: [
      {
        id: 'o126_tech',
        kind: 'has_tech',
        techs: ['siege_engineers', 'imperial_bombard'],
        label: { ar: 'ابحث مهندسي الحصار والمدفعية الإمبراطورية', en: 'Research Siege Engineers & Imperial Bombard' },
      },
      {
        id: 'o126_destroy',
        kind: 'enemy_buildings_destroyed',
        target: 10,
        label: { ar: 'دمّر 10 مبانٍ وحصونٍ معادية', en: 'Destroy 10 Enemy Structures' },
      },
      { id: 'o126_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط قلعة رودس الرئيسية', en: 'Destroy Enemy Keep / TC' } },
    ],
  },
  127: {
    bonusRes: { food: 300, wood: 260, stone: 200, gold: 380 },
    startAge: 4,
    enemyStartAge: 4,
    extraPlayerUnits: ['heavy_cavalry', 'heavy_cavalry', 'janissary', 'janissary'],
    enemyExtraUnits: ['paladin', 'paladin'],
    objectives: [
      { id: 'o127_gen', kind: 'generals', target: 2, label: { ar: 'جنّد قائدين عسكريين', en: 'Recruit 2 Generals' } },
      {
        id: 'o127_jan',
        kind: 'units',
        unitTypes: ['janissary'],
        target: 12,
        label: { ar: 'درّب 12 من الإنكشارية', en: 'Train 12 Janissaries' },
      },
      {
        id: 'o127_hc',
        kind: 'units',
        unitTypes: ['heavy_cavalry'],
        target: 8,
        label: { ar: 'درّب 8 فرسان ثقال', en: 'Train 8 Heavy Cavalry' },
      },
      { id: 'o127_kills', kind: 'kills', target: 32, label: { ar: 'اهزم 32 مقاتلاً', en: 'Defeat 32 Enemies' } },
      { id: 'o127_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط مركز قيادة العدو', en: 'Destroy Enemy TC' } },
    ],
  },
  128: {
    bonusRes: { food: 300, wood: 300, stone: 360, gold: 400 },
    startAge: 4,
    enemyStartAge: 4,
    enemyForwardBuildings: ['keep', 'guard_tower', 'guard_tower', 'cannon_tower'],
    objectives: [
      {
        id: 'o128_keep',
        kind: 'has_buildings',
        buildingTypes: ['keep'],
        label: { ar: 'ابنِ قلعة كبرى (Keep)', en: 'Build a Keep' },
      },
      {
        id: 'o128_ct',
        kind: 'buildings_owned',
        buildingTypes: ['cannon_tower'],
        target: 3,
        label: { ar: 'امتلك 3 أبراج مدفع', en: 'Own 3 Cannon Towers' },
      },
      {
        id: 'o128_siege',
        kind: 'units',
        unitTypes: ['catapult', 'battering_ram', 'siege_tower'],
        target: 4,
        label: { ar: 'درّب 4 آلات حصار', en: 'Train 4 Siege Engines' },
      },
      {
        id: 'o128_destroy',
        kind: 'enemy_buildings_destroyed',
        target: 8,
        label: { ar: 'دمّر 8 مبانٍ معادية', en: 'Destroy 8 Enemy Buildings' },
      },
      { id: 'o128_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط قلعة فيينا ومركزها', en: 'Destroy Enemy Keep / TC' } },
    ],
  },
  129: {
    bonusRes: { food: 280, wood: 280, stone: 240, gold: 340 },
    startAge: 4,
    enemyStartAge: 4,
    extraPlayerUnits: ['janissary', 'janissary', 'trade_cart'],
    enemyForwardBuildings: ['keep', 'archer_tower'],
    objectives: [
      {
        id: 'o129_sites',
        kind: 'neutral_sites_owned',
        target: 2,
        label: { ar: 'سيطر على موقعين محايدين', en: 'Control 2 Neutral Sites' },
      },
      { id: 'o129_gold', kind: 'resource', resource: 'gold', target: 1500, label: { ar: 'اجمع 1500 ذهب', en: 'Hold 1500 Gold' } },
      { id: 'o129_kills', kind: 'kills', target: 30, label: { ar: 'اهزم 30 مقاتلاً', en: 'Defeat 30 Enemies' } },
      { id: 'o129_tc', kind: 'enemy_tc_destroyed', label: { ar: 'أسقط معقل العدو الساحلي', en: 'Destroy Enemy TC' } },
    ],
  },
  130: {
    bonusRes: { food: 350, wood: 350, stone: 380, gold: 450 },
    startAge: 3,
    enemyStartAge: 4,
    extraPlayerUnits: ['janissary', 'janissary', 'janissary', 'heavy_cavalry', 'heavy_cavalry'],
    enemyForwardBuildings: ['keep', 'cannon_tower', 'guard_tower'],
    objectives: [
      { id: 'o130_age4', kind: 'age', target: 4, label: { ar: 'ارتقِ للعصر الإمبراطوري', en: 'Reach Imperial Age' } },
      {
        id: 'o130_tech',
        kind: 'has_tech',
        techs: ['imperial_bombard'],
        label: { ar: 'ابحث المدفعية الإمبراطورية', en: 'Research Imperial Bombard' },
      },
      { id: 'o130_gen', kind: 'generals', target: 2, label: { ar: 'جنّد قائدين عسكريين', en: 'Recruit 2 Generals' } },
      { id: 'o130_kills', kind: 'kills', target: 35, label: { ar: 'اهزم 35 عدواً', en: 'Defeat 35 Enemies' } },
      {
        id: 'o130_win',
        kind: 'wonder_or_tc',
        label: { ar: 'ابنِ العجيبة أو أسقط حصن العدو', en: 'Build Wonder or Raze Enemy Citadel' },
      },
    ],
  },
};

export interface OttomanEvalContext {
  time: number;
  playerAge: AgeNumber;
  playerResources: Record<ResourceType, number>;
  playerTechs: TechId[];
  playerKills: number;
  enemyBuildingsLost: number;
  enemyMainAlive: boolean;
  playerSheepCount: number;
  playerArmyCount: number;
  countUnits: (types: UnitType[]) => number;
  countGenerals: () => number;
  hasBuilding: (type: BuildingType) => boolean;
  countBuiltBuildings: (types: BuildingType[]) => number;
  relicsHousedPlayer: number;
  neutralSitesPlayer: number;
  controlPointsPlayer: number;
  hasBuiltWonder: boolean;
}

export function createInitialOttomanObjectives(id: number): CampaignObjective[] {
  const setup = OTTOMAN_MISSION_SETUPS[id];
  if (!setup) return [];
  return setup.objectives.map((spec) => {
    let target = 1;
    if (
      spec.kind === 'sheep' ||
      spec.kind === 'age' ||
      spec.kind === 'kills' ||
      spec.kind === 'units' ||
      spec.kind === 'generals' ||
      spec.kind === 'buildings_owned' ||
      spec.kind === 'resource' ||
      spec.kind === 'tech_count' ||
      spec.kind === 'relics_housed' ||
      spec.kind === 'neutral_sites_owned' ||
      spec.kind === 'control_points_owned' ||
      spec.kind === 'survive_time' ||
      spec.kind === 'enemy_buildings_destroyed'
    ) {
      target = spec.target;
    } else if (spec.kind === 'army_or_kills') {
      target = spec.armyTarget;
    } else if (spec.kind === 'has_buildings') {
      target = spec.buildingTypes.length;
    } else if (spec.kind === 'has_tech') {
      target = spec.any ? 1 : spec.techs.length;
    }
    return {
      id: spec.id,
      label: spec.label,
      progress: spec.kind === 'age' ? 1 : 0,
      target,
      done: false,
    };
  });
}

export function updateOttomanMissionObjectives(
  id: number,
  objectives: CampaignObjective[],
  ctx: OttomanEvalContext
): void {
  const setup = OTTOMAN_MISSION_SETUPS[id];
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
      case 'sheep':
        setObj(spec.id, ctx.playerSheepCount);
        break;
      case 'age':
        setObj(spec.id, ctx.playerAge);
        break;
      case 'army_or_kills':
        setObj(
          spec.id,
          ctx.playerKills >= spec.killsTarget ? spec.armyTarget : ctx.playerArmyCount,
          true
        );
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
      case 'survive_time':
        setObj(spec.id, !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.time);
        break;
      case 'enemy_buildings_destroyed':
        setObj(
          spec.id,
          !ctx.enemyMainAlive && ctx.time > 4 ? spec.target : ctx.enemyBuildingsLost,
          true
        );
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
