import type { Lang, RoleType } from '../types/game';

export interface RoleCopy {
  name: string;
  team: string;
  obj: string;
  ability: string;
}

export interface TranslationDict {
  brand: string;
  tagline: string;
  connected: string;
  reconnecting: string;
  offline: string;
  yourName: string;
  namePlaceholder: string;
  chooseAvatar: string;
  chooseAvatarSub: string;
  soulsLabel: string;
  selectedVessel: string;
  readyEnterVillage: string;
  orJoinRoom: string;
  createRoom: string;
  joinRoom: string;
  roomCode: string;
  howToPlay: string;
  settings: string;
  reconnectTitle: string;
  reconnectBtn: string;
  copyInvite: string;
  codeCopied: string;
  inviteCopied: string;
  players: string;
  addBot: string;
  startGame: string;
  waitingHost: string;
  host: string;
  bot: string;
  you: string;
  alive: string;
  eliminated: string;
  spectator: string;
  ready: string;
  presetClassic: string;
  presetQuick: string;
  presetMassacre: string;
  mafiaCount: string;
  doctor: string;
  detective: string;
  timersTitle: string;
  nightDuration: string;
  discussionDuration: string;
  votingDuration: string;
  defenseDuration: string;
  verdictDuration: string;
  extraRulesTitle: string;
  revealOnElim: string;
  docSelf: string;
  secUnit: string;
  enabled: string;
  disabled: string;
  needMinPlayers: string;
  tooManyMafia: string;
  tooManyRoles: string;
  tapToReveal: string;
  fateCardLabel: string;
  keepSecret: string;
  imReady: string;
  beginNight: string;
  teammates: string;
  myRoleBtn: string;
  confirmAction: string;
  skipAction: string;
  actionLocked: string;
  mafiaWakeTitle: string;
  mafiaWakeSub: string;
  doctorWakeTitle: string;
  doctorWakeSub: string;
  detectiveWakeTitle: string;
  detectiveWakeSub: string;
  detectiveFirstNightBlocked: string;
  turnNightStart: string;
  turnMafia: string;
  turnDoctor: string;
  turnDetective: string;
  detectiveLog: string;
  isMafia: string;
  isInnocent: string;
  discussionTitle: string;
  discussionSub: string;
  extendTime: string;
  goToVote: string;
  votingTitle: string;
  votingSub: string;
  revoteTitle: string;
  revoteSub: string;
  votesLabel: string;
  skipVote: string;
  confirmVote: string;
  voteSubmitted: string;
  crimeSceneBadge: string;
  crimeSceneReturn: string;
  defenseTitle: string;
  defenseSub: string;
  skipToVerdict: string;
  verdictTitle: string;
  verdictSub: string;
  btnExecute: string;
  btnPardon: string;
  onTrialWait: string;
  verdictSubmitted: string;
  accusedTag: string;
  spectatorBanner: string;
  readyToVote: string;
  gavelBtn: string;
  gavelToast: string;
  voteRevealTitle: string;
  voteRevealSub: string;
  slainBy: string;
  mafiaTargetTag: string;
  mafiaWins: string;
  citizensWins: string;
  mafiaWinsSub: string;
  citizensWinsSub: string;
  playAgain: string;
  returnLobby: string;
  leaveRoom: string;
  rounds: string;
  duration: string;
  timeline: string;
  haptics: string;
  personalPrefs: string;
  roomRules: string;
  masterVol: string;
  musicVol: string;
  ambienceVol: string;
  narratorVol: string;
  sfxVol: string;
  enableAudioCta: string;
  audioActiveLabel: string;
  testHorrorSting: string;
  enableNarrator: string;
  reducedMotion: string;
  lowPerf: string;
  close: string;
  kick: string;
  makeHost: string;
  roundLabel: string;
  sleepTitle: string;
  dealingRoles: string;
  hostRolesTitle: string;
  loadingLabel: string;
  openingGates: string;
  dragCardHint: string;
  scene3dBadge: string;
  sleepLines: string[];
  howToPlaySteps: string[];
  roles: Record<RoleType, RoleCopy>;
  narratorLines: Record<string, string>;
}

