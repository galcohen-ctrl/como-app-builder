// Explicit prototype UI fixtures, not a translation service.
const rows = {
  lastOrder: ['Your last order','ההזמנה האחרונה שלך','طلبك الأخير','Ваш последний заказ','Votre dernière commande','Tu último pedido','Ihre letzte Bestellung','Seu último pedido','Il tuo ultimo ordine'],
  reorder: ['Reorder','להזמנה חוזרת','اطلب مجدداً','Заказать снова','Commander à nouveau','Volver a pedir','Erneut bestellen','Pedir novamente','Riordina'],
  popular: ['Popular right now','פופולרי עכשיו','الأكثر طلباً الآن','Популярное сейчас','Populaire en ce moment','Popular ahora','Aktuell beliebt','Popular agora','Popolare adesso'],
  browseMenu: ['Browse the menu','עיון בתפריט','تصفح القائمة','Посмотреть меню','Parcourir le menu','Explorar el menú','Speisekarte durchsehen','Explorar o cardápio','Sfoglia il menu'],
  welcome: ['Welcome!','ברוכים הבאים!','أهلاً بك!','Добро пожаловать!','Bienvenue !','¡Bienvenido!','Willkommen!','Bem-vindo!','Benvenuto!'],
  guestRewards: ['Log in to see your points & rewards','כניסה לחשבון לצפייה בנקודות ובהטבות','سجّل الدخول لعرض نقاطك ومكافآتك','Войдите, чтобы увидеть баллы и награды','Connectez-vous pour voir vos points et récompenses','Inicia sesión para ver tus puntos y recompensas','Anmelden, um Punkte und Prämien zu sehen','Entre para ver seus pontos e recompensas','Accedi per vedere punti e premi'],
  everythingElse: ['Everything else','כל השאר','كل ما تبقى','Всё остальное','Tout le reste','Todo lo demás','Alles Weitere','Todo o resto','Tutto il resto'],
  myGifts: ['My Gifts','המתנות שלי','هداياي','Мои подарки','Mes cadeaux','Mis regalos','Meine Geschenke','Meus presentes','I miei regali'],
  balance: ['Rewards balance','יתרת נקודות','رصيد النقاط','Баланс баллов','Solde de points','Saldo de puntos','Punktestand','Saldo de pontos','Saldo punti'],
  nextReward: ['260 points to your next reward','עוד 260 נקודות להטבה הבאה','260 نقطة حتى مكافأتك التالية','260 баллов до следующей награды','260 points avant votre prochaine récompense','260 puntos para tu próxima recompensa','260 Punkte bis zur nächsten Prämie','260 pontos para sua próxima recompensa','260 punti al prossimo premio'],
  qrButton: ['Show QR code','הצגת קוד QR','عرض رمز QR','Показать QR-код','Afficher le code QR','Mostrar código QR','QR-Code anzeigen','Mostrar código QR','Mostra codice QR'],
  yourRewards: ['Your rewards','ההטבות שלך','مكافآتك','Ваши награды','Vos récompenses','Tus recompensas','Ihre Prämien','Suas recompensas','I tuoi premi'],
  searchBranches: ['Search branches','חיפוש סניפים','ابحث عن فرع','Найти филиал','Rechercher une adresse','Buscar sucursales','Standorte suchen','Buscar lojas','Cerca sedi'],
  navigate: ['Navigate','ניווט','الاتجاهات','Маршрут','Itinéraire','Cómo llegar','Route','Como chegar','Indicazioni'],
  personal: ['Personal details','פרטים אישיים','البيانات الشخصية','Личные данные','Informations personnelles','Datos personales','Persönliche Daten','Dados pessoais','Dati personali'],
  notifications: ['Notifications','התראות','الإشعارات','Уведомления','Notifications','Notificaciones','Benachrichtigungen','Notificações','Notifiche'],
  settings: ['Settings','הגדרות','الإعدادات','Настройки','Paramètres','Configuración','Einstellungen','Configurações','Impostazioni'],
  activity: ['Activity','פעילות','النشاط','Активность','Activité','Actividad','Aktivität','Atividade','Attività'],
  story: ['Our Story','הסיפור שלנו','قصتنا','Наша история','Notre histoire','Nuestra historia','Unsere Geschichte','Nossa história','La nostra storia'],
  referral: ['Refer a Friend','חבר מביא חבר','ادعُ صديقاً','Пригласить друга','Inviter un ami','Invitar a un amigo','Freund einladen','Indicar um amigo','Invita un amico'],
  myShop: ['My Points Shop','חנות הנקודות שלי','متجر نقاطي','Мой магазин баллов','Ma boutique de points','Mi tienda de puntos','Mein Punkteshop','Minha loja de pontos','Il mio negozio punti'],
  available: ['Active Rewards ready to be redeemed','הטבות זמינות למימוש','مكافآت جاهزة للاستخدام','Награды доступны для получения','Récompenses prêtes à utiliser','Recompensas listas para usar','Prämien zum Einlösen bereit','Recompensas prontas para usar','Premi pronti da utilizzare'],
  rewardCount: ['3 rewards available · Tap to view','3 הטבות זמינות · לצפייה','3 مكافآت متاحة · اضغط للعرض','Доступны 3 награды · Нажмите для просмотра','3 récompenses disponibles · Voir','3 recompensas disponibles · Ver','3 Prämien verfügbar · Ansehen','3 recompensas disponíveis · Ver','3 premi disponibili · Visualizza'],
  earning: ['1 pt per AED spent','נקודה אחת לכל דירהם','نقطة لكل درهم تنفقه','1 балл за каждый дирхам','1 point par AED dépensé','1 punto por AED gastado','1 Punkt je ausgegebenem AED','1 ponto por AED gasto','1 punto per AED speso'],
  shopDescription: ['Trade points for gifts, discounts, and exclusive perks','מימוש נקודות למתנות ולהטבות','استبدل النقاط بهدايا ومزايا','Обменивайте баллы на подарки и преимущества','Échangez vos points contre des cadeaux et avantages','Canjea puntos por regalos y beneficios','Punkte gegen Geschenke und Vorteile einlösen','Troque pontos por presentes e benefícios','Scambia punti con regali e vantaggi'],
  coffeeCard: ['Coffee Punch Card','כרטיס ניקובים לקפה','بطاقة زيارات القهوة','Кофейная карта','Carte café','Tarjeta de café','Kaffee-Stempelkarte','Cartão de café','Carta caffè'],
  coffeeProgress: ['7 of 10 · Free coffee after 10 stamps','7 מתוך 10 · קפה במתנה לאחר 10 ניקובים','7 من 10 · قهوة مجانية بعد 10 زيارات','7 из 10 · Бесплатный кофе после 10 отметок','7 sur 10 · Café offert après 10 tampons','7 de 10 · Café gratis tras 10 sellos','7 von 10 · Gratiskaffee nach 10 Stempeln','7 de 10 · Café grátis após 10 carimbos','7 su 10 · Caffè gratis dopo 10 timbri'],
  home: ['Home', 'בית', 'الرئيسية', 'Главная', 'Accueil', 'Inicio', 'Start', 'Início', 'Home'],
  rewards: ['Rewards', 'הטבות', 'المكافآت', 'Награды', 'Récompenses', 'Recompensas', 'Prämien', 'Recompensas', 'Premi'],
  locations: ['Locations', 'סניפים', 'الفروع', 'Адреса', 'Adresses', 'Ubicaciones', 'Standorte', 'Lojas', 'Sedi'],
  menu: ['Menu', 'תפריט', 'القائمة', 'Меню', 'Menu', 'Menú', 'Speisekarte', 'Cardápio', 'Menu'],
  more: ['More', 'עוד', 'المزيد', 'Ещё', 'Plus', 'Más', 'Mehr', 'Mais', 'Altro'],
  order: ['Order', 'הזמנה', 'اطلب', 'Заказать', 'Commander', 'Pedir', 'Bestellen', 'Pedir', 'Ordina'],
  about: ['About us', 'עלינו', 'من نحن', 'О нас', 'À propos', 'Sobre nosotros', 'Über uns', 'Sobre nós', 'Chi siamo'],
  contact: ['Contact us', 'יצירת קשר', 'تواصل معنا', 'Контакты', 'Nous contacter', 'Contacto', 'Kontakt', 'Contato', 'Contatti'],
  account: ['My account', 'החשבון שלי', 'حسابي', 'Мой аккаунт', 'Mon compte', 'Mi cuenta', 'Mein Konto', 'Minha conta', 'Il mio account'],
  qr: ['My QR code', 'קוד ה־QR שלי', 'رمز QR الخاص بي', 'Мой QR-код', 'Mon code QR', 'Mi código QR', 'Mein QR-Code', 'Meu código QR', 'Il mio codice QR'],
  qrTab: ['My QR', 'ה־QR שלי', 'رمزي', 'Мой QR', 'Mon QR', 'Mi QR', 'Mein QR', 'Meu QR', 'Il mio QR'],
  greeting: ['Welcome back!', 'טוב לראות אותך!', 'أهلاً بعودتك!', 'С возвращением!', 'Bon retour !', '¡Bienvenido de nuevo!', 'Willkommen zurück!', 'Bem-vindo de volta!', 'Bentornato!'],
  gifts: ['Gifts & Deals', 'מתנות והטבות', 'الهدايا والمزايا', 'Подарки и предложения', 'Cadeaux et avantages', 'Regalos y beneficios', 'Geschenke und Vorteile', 'Presentes e benefícios', 'Regali e vantaggi'],
  shop: ['Point Shop', 'חנות נקודות', 'متجر النقاط', 'Магазин баллов', 'Boutique de points', 'Tienda de puntos', 'Punkteshop', 'Loja de pontos', 'Negozio punti'],
  punch: ['Punch Card', 'כרטיס ניקובים', 'بطاقة الزيارات', 'Карта посещений', 'Carte de fidélité', 'Tarjeta de visitas', 'Stempelkarte', 'Cartão de visitas', 'Carta timbri'],
  dessert: ['Free dessert', 'קינוח במתנה', 'حلوى مجانية', 'Десерт в подарок', 'Dessert offert', 'Postre gratis', 'Kostenloses Dessert', 'Sobremesa grátis', 'Dessert gratuito'],
  brunch: ['20% off brunch', '20% הנחה על בראנץ׳', 'خصم 20% على الفطور', 'Скидка 20% на бранч', '20 % sur le brunch', '20 % de descuento en brunch', '20 % auf Brunch', '20% de desconto no brunch', '20% di sconto sul brunch'],
  points: ['points', 'נקודות', 'نقاط', 'баллов', 'points', 'puntos', 'Punkte', 'pontos', 'punti'],
  visits: ['visits', 'ביקורים', 'زيارات', 'посещений', 'visites', 'visitas', 'Besuche', 'visitas', 'visite'],
  seeRewards: ['See rewards', 'לצפייה בהטבות', 'عرض المكافآت', 'Смотреть награды', 'Voir les récompenses', 'Ver recompensas', 'Prämien ansehen', 'Ver recompensas', 'Vedi premi'],
  noGifts: ['No Gifts available right now', 'אין מתנות זמינות כרגע', 'لا توجد هدايا متاحة حالياً', 'Пока нет доступных подарков', 'Aucun cadeau disponible', 'No hay regalos disponibles', 'Derzeit keine Geschenke verfügbar', 'Nenhum presente disponível', 'Nessun regalo disponibile'],
  orderOnline: ['Order online', 'להזמנה אונליין', 'اطلب عبر الإنترنت', 'Заказать онлайн', 'Commander en ligne', 'Pedir en línea', 'Online bestellen', 'Pedir online', 'Ordina online'],
  startOrder: ['Start an order', 'התחלת הזמנה', 'ابدأ طلباً', 'Начать заказ', 'Commencer une commande', 'Iniciar pedido', 'Bestellung starten', 'Iniciar pedido', 'Inizia un ordine'],
  viewMenu: ['View menu', 'לצפייה בתפריט', 'عرض القائمة', 'Смотреть меню', 'Voir le menu', 'Ver menú', 'Speisekarte ansehen', 'Ver cardápio', 'Vedi menu'],
  language: ['App language', 'שפת האפליקציה', 'لغة التطبيق', 'Язык приложения', 'Langue de l’application', 'Idioma de la aplicación', 'App-Sprache', 'Idioma do aplicativo', 'Lingua dell’app'],
  guest: ['Sign in to see your rewards', 'כניסה לחשבון לצפייה בהטבות', 'سجّل الدخول لعرض مكافآتك', 'Войдите, чтобы увидеть награды', 'Connectez-vous pour voir vos récompenses', 'Inicia sesión para ver tus recompensas', 'Anmelden, um Prämien zu sehen', 'Entre para ver suas recompensas', 'Accedi per vedere i premi'],
  menuEmpty: ['Your menu will appear here', 'התפריט יוצג כאן', 'ستظهر قائمتك هنا', 'Здесь появится ваше меню', 'Votre menu apparaîtra ici', 'Tu menú aparecerá aquí', 'Hier erscheint Ihre Speisekarte', 'Seu cardápio aparecerá aqui', 'Il tuo menu apparirà qui'],
};
export const LOCALES = ['en', 'he', 'ar', 'ru', 'fr', 'es', 'de', 'pt', 'it'];
export const copy = (key, locale = 'en') => rows[key]?.[LOCALES.indexOf(locale)] || rows[key]?.[0] || key;
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function fixtureTranslations(english) {
  const row = Object.values(rows).find(values => values[0].toLowerCase() === english.trim().toLowerCase());
  if (!row) return null;
  // Matching ignores case, so keep a capitalised source (a "Points" filter chip) capitalised in every locale.
  const lead = english.trim()[0];
  const capital = lead !== lead.toLowerCase();
  return Object.fromEntries(LOCALES.map((code, index) => [code, capital ? row[index].charAt(0).toLocaleUpperCase(code) + row[index].slice(1) : row[index]]));
}
