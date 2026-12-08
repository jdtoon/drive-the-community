import type { OptionalCharityCard, QiyamPassage } from "@final-third/rpc-types";

export interface CuratedQuranPassageSpec {
  readonly id: string;
  readonly surah: number;
  readonly fromAyah: number;
  readonly toAyah: number;
  readonly sourceLabel: string;
  readonly attribution: string;
}

export const CURATED_QURAN_PASSAGE_SPECS: readonly CuratedQuranPassageSpec[] = [
  {
    id: "quran-73-1-8",
    surah: 73,
    fromAyah: 1,
    toAyah: 8,
    sourceLabel: "Al-Muzzammil 73:1–8",
    attribution: "Quran 73:1–8",
  },
  {
    id: "quran-25-63-64",
    surah: 25,
    fromAyah: 63,
    toAyah: 64,
    sourceLabel: "Al-Furqan 25:63–64",
    attribution: "Quran 25:63–64",
  },
  {
    id: "quran-32-16-17",
    surah: 32,
    fromAyah: 16,
    toAyah: 17,
    sourceLabel: "As-Sajdah 32:16–17",
    attribution: "Quran 32:16–17",
  },
  {
    id: "quran-39-9",
    surah: 39,
    fromAyah: 9,
    toAyah: 9,
    sourceLabel: "Az-Zumar 39:9",
    attribution: "Quran 39:9",
  },
  {
    id: "quran-51-15-18",
    surah: 51,
    fromAyah: 15,
    toAyah: 18,
    sourceLabel: "Adh-Dhariyat 51:15–18",
    attribution: "Quran 51:15–18",
  },
  {
    id: "quran-2-186",
    surah: 2,
    fromAyah: 186,
    toAyah: 186,
    sourceLabel: "Al-Baqarah 2:186",
    attribution: "Quran 2:186",
  },
  {
    id: "quran-94-5-6",
    surah: 94,
    fromAyah: 5,
    toAyah: 6,
    sourceLabel: "Ash-Sharh 94:5–6",
    attribution: "Quran 94:5–6",
  },
  {
    id: "quran-3-17",
    surah: 3,
    fromAyah: 17,
    toAyah: 17,
    sourceLabel: "Ali 'Imran 3:17",
    attribution: "Quran 3:17",
  },
  {
    id: "quran-17-79",
    surah: 17,
    fromAyah: 79,
    toAyah: 79,
    sourceLabel: "Al-Isra 17:79",
    attribution: "Quran 17:79",
  },
  {
    id: "quran-93-1-8",
    surah: 93,
    fromAyah: 1,
    toAyah: 8,
    sourceLabel: "Ad-Duha 93:1–8",
    attribution: "Quran 93:1–8",
  },
];

