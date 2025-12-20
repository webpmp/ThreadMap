
import { ThemeType, CharacterCard, Connection } from './types';

export const CARD_DIMENSIONS = {
  FRONT: { width: 360, height: 620 },
  BACK: { width: 1200, height: 950 },
  WHITEBOARD: { width: 360, height: 600 }
};

export const PLACEHOLDER_PAIRS = [
  { title: "Project Hail Mary by Andy Weir", topic: "Alien biology and interstellar survival" },
  { title: "Dune by Frank Herbert", topic: "Interstellar politics and ecological destiny" },
  { title: "The Hitchhiker’s Guide to the Galaxy by Douglas Adams", topic: "Cosmic absurdity and interstellar bureaucracy" },
  { title: "1984 by George Orwell", topic: "Totalitarian surveillance and thought control" },
  { title: "Ender’s Game by Orson Scott Card", topic: "Child soldiers in interstellar war" },
  { title: "Neuromancer by William Gibson", topic: "Cyberpunk hacking and AI intrigue" },
  { title: "Sapiens: A Brief History of Humankind by Yuval Noah Harari", topic: "Human evolution and cognitive revolutions" },
  { title: "A Brief History of Time by Stephen Hawking", topic: "Cosmology, black holes, and the universe" },
  { title: "Cosmos by Carl Sagan", topic: "Astronomy and humanity’s cosmic place" },
  { title: "The Immortal Life of Henrietta Lacks by Rebecca Skloot", topic: "Medical ethics and scientific exploitation" },
  { title: "Silent Spring by Rachel Carson", topic: "Environmental pesticides and ecology" }
];

export const getTagHighlightStyles = (tag: string) => {
  let hash = 0;
  for (let i = 0; i < tag.length; i++) {
    hash = tag.charCodeAt(i) + ((hash << 5) - hash);
  }
  const hue = Math.abs(hash * 137.5) % 360;
  return {
    bg: `hsl(${hue}, 75%, 45%)`,
    border: `hsl(${hue}, 75%, 35%)`,
  };
};

export const INITIAL_CARDS: CharacterCard[] = [
  {
    id: 'edmond',
    name: 'Edmond Dantès',
    age: '19/42',
    sex: 'M',
    location: 'Paris / Monte Cristo',
    description: 'The protagonist. A sailor unjustly imprisoned who escapes to seek revenge as the Count of Monte Cristo.',
    notes: 'Mastermind. Disguises: Sinbad, Abbé Busoni, Lord Wilmore.',
    imageUrl: 'https://i.etsystatic.com/51892067/r/il/aef4fc/6344751712/il_fullxfull.6344751712_bspj.jpg',
    importance: 1,
    pinColor: '#ef4444',
    position: { x: 10000 - 180, y: 10000 - 270 },
    isFlipped: false,
    tags: ['Protagonist', 'Avenger'],
    customFields: [
      { id: 'cf1', label: 'Alias', value: 'Sinbad the Sailor' },
      { id: 'cf2', label: 'Wealth', value: 'Infinite' }
    ]
  },
  {
    id: 'mercedes',
    name: 'Mercédès',
    age: '30s',
    sex: 'F',
    location: 'Paris',
    description: 'Edmond’s fiancée who married Fernand believing Edmond was dead.',
    notes: 'Recognized Edmond immediately. Mother of Albert.',
    imageUrl: '',
    importance: 2,
    pinColor: '#3b82f6',
    position: { x: 9200, y: 10000 },
    isFlipped: false,
    tags: ['Innocent', 'Family'],
    customFields: []
  },
  {
    id: 'fernand',
    name: 'Fernand Mondego',
    age: '40s',
    sex: 'M',
    location: 'Paris',
    description: 'Count de Morcerf. Betrayed Edmond to marry Mercédès.',
    notes: 'Military traitor. Killed Ali Pasha.',
    imageUrl: '',
    importance: 2,
    pinColor: '#000000',
    position: { x: 9200, y: 9200 },
    isFlipped: false,
    tags: ['Antagonist', 'Traitor'],
    customFields: [{ id: 'cf1', label: 'Crime', value: 'Treason' }]
  },
  {
    id: 'faria',
    name: 'Abbé Faria',
    age: 'Deceased',
    sex: 'M',
    location: 'Chateau d\'If',
    description: 'The "Mad Priest" who educates Edmond and reveals the Spada treasure location.',
    notes: 'Spiritual father to Edmond.',
    imageUrl: '',
    importance: 2,
    pinColor: '#f59e0b',
    position: { x: 10000, y: 11000 },
    isFlipped: false,
    tags: ['Mentor', 'Prisoner'],
    customFields: [{ id: 'cf1', label: 'Legacy', value: 'Spada Treasure' }]
  },
  {
    id: 'danglars',
    name: 'Baron Danglars',
    age: '40s',
    sex: 'M',
    location: 'Paris',
    description: 'Ship’s supercargo who wrote the letter denouncing Edmond out of professional jealousy.',
    notes: 'Obsessed with money. Wealthy banker.',
    imageUrl: '',
    importance: 2,
    pinColor: '#000000',
    position: { x: 10000, y: 9000 },
    isFlipped: false,
    tags: ['Antagonist', 'Greed'],
    customFields: []
  },
  {
    id: 'villefort',
    name: 'Gérard de Villefort',
    age: '40s',
    sex: 'M',
    location: 'Paris',
    description: 'Deputy Crown Prosecutor who imprisoned Edmond to protect his father.',
    notes: 'Cold, calculating. Father of Valentine.',
    imageUrl: '',
    importance: 2,
    pinColor: '#000000',
    position: { x: 10800, y: 9200 },
    isFlipped: false,
    tags: ['Antagonist', 'Law'],
    customFields: []
  },
  {
    id: 'albert',
    name: 'Albert de Morcerf',
    age: '20s',
    sex: 'M',
    location: 'Paris',
    description: 'Son of Fernand and Mercédès. Befriended by the Count in Rome.',
    notes: 'Honorable. Challenges the Count but apologizes.',
    imageUrl: '',
    importance: 2,
    pinColor: '#3b82f6',
    position: { x: 8400, y: 10000 },
    isFlipped: false,
    tags: ['Family', 'Noble'],
    customFields: []
  },
  {
    id: 'haydee',
    name: 'Haydée',
    age: '20s',
    sex: 'F',
    location: 'Paris',
    description: 'Daughter of Ali Pasha. The Count’s ward and love interest.',
    notes: 'Testifies against Fernand.',
    imageUrl: '',
    importance: 2,
    pinColor: '#ec4899',
    position: { x: 10800, y: 10000 },
    isFlipped: false,
    tags: ['Love Interest', 'Witness'],
    customFields: []
  }
];

