import { ExpressionId } from '../store/GameStore';

export interface TeluguLine {
  speaker: string;
  telugu: string;
  english: string;
  expression: ExpressionId;
}

export const COMEDY_DIALOGUES: Record<string, TeluguLine[]> = {
  grand_entry: [
    {
      speaker: 'రాము (Tea Master)',
      telugu: 'ఏంటి మావా... మనోడు వచ్చేశాడు! అబ్బబ్బా... ఏం ఎంట్రీ రా బాబు!',
      english: 'Hey buddy... our legend has arrived! Oh man, what an entry!',
      expression: 'laugh',
    },
    {
      speaker: 'రాము (Tea Master)',
      telugu: 'అరేయ్ జంగాలా... టీ తాగి వెళ్ళరా! నువ్వు వస్తేనే ఈ ఊరికి కళ వస్తుంది!',
      english: 'Hey Jangala, have a hot tea before you go! This village comes alive when you arrive!',
      expression: 'smile',
    },
  ],
  tea_master: [
    {
      speaker: 'రాము (Tea Master)',
      telugu: 'జంగాలా! మన పెద్దాయన, ఆటో శ్రీను, మరియు బార్బర్ రాజు గారికి ఈ వేడి టీలు ఇచ్చి రా!',
      english: 'Jangala! Deliver these hot teas to the Village Elder, Auto Srinu, and Barber Raju!',
      expression: 'smile',
    },
  ],
  tea_delivery_reactions: [
    {
      speaker: 'పెద్దాయన (Village Elder)',
      telugu: 'అబ్బో! మనోడు మామూలోడు కాదు! టైమ్‌కి వేడి టీ తెచ్చావు బాబు!',
      english: 'Whoa! Our guy is no ordinary hero! Brought hot tea right on time!',
      expression: 'laugh',
    },
    {
      speaker: 'ఆటో శ్రీను (Auto Driver)',
      telugu: 'జంగాలా... నీ స్పీడ్ ముందు నా ఆటో కూడా పనిచేయదురా బాబు!',
      english: 'Jangala... even my auto-rickshaw cannot beat your speed!',
      expression: 'wink',
    },
    {
      speaker: 'రాజా (Barber)',
      telugu: 'నీ మీసం స్టైల్‌కి, నీ టీ సర్వీస్‌కి ఫుల్ మార్కులు జంగాలా!',
      english: 'Full marks for both your moustache style and your tea service, Jangala!',
      expression: 'smile',
    },
  ],
  missing_bike: [
    {
      speaker: 'జంగాలా',
      telugu: 'అరే నా రాయల్ బైక్ ఎక్కడ పార్క్ చేశాను?! సంత బజార్ దగ్గర మర్చిపోయానా?!',
      english: 'Hey, where did I park my Royal Bike?! Did I leave it near the Village Market?!',
      expression: 'surprise',
    },
  ],
  bike_found: [
    {
      speaker: 'జంగాలా',
      telugu: 'దొరికేసింది! ఇక ఊరంతా రయ్ రయ్ మంటూ తిరిగేద్దాం! మనోడు మామూలోడు కాదు!',
      english: 'Found it! Now let us cruise all around the village! Our guy is unstoppable!',
      expression: 'wink',
    },
  ],
  biryani_start: [
    {
      speaker: 'నవాబ్ (Biryani Hotel)',
      telugu: 'జంగాలా! వేడి వేడి దమ్ బిర్యానీ పార్సెల్ రెడీ! చల్లారకముందే దేవాలయం దగ్గర పెద్దాయనకి ఇచ్చి రా!',
      english: 'Jangala! Piping hot Dum Biryani parcel is ready! Deliver it to the Temple before it cools!',
      expression: 'shout',
    },
  ],
  cricket_start: [
    {
      speaker: 'రవి (Cricket Captain)',
      telugu: 'జంగాలా మావా! లాస్ట్ ఓవర్‌లో 3 సిక్సర్లు కావాలి! నువ్వే మన ఊరి ధోని!',
      english: 'Jangala bro! We need 3 sixes in the last over! You are our village Dhoni!',
      expression: 'laugh',
    },
  ],
  auto_adventure: [
    {
      speaker: 'ఆటో శ్రీను (Auto Driver)',
      telugu: 'నా ఆటోలో కొంచెం టెస్ట్ డ్రైవ్ చేసి, బస్ స్టాప్ నుండి టెంపుల్ దాకా ప్రయాణికుడిని దింపుతావా మావా?',
      english: 'Take my auto for a fun ride and drop our passenger from the Bus Stop to the Temple, buddy?',
      expression: 'wink',
    },
  ],
  market_madness: [
    {
      speaker: 'లక్ష్మి (Shopkeeper)',
      telugu: 'జంగాలా! సంతలో టమాటాలు, కిరాణాలో బెల్లం, టీ స్టాల్‌లో బిస్కెట్లు పట్టుకురా! పండగ ఏర్పాట్లు చేయాలి!',
      english: 'Jangala! Grab tomatoes at the Market, jaggery at the Grocery, and biscuits at the Tea Stall for the festival!',
      expression: 'think',
    },
  ],
  festival_dance: [
    {
      speaker: 'జాతర డ్యాన్స్ మాస్టర్',
      telugu: 'దప్పు కొట్టండి రా! జంగాలా స్టెప్పులు చూస్తే ఊరంతా ఊగిపోవాలి!',
      english: 'Beat the dappu drums! When Jangala dances, the whole village must shake!',
      expression: 'laugh',
    },
  ],
  village_race: [
    {
      speaker: 'ఆటో శ్రీను (Auto Driver)',
      telugu: 'రెడీయా జంగాలా? ఊరి చుట్టూ 6 చెక్‌పాయింట్లు దాటి నీ బైక్ పవర్ చూపించు!',
      english: 'Ready Jangala? Hit all 6 checkpoints around the village and show your bike power!',
      expression: 'shout',
    },
  ],
  finale_legend: [
    {
      speaker: 'ఊరి ప్రజలు (Villagers)',
      telugu: 'ఊరంతా నీ గురించే మాట్లాడుకుంటున్నారు! జంగాలా... నీ టాలెంట్ మామూలుగా లేదుగా! మన ఊరి లెజెండ్!',
      english: 'The entire village is talking about you! Jangala, your talent is next level! Our Village Legend!',
      expression: 'laugh',
    },
  ],
  casual_banter: [
    {
      speaker: 'గ్రామస్తుడు (Villager)',
      telugu: 'ఏంటి మావా... మనోడు వచ్చేశాడు!',
      english: 'Hey buddy... our man has arrived!',
      expression: 'smile',
    },
    {
      speaker: 'రైతు (Farmer)',
      telugu: 'జంగాలా... నీ టాలెంట్ మామూలుగా లేదుగా!',
      english: 'Jangala... your talent is truly extraordinary!',
      expression: 'laugh',
    },
    {
      speaker: 'పెద్దాయన (Elder)',
      telugu: 'ఊరంతా నీ గురించే మాట్లాడుకుంటున్నారు!',
      english: 'The whole village is talking about you!',
      expression: 'smile',
    },
    {
      speaker: 'టీ మాస్టర్ (Ramu)',
      telugu: 'అరేయ్ జంగాలా... టీ తాగి వెళ్ళరా!',
      english: 'Hey Jangala... drink a cup of tea before you leave!',
      expression: 'wink',
    },
    {
      speaker: 'కుర్రాడు (Youth)',
      telugu: 'అబ్బబ్బా... ఏం ఎంట్రీ రా బాబు! సూపర్ స్టైల్!',
      english: 'Whoa... what a grand entry! Super style!',
      expression: 'surprise',
    },
  ],
  dance_reaction: [
    {
      speaker: 'ఊరి ప్రజలు',
      telugu: 'వావ్ జంగాలా! మాస్ స్టెప్పులు అదరగొట్టావ్!',
      english: 'Wow Jangala! You rocked those mass dance steps!',
      expression: 'laugh',
    },
  ],
};

export function pickRandomCasualLine(): TeluguLine {
  const list = COMEDY_DIALOGUES.casual_banter;
  return list[Math.floor(Math.random() * list.length)];
}