export const CURATED_QURAN_PASSAGES: readonly QiyamPassage[] = [
  {
    id: "quran-73-1-8",
    kind: "quran",
    sourceLabel: "Al-Muzzammil 73:1–8",
    arabicText:
      "يَا أَيُّهَا الْمُزَّمِّلُ ۝ قُمِ اللَّيْلَ إِلَّا قَلِيلًا ۝ نِصْفَهُ أَوِ انقُصْ مِنْهُ قَلِيلًا ۝ أَوْ زِدْ عَلَيْهِ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا ۝ إِنَّا سَنُلْقِي عَلَيْكَ قَوْلًا ثَقِيلًا ۝ إِنَّ نَاشِئَةَ اللَّيْلِ هِيَ أَشَدُّ وَطْئًا وَأَقْوَمُ قِيلًا ۝ إِنَّ لَكَ فِي النَّهَارِ سَبْحًا طَوِيلًا ۝ وَاذْكُرِ اسْمَ رَبِّكَ وَتَبَتَّلْ إِلَيْهِ تَبْتِيلًا",
    translation:
      "O you wrapped in garments, stand in prayer by night, except a little — half of it, or a little less than that, or add to it — and recite the Quran with measured recitation. Indeed, We will cast upon you a heavy word. Indeed, the hours of the night are more effective for concurrence of heart and tongue and more suitable for words. Indeed, for you by day is prolonged occupation. And remember the name of your Lord and devote yourself to Him with complete devotion.",
    audioUrl: null,
    attribution: "Quran 73:1–8",
  },
  {
    id: "quran-25-63-64",
    kind: "quran",
    sourceLabel: "Al-Furqan 25:63–64",
    arabicText:
      "وَعِبَادُ الرَّحْمَـٰنِ الَّذِينَ يَمْشُونَ عَلَى الْأَرْضِ هَوْنًا وَإِذَا خَاطَبَهُمُ الْجَاهِلُونَ قَالُوا سَلَامًا ۝ وَالَّذِينَ يَبِيتُونَ لِرَبِّهِمْ سُجَّدًا وَقِيَامًا",
    translation:
      "And the servants of the Most Merciful are those who walk upon the earth easily, and when the ignorant address them harshly, they say words of peace, and those who spend part of the night to their Lord prostrating and standing in prayer.",
    audioUrl: null,
    attribution: "Quran 25:63–64",
  },
  {
    id: "quran-32-16-17",
    kind: "quran",
    sourceLabel: "As-Sajdah 32:16–17",
    arabicText:
      "تَتَجَافَىٰ جُنُوبُهُمْ عَنِ الْمَضَاجِعِ يَدْعُونَ رَبَّهُمْ خَوْفًا وَطَمَعًا وَمِمَّا رَزَقْنَاهُمْ يُنفِقُونَ ۝ فَلَا تَعْلَمُ نَفْسٌ مَّا أُخْفِيَ لَهُم مِّن قُرَّةِ أَعْيُنٍ جَزَاءً بِمَا كَانُوا يَعْمَلُونَ",
    translation:
      "Their sides forsake their beds; they supplicate their Lord in fear and hope, and spend from what We have provided them. And no soul knows what has been hidden for them of comfort for eyes as reward for what they used to do.",
    audioUrl: null,
    attribution: "Quran 32:16–17",
  },
  {
    id: "quran-39-9",
    kind: "quran",
    sourceLabel: "Az-Zumar 39:9",
    arabicText:
      "أَمَّنْ هُوَ قَانِتٌ آنَاءَ اللَّيْلِ سَاجِدًا وَقَائِمًا يَحْذَرُ الْآخِرَةَ وَيَرْجُو رَحْمَةَ رَبِّهِ ۗ قُلْ هَلْ يَسْتَوِي الَّذِينَ يَعْلَمُونَ وَالَّذِينَ لَا يَعْلَمُونَ ۗ إِنَّمَا يَتَذَكَّرُ أُولُو الْأَلْبَابِ",
    translation:
      "Is one who is devoutly obedient during periods of the night, prostrating and standing, fearing the Hereafter and hoping for the mercy of his Lord, like one who does not? Say: Are those who know equal to those who do not know? Only those of understanding will remember.",
    audioUrl: null,
    attribution: "Quran 39:9",
  },
  {
    id: "quran-51-15-18",
    kind: "quran",
    sourceLabel: "Adh-Dhariyat 51:15–18",
    arabicText:
      "إِنَّ الْمُتَّقِينَ فِي جَنَّاتٍ وَعُيُونٍ ۝ آخِذِينَ مَا آتَاهُمْ رَبُّهُمْ ۚ إِنَّهُمْ كَانُوا قَبْلَ ذَٰلِكَ مُحْسِنِينَ ۝ كَانُوا قَلِيلًا مِّنَ اللَّيْلِ مَا يَهْجَعُونَ ۝ وَبِالْأَسْحَارِ هُمْ يَسْتَغْفِرُونَ",
    translation:
      "Indeed, the righteous will be among gardens and springs, accepting what their Lord has given them. Indeed, they were before that doers of good. They used to sleep but little of the night, and in the hours before dawn they would ask forgiveness.",
    audioUrl: null,
    attribution: "Quran 51:15–18",
  },
  {
    id: "quran-2-186",
    kind: "quran",
    sourceLabel: "Al-Baqarah 2:186",
    arabicText:
      "وَإِذَا سَأَلَكَ عِبَادِي عَنِّي فَإِنِّي قَرِيبٌ ۖ أُجِيبُ دَعْوَةَ الدَّاعِ إِذَا دَعَانِ ۖ فَلْيَسْتَجِيبُوا لِي وَلْيُؤْمِنُوا بِي لَعَلَّهُمْ يَرْشُدُونَ",
    translation:
      "And when My servants ask you concerning Me — indeed I am near. I respond to the invocation of the supplicant when he calls upon Me. So let them respond to Me and believe in Me that they may be rightly guided.",
    audioUrl: null,
    attribution: "Quran 2:186",
  },
  {
    id: "quran-94-5-6",
    kind: "quran",
    sourceLabel: "Ash-Sharh 94:5–6",
    arabicText: "فَإِنَّ مَعَ الْعُسْرِ يُسْرًا ۝ إِنَّ مَعَ الْعُسْرِ يُسْرًا",
    translation: "For indeed, with hardship comes ease. Indeed, with hardship comes ease.",
    audioUrl: null,
    attribution: "Quran 94:5–6",
  },
  {
    id: "quran-3-17",
    kind: "quran",
    sourceLabel: "Ali 'Imran 3:17",
    arabicText: "الصَّابِرِينَ وَالصَّادِقِينَ وَالْقَانِتِينَ وَالْمُنفِقِينَ وَالْمُسْتَغْفِرِينَ بِالْأَسْحَارِ",
    translation:
      "The patient, the true, the devoutly obedient, those who spend in the way of Allah, and those who seek forgiveness before dawn.",
    audioUrl: null,
    attribution: "Quran 3:17",
  },
  {
    id: "quran-17-79",
    kind: "quran",
    sourceLabel: "Al-Isra 17:79",
    arabicText: "وَمِنَ اللَّيْلِ فَتَهَجَّدْ بِهِ نَافِلَةً لَّكَ عَسَىٰ أَن يَبْعَثَكَ رَبُّكَ مَقَامًا مَّحْمُودًا",
    translation:
      "And from part of the night, pray with it as additional worship for you; it is expected that your Lord will resurrect you to a praised station.",
    audioUrl: null,
    attribution: "Quran 17:79",
  },
  {
    id: "quran-93-1-8",
    kind: "quran",
    sourceLabel: "Ad-Duha 93:1–8",
    arabicText:
      "وَالضُّحَىٰ ۝ وَاللَّيْلِ إِذَا سَجَىٰ ۝ مَا وَدَّعَكَ رَبُّكَ وَمَا قَلَىٰ ۝ وَلَلْآخِرَةُ خَيْرٌ لَّكَ مِنَ الْأُولَىٰ ۝ وَلَسَوْفَ يُعْطِيكَ رَبُّكَ فَتَرْضَىٰ ۝ أَلَمْ يَجِدْكَ يَتِيمًا فَآوَىٰ ۝ وَوَجَدَكَ ضَالًّا فَهَدَىٰ ۝ وَوَجَدَكَ عَائِلًا فَأَغْنَىٰ",
    translation:
      "By the morning brightness, and by the night when it grows still, your Lord has not forsaken you, nor has He become displeased. And the Hereafter is better for you than the first life. And your Lord is going to give you, and you will be satisfied. Did He not find you an orphan and give you shelter? And He found you lost and guided you, and He found you in need and made you self-sufficient.",
    audioUrl: null,
    attribution: "Quran 93:1–8",
  },
];

