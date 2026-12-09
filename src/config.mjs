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

// About page text (from the rabbi). Each section: optional heading + paragraphs.
export const ABOUT = {
  photo: 'rabbi.jpg', // in src/assets/
  lead: 'הרב גל מיכאלי הוא רב, מחבר ספרים תורניים, העוסק בהוראת התורה, בהלכה למעשה ובהפצת פנימיות התורה.',
  sections: [
    { title: 'דרכו בתורה', paras: ['את דרכו התורנית למד אצל הגאון הרב מאיר אהרון זצ"ל ורבנים נוספים. הוסמך לרבנות על ידי הגאון הרב שלמה גלעדי שליט"א והגאון הרב יהודה ליב נחמנסון שליט"א, ומחזיק בכושר לרב עיר מטעם הרבנות הראשית לישראל.'] },
    { title: 'פעילותו כיום', paras: ['כיום משמש כרב כולל "אור יעקב" וכר"מ בישיבה, ועוסק בהוראת התורה, העמדת תלמידים ורבנים מורי הוראה, הפצת יהדות, תורה, הלכה ופנימיות התורה, עריכת שיעורים והתוועדויות, סידור חופה וקידושין, אזכרות ועוד.'] },
  ],
  books: [
    { title: 'פסקי נדה', slug: 'piskei-nida', text: 'הלכות טהרה למעשה על סדר השולחן ערוך, הכולל בירור והכרעה הלכתית בהתאם למנהגי בני ספרד, אשכנז וחב"ד.' },
    { title: 'המדריך המקוצר לאבל', text: 'קיצור הלכות אבלות בלשון קלה ובהירה, השווה לכל נפש, על פי מנהגי בני ספרד ובהתאם לפסקי מרן רבנו עובדיה יוסף זצ"ל.' },
  ],
  closing: 'פעילותו התורנית מבקשת לשלב בין עיון מעמיק במקורות, דיוק הלכתי והנגשת דברי התורה לכלל הציבור, מתוך שאיפה להרבות תורה, להעמיק את ידיעת ההלכה ולחבר את הלומדים לעולמה העשיר והפנימי של תורת ישראל.',
};

export const SITE = {
  name: 'התורה המשמחת',
  tagline: 'שיעורי חסידות מאת הרב גל מיכאלי',
  rabbi: 'הרב גל מיכאלי',
  heroText: 'שיעורי חסידות מעמיקים, מונגשים בצורה ברורה ומאירה, המונגשת גם ללומדים ללא רקע בלימוד פנימיות התורה.',
  // Shown under the home page text ('' hides it).
  schedule: 'השיעורים נמסרים בכל יום בכולל "אור יעקב" ברחובות בשעה 9:00',
  credit: 'הקמת האתר: מנחם כהן',
  // Show the About page (set to false to hide it).
  showAbout: true,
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
