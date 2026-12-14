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
    intro: 'לומד הלכות טהרה ורוצה לדעת מה נפסק למעשה?',
    paras: [
      'ספר פסקי נדה מאסף את הכרעות פוסקי זמנינו לעדות השונות, על סדר השלחן ערוך, בתוספת הנידונים שהתחדשו בדורינו.',
      'מלבד דברי גדולי הפוסקים הקדמונים, הספר מאסף מתוך ספרי גדולי זמנינו: הרב עובדיה יוסף (וספרי בניו, ילקוט טהרה וטהרת הבית הקצר), הרב מרדכי אליהו, שבט הלוי, הרב קרליץ, הרב פנירי, טהרה כהלכה ועוד.',
      'בכל סעיף ישנה הבחנה האם יש חילוקי דעות בין הפוסקים, מה כל אחד הכריע, והאם יש מנהג קבוע לעדה מסויימת (בדגש על בני ספרד, אשכנז וחב"ד), או שדברי הפוסקים אמורים לכל השיטות.',
      'הספר ערוך בצורה מתומצתת, מעשית וברורה, בלשון קלה שמובנת גם למי שלא בקיא בספרי הפוסקים, בכלי מפואר ומאיר עיניים.',
    ],
    pointsTitle: 'מומלץ במיוחד',
    points: [
      'לאברכים שלומדים הלכות נדה על הסדר ורוצים לדעת את ההלכה למעשה לכל עדה כשיטתה (שכידוע כל ספר כותב רק את שיטתו, או לא מדייק בשיטת העדה השניה).',
      'לרבנים, מוצי"ם, מדריכי חתנים וכלות, שמורים הלכה לציבור מעדות שונות.',
    ],
    sellers: [
      ['אופקים', '0526536732'], ['אשדוד', '0556784471'], ['חריש', '0535306078'], ['ירושלים', '0525253767'],
      ['כפר חב"ד', '0544729866'], ['לוד', '0587071995'], ['נתניה', '0542031995'], ['פתח תקווה', '0584868770'],
      ['קרית מלאכי', '0528867107'], ['רבבה (שומרון)', '0524600874'], ['רחובות', '0542393733'],
    ],
    price: '40 ש"ח',
    where: 'נקודות מכירה בפריסה ארצית',
    phone: '0542393733',
  },
];

// Free downloads on the books page. Files live in src/assets/books/.
export const DOWNLOADS = [
  {
    slug: 'hamadrich-laavel',
    title: 'המדריך המקוצר לאבל',
    subtitle: 'הספר המלא',
    text: 'קיצור הלכות אבלות בלשון קלה ובהירה, השווה לכל נפש, על פי מנהגי בני ספרד ובהתאם לפסקי מרן רבנו עובדיה יוסף זצ"ל.',
    file: 'books/hamadrich-laavel.pdf',
    cover: 'books/cover-hamadrich-laavel.jpg',
    pages: 146,
    downloadName: 'המדריך המקוצר לאבל.pdf',
  },
  {
    slug: 'piskei-nida-excerpt',
    title: 'פסקי נדה',
    subtitle: 'תדפיס מתוך הספר',
    text: 'טעימה מתוך הספר: הלכות טהרה למעשה על סדר השולחן ערוך, לפי מנהגי בני ספרד, אשכנז וחב"ד.',
    file: 'books/piskei-nida-excerpt.pdf',
    cover: 'books/cover-piskei-nida-excerpt.jpg',
    pages: 42,
    downloadName: 'פסקי נדה - תדפיס.pdf',
  },
];

// Booklets (קונטרסים) for free download, shown on the books page in their own section.
// Title and subtitle are as printed on each booklet's first page.
export const BOOKLETS = [
  { slug: 'tekiat-shofar', title: 'תקיעת שופר – הלכה למעשה', subtitle: 'הלכות פסוקות בלשון קלה וברורה, עם דגש לאופן התקיעה לזיכוי הרבים',
    text: 'על פי השיטות השונות (ש"ע, רמ"א, שועה"ר, משנ"ב, הגר"ע יוסף ופסקי אחרונים). נספח: מנהגי חב"ד.', file: 'books/kuntres-tekiat-shofar.pdf', cover: 'books/cover-kuntres-tekiat-shofar.jpg', pages: 11, downloadName: 'תקיעת שופר הלכה למעשה.pdf' },
  { slug: 'shofarot', title: 'שופרות כשרים ופסולים', subtitle: 'פסקי דינים למקרים שונים',
    text: 'על פי השלחן ערוך, רמ"א, שועה"ר, משנ"ב והגר"ע יוסף, עם תוספות מפסקי אחרונים.', file: 'books/kuntres-shofarot.pdf', cover: 'books/cover-kuntres-shofarot.jpg', pages: 5, downloadName: 'שופרות כשרים ופסולים.pdf' },
  { slug: 'megila', title: 'קריאת מגילה – הלכות מעשיות', subtitle: 'הלכות פסוקות בלשון קלה וברורה, עם דגש לאופן הקריאה לזיכוי הרבים ולבני הבית',
    text: 'על פי השיטות השונות (ש"ע, רמ"א, שועה"ר, משנ"ב, הגר"ע יוסף ופסקי אחרונים).', file: 'books/kuntres-megila.pdf', cover: 'books/cover-kuntres-megila.jpg', pages: 8, downloadName: 'קריאת מגילה הלכות מעשיות.pdf' },
  { slug: 'tzitzit', title: 'פסולי ציצית וטלית', subtitle: 'פסקי דינים הלכה למעשה',
    text: 'על פי השו"ע, משנ"ב ושו"ע הרב, עם פסקי האחרונים: פסקי תשובות והלכה ברורה.', file: 'books/kuntres-tzitzit.pdf', cover: 'books/cover-kuntres-tzitzit.jpg', pages: 5, downloadName: 'פסולי ציצית וטלית.pdf' },
  { slug: 'yichud', title: 'יחוד – הלכה למעשה', subtitle: 'לגברים ולנשים',
    text: 'הלכות יחוד מעשיות, בלשון קלה ובדוגמאות הנצרכות לכל אחד ואחת.', file: 'books/kuntres-yichud.pdf', cover: 'books/cover-kuntres-yichud.jpg', pages: 14, downloadName: 'יחוד הלכה למעשה.pdf' },
  { slug: 'eruv', title: 'מושגים בסוגיית העירוב', subtitle: 'תמצית הסוגיות ודעות הפוסקים סביב החששות בעירוב עירוני',
    text: 'יסודות ורקע כללי, סוגיות ההלכה ודברי חסידות.', file: 'books/kuntres-eruv.pdf', cover: 'books/cover-kuntres-eruv.jpg', pages: 11, downloadName: 'מושגים בסוגיית העירוב.pdf' },
];

