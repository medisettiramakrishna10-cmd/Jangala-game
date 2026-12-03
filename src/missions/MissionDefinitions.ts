export interface MissionDefinition {
  id: number;
  code: string;
  title: string;
  teluguTitle: string;
  summary: string;
  rewardCoins: number;
  unlockVehicle?: string;
  comedyCompletionLine: string;
}

export const MISSION_DEFINITIONS: MissionDefinition[] = [
  {
    id: 1,
    code: 'M01',
    title: 'The Grand Entry',
    teluguTitle: 'గ్రాండ్ ఎంట్రీ',
    summary: 'Walk through the village arch and greet Ramu at the Tea Stall.',
    rewardCoins: 150,
    comedyCompletionLine: 'అబ్బబ్బా... ఏం ఎంట్రీ రా బాబు! టీ ఫ్రీ!',
  },
  {
    id: 2,
    code: 'M02',
    title: 'Tea Master',
    teluguTitle: 'టీ మాస్టర్',
    summary: 'Collect hot tea from Ramu and deliver it to 3 villagers across the village.',
    rewardCoins: 220,
    comedyCompletionLine: 'జంగాలా టీ ఎక్స్‌ప్రెస్! మనోడు మామూలోడు కాదు!',
  },
  {
    id: 3,
    code: 'M03',
    title: 'The Missing Motorcycle',
    teluguTitle: 'కనిపించని బైక్',
    summary: 'Search the village market & lanes to find Jangala’s Royal Bike and unlock riding!',
    rewardCoins: 300,
    unlockVehicle: 'jangala_motorcycle',
    comedyCompletionLine: 'రాయల్ బైక్ దొరికేసింది! ఇక ఊరంతా రచ్చ రచ్చే!',
  },
  {
    id: 4,
    code: 'M04',
    title: 'Biryani Challenge',
    teluguTitle: 'బిర్యానీ ఛాలెంజ్',
    summary: 'Pick up a hot Dum Biryani parcel from Nawab Hotel and deliver it to the Temple before time runs out!',
    rewardCoins: 350,
    comedyCompletionLine: 'వేడి వేడి బిర్యానీ టైమ్‌కి చేరింది! సూపర్ స్పీడ్!',
  },
  {
    id: 5,
    code: 'M05',
    title: 'Village Cricket',
    teluguTitle: 'ఊరి క్రికెట్',
    summary: 'Head to the Cricket Ground and smash massive sixes in the timing-based cricket challenge!',
    rewardCoins: 400,
    comedyCompletionLine: 'సిక్సర్ల వర్షం! మన ఊరి ధోని జంగాలా!',
  },
  {
    id: 6,
    code: 'M06',
    title: 'Auto Adventure',
    teluguTitle: 'ఆటో అడ్వెంచర్',
    summary: 'Hop into Srinu’s Auto-Rickshaw and give a joyful ride from Bus Stop to Temple & Festival Ground.',
    rewardCoins: 420,
    comedyCompletionLine: 'ఆటో శ్రీనుకే షాక్ ఇచ్చావ్ రా జంగాలా!',
  },
  {
    id: 7,
    code: 'M07',
    title: 'Market Madness',
    teluguTitle: 'సంత సందడి',
    summary: 'Collect festival supplies from the Village Market, Sri Lakshmi Grocery, and Ramu Tea Stall.',
    rewardCoins: 450,
    comedyCompletionLine: 'షాపింగ్ కింగ్ జంగాలా! అన్నీ ఫటాఫట్ తెచ్చేశావ్!',
  },
  {
    id: 8,
    code: 'M08',
    title: 'Festival Dance',
    teluguTitle: 'జాతర డ్యాన్స్',
    summary: 'Go to the Festival Ground and rock the rhythm-based Telugu folk dance mini-game!',
    rewardCoins: 500,
    comedyCompletionLine: 'దప్పు దరువుకి మాస్ స్టెప్పులు! ఊరంతా ఫిదా!',
  },
  {
    id: 9,
    code: 'M09',
    title: 'The Great Village Race',
    teluguTitle: 'గ్రామ బైక్ రేస్',
    summary: 'Mount your motorcycle and tear through all 6 checkpoints around the village before the timer ends!',
    rewardCoins: 650,
    comedyCompletionLine: 'ఊరి రేసింగ్ ఛాంపియన్! మనోడు మామూలోడు కాదు!',
  },
  {
    id: 10,
    code: 'M10',
    title: 'Jangala The Legend',
    teluguTitle: 'జంగాలా — మన ఊరి లెజెండ్!',
    summary: 'Arrive at the Festival Ground for the grand village celebration with fireworks and dancing!',
    rewardCoins: 1000,
    comedyCompletionLine: 'జంగాలా — మన ఊరి లెజెండ్! ఊరంతా నీ గురించే మాట్లాడుకుంటున్నారు!',
  },
];

export function getMissionDef(id: number): MissionDefinition {
  return MISSION_DEFINITIONS.find((m) => m.id === id) || MISSION_DEFINITIONS[0];
}