export const INITIAL_CONNECTIONS: Connection[] = [
  { id: 'c1', fromId: 'edmond', toId: 'mercedes', fromAnchor: 'top', toAnchor: 'bottom', color: '#ef4444', strength: 1, label: 'Ex-Fiancé' },
  { id: 'c2', fromId: 'edmond', toId: 'fernand', fromAnchor: 'top', toAnchor: 'bottom', color: '#000000', strength: 1, label: 'Revenge' },
  { id: 'c3', fromId: 'edmond', toId: 'danglars', fromAnchor: 'top', toAnchor: 'bottom', color: '#000000', strength: 1, label: 'Revenge' },
  { id: 'c4', fromId: 'edmond', toId: 'villefort', fromAnchor: 'top', toAnchor: 'bottom', color: '#000000', strength: 1, label: 'Revenge' },
  { id: 'c6', fromId: 'edmond', toId: 'faria', fromAnchor: 'bottom', toAnchor: 'top', color: '#f59e0b', strength: 1, label: 'Mentor' },
  { id: 'c7', fromId: 'fernand', toId: 'mercedes', fromAnchor: 'bottom', toAnchor: 'top', color: '#3b82f6', strength: 1, label: 'Married' },
  { id: 'c8', fromId: 'mercedes', toId: 'albert', fromAnchor: 'bottom', toAnchor: 'top', color: '#3b82f6', strength: 1, label: 'Mother' },
  { id: 'c9', fromId: 'fernand', toId: 'albert', fromAnchor: 'bottom', toAnchor: 'top', color: '#3b82f6', strength: 1, label: 'Father' },
  { id: 'c10', fromId: 'edmond', toId: 'haydee', fromAnchor: 'bottom', toAnchor: 'top', color: '#ec4899', strength: 1, label: 'Love/Protector' },
  { id: 'c11', fromId: 'haydee', toId: 'fernand', fromAnchor: 'top', toAnchor: 'bottom', color: '#000000', strength: 1, label: 'Killed Father' },
];