// Articles (מאמרים): each is a Word file in content/articles/, converted at build time.
// The title and subtitle lines come from the top of the file itself.
export const ARTICLES = [
  { slug: 'mahuta-shel-teshuva', file: 'מהותה של תשובה.docx' },
  { slug: 'mitzvot-meirot', file: 'מצוות מאירות.docx' },
  { slug: 'sukkat-shalom', file: 'סוכת שלום.docx' },
  { slug: 'lashon-hakodesh', file: 'לשון הקודש.docx' },
  { slug: 'hamaase-hu-haikar', file: 'המעשה הוא העיקר.docx' },
  { slug: 'haderech-sheyavor', file: 'הדרך שיבור לו האדם.docx' },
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
    { title: 'המדריך המקוצר לאבל', slug: 'hamadrich-laavel', text: 'קיצור הלכות אבלות בלשון קלה ובהירה, השווה לכל נפש, על פי מנהגי בני ספרד ובהתאם לפסקי מרן רבנו עובדיה יוסף זצ"ל.' },
  ],
  closing: 'פעילותו התורנית מבקשת לשלב בין עיון מעמיק במקורות, דיוק הלכתי והנגשת דברי התורה לכלל הציבור, מתוך שאיפה להרבות תורה, להעמיק את ידיעת ההלכה ולחבר את הלומדים לעולמה העשיר והפנימי של תורת ישראל.',
};

export const SITE = {
  name: 'התורה המשמחת',
  tagline: 'שיעורי חסידות מאת הרב גל מיכאלי',
  rabbi: 'הרב גל מיכאלי',
  heroText: 'שיעורי חסידות מעמיקים, מונגשים בצורה ברורה ומאירה, המיועדים גם ללומדים ללא רקע בלימוד פנימיות התורה.',
  // Shown under the home page text ('' hides it).
  schedule: 'השיעורים נמסרים בכל יום בכולל "אור יעקב" ברחובות בשעה 9:00.',
  credit: 'הקמת האתר: מנחם כהן',
  // Contact shown next to the credit, for anyone who wants a similar site ('' hides it).
  creditEmail: 'mendel880990@gmail.com',
  creditEmailLabel: '',
  // Draft that opens in the visitor's mail app when they click the address.
  creditEmailSubject: 'אתר דומה',
  creditEmailBody: 'שלום מנחם, אשמח לבנות אתר דומה, תוכל לחזור אליי?',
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

// Audio lessons from public Google Drive folders (synced daily by scripts/fetch-drive.mjs).
// Each file's name (without the extension) is its title on the site.
// topic: the address of an existing topic, or a new topic { slug, title, description }.
// image: the picture shown for these recordings (a file in src/assets).
export const DRIVE_SOURCES = [
  {
    folderId: '1-1ztjM4rJA7srnMwEnGu6BKM12M8YRzM',
    topic: 'halacha',
    image: 'audio/thumb-rabbi.jpg',
  },
  {
    folderId: '1a9CIc9YhvRH_UOjTM0h6XHQAOS0Na0cV',
    topic: {
      slug: 'hilchot-nida',
      title: 'שיעורים בהלכות נידה',
      description: 'שיעורי שמע בהלכות נידה על סדר השולחן ערוך, יורה דעה.',
      after: 'halacha', // show it right after the "הלכה" topic
    },
    image: 'audio/thumb-hilchot-nida.jpg',
  },
];

// Our own description for a topic, in place of the one written on YouTube ('' shows none).
export const TOPIC_DESCRIPTIONS = {
  tanya: 'ליקוטי אמרים – ספר התניא, פרק אחר פרק.',
};

// Topics to show first, in this order (by address). The rest follow in YouTube's order.
export const TOPIC_ORDER = ['beginners', 'tanya', 'igeret-hateshuva', 'shaar-hayichud'];

// Lessons that belong to no playlist are gathered here.
export const MORE_TOPIC = { slug: 'more', title: 'שיעורים נוספים', description: 'שיעורים שאינם חלק מסדרה.' };