export const CURATED_PROPHETIC_DUAS: readonly QiyamPassage[] = [
  {
    id: "dua-tahajjud-praise",
    kind: "prophetic_dua",
    sourceLabel: "Opening Praise of Tahajjud",
    arabicText:
      "اللَّهُمَّ لَكَ الْحَمْدُ أَنْتَ قَيِّمُ السَّمَاوَاتِ وَالْأَرْضِ وَمَنْ فِيهِنَّ، وَلَكَ الْحَمْدُ أَنْتَ نُورُ السَّمَاوَاتِ وَالْأَرْضِ وَمَنْ فِيهِنَّ، وَلَكَ الْحَمْدُ أَنْتَ الْحَقُّ، وَوَعْدُكَ الْحَقُّ، وَلِقَاؤُكَ حَقٌّ، فَاغْفِرْ لِي مَا قَدَّمْتُ وَمَا أَخَّرْتُ، وَمَا أَسْرَرْتُ وَمَا أَعْلَنْتُ",
    translation:
      "O Allah, to You belongs all praise; You are the Sustainer of the heavens and the earth and whoever is in them. To You belongs all praise; You are the Light of the heavens and the earth and whoever is in them. You are the Truth, Your promise is true, and the meeting with You is true. So forgive me for what I have sent before and what I have left behind, what I have concealed and what I have declared.",
    transliteration:
      "Allāhumma laka al-ḥamdu anta qayyimu as-samāwāti wal-arḍi wa man fīhinn, wa laka al-ḥamdu anta nūru as-samāwāti wal-arḍi wa man fīhinn, wa laka al-ḥamdu anta al-ḥaqqu wa wa'duka al-ḥaqqu wa liqā'uka ḥaqq, faghfir lī mā qaddamtu wa mā akhkhartu wa mā asrartu wa mā a'lant.",
    audioUrl: null,
    attribution: "Sahih al-Bukhari 1120, Sahih Muslim 769",
  },
  {
    id: "dua-tahajjud-guidance",
    kind: "prophetic_dua",
    sourceLabel: "Seeking Guidance in Night Prayer",
    arabicText:
      "اللَّهُمَّ رَبَّ جِبْرَائِيلَ وَمِيكَائِيلَ وَإِسْرَافِيلَ، فَاطِرَ السَّمَاوَاتِ وَالْأَرْضِ، عَالِمَ الْغَيْبِ وَالشَّهَادَةِ، أَنْتَ تَحْكُمُ بَيْنَ عِبَادِكَ فِيمَا كَانُوا فِيهِ يَخْتَلِفُونَ، اهْدِنِي لِمَا اخْتُلِفَ فِيهِ مِنَ الْحَقِّ بِإِذْنِكَ، إِنَّكَ تَهْدِي مَنْ تَشَاءُ إِلَىٰ صِرَاطٍ مُسْتَقِيمٍ",
    translation:
      "O Allah, Lord of Jibril, Mikail, and Israfil, Creator of the heavens and the earth, Knower of the unseen and the seen, You judge between Your servants concerning that wherein they differ. Guide me to the truth in that wherein they differed, by Your permission; indeed You guide whom You will to a straight path.",
    transliteration:
      "Allāhumma rabba Jibrā'īla wa Mīkā'īla wa Isrāfīl, fāṭira as-samāwāti wal-arḍ, 'ālima al-ghaybi wash-shahādah, anta taḥkumu bayna 'ibādika fīmā kānū fīhi yakhtalifūn, ihdinī limakhtulifa fīhi mina al-ḥaqqi bi-idhnik, innaka tahdī man tashā'u ilā ṣirāṭin mustaqīm.",
    audioUrl: null,
    attribution: "Sahih Muslim 770",
  },
  {
    id: "dua-sayyid-al-istighfar",
    kind: "prophetic_dua",
    sourceLabel: "Master Supplication for Forgiveness",
    arabicText:
      "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَٰهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَىٰ عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ بِذَنْبِي فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ",
    translation:
      "O Allah, You are my Lord, there is no deity worthy of worship except You. You created me and I am Your servant, and I abide by Your covenant and promise as best I can. I seek refuge in You from the evil of what I have done. I acknowledge Your favor upon me and I acknowledge my sin, so forgive me, for none forgives sins except You.",
    transliteration:
      "Allāhumma anta rabbī lā ilāha illā ant, khalaqtanī wa ana 'abduk, wa ana 'alā 'ahdika wa wa'dika mastaṭa't, a'ūdhu bika min sharri mā ṣana't, abū'u laka bini'matika 'alayya wa abū'u bidhanbī faghfir lī, fa-innahu lā yaghfiru adh-dhunūba illā ant.",
    audioUrl: null,
    attribution: "Sahih al-Bukhari 6306",
  },
  {
    id: "dua-sujud-forgiveness",
    kind: "prophetic_dua",
    sourceLabel: "Supplication in Prostration",
    arabicText: "اللَّهُمَّ اغْفِرْ لِي ذَنْبِي كُلَّهُ، دِقَّهُ وَجِلَّهُ، وَأَوَّلَهُ وَآخِرَهُ، وَعَلَانِيَتَهُ وَسِرَّهُ",
    translation:
      "O Allah, forgive me all of my sins — the small and the great, the first and the last, the open and the secret.",
    transliteration:
      "Allāhumma aghfir lī dhanbī kullah, diqqahu wa jillah, wa awwalahu wa ākhirah, wa 'alāniyatahu wa sirrah.",
    audioUrl: null,
    attribution: "Sahih Muslim 483",
  },
  {
    id: "dua-witr-refuge",
    kind: "prophetic_dua",
    sourceLabel: "Refuge in Allah's Pleasure",
    arabicText:
      "اللَّهُمَّ إِنِّي أَعُوذُ بِرِضَاكَ مِنْ سَخَطِكَ، وَبِمُعَافَاتِكَ مِنْ عُقُوبَتِكَ، وَأَعُوذُ بِكَ مِنْكَ، لَا أُحْصِي ثَنَاءً عَلَيْكَ، أَنْتَ كَمَا أَثْنَيْتَ عَلَىٰ نَفْسِكَ",
    translation:
      "O Allah, I seek refuge in Your pleasure from Your anger, and in Your pardon from Your punishment, and I seek refuge in You from You. I cannot enumerate praise upon You; You are as You have praised Yourself.",
    transliteration:
      "Allāhumma innī a'ūdhu biriḍāka min sakhaṭik, wa bimu'āfātika min 'uqūbatik, wa a'ūdhu bika mink, lā uḥṣī thanā'an 'alayk, anta kamā athnayta 'alā nafsik.",
    audioUrl: null,
    attribution: "Sahih Muslim 486",
  },
  {
    id: "dua-light-heart",
    kind: "prophetic_dua",
    sourceLabel: "Light in the Heart Before Dawn",
    arabicText:
      "اللَّهُمَّ اجْعَلْ فِي قَلْبِي نُورًا، وَفِي بَصَرِي نُورًا، وَفِي سَمْعِي نُورًا، وَعَنْ يَمِينِي نُورًا، وَعَنْ يَسَارِي نُورًا، وَفَوْقِي نُورًا، وَتَحْتِي نُورًا، وَأَمَامِي نُورًا، وَخَلْفِي نُورًا، وَاجْعَلْ لِي نُورًا",
    translation:
      "O Allah, place light in my heart, light in my sight, light in my hearing, light on my right, light on my left, light above me, light beneath me, light before me, light behind me, and grant me light.",
    transliteration:
      "Allāhumma aj'al fī qalbī nūrā, wa fī baṣarī nūrā, wa fī sam'ī nūrā, wa 'an yamīnī nūrā, wa 'an yasārī nūrā, wa fawqī nūrā, wa taḥtī nūrā, wa amāmī nūrā, wa khalfī nūrā, waj'al lī nūrā.",
    audioUrl: null,
    attribution: "Sahih al-Bukhari 6316, Sahih Muslim 763",
  },
  {
    id: "dua-rabbana-hasanah",
    kind: "prophetic_dua",
    sourceLabel: "Good in Both Worlds",
    arabicText: "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
    translation:
      "Our Lord, grant us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
    transliteration:
      "Rabbanā ātinā fī ad-dunyā ḥasanatan wa fī al-ākhirati ḥasanatan wa qinā 'adhāba an-nār.",
    audioUrl: null,
    attribution: "Sahih al-Bukhari 6389, Sahih Muslim 2690",
  },
  {
    id: "dua-huda-tuqa",
    kind: "prophetic_dua",
    sourceLabel: "Guidance, Piety & Sufficiency",
    arabicText: "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْهُدَىٰ وَالتُّقَىٰ وَالْعَفَافَ وَالْغِنَىٰ",
    translation: "O Allah, I ask You for guidance, piety, chastity, and self-sufficiency.",
    transliteration: "Allāhumma innī as'aluka al-hudā wat-tuqā wal-'afāfa wal-ghinā.",
    audioUrl: null,
    attribution: "Sahih Muslim 2721",
  },
];

export const CURATED_QIYAM_PASSAGES: readonly QiyamPassage[] = [
  ...CURATED_QURAN_PASSAGES,
  ...CURATED_PROPHETIC_DUAS,
];

export const FALLBACK_CHARITY_CARD: OptionalCharityCard = {
  title: "Seal the night with hidden charity",
  subtitle: "Optional Ramadan giving — opens LaunchGood directly with zero payment handling here.",
  campaignName: "Explore verified Ramadan campaigns on LaunchGood",
  url: "https://www.launchgood.com/discover",
  source: "fallback",
};
