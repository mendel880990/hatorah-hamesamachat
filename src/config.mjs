// Site settings: edit here to change names, texts or topic order.
export const CHANNEL_ID = 'UC_UZr2YJwgLNFE2Cy-HXdUg';

// Books page. To add a book: put its picture in src/assets/books/ and add an entry here.
export const BOOKS = [
  {
    slug: 'piskei-nida',
    title: 'פסקי נדה',
    subtitle: 'הלכה למעשה',
    image: 'books/piskei-nida.jpg',
    imageAlt: 'מודעה לספר פסקי נדה – הלכה למעשה, מנהגי בני ספרד, אשכנז וחב"ד, במחיר 40 ש"ח',
    intro: 'המפתח לידיעה ברורה ומעשית של דיני נדה – על פי כל השיטות.',
    points: [
      'מאסף את כל השיטות מספרי פוסקי זמנינו, על סדר הסעיפים בשולחן ערוך.',
      'לבני ספרד (הרב עובדיה יוסף, הרב מרדכי אליהו ועוד), לבני אשכנז (שבט הלוי, הרב קרליץ ועוד) ולחב"ד.',
      'מבחין בכל הלכה אם יש מנהג קבוע לקהילה מסוימת.',
      'מומלץ במיוחד למורי הוראה, אברכים, מדריכי חתנים ולומדים.',
    ],
    price: '40 ש"ח',
    where: 'נקודות מכירה בפריסה ארצית',
    phone: '0542393733',
  },
];

export const SITE = {
  name: 'התורה המשמחת',
  tagline: 'שיעורי חסידות מאת הרב גל מיכאלי',
  rabbi: 'הרב גל מיכאלי',
  heroText: 'שיעורים מסודרים בתניא, בספרי חסידות, בהלכה ובמועדים. לומדים בקצב שלך, מכל מקום.',
  credit: 'הקמת האתר: מנחם כהן',
  // About page is hidden until the rabbi sends the text and books. Set to true to show it.
  showAbout: false,
  heroTitle: 'שיעורי חסידות והלכה',
  heroTitleAccent: 'מאת הרב גל מיכאלי',
  // Full public address, used for share previews. Change when a domain is added.
  url: 'https://mendel880990.github.io/hatorah-hamesamachat/',
  youtube: 'https://www.youtube.com/channel/UC_UZr2YJwgLNFE2Cy-HXdUg?sub_confirmation=1',
};

// English web addresses for each playlist (matched by words in its YouTube title).
// The first match wins; a playlist with no match gets its YouTube id as its address.
export const TOPIC_SLUGS = [
  ['למתחילים', 'beginners'],
  ['אגרת התשובה', 'igeret-hateshuva'],
  ['שער היחוד', 'shaar-hayichud'],
  ['ומעין', 'kuntres-umaayan'],
  ['החלצו', 'kuntres-hechaltzu'],
  ['דרך מצוותיך', 'derech-mitzvosecha'],
  ['אנא נסיב', 'ana-nasiv-malka'],
  ['התוועדויות', 'hitvaaduyot'],
  ['מועדים', 'moadim'],
  ['הלכה', 'halacha'],
  ['תניא', 'tanya'],
];

// Our own description for a topic, in place of the one written on YouTube ('' shows none).
export const TOPIC_DESCRIPTIONS = {
  tanya: 'ליקוטי אמרים – ספר התניא, פרק אחר פרק.',
};

// Topics to show first, in this order (by address). The rest follow in YouTube's order.
export const TOPIC_ORDER = ['beginners', 'tanya', 'igeret-hateshuva', 'shaar-hayichud'];

// Lessons that belong to no playlist are gathered here.
export const MORE_TOPIC = { slug: 'more', title: 'שיעורים נוספים', description: 'שיעורים שאינם חלק מסדרה.' };
