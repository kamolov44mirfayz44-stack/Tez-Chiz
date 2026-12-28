import type { WordItem } from "../types.ts";

export const WORD_BANK: WordItem[] = [
  { id: "quyosh", word: "Quyosh", hint: "sun with rays" },
  { id: "uy", word: "Uy", hint: "house with roof, door, and windows" },
  { id: "mushuk", word: "Mushuk", hint: "cat with pointy ears and whiskers" },
  { id: "daraxt", word: "Daraxt", hint: "tree with trunk and leafy crown" },
  { id: "baliq", word: "Baliq", hint: "fish swimming with tail fin" },
  { id: "gul", word: "Gul", hint: "flower with petals and stem" },
  { id: "mashina", word: "Mashina", hint: "car with two wheels and roof" },
  { id: "soat", word: "Soat", hint: "clock with round face and hands" },
  { id: "yulduz", word: "Yulduz", hint: "five-pointed star" },
  { id: "olma", word: "Olma", hint: "apple with stem and leaf" },
  { id: "chashka", word: "Chashka", hint: "cup or mug with handle" },
  { id: "ko'zoynak", word: "Ko'zoynak", hint: "eyeglasses with two lenses" },
  { id: "soyabon", word: "Soyabon", hint: "umbrella with curved handle" },
  { id: "kitob", word: "Kitob", hint: "open or closed book" },
  { id: "samolyot", word: "Samolyot", hint: "airplane with wings and tail" },
  { id: "velosiped", word: "Velosiped", hint: "bicycle with two wheels and handlebar" },
  { id: "qayiq", word: "Qayiq", hint: "boat or sailboat on water" },
  { id: "banan", word: "Banan", hint: "banana crescent fruit" },
  { id: "yurak", word: "Yurak", hint: "heart shape" },
  { id: "raketa", word: "Raketa", hint: "rocket ship pointing up" },
  { id: "gitara", word: "Gitara", hint: "guitar with neck and body" },
  { id: "kalit", word: "Kalit", hint: "key with ring head and teeth" },
  { id: "pichoq", word: "Qoshiq", hint: "spoon utensil" },
  { id: "qalam", word: "Qalam", hint: "pencil with sharp tip" },
  { id: "telefon", word: "Telefon", hint: "smartphone or telephone" },
  { id: "kompyuter", word: "Noutbuk", hint: "laptop computer open" },
  { id: "qalpoq", word: "Shlyapa", hint: "hat with brim" },
  { id: "stul", word: "Stul", hint: "chair with four legs and backrest" },
  { id: "stol", word: "Stol", hint: "table with flat top and legs" },
  { id: "eshik", word: "Eshik", hint: "door with doorknob" },
  { id: "oy", word: "Oy", hint: "crescent moon" },
  { id: "bulut", word: "Bulut", hint: "fluffy cloud" },
  { id: "chaqmoq", word: "Chaqmoq", hint: "lightning bolt zigzag" },
  { id: "kapalak", word: "Kapalak", hint: "butterfly with symmetric wings" },
  { id: "qush", word: "Qush", hint: "bird with beak and wings" },
  { id: "qo'ziqorin", word: "Qo'ziqorin", hint: "mushroom with cap and stem" },
  { id: "muzqaymoq", word: "Muzqaymoq", hint: "ice cream cone with scoop" },
  { id: "non", word: "Tort", hint: "birthday cake with candles" },
  { id: "pitsa", word: "Pitsa", hint: "pizza slice with toppings" },
  { id: "qorbobo", word: "Qorbobo", hint: "snowman made of stacked circles" },
  { id: "ko'prik", word: "Ko'prik", hint: "arch bridge over water" },
  { id: "narvon", word: "Narvon", hint: "ladder with horizontal rungs" },
];

export function pickRandomWords(count: number, excludeIds: string[] = []): WordItem[] {
  const pool = WORD_BANK.filter((item) => !excludeIds.includes(item.id));
  const source = pool.length >= count ? [...pool] : [...WORD_BANK];
  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [source[i], source[j]] = [source[j], source[i]];
  }
  return source.slice(0, count);
}