export const GATSBY_CARDS: CharacterCard[] = [
  {
    id: 'gatsby',
    name: 'Jay Gatsby',
    age: '32',
    sex: 'M',
    location: 'West Egg',
    description: 'The protagonist. A mysterious millionaire known for his lavish parties, driven by an obsessive love for Daisy Buchanan.',
    notes: 'Stares at the Green Light. Real name James Gatz.',
    imageUrl: '',
    importance: 1,
    pinColor: '#f59e0b',
    position: { x: 10000, y: 10000 },
    isFlipped: false,
    tags: ['Protagonist', 'Dreamer'],
    customFields: [{ id: 'cf1', label: 'Symbol', value: 'Green Light' }]
  },
  {
    id: 'nick',
    name: 'Nick Carraway',
    age: '29',
    sex: 'M',
    location: 'West Egg / New York',
    description: 'The narrator. A Yale graduate from the Midwest who moves to New York to sell bonds.',
    notes: 'Observant, reserved in judgment.',
    imageUrl: '',
    importance: 2,
    pinColor: '#3b82f6',
    position: { x: 9400, y: 10600 },
    isFlipped: false,
    tags: ['Narrator', 'Outsider'],
    customFields: []
  },
  {
    id: 'daisy',
    name: 'Daisy Buchanan',
    age: '20s',
    sex: 'F',
    location: 'East Egg',
    description: 'A beautiful socialite, cousin to Nick, and Gatsby\'s lost love. Married to Tom Buchanan.',
    notes: 'Voice sounds like money.',
    imageUrl: '',
    importance: 2,
    pinColor: '#ec4899',
    position: { x: 10600, y: 10600 },
    isFlipped: false,
    tags: ['Love Interest', 'Elite'],
    customFields: []
  },
  {
    id: 'tom',
    name: 'Tom Buchanan',
    age: '30s',
    sex: 'M',
    location: 'East Egg',
    description: 'Daisy\'s immensely wealthy, arrogant husband. A former football star with a cruel disposition.',
    notes: 'Having an affair with Myrtle Wilson.',
    imageUrl: '',
    importance: 2,
    pinColor: '#000000',
    position: { x: 11200, y: 11200 },
    isFlipped: false,
    tags: ['Antagonist', 'Brute'],
    customFields: []
  },
  {
    id: 'myrtle',
    name: 'Myrtle Wilson',
    age: '30s',
    sex: 'F',
    location: 'Valley of Ashes',
    description: 'Tom\'s mistress and wife of George Wilson. Seeks to escape her social class.',
    notes: 'Energetic and vital.',
    imageUrl: '',
    importance: 2,
    pinColor: '#ef4444',
    position: { x: 10900, y: 11400 },
    isFlipped: false,
    tags: ['Mistress', 'Tragic'],
    customFields: []
  },
  {
    id: 'jordan',
    name: 'Jordan Baker',
    age: '20s',
    sex: 'F',
    location: 'New York',
    description: 'Daisy\'s friend and a cynical professional golfer. Briefly involved with Nick.',
    notes: 'Incurably dishonest.',
    imageUrl: '',
    importance: 2,
    pinColor: '#10b981',
    position: { x: 9100, y: 11400 },
    isFlipped: false,
    tags: ['Friend', 'Modernist'],
    customFields: []
  }
];

export const GATSBY_CONNECTIONS: Connection[] = [
  { id: 'gc1', fromId: 'gatsby', toId: 'daisy', fromAnchor: 'top', toAnchor: 'top', color: '#f59e0b', strength: 5, label: 'Obsessive Love' },
  { id: 'gc2', fromId: 'nick', toId: 'gatsby', fromAnchor: 'top', toAnchor: 'bottom', color: '#3b82f6', strength: 2, label: 'Neighbors' },
  { id: 'gc3', fromId: 'daisy', toId: 'tom', fromAnchor: 'bottom', toAnchor: 'bottom', color: '#000000', strength: 4, label: 'Married' },
  { id: 'gc4', fromId: 'tom', toId: 'myrtle', fromAnchor: 'bottom', toAnchor: 'top', color: '#ef4444', strength: 3, label: 'Affair' },
  { id: 'gc5', fromId: 'nick', toId: 'jordan', fromAnchor: 'bottom', toAnchor: 'top', color: '#10b981', strength: 2, label: 'Dating' },
  { id: 'gc6', fromId: 'nick', toId: 'daisy', fromAnchor: 'top', toAnchor: 'bottom', color: '#3b82f6', strength: 1, label: 'Cousins' }
];

export const THEME_STYLES: Record<ThemeType, string> = {
  [ThemeType.CORKBOARD]: 'radial-gradient(#a27b5c 10%, transparent 11%), radial-gradient(#a27b5c 10%, transparent 11%)',
  [ThemeType.WHITEBOARD]: 'radial-gradient(circle at 60% 30%, #ffffff 0%, #f1f5f9 60%, #e2e8f0 100%)',
  [ThemeType.CHALKBOARD]: 'radial-gradient(circle at center, #3a3a3a 0%, #222 100%)',
  [ThemeType.CUSTOM]: '',
};

export const THEME_BG_COLORS: Record<ThemeType, string> = {
  [ThemeType.CORKBOARD]: '#dcd3c8',
  [ThemeType.WHITEBOARD]: '#ffffff',
  [ThemeType.CHALKBOARD]: '#222222',
  [ThemeType.CUSTOM]: '#1a1a1a',
};

export const THEME_SIZES: Record<ThemeType, string> = {
  [ThemeType.CORKBOARD]: '20px 20px',
  [ThemeType.WHITEBOARD]: 'cover',
  [ThemeType.CHALKBOARD]: 'cover',
  [ThemeType.CUSTOM]: 'cover',
};