export const DICT: Record<Lang, TranslationDict> = {
  ar: {
    brand: 'القرية الملعونة',
    tagline: 'إذا أغمضت عينيك... قد لا تفتحهما أبداً.',
    connected: 'متصل',
    reconnecting: 'جاري إعادة الاتصال...',
    offline: 'انقطع الاتصال — الإجراءات متوقفة مؤقتاً',
    yourName: 'اسمك داخل القرية',
    namePlaceholder: 'اكتب اسمك هنا...',
    chooseAvatar: 'اختر شخصيتك الملعونة',
    chooseAvatarSub: 'انقر على أي صورة لاختيار هيئتك داخل القرية',
    soulsLabel: 'شخصية',
    selectedVessel: 'الشخصية المختارة',
    readyEnterVillage: 'جاهز لدخول القرية الملعونة',
    orJoinRoom: 'أو انضم لغرفة قائمة',
    createRoom: 'فتح غرفة ملعونة',
    joinRoom: 'دخول غرفة',
    roomCode: 'رمز الغرفة',
    howToPlay: 'قواعد البقاء',
    settings: 'الإعدادات',
    reconnectTitle: 'القرية بانتظار عودتك',
    reconnectBtn: 'العودة للغرفة',
    copyInvite: 'نسخ رابط الدعوة',
    codeCopied: 'تم نسخ رمز الغرفة',
    inviteCopied: 'تم نسخ رابط الدعوة',
    players: 'الضحايا والمشتبهون',
    addBot: 'إضافة بوت مرعب',
    startGame: 'ابدأ المجزرة',
    waitingHost: 'بانتظار صاحب القرية لبدء الطقس...',
    host: 'المضيف',
    bot: 'بوت',
    you: 'أنت',
    alive: 'على قيد الحياة',
    eliminated: 'قُتل',
    spectator: 'روح هائمة',
    ready: 'جاهز',
    presetClassic: 'كلاسيكي',
    presetQuick: 'سريع',
    presetMassacre: 'مجزرة +18',
    mafiaCount: 'عدد القتلة (المافيا)',
    doctor: 'طبيب الطاعون',
    detective: 'صائد الأسرار',
    timersTitle: 'توقيتات المراحل (بالثواني)',
    nightDuration: 'مدة الليل (لكل دور)',
    discussionDuration: 'مدة النقاش الصوتي',
    votingDuration: 'مدة التصويت',
    defenseDuration: 'مدة القفص والدفاع',
    verdictDuration: 'مدة الحكم النهائي',
    extraRulesTitle: 'قواعد إضافية',
    revealOnElim: 'كشف دور الميت بعد موته',
    docSelf: 'حماية الطبيب لنفسه',
    secUnit: 'ث',
    enabled: 'مفعّل',
    disabled: 'معطّل',
    needMinPlayers: 'تحتاج إلى 4 لاعبين على الأقل لبدء اللعبة.',
    tooManyMafia: 'عدد القتلة يجب أن يكون أقل من نصف اللاعبين.',
    tooManyRoles: 'الأدوار الخاصة تتجاوز عدد اللاعبين.',
    tapToReveal: 'انقر لكشف مصيرك السري',
    fateCardLabel: 'بطاقة المصير',
    keepSecret: 'تأكد أن لا أحد يراقب شاشتك في الظلام.',
    imReady: 'حفظت دوري — أغلق عينيّ',
    beginNight: 'حلول الظلام (إغلاق العيون)',
    teammates: 'شركاؤك في القتل',
    myRoleBtn: 'دوري السري',
    confirmAction: 'تأكيد الضحية',
    skipAction: 'تخطي',
    actionLocked: 'تم تسجيل قرارك في الظلام',
    mafiaWakeTitle: 'استيقظ القتلة',
    mafiaWakeSub: 'اختر ضحيتك هذه الليلة وأكّد القرار.',
    doctorWakeTitle: 'استيقظ طبيب الطاعون',
    doctorWakeSub: 'اختر شخصاً لإنقاذه من الموت الليلة.',
    detectiveWakeTitle: 'استيقظ صائد الأسرار',
    detectiveWakeSub: 'اختر مشتبهاً به لكشف حقيقته.',
    detectiveFirstNightBlocked: 'لا يمكنك في هذه الليلة.',
    turnNightStart: 'الليل يحل على القرية...',
    turnMafia: 'الدور الآن: القتلة (المافيا)',
    turnDoctor: 'الدور الآن: طبيب الطاعون',
    turnDetective: 'الدور الآن: صائد الأسرار',
    detectiveLog: 'سجل التحقيقات',
    isMafia: 'قاتل من المافيا!',
    isInnocent: 'ناجٍ بريء',
    discussionTitle: 'فجر دامٍ — النقاش الصوتي',
    discussionSub: 'تحدثوا في ديسكورد واكشفوا القاتل قبل حلول الليل.',
    extendTime: '+30ث',
    goToVote: 'بدء الإعدام (التصويت)',
    votingTitle: 'محكمة القرية',
    votingSub: 'اختر من تشك به من الطاولة وأكّد صوتك.',
    revoteTitle: 'إعادة التصويت — حكم نهائي',
    revoteSub: 'نصف المدة فقط! صاحب أعلى الأصوات يُعدم فوراً دون قفص أو دفاع.',
    votesLabel: 'الأصوات',
    skipVote: 'امتناع',
    confirmVote: 'تأكيد الإعدام',
    voteSubmitted: 'تم تسجيل صوتك',
    crimeSceneBadge: 'مسرح الجريمة — الفجر الدامي',
    crimeSceneReturn: 'العودة للطاولة',
    defenseTitle: 'قفص الاتهام — وقت الدفاع',
    defenseSub: 'يُسلّط الضوء الأحمر على المتهم ليدافع عن نفسه في ديسكورد.',
    skipToVerdict: 'بدء الحكم النهائي الآن',
    verdictTitle: 'الحكم النهائي — إعدام أم عفو؟',
    verdictSub: 'قرروا مصير المتهم المعلّق في القفص الآن.',
    btnExecute: 'إعدام',
    btnPardon: 'عفو',
    onTrialWait: 'أنت في قفص الاتهام — بانتظار حكم القرية...',
    verdictSubmitted: 'تم تسجيل حكمك النهائي',
    accusedTag: 'في القفص',
    spectatorBanner: 'لقد قُتلت... يمكنك مراقبة القرية بصمت دون كشف الأسرار.',
    readyToVote: 'جاهز للتصويت',
    gavelBtn: 'مطرقة الصمت',
    gavelToast: 'مطرقة الصمت! التزموا الهدوء.',
    voteRevealTitle: 'فرز الأصوات...',
    voteRevealSub: 'تنكشف الخيانات صوتاً تلو الآخر...',
    slainBy: 'ذُبح على يد',
    mafiaTargetTag: 'هدف المافيا',
    mafiaWins: 'مجزرة مكتملة — انتصر القتلة',
    citizensWins: 'نجاة القرية — سقطت اللعنة',
    mafiaWinsSub: 'ابتلع الظلام آخر الناجين ولم يبقَ أحد ليروي القصة.',
    citizensWinsSub: 'تم القضاء على جميع القتلة وانقشع الضباب عن القرية.',
    playAgain: 'جولة جديدة',
    returnLobby: 'العودة للوبي',
    leaveRoom: 'مغادرة القرية',
    rounds: 'الليالي',
    duration: 'المدة',
    timeline: 'سجل الأحداث',
    haptics: 'الاهتزاز التفاعلي',
    personalPrefs: 'التفضيلات الشخصية',
    roomRules: 'قواعد الغرفة (للمضيف)',
    masterVol: 'الصوت العام',
    musicVol: 'موسيقى الرعب',
    ambienceVol: 'أجواء القرية والرياح',
    narratorVol: 'الراوي الصوتي',
    sfxVol: 'المؤثرات الصوتية',
    enableAudioCta: 'تفعيل موسيقى الرعب',
    audioActiveLabel: 'موسيقى الرعب',
    testHorrorSting: 'اختبار صوت الرعب',
    enableNarrator: 'تفعيل الراوي الصوتي',
    reducedMotion: 'تقليل الحركة والوميض',
    lowPerf: 'وضع الأداء الخفيف',
    close: 'إغلاق',
    kick: 'طرد',
    makeHost: 'نقل القيادة',
    roundLabel: 'الليلة',
    sleepTitle: 'أغمض عينيك... لا تنظر خلفك',
    dealingRoles: 'جاري توزيع الأدوار...',
    hostRolesTitle: 'أدوار جميع اللاعبين (للمضيف)',
    loadingLabel: 'جاري التحميل...',
    openingGates: 'تُفتح أبواب القرية الملعونة...',
    dragCardHint: 'حرّك الماوس أو المس البطاقة للاستعراض الثلاثي الأبعاد',
    scene3dBadge: 'مذبح الطقوس ثلاثي الأبعاد',
    sleepLines: [
      'القتلة يتجولون بينكم الآن...',
      'هل سمعت خطوات خلف الباب؟ لا تتحرك.',
      'أحدكم لن يشهد الفجر...',
      'لا تثق بأقرب أصدقائك في الظلام...',
    ],
    howToPlaySteps: [
      '1. ادخلوا ديسكورد مع أصدقائكم، اختر شخصيتك الملعونة وأنشئ غرفة.',
      '2. اكشف بطاقة دورك السرية ثلاثية الأبعاد واضغط جاهز.',
      '3. عند حلول الظلام تُغلق العيون تلقائياً وتومض العيون الحمراء؛ تستيقظ فقط عند دورك.',
      '4. عند الفجر ناقشوا الجريمة صوتياً وصوّتوا لإعدام القاتل.',
    ],
    roles: {
      mafia: {
        name: 'القاتل (مافيا)',
        team: 'عصابة القتلة',
        obj: 'اقضِ على الناجين حتى يتساوى عددكم.',
        ability: 'تستيقظ في الظلام لاختيار ضحية.',
      },
      doctor: {
        name: 'طبيب الطاعون',
        team: 'الناجون',
        obj: 'أنقذ الأبرياء من الموت.',
        ability: 'تستيقظ ليلاً لحماية شخص واحد.',
      },
      detective: {
        name: 'صائد الأسرار',
        team: 'الناجون',
        obj: 'اكشف هوية القتلة قبل فوات الأوان.',
        ability: 'تستيقظ ليلاً لفحص مشتبه به.',
      },
      citizen: {
        name: 'ناجٍ',
        team: 'الناجون',
        obj: 'اقرأ الوجوه وصوّت لإعدام القاتل.',
        ability: 'قوة الملاحظة في النقاش الصوتي.',
      },
    },
    narratorLines: {
      night: 'حل الظلام على القرية الملعونة... أغمضوا أعينكم الآن.',
      mafia: 'استيقظ القتلة.',
      doctor: 'استيقظ طبيب الطاعون.',
      detective: 'استيقظ صائد الأسرار.',
      dawn: 'انقشع الظلام عن فجر دامٍ.',
      voting: 'حان وقت محكمة القرية والتصويت.',
      revote: 'تم العفو عن المتهم... يُعاد التصويت الآن بنصف المدة ولحكم نهائي.',
      defense: 'وُضع المتهم في القفص... لديك عشرون ثانية للدفاع عن نفسك.',
      verdict: 'انتهى الدفاع... صوّتوا الآن للإعدام أو العفو.',
      gameover: 'انتهت الليلة الأخيرة.',
    },
  },
  en: {
    brand: 'CURSED VILLAGE',
    tagline: 'Close your eyes... you may never open them again.',
    connected: 'Connected',
    reconnecting: 'Reconnecting...',
    offline: 'Offline — multiplayer actions paused',
    yourName: 'Your Name in the Village',
    namePlaceholder: 'Enter your name...',
    chooseAvatar: 'Choose Your Cursed Avatar',
    chooseAvatarSub: 'Tap any portrait to claim your vessel',
    soulsLabel: 'Souls',
    selectedVessel: 'Selected Vessel',
    readyEnterVillage: 'Ready to enter the village',
    orJoinRoom: 'OR JOIN A ROOM',
    createRoom: 'Open Cursed Room',
    joinRoom: 'Enter Room',
    roomCode: 'Room Code',
    howToPlay: 'Survival Rules',
    settings: 'Settings',
    reconnectTitle: 'The Village Awaits',
    reconnectBtn: 'Return to Room',
    copyInvite: 'Copy Invite Link',
    codeCopied: 'Room code copied',
    inviteCopied: 'Invite link copied',
    players: 'Victims & Suspects',
    addBot: 'Add Horror Bot',
    startGame: 'Begin the Massacre',
    waitingHost: 'Waiting for host to begin the ritual...',
    host: 'Host',
    bot: 'Bot',
    you: 'You',
    alive: 'Alive',
    eliminated: 'Slain',
    spectator: 'Restless Spirit',
    ready: 'Ready',
    presetClassic: 'Classic',
    presetQuick: 'Quick',
    presetMassacre: 'Massacre +18',
    mafiaCount: 'Killers (Mafia)',
    doctor: 'Plague Doctor',
    detective: 'Secret Hunter',
    timersTitle: 'Phase Timers (Seconds)',
    nightDuration: 'Night (per role)',
    discussionDuration: 'Voice Discussion',
    votingDuration: 'Voting Time',
    defenseDuration: 'Cage Defense',
    verdictDuration: 'Final Verdict',
    extraRulesTitle: 'Extra Rules',
    revealOnElim: 'Reveal Role After Death',
    docSelf: 'Doctor Self-Protect',
    secUnit: 's',
    enabled: 'On',
    disabled: 'Off',
    needMinPlayers: 'At least 4 players are required.',
    tooManyMafia: 'Killers must be less than half the players.',
    tooManyRoles: 'Special roles exceed total players.',
    tapToReveal: 'Tap to reveal your cursed fate',
    fateCardLabel: 'FATE CARD',
    keepSecret: 'Make sure no one watches your screen.',
    imReady: 'Fate Sealed — Ready',
    beginNight: 'Fall of Night (Close Eyes)',
    teammates: 'Fellow Killers',
    myRoleBtn: 'My Secret Role',
    confirmAction: 'Confirm Victim',
    skipAction: 'Skip',
    actionLocked: 'Your dark choice is sealed',
    mafiaWakeTitle: 'The Killers Awaken',
    mafiaWakeSub: 'Choose tonight’s victim and confirm.',
    doctorWakeTitle: 'Plague Doctor Awakens',
    doctorWakeSub: 'Choose one soul to save tonight.',
    detectiveWakeTitle: 'Secret Hunter Awakens',
    detectiveWakeSub: 'Select a suspect to inspect.',
    detectiveFirstNightBlocked: 'You cannot investigate on this night.',
    turnNightStart: 'Night falls on the village...',
    turnMafia: 'Current turn: Killers (Mafia)',
    turnDoctor: 'Current turn: Plague Doctor',
    turnDetective: 'Current turn: Secret Hunter',
    detectiveLog: 'Investigation Log',
    isMafia: 'MAFIA KILLER!',
    isInnocent: 'Innocent Survivor',
    discussionTitle: 'Bloody Dawn — Voice Debate',
    discussionSub: 'Debate in Discord and expose the killer.',
    extendTime: '+30s',
    goToVote: 'Begin Execution Vote',
    votingTitle: 'Village Trial',
    votingSub: 'Select a suspect at the table and confirm.',
    revoteTitle: 'Revote — Final Judgment',
    revoteSub: 'Half time only! Top suspect is executed immediately without defense.',
    votesLabel: 'Votes',
    skipVote: 'Abstain',
    confirmVote: 'Confirm Execution',
    voteSubmitted: 'Vote sealed',
    crimeSceneBadge: 'CRIME SCENE — BLOODY DAWN',
    crimeSceneReturn: 'Return to Table',
    defenseTitle: 'Iron Cage — Defense',
    defenseSub: 'Red spotlight on the accused to defend themselves in Discord.',
    skipToVerdict: 'Proceed to Final Verdict',
    verdictTitle: 'Final Verdict — Execute or Pardon?',
    verdictSub: 'Decide the fate of the accused in the cage.',
    btnExecute: 'Execute',
    btnPardon: 'Pardon',
    onTrialWait: 'You are in the cage — awaiting the village verdict...',
    verdictSubmitted: 'Your final verdict is sealed',
    accusedTag: 'In Cage',
    spectatorBanner: 'You were slain... observe silently without spoiling.',
    readyToVote: 'Ready to Vote',
    gavelBtn: 'Silence Gavel',
    gavelToast: 'Silence Gavel! Order in the village.',
    voteRevealTitle: 'Counting Votes...',
    voteRevealSub: 'Betrayals are revealed one by one...',
    slainBy: 'Slain by',
    mafiaTargetTag: 'Mafia Target',
    mafiaWins: 'MASSACRE — KILLERS WIN',
    citizensWins: 'SURVIVORS ESCAPE',
    mafiaWinsSub: 'Darkness consumed the last survivor.',
    citizensWinsSub: 'All killers were purged from the village.',
    playAgain: 'Play Again',
    returnLobby: 'Return to Lobby',
    leaveRoom: 'Leave Village',
    rounds: 'Nights',
    duration: 'Duration',
    timeline: 'Match Timeline',
    haptics: 'Haptic Feedback',
    personalPrefs: 'Personal Preferences',
    roomRules: 'Room Rules (Host)',
    masterVol: 'Master Volume',
    musicVol: 'Horror Music',
    ambienceVol: 'Village & Thunder',
    narratorVol: 'Narrator Volume',
    sfxVol: 'SFX Volume',
    enableAudioCta: 'Enable Horror Music',
    audioActiveLabel: 'Horror Audio',
    testHorrorSting: 'Test Horror Sting',
    enableNarrator: 'Voice Narrator',
    reducedMotion: 'Reduced Motion & Flash',
    lowPerf: 'Low-Performance Mode',
    close: 'Close',
    kick: 'Kick',
    makeHost: 'Transfer Host',
    roundLabel: 'Night',
    sleepTitle: 'Close your eyes... do not look behind you',
    dealingRoles: 'Dealing roles...',
    hostRolesTitle: 'All Player Roles (Host)',
    loadingLabel: 'Loading...',
    openingGates: 'Opening the gates of the cursed village...',
    dragCardHint: 'Tilt or tap the 3D relic card to reveal your role',
    scene3dBadge: '3D Ritual Altar',
    sleepLines: [
      'The killers walk among you now...',
      'Did you hear footsteps behind the door?',
      'One of you will not see the dawn...',
      'Trust no one in the dark...',
    ],
    howToPlaySteps: [
      '1. Join Discord voice, pick your cursed avatar, and open a room.',
      '2. Flip your 3D secret role card and mark Ready.',
      '3. At night eyes shut automatically; wake only on your turn.',
      '4. At dawn debate via voice and vote to execute the killer.',
    ],
    roles: {
      mafia: {
        name: 'Killer (Mafia)',
        team: 'Killers',
        obj: 'Eliminate survivors until you equal them.',
        ability: 'Wake in the dark to choose a victim.',
      },
      doctor: {
        name: 'Plague Doctor',
        team: 'Survivors',
        obj: 'Save the innocent from death.',
        ability: 'Wake at night to protect one soul.',
      },
      detective: {
        name: 'Secret Hunter',
        team: 'Survivors',
        obj: 'Uncover the killers before dawn.',
        ability: 'Wake at night to inspect a suspect.',
      },
      citizen: {
        name: 'Survivor',
        team: 'Survivors',
        obj: 'Read voices and vote out the killers.',
        ability: 'Deduction during voice debates.',
      },
    },
    narratorLines: {
      night: 'Darkness falls on the cursed village. Close your eyes.',
      mafia: 'The killers awaken.',
      doctor: 'The plague doctor awakens.',
      detective: 'The secret hunter awakens.',
      dawn: 'A bloody dawn breaks.',
      voting: 'It is time for the village trial.',
      revote: 'The accused was pardoned. Revote begins now at half duration for a final judgment.',
      defense: 'The accused is in the cage. You have twenty seconds to defend yourself.',
      verdict: 'Defense is over. Vote now to execute or pardon.',
      gameover: 'The final night has ended.',
    },
  },
};

export function getRoleCopy(lang: Lang, role: RoleType): RoleCopy {
  return DICT[lang].roles[role] || DICT[lang].roles.citizen;
}
