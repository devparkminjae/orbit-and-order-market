import { createContext, useCallback, useContext } from "react";

export const LANGS = [
  { code: "en", label: "English" },
  { code: "ko", label: "한국어" },
  { code: "ja", label: "日本語" },
  { code: "zh", label: "中文" },
  { code: "fr", label: "Français" },
  { code: "ru", label: "Русский" },
  { code: "nl", label: "Nederlands" },
  { code: "el", label: "Ελληνικά" },
] as const;
export type Lang = (typeof LANGS)[number]["code"];

type Dict = Record<string, string>;
const K = [
  "loginTitle", "loginSub", "name", "password", "enter", "chooseLang", "market", "search",
  "chart", "orderbook", "news", "info", "admin", "pro", "logout", "range3h", "range1d",
  "myOrders", "price", "qty", "cancel", "noOrders", "buy", "sell", "marketBuy", "marketSell",
  "limit", "marketOrder", "submit", "position", "avgCost", "shares", "totalValue", "pnl",
  "noPosition", "cash", "volume24h", "ceoWorth", "totalShares", "ceo", "noNews", "asks", "bids",
  "empty", "plansTitle", "proDesc", "proPlusDesc", "comingSoon", "perMonth", "aiTraders",
  "newsTitle", "newsBody", "publish", "delist", "relist", "delete", "searchPh", "badLogin",
  "orderDone", "loading", "listed", "delisted", "noTrades",
  "foundCompany", "companyName", "logo", "production", "inventory", "clothing", "electronics", "vehicles", "space", "tshirt", "hoodie", "zipup", "computer", "phone", "laptop", "car", "smalltruck", "bigtruck", "unitCost", "salePrice", "demand", "produce", "sellGoods", "listStock", "issuePrice", "issueShares", "companyAccess", "salesHistory", "soldQty", "revenue", "companyDone", "saleDone", "productionDone", "listingDone", "invalidCompany", "insufficientCash", "insufficientInventory", "actionFailed", "logoLimit", "unlisted", "countryMarket", "globalFallback", "listingMinimum", "spaceLater",
  "aiManage", "aiCount", "aiApply", "aiReset", "aiRestore", "aiPreserve", "aiConfirm", "aiDone", "aiOff", "aiOn", "aiReserved",
  "wealthRankings", "rank", "nickname", "totalWealth", "you", "noPlayers",
  "indices", "listIndex", "indexName", "chooseStocks", "viewOnly", "noIndices", "indexDone",
  "worldNews", "affectedStocks", "positiveNews", "negativeNews", "neutralNews", "sincePublication", "newsAnalyzing", "newsPublished", "newsExpires",
  "chartVolume", "ma10", "ma10Hide", "ma10Show", "chartLoadFailed",
  "half", "all", "translate", "showOriginal", "issueMore", "issueMoreDone", "range10m",
  "highestValue", "highestVolume", "fastRising", "marketGroup", "recent6m", "tradingValue", "retry",
  "dailyChange", "marketShare", "clearSelection",
  "treemap", "createTreemap", "treemapName", "saveTreemap", "treemapSaved",
  "aiPriceUp", "aiPriceDown", "aiDirectionStop", "aiReference", "aiBandClear",
  "marketGlobal",
  "accountManage", "resetPassword", "newPassword", "confirmPassword", "passwordResetDone", "passwordMismatch", "previousPage", "nextPage",
  "promoteAdmin", "demoteAdmin", "roleChanged", "roleChangeConfirm",
  "permissions", "deputy", "deputyNewsOnly", "stockManager", "assignManager", "donate", "governmentSupport", "donationAmount", "transferDone", "transferHistory", "received", "sent", "noTransfers", "buyerFee", "orderFilled", "orderResting", "aiUnavailable",
  "accountLoadFailed",
  "companyAssets", "recent8Quarters", "assetChartCreate", "assetAmount", "announce", "assetAnnounced", "noAssetReports",
  "companyManage", "deleteCompany", "companyDeleteConfirm", "companyDeleted", "noCompanies",
  "dividends", "dividendTotal", "dividendDate", "dividendBasis", "noDividends", "dailyDividendTiming", "leverage", "investment", "multiplier", "liquidationPrice", "openPosition", "closePosition", "liquidated", "closedPosition", "premiumRequired", "positionOpened", "positionClosed", "virtualMarginRisk", "paymentPhone", "paymentsPaused", "purchasePass", "passTerms", "adminFree", "paymentHistory", "paymentWaiting", "paymentPaid", "paymentCancelled", "paymentFailed", "planExpires", "noPayments",
] as const;
export type TKey = (typeof K)[number];

const rows: Record<Lang, string[]> = {
  en: ["SISC Exchange", "Enter the name and password you'll use from now on.", "Name", "Password", "Enter", "Choose your language", "Markets", "Search", "Chart", "Order book", "News", "Stock info", "Admin", "Plans", "Log out", "3H", "1D", "My open orders", "Price", "Qty", "Cancel", "No open orders", "Buy", "Sell", "Market buy", "Market sell", "Limit", "Market", "Place order", "My position", "Avg cost", "Shares", "Total value", "P/L", "You don't hold this stock", "Cash", "24h trading value", "CEO net worth", "Shares issued", "CEO", "No news yet", "Asks", "Bids", "Empty", "Plans", "Daily 5% dividend on holdings + leverage x2, x3", "Daily 10% dividend + leverage x5, x10, inverse ETF, found a company, list your stock worldwide", "Payments coming soon", "/month", "AI traders active", "Headline", "Details", "Publish", "Delist", "Relist", "Delete", "Search stock name…", "Wrong password for this name, or name too short.", "Order placed", "Loading…", "Listed", "Delisted", "No trades yet"],
  ko: ["SISC 거래소", "이제부터 사용할 이름과 비밀번호를 입력하시오.", "이름", "비밀번호", "입장", "플레이할 언어를 선택하세요", "경제시장", "검색", "차트", "호가", "뉴스", "종목정보", "관리자", "요금제", "로그아웃", "3시간", "1일", "예약 중인 주문", "가격", "수량", "예약 취소", "예약 중인 주문이 없습니다", "구매하기", "판매하기", "시장가 구매", "시장가 판매", "직접 입력", "시장가", "주문하기", "보유 주식", "구매원가", "보유 주수", "총 가격", "수익률", "보유 중인 주식이 없습니다", "현금", "1일 거래대금", "CEO 총 재산", "발행 주식수", "CEO", "아직 뉴스가 없습니다", "매도 호가", "매수 호가", "비어 있음", "요금제", "보유 주식 매일 5% 배당 + 레버리지 x2, x3", "매일 10% 배당 + 레버리지 x5, x10, 인버스 ETF, 회사 창업, 전세계 주식 상장", "결제 기능 준비 중", "/월", "AI 트레이더 활동 중", "제목", "내용", "게시", "상장 폐지", "재상장", "삭제", "주식 이름 검색…", "이 이름의 비밀번호가 틀렸거나 이름이 너무 짧습니다.", "주문 완료", "불러오는 중…", "상장", "상장 폐지됨", "아직 거래가 없습니다"],
  ja: ["SISC取引所", "これから使う名前とパスワードを入力してください。", "名前", "パスワード", "入場", "言語を選択", "経済市場", "検索", "チャート", "板情報", "ニュース", "銘柄情報", "管理者", "プラン", "ログアウト", "3時間", "1日", "予約中の注文", "価格", "数量", "取消", "予約中の注文はありません", "購入", "売却", "成行購入", "成行売却", "指値", "成行", "注文する", "保有株", "取得単価", "保有数", "評価額", "損益率", "この株は保有していません", "現金", "1日売買代金", "CEO総資産", "発行株式数", "CEO", "ニュースはまだありません", "売り気配", "買い気配", "なし", "プラン", "保有株に毎日5%配当 + レバレッジx2, x3", "毎日10%配当 + レバレッジx5, x10、インバースETF、起業、世界上場", "決済は準備中", "/月", "AIトレーダー稼働中", "見出し", "本文", "公開", "上場廃止", "再上場", "削除", "銘柄名を検索…", "パスワードが違うか、名前が短すぎます。", "注文完了", "読み込み中…", "上場", "上場廃止", "取引はまだありません"],
  zh: ["SISC交易所", "请输入今后使用的名字和密码。", "名字", "密码", "进入", "选择语言", "经济市场", "搜索", "图表", "盘口", "新闻", "股票信息", "管理员", "套餐", "退出", "3小时", "1天", "挂单中", "价格", "数量", "撤单", "没有挂单", "买入", "卖出", "市价买入", "市价卖出", "限价", "市价", "下单", "我的持仓", "成本价", "股数", "总价值", "盈亏", "未持有该股票", "现金", "24小时成交额", "CEO总资产", "发行股数", "CEO", "暂无新闻", "卖盘", "买盘", "空", "套餐", "持仓每日5%分红 + 杠杆x2, x3", "每日10%分红 + 杠杆x5, x10、反向ETF、创业、全球上市", "支付即将开放", "/月", "AI交易员活跃中", "标题", "内容", "发布", "退市", "重新上市", "删除", "搜索股票名称…", "该名字密码错误，或名字太短。", "下单成功", "加载中…", "上市", "已退市", "暂无成交"],
  fr: ["Bourse SISC", "Entrez le nom et le mot de passe que vous utiliserez désormais.", "Nom", "Mot de passe", "Entrer", "Choisissez votre langue", "Marchés", "Rechercher", "Graphique", "Carnet d'ordres", "Actualités", "Infos titre", "Admin", "Offres", "Déconnexion", "3H", "1J", "Mes ordres en attente", "Prix", "Qté", "Annuler", "Aucun ordre en attente", "Acheter", "Vendre", "Achat au marché", "Vente au marché", "Limite", "Marché", "Passer l'ordre", "Ma position", "Prix moyen", "Actions", "Valeur totale", "P/L", "Vous ne détenez pas ce titre", "Liquidités", "Volume 24h", "Patrimoine du PDG", "Actions émises", "PDG", "Pas encore d'actualités", "Ventes", "Achats", "Vide", "Offres", "Dividende quotidien de 5 % + levier x2, x3", "Dividende quotidien de 10 % + levier x5, x10, ETF inverse, créer une entreprise, cotation mondiale", "Paiements bientôt disponibles", "/mois", "Traders IA actifs", "Titre", "Détails", "Publier", "Radier", "Réinscrire", "Supprimer", "Rechercher un titre…", "Mot de passe incorrect ou nom trop court.", "Ordre passé", "Chargement…", "Coté", "Radié", "Aucune transaction"],
  ru: ["Биржа SISC", "Введите имя и пароль, которые будете использовать.", "Имя", "Пароль", "Войти", "Выберите язык", "Рынки", "Поиск", "График", "Стакан", "Новости", "Об акции", "Админ", "Тарифы", "Выйти", "3Ч", "1Д", "Мои заявки", "Цена", "Кол-во", "Отменить", "Нет активных заявок", "Купить", "Продать", "Купить по рынку", "Продать по рынку", "Лимит", "Рынок", "Отправить", "Моя позиция", "Средняя цена", "Акции", "Стоимость", "Доход", "У вас нет этой акции", "Наличные", "Оборот за 24ч", "Состояние CEO", "Выпущено акций", "CEO", "Новостей пока нет", "Продажа", "Покупка", "Пусто", "Тарифы", "Ежедневные дивиденды 5% + плечо x2, x3", "Ежедневные дивиденды 10% + плечо x5, x10, инверсный ETF, своя компания, листинг", "Оплата скоро", "/мес", "ИИ-трейдеры активны", "Заголовок", "Текст", "Опубликовать", "Делистинг", "Вернуть", "Удалить", "Поиск акции…", "Неверный пароль или слишком короткое имя.", "Заявка отправлена", "Загрузка…", "В листинге", "Делистинг", "Сделок пока нет"],
  nl: ["SISC Beurs", "Voer de naam en het wachtwoord in die je voortaan gebruikt.", "Naam", "Wachtwoord", "Betreden", "Kies je taal", "Markten", "Zoeken", "Grafiek", "Orderboek", "Nieuws", "Aandeelinfo", "Beheer", "Abonnementen", "Uitloggen", "3U", "1D", "Mijn open orders", "Prijs", "Aantal", "Annuleren", "Geen open orders", "Kopen", "Verkopen", "Marktkoop", "Marktverkoop", "Limiet", "Markt", "Order plaatsen", "Mijn positie", "Gem. kostprijs", "Aandelen", "Totale waarde", "W/V", "Je bezit dit aandeel niet", "Contant", "24u handelswaarde", "Vermogen CEO", "Uitgegeven aandelen", "CEO", "Nog geen nieuws", "Laten", "Bieden", "Leeg", "Abonnementen", "Dagelijks 5% dividend + hefboom x2, x3", "Dagelijks 10% dividend + hefboom x5, x10, inverse ETF, bedrijf oprichten, wereldwijd noteren", "Betalingen binnenkort", "/maand", "AI-handelaren actief", "Kop", "Details", "Publiceren", "Schrappen", "Herintroduceren", "Verwijderen", "Zoek aandeel…", "Verkeerd wachtwoord of naam te kort.", "Order geplaatst", "Laden…", "Genoteerd", "Geschrapt", "Nog geen transacties"],
  el: ["Χρηματιστήριο SISC", "Εισάγετε το όνομα και τον κωδικό που θα χρησιμοποιείτε.", "Όνομα", "Κωδικός", "Είσοδος", "Επιλέξτε γλώσσα", "Αγορές", "Αναζήτηση", "Γράφημα", "Βιβλίο εντολών", "Ειδήσεις", "Πληροφορίες", "Διαχείριση", "Πακέτα", "Έξοδος", "3Ω", "1Η", "Ανοιχτές εντολές", "Τιμή", "Ποσ.", "Ακύρωση", "Δεν υπάρχουν εντολές", "Αγορά", "Πώληση", "Αγορά στην αγορά", "Πώληση στην αγορά", "Όριο", "Αγορά", "Υποβολή", "Η θέση μου", "Μέσο κόστος", "Μετοχές", "Συνολική αξία", "Κ/Ζ", "Δεν κατέχετε αυτή τη μετοχή", "Μετρητά", "Τζίρος 24ω", "Περιουσία CEO", "Εκδοθείσες μετοχές", "CEO", "Καμία είδηση", "Πωλητές", "Αγοραστές", "Κενό", "Πακέτα", "Ημερήσιο μέρισμα 5% + μόχλευση x2, x3", "Ημερήσιο μέρισμα 10% + μόχλευση x5, x10, αντίστροφο ETF, ίδρυση εταιρείας, εισαγωγή", "Πληρωμές σύντομα", "/μήνα", "AI traders ενεργοί", "Τίτλος", "Κείμενο", "Δημοσίευση", "Διαγραφή από αγορά", "Επανεισαγωγή", "Διαγραφή", "Αναζήτηση μετοχής…", "Λάθος κωδικός ή πολύ μικρό όνομα.", "Η εντολή καταχωρήθηκε", "Φόρτωση…", "Εισηγμένη", "Διαγραμμένη", "Καμία συναλλαγή"],
};

const companyRows: Record<Lang, string[]> = {
  ko: ["창업하기","회사 이름","회사 로고","물건 생산","재고","옷","전자기기","차량","우주","반팔","후드","집업","컴퓨터","휴대폰","노트북","승용차","소형 트럭","대형 트럭","개당 원가","판매 가격","구매 비율","생산하기","물건 판매","주식 발행하기","1주당 가격","발행 주수","회사 창업은 Pro+ 전용입니다.","판매 내역","판매 수량","판매대금","회사 창업 완료","판매 완료","생산 완료","상장 완료","회사 이름은 2~40자로 입력하세요.","현금이 부족합니다.","재고가 부족합니다.","처리하지 못했습니다. 입력값을 확인하세요.","PNG, JPG, WebP 이미지 2MB 이하를 선택하세요.","미상장","상장 시장","접속 국가를 확인할 수 없어 Global Major에 상장됩니다.","최소 $0.10 · 100,000주","우주산업은 3단계에서 열립니다."],
  en: ["Found company","Company name","Company logo","Production","Inventory","Clothing","Electronics","Vehicles","Space","T-shirt","Hoodie","Zip-up","Computer","Phone","Laptop","Car","Small truck","Large truck","Unit cost","Sale price","Demand ratio","Produce","Sell goods","Issue shares","Price per share","Shares issued","Company founding is Pro+ only.","Sale history","Quantity sold","Revenue","Company founded","Sale complete","Production complete","Listed","Enter a company name of 2–40 characters.","Insufficient cash.","Insufficient inventory.","Action failed. Check your inputs.","Choose PNG, JPG or WebP, up to 2MB.","Unlisted","Listing market","Country unavailable; listing in Global Major.","Minimum $0.10 · 100,000 shares","Space industry opens in phase 3."],
  ja: ["起業","会社名","会社ロゴ","商品生産","在庫","衣服","電子機器","車両","宇宙","Tシャツ","パーカー","ジップアップ","コンピューター","携帯電話","ノートPC","乗用車","小型トラック","大型トラック","単価","販売価格","購入比率","生産する","商品販売","株式発行","1株の価格","発行株数","起業はPro+限定です。","販売履歴","販売数量","売上","起業完了","販売完了","生産完了","上場完了","会社名は2〜40文字です。","現金不足です。","在庫不足です。","入力を確認してください。","PNG・JPG・WebP、2MB以下。","未上場","上場市場","国を確認できないためGlobal Majorに上場します。","最低$0.10・100,000株","宇宙産業は第3段階で公開。"],
  zh: ["创办公司","公司名称","公司标志","商品生产","库存","服装","电子设备","车辆","太空","T恤","连帽衫","拉链衫","电脑","手机","笔记本","轿车","小卡车","大卡车","单位成本","售价","购买比例","生产","出售商品","发行股票","每股价格","发行股数","创业仅限Pro+。","销售记录","售出数量","收入","公司已创建","销售完成","生产完成","上市完成","公司名称需2至40个字符。","现金不足。","库存不足。","操作失败，请检查输入。","选择不超过2MB的PNG、JPG或WebP。","未上市","上市市场","无法确认国家，将在Global Major上市。","最低$0.10 · 100,000股","太空产业将在第3阶段开放。"],
  fr: ["Créer une entreprise","Nom de l’entreprise","Logo","Production","Stock","Vêtements","Électronique","Véhicules","Espace","T-shirt","Sweat à capuche","Veste zippée","Ordinateur","Téléphone","Portable","Voiture","Petit camion","Grand camion","Coût unitaire","Prix de vente","Ratio de demande","Produire","Vendre des produits","Émettre des actions","Prix par action","Actions émises","Création réservée à Pro+.","Historique des ventes","Quantité vendue","Recettes","Entreprise créée","Vente terminée","Production terminée","Cotée","Nom de 2 à 40 caractères.","Liquidités insuffisantes.","Stock insuffisant.","Échec. Vérifiez les données.","PNG, JPG ou WebP, 2 Mo maximum.","Non cotée","Marché de cotation","Pays indisponible : cotation sur Global Major.","Minimum 0,10 $ · 100 000 actions","Secteur spatial en phase 3."],
  ru: ["Создать компанию","Название компании","Логотип","Производство","Запасы","Одежда","Электроника","Транспорт","Космос","Футболка","Худи","Толстовка","Компьютер","Телефон","Ноутбук","Автомобиль","Малый грузовик","Большой грузовик","Себестоимость","Цена продажи","Доля спроса","Произвести","Продать товары","Выпустить акции","Цена акции","Число акций","Создание компании — Pro+.","История продаж","Продано","Выручка","Компания создана","Продажа завершена","Производство завершено","Листинг завершён","Название: 2–40 символов.","Недостаточно денег.","Недостаточно запасов.","Ошибка. Проверьте данные.","PNG, JPG, WebP до 2 МБ.","Не в листинге","Рынок листинга","Страна неизвестна: Global Major.","Минимум $0.10 · 100 000 акций","Космическая отрасль — этап 3."],
  nl: ["Bedrijf oprichten","Bedrijfsnaam","Bedrijfslogo","Productie","Voorraad","Kleding","Elektronica","Voertuigen","Ruimte","T-shirt","Hoodie","Vest","Computer","Telefoon","Laptop","Auto","Kleine vrachtwagen","Grote vrachtwagen","Kostprijs","Verkoopprijs","Vraagratio","Produceren","Goederen verkopen","Aandelen uitgeven","Prijs per aandeel","Uitgegeven aandelen","Oprichten is alleen Pro+.","Verkoopgeschiedenis","Verkocht","Opbrengst","Bedrijf opgericht","Verkoop voltooid","Productie voltooid","Genoteerd","Naam: 2–40 tekens.","Onvoldoende geld.","Onvoldoende voorraad.","Mislukt. Controleer je invoer.","PNG, JPG of WebP tot 2MB.","Niet genoteerd","Noteringsmarkt","Land onbekend: notering op Global Major.","Minimaal $0.10 · 100.000 aandelen","Ruimtevaart opent in fase 3."],
  el: ["Ίδρυση εταιρείας","Όνομα εταιρείας","Λογότυπο","Παραγωγή","Απόθεμα","Ρούχα","Ηλεκτρονικά","Οχήματα","Διάστημα","Μπλουζάκι","Φούτερ","Ζακέτα","Υπολογιστής","Τηλέφωνο","Φορητός","Αυτοκίνητο","Μικρό φορτηγό","Μεγάλο φορτηγό","Κόστος μονάδας","Τιμή πώλησης","Αναλογία ζήτησης","Παραγωγή","Πώληση αγαθών","Έκδοση μετοχών","Τιμή μετοχής","Αριθμός μετοχών","Ίδρυση μόνο με Pro+.","Ιστορικό πωλήσεων","Ποσότητα","Έσοδα","Εταιρεία ιδρύθηκε","Πώληση ολοκληρώθηκε","Παραγωγή ολοκληρώθηκε","Εισαγωγή ολοκληρώθηκε","Όνομα: 2–40 χαρακτήρες.","Ανεπαρκή μετρητά.","Ανεπαρκές απόθεμα.","Αποτυχία. Ελέγξτε τα στοιχεία.","PNG, JPG ή WebP έως 2MB.","Μη εισηγμένη","Αγορά εισαγωγής","Άγνωστη χώρα: Global Major.","Ελάχιστο $0.10 · 100.000 μετοχές","Διαστημική βιομηχανία στο στάδιο 3."],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...companyRows[lang]);
const aiRows: Record<Lang, string[]> = {
  ko: ["AI 트레이더 관리","활동 AI 수","적용","AI 현금 초기화","복구","모든 AI에 적용 · 보유 주식과 매도 예약은 보존 · 매수 예약은 취소","각 AI의 현금을 이 금액으로 변경할까요?","AI 설정 변경 완료"],
  en: ["AI trader management","Active AI count","Apply","Reset AI cash","Restore","All AI · shares and sell orders preserved · buy orders cancelled","Set each AI's cash to this amount?","AI settings updated"],
  ja: ["AIトレーダー管理","稼働AI数","適用","AI現金初期化","復元","全AI対象・株式と売り注文を維持・買い注文を取消","各AIの現金をこの額に変更しますか？","AI設定更新完了"],
  zh: ["AI交易员管理","活跃AI数量","应用","重置AI现金","恢复","所有AI · 保留股票和卖单 · 取消买单","将每个AI的现金设为此金额？","AI设置已更新"],
  fr: ["Gestion des traders IA","IA actives","Appliquer","Réinitialiser les liquidités IA","Restaurer","Toutes les IA · actions et ventes conservées · achats annulés","Définir les liquidités de chaque IA à ce montant ?","Paramètres IA modifiés"],
  ru: ["Управление ИИ","Активные ИИ","Применить","Сброс денег ИИ","Восстановить","Все ИИ · акции и продажи сохранены · покупки отменены","Установить деньги каждого ИИ на эту сумму?","Настройки ИИ изменены"],
  nl: ["AI-handelaars beheren","Actieve AI","Toepassen","AI-geld resetten","Herstellen","Alle AI · aandelen en verkooporders behouden · kooporders geannuleerd","Geld van elke AI op dit bedrag zetten?","AI-instellingen bijgewerkt"],
  el: ["Διαχείριση AI","Ενεργά AI","Εφαρμογή","Επαναφορά μετρητών AI","Αποκατάσταση","Όλα τα AI · μετοχές και πωλήσεις διατηρούνται · αγορές ακυρώνονται","Ορισμός μετρητών κάθε AI σε αυτό το ποσό;","Οι ρυθμίσεις AI ενημερώθηκαν"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...aiRows[lang]);
const aiDetailRows: Record<Lang,string[]> = {
  ko: ['AI 끄기','AI 켜기','매수 예약금'], en: ['Turn AI off','Turn AI on','Reserved cash'],
  ja: ['AI停止','AI起動','買い予約金'], zh: ['关闭AI','开启AI','买单冻结资金'],
  fr: ['Désactiver IA','Activer IA','Liquidités réservées'], ru: ['Выключить ИИ','Включить ИИ','Резерв покупок'],
  nl: ['AI uitzetten','AI aanzetten','Gereserveerd geld'], el: ['Απενεργοποίηση AI','Ενεργοποίηση AI','Δεσμευμένα μετρητά'],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...aiDetailRows[lang]);

const rankingRows: Record<Lang, string[]> = {
  ko: ["재산 순위", "순위", "닉네임", "총재산", "나", "아직 플레이어가 없습니다"],
  en: ["Wealth rankings", "Rank", "Nickname", "Total wealth", "You", "No players yet"],
  ja: ["資産ランキング", "順位", "ニックネーム", "総資産", "自分", "プレイヤーはまだいません"],
  zh: ["财富排行", "排名", "昵称", "总资产", "我", "暂无玩家"],
  fr: ["Classement des patrimoines", "Rang", "Pseudo", "Patrimoine total", "Vous", "Aucun joueur"],
  ru: ["Рейтинг состояния", "Место", "Никнейм", "Общее состояние", "Вы", "Игроков пока нет"],
  nl: ["Vermogensranglijst", "Rang", "Spelersnaam", "Totaal vermogen", "Jij", "Nog geen spelers"],
  el: ["Κατάταξη περιουσίας", "Θέση", "Ψευδώνυμο", "Συνολική περιουσία", "Εσείς", "Δεν υπάρχουν παίκτες"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...rankingRows[lang]);

const indexRows: Record<Lang, string[]> = {
  ko: ["종합지수", "종합지수 상장", "지수 이름", "주식 고르기", "관람 전용", "상장된 종합지수가 없습니다", "종합지수 상장 완료"],
  en: ["Indices", "List index", "Index name", "Choose stocks", "View only", "No indices listed", "Index listed"],
  ja: ["総合指数", "指数上場", "指数名", "銘柄を選択", "閲覧専用", "指数はありません", "指数上場完了"],
  zh: ["综合指数", "指数上市", "指数名称", "选择股票", "仅供查看", "暂无指数", "指数已上市"],
  fr: ["Indices", "Publier un indice", "Nom de l’indice", "Choisir des actions", "Consultation seule", "Aucun indice", "Indice publié"],
  ru: ["Индексы", "Создать индекс", "Название индекса", "Выбрать акции", "Только просмотр", "Индексов пока нет", "Индекс создан"],
  nl: ["Indices", "Index noteren", "Indexnaam", "Kies aandelen", "Alleen bekijken", "Geen indices", "Index genoteerd"],
  el: ["Δείκτες", "Εισαγωγή δείκτη", "Όνομα δείκτη", "Επιλογή μετοχών", "Μόνο προβολή", "Δεν υπάρχουν δείκτες", "Ο δείκτης εισήχθη"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...indexRows[lang]);

const worldNewsRows: Record<Lang, string[]> = {
  ko: ["세계 뉴스", "영향권", "호재", "악재", "중립", "발행 후 총 변화", "AI 분석 중…", "세계 뉴스 발행 완료", "삭제 예정"],
  en: ["World news", "Affected stocks", "Positive", "Negative", "Neutral", "Total change since publication", "AI analyzing…", "World news published", "Expires"],
  ja: ["世界ニュース", "影響銘柄", "好材料", "悪材料", "中立", "公開後の総変動", "AI分析中…", "世界ニュース公開完了", "削除予定"],
  zh: ["世界新闻", "受影响股票", "利好", "利空", "中性", "发布后总变化", "AI分析中…", "世界新闻已发布", "删除时间"],
  fr: ["Actualités mondiales", "Actions concernées", "Positif", "Négatif", "Neutre", "Variation totale depuis publication", "Analyse IA…", "Actualité publiée", "Expiration"],
  ru: ["Мировые новости", "Затронутые акции", "Позитив", "Негатив", "Нейтрально", "Изменение с публикации", "Анализ ИИ…", "Новость опубликована", "Удаление"],
  nl: ["Wereldnieuws", "Betrokken aandelen", "Positief", "Negatief", "Neutraal", "Totale verandering sinds publicatie", "AI-analyse…", "Wereldnieuws gepubliceerd", "Verloopt"],
  el: ["Παγκόσμιες ειδήσεις", "Επηρεαζόμενες μετοχές", "Θετικό", "Αρνητικό", "Ουδέτερο", "Συνολική αλλαγή από δημοσίευση", "Ανάλυση AI…", "Η είδηση δημοσιεύτηκε", "Διαγραφή"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...worldNewsRows[lang]);
const chartRows: Record<Lang, string[]> = {
  ko: ["거래량 (주)", "10봉 이동평균", "이동평균선 끄기", "이동평균선 켜기", "차트를 불러오지 못했습니다"], en: ["Volume (shares)", "10-candle MA", "Hide moving average", "Show moving average", "Could not load the chart"],
  ja: ["出来高（株）", "10本移動平均", "移動平均線を隠す", "移動平均線を表示", "チャートを読み込めませんでした"], zh: ["成交量（股）", "10根K线均值", "隐藏移动平均线", "显示移动平均线", "无法加载图表"],
  fr: ["Volume (actions)", "Moyenne 10 bougies", "Masquer la moyenne", "Afficher la moyenne", "Impossible de charger le graphique"], ru: ["Объём (акции)", "Средняя 10 свечей", "Скрыть среднюю", "Показать среднюю", "Не удалось загрузить график"],
  nl: ["Volume (aandelen)", "10-candles gemiddelde", "Gemiddelde verbergen", "Gemiddelde tonen", "De grafiek kan niet worden geladen"], el: ["Όγκος (μετοχές)", "Μέσος 10 κεριών", "Απόκρυψη μέσου", "Εμφάνιση μέσου", "Δεν ήταν δυνατή η φόρτωση του γραφήματος"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...chartRows[lang]);

const extraRows: Record<Lang, string[]> = {
  ko: ["50%", "모두", "번역", "원문 보기", "주식 추가 발행", "추가 발행 완료", "10분"],
  en: ["50%", "All", "Translate", "Show original", "Issue more shares", "Additional shares issued", "10m"],
  ja: ["50%", "全部", "翻訳", "原文を表示", "株式追加発行", "追加発行完了", "10分"],
  zh: ["50%", "全部", "翻译", "显示原文", "增发股票", "增发完成", "10分钟"],
  fr: ["50%", "Tout", "Traduire", "Voir l’original", "Émettre plus d’actions", "Actions émises", "10 min"],
  ru: ["50%", "Все", "Перевести", "Оригинал", "Доп. эмиссия акций", "Акции выпущены", "10м"],
  nl: ["50%", "Alles", "Vertalen", "Origineel tonen", "Extra aandelen uitgeven", "Extra aandelen uitgegeven", "10m"],
  el: ["50%", "Όλα", "Μετάφραση", "Πρωτότυπο", "Έκδοση νέων μετοχών", "Οι μετοχές εκδόθηκαν", "10λ"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...extraRows[lang]);

const marketRows: Record<Lang, string[]> = {
  ko: ["높은 거래대금순", "높은 거래량순", "급상승", "시장", "최근 6분", "거래대금", "다시 시도"],
  en: ["Highest trading value", "Highest volume", "Top gainers", "Market", "Last 6 minutes", "Trading value", "Retry"],
  ja: ["売買代金順", "出来高順", "急上昇", "市場", "直近6分", "売買代金", "再試行"],
  zh: ["成交额最高", "成交量最高", "涨幅榜", "市场", "最近6分钟", "成交额", "重试"],
  fr: ["Plus fort montant", "Plus fort volume", "Plus fortes hausses", "Marché", "6 dernières minutes", "Montant échangé", "Réessayer"],
  ru: ["По обороту", "По объёму", "Лидеры роста", "Рынок", "За 6 минут", "Оборот", "Повторить"],
  nl: ["Hoogste handelswaarde", "Hoogste volume", "Sterkste stijgers", "Markt", "Laatste 6 minuten", "Handelswaarde", "Opnieuw"],
  el: ["Υψηλότερος τζίρος", "Υψηλότερος όγκος", "Μεγαλύτερη άνοδος", "Αγορά", "Τελευταία 6 λεπτά", "Τζίρος", "Επανάληψη"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...marketRows[lang]);

const treemapRows: Record<Lang, string[]> = {
  ko: ["1일 등락률", "시장 점유율", "선택 해제"],
  en: ["24h change", "Market share", "Clear selection"],
  ja: ["1日の騰落率", "市場占有率", "選択解除"],
  zh: ["24小时涨跌幅", "市场占比", "取消选择"],
  fr: ["Variation sur 24 h", "Part de marché", "Tout désélectionner"],
  ru: ["Изменение за 24ч", "Доля рынка", "Снять выбор"],
  nl: ["24u verandering", "Marktaandeel", "Selectie wissen"],
  el: ["Μεταβολή 24ω", "Μερίδιο αγοράς", "Εκκαθάριση επιλογής"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...treemapRows[lang]);

const savedTreemapRows: Record<Lang, string[]> = {
  ko: ["트리맵", "트리맵 만들기", "트리맵 이름", "트리맵 저장", "트리맵 저장 완료"],
  en: ["Treemap", "Create treemap", "Treemap name", "Save treemap", "Treemap saved"],
  ja: ["ツリーマップ", "ツリーマップ作成", "ツリーマップ名", "保存", "保存しました"],
  zh: ["矩形树图", "创建树图", "树图名称", "保存树图", "树图已保存"],
  fr: ["Carte de marché", "Créer une carte", "Nom de la carte", "Enregistrer", "Carte enregistrée"],
  ru: ["Карта рынка", "Создать карту", "Название карты", "Сохранить карту", "Карта сохранена"],
  nl: ["Treemap", "Treemap maken", "Treemapnaam", "Treemap opslaan", "Treemap opgeslagen"],
  el: ["Δενδροχάρτης", "Δημιουργία χάρτη", "Όνομα χάρτη", "Αποθήκευση", "Ο χάρτης αποθηκεύτηκε"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...savedTreemapRows[lang]);

const aiStockControlRows: Record<Lang, string[]> = {
  ko: ['AI 매수 방향', 'AI 매도 방향', 'AI 방향 정지', 'AI 기준가격', '가격 제한 해제'],
  en: ['AI buy direction', 'AI sell direction', 'Stop AI direction', 'AI reference price', 'Clear price band'],
  ja: ['AI買い方向', 'AI売り方向', 'AI方向停止', 'AI基準価格', '価格制限解除'],
  zh: ['AI买入方向', 'AI卖出方向', '停止AI方向', 'AI基准价格', '解除价格限制'],
  fr: ['Direction achat IA', 'Direction vente IA', 'Arrêter la direction IA', 'Prix de référence IA', 'Retirer les limites'],
  ru: ['Покупки ИИ', 'Продажи ИИ', 'Остановить направление ИИ', 'Опорная цена ИИ', 'Снять границы цены'],
  nl: ['AI kooprichting', 'AI verkooprichting', 'AI richting stoppen', 'AI referentieprijs', 'Prijsgrenzen wissen'],
  el: ['Κατεύθυνση αγοράς AI', 'Κατεύθυνση πώλησης AI', 'Παύση κατεύθυνσης AI', 'Τιμή αναφοράς AI', 'Άρση ορίων τιμής'],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...aiStockControlRows[lang]);

const marketNameRows: Record<Lang, string[]> = {
  ko: ["글로벌"],
  en: ["Global"],
  ja: ["グローバル"],
  zh: ["全球"],
  fr: ["Global"],
  ru: ["Глобальный"],
  nl: ["Globaal"],
  el: ["Παγκόσμια"],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...marketNameRows[lang]);

const accountRows: Record<Lang, string[]> = {
  ko: ['계정 관리', '비밀번호 재설정', '새 비밀번호', '새 비밀번호 확인', '비밀번호를 재설정했습니다', '비밀번호가 일치하지 않습니다', '이전 페이지', '다음 페이지', '관리자로 지정', '관리자 해제', '권한을 변경했습니다', '관리자 권한을 해제할까요?'],
  en: ['Account management', 'Reset password', 'New password', 'Confirm password', 'Password reset complete', 'Passwords do not match', 'Previous page', 'Next page', 'Make administrator', 'Remove administrator', 'Permission changed', 'Remove administrator access?'],
  ja: ['アカウント管理', 'パスワード再設定', '新しいパスワード', 'パスワード確認', 'パスワードを再設定しました', 'パスワードが一致しません', '前のページ', '次のページ', '管理者に設定', '管理者解除', '権限を変更しました', '管理者権限を解除しますか？'],
  zh: ['账户管理', '重置密码', '新密码', '确认密码', '密码已重置', '密码不一致', '上一页', '下一页', '设为管理员', '取消管理员', '权限已更改', '要取消管理员权限吗？'],
  fr: ['Gestion des comptes', 'Réinitialiser le mot de passe', 'Nouveau mot de passe', 'Confirmer', 'Mot de passe réinitialisé', 'Les mots de passe diffèrent', 'Page précédente', 'Page suivante', 'Nommer administrateur', 'Retirer administrateur', 'Permission modifiée', "Retirer les droits d'administrateur ?"],
  ru: ['Управление аккаунтами', 'Сбросить пароль', 'Новый пароль', 'Повторите пароль', 'Пароль изменён', 'Пароли не совпадают', 'Предыдущая страница', 'Следующая страница', 'Сделать администратором', 'Снять администратора', 'Права изменены', 'Снять права администратора?'],
  nl: ['Accountbeheer', 'Wachtwoord resetten', 'Nieuw wachtwoord', 'Wachtwoord bevestigen', 'Wachtwoord gereset', 'Wachtwoorden komen niet overeen', 'Vorige pagina', 'Volgende pagina', 'Beheerder maken', 'Beheerder verwijderen', 'Rechten gewijzigd', 'Beheerdersrechten verwijderen?'],
  el: ['Διαχείριση λογαριασμών', 'Επαναφορά κωδικού', 'Νέος κωδικός', 'Επιβεβαίωση κωδικού', 'Ο κωδικός άλλαξε', 'Οι κωδικοί διαφέρουν', 'Προηγούμενη σελίδα', 'Επόμενη σελίδα', 'Ορισμός διαχειριστή', 'Αφαίρεση διαχειριστή', 'Τα δικαιώματα άλλαξαν', 'Αφαίρεση δικαιωμάτων διαχειριστή;'],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...accountRows[lang]);

const financeRows: Record<Lang, string[]> = {
  ko: ['권한 설정','부관리자','글로벌 뉴스 발행','주식 관리자','담당자로 지정','기부하기','정부 지원금','기부 금액','송금 완료','기부·지원금 내역','받음','보냄','송금 내역이 없습니다','매수 수수료 0.1%','체결','예약','AI 거래 요청 실패'],
  en: ['Permissions','Deputy administrator','Publish global news','Stock manager','Assign manager','Donate','Government support','Donation amount','Transfer complete','Transfer history','Received','Sent','No transfers yet','Buy fee 0.1%','Filled','Resting','AI trading request failed'],
  ja: ['権限設定','副管理者','世界ニュース公開','銘柄管理者','担当に設定','寄付','政府支援金','寄付金額','送金完了','送金履歴','受取','送金','履歴はありません','買付手数料0.1%','約定','指値待ち','AI取引リクエスト失敗'],
  zh: ['权限设置','副管理员','发布全球新闻','股票管理员','指定管理员','捐赠','政府补助','捐赠金额','转账完成','转账记录','收到','发送','暂无转账','买入手续费0.1%','成交','挂单','AI交易请求失败'],
  fr: ['Permissions','Administrateur adjoint','Publier les actualités mondiales','Responsable du titre','Désigner','Faire un don','Aide gouvernementale','Montant du don','Transfert terminé','Historique des transferts','Reçu','Envoyé','Aucun transfert','Frais d’achat 0,1 %','Exécuté','En attente','Échec de la demande IA'],
  ru: ['Права','Заместитель администратора','Публикация мировых новостей','Управляющий акцией','Назначить','Пожертвовать','Государственная помощь','Сумма пожертвования','Перевод завершён','История переводов','Получено','Отправлено','Переводов нет','Комиссия покупки 0,1%','Исполнено','Ожидает','Ошибка запроса ИИ'],
  nl: ['Rechten','Adjunct-beheerder','Wereldnieuws publiceren','Aandelenbeheerder','Toewijzen','Doneren','Overheidssteun','Donatiebedrag','Overboeking voltooid','Overboekingen','Ontvangen','Verzonden','Geen overboekingen','Koopkosten 0,1%','Uitgevoerd','Openstaand','AI-handelsverzoek mislukt'],
  el: ['Δικαιώματα','Βοηθός διαχειριστή','Δημοσίευση παγκόσμιων ειδήσεων','Υπεύθυνος μετοχής','Ανάθεση','Δωρεά','Κρατική ενίσχυση','Ποσό δωρεάς','Η μεταφορά ολοκληρώθηκε','Ιστορικό μεταφορών','Λήψη','Αποστολή','Δεν υπάρχουν μεταφορές','Προμήθεια αγοράς 0,1%','Εκτέλεση','Αναμονή','Αποτυχία αιτήματος AI'],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...financeRows[lang]);
const accountLoadRows: Record<Lang, string> = {
  ko: '게임 계정을 불러오지 못했습니다. 다시 시도하거나 로그아웃 후 접속해 주세요.',
  en: 'Unable to load your game account. Retry or log out and sign in again.',
  ja: 'ゲームアカウントを読み込めません。再試行するか、ログアウトして再度ログインしてください。',
  zh: '无法加载游戏账户。请重试，或退出后重新登录。',
  fr: 'Impossible de charger votre compte. Réessayez ou reconnectez-vous.',
  ru: 'Не удалось загрузить аккаунт. Повторите попытку или войдите снова.',
  nl: 'Je spelaccount kon niet worden geladen. Probeer opnieuw of log opnieuw in.',
  el: 'Δεν ήταν δυνατή η φόρτωση του λογαριασμού. Δοκιμάστε ξανά ή συνδεθείτε ξανά.',
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(accountLoadRows[lang]);
const assetRows: Record<Lang, string[]> = {
  ko: ['회사 재산','최근 8분기','재산 그래프 만들기','이번 분기 재산','공지','재산 공지 완료','아직 공지된 재산이 없습니다'],
  en: ['Company assets','Last 8 quarters','Create asset graph','Assets this quarter','Announce','Assets announced','No assets announced yet'],
  ja: ['会社資産','直近8四半期','資産グラフ作成','今四半期の資産','公表','資産を公表しました','公表された資産はまだありません'],
  zh: ['公司资产','最近8个季度','创建资产图表','本季度资产','公告','资产已公告','尚未公告资产'],
  fr: ['Actifs de la société','8 derniers trimestres','Créer le graphique','Actifs du trimestre','Annoncer','Actifs annoncés','Aucun actif annoncé'],
  ru: ['Активы компании','Последние 8 кварталов','Создать график активов','Активы за квартал','Объявить','Активы объявлены','Активы ещё не объявлены'],
  nl: ['Bedrijfsvermogen','Laatste 8 kwartalen','Vermogensgrafiek maken','Vermogen dit kwartaal','Aankondigen','Vermogen aangekondigd','Nog geen vermogen aangekondigd'],
  el: ['Περιουσία εταιρείας','Τελευταία 8 τρίμηνα','Δημιουργία γραφήματος','Περιουσία τριμήνου','Ανακοίνωση','Η περιουσία ανακοινώθηκε','Δεν έχει ανακοινωθεί περιουσία'],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...assetRows[lang]);
const companyAdminRows: Record<Lang, string[]> = {
  ko: ['회사 관리','회사 삭제','회사와 재고·판매 내역이 삭제되며 되돌릴 수 없습니다. 상장된 주식은 함께 상장폐지됩니다.','회사 삭제 완료','창업된 회사가 없습니다.'],
  en: ['Companies','Delete company','The company, its inventory and sales history are deleted and cannot be restored. A listed stock is delisted with it.','Company deleted','No companies yet.'],
  ja: ['会社管理','会社を削除','会社と在庫・販売履歴が削除され、元に戻せません。上場済みの株式も上場廃止になります。','会社を削除しました','会社はまだありません。'],
  zh: ['公司管理','删除公司','公司及其库存、销售记录将被删除且无法恢复。已上市的股票将同时退市。','公司已删除','还没有公司。'],
  fr: ['Entreprises',"Supprimer l'entreprise","L'entreprise, son stock et son historique de ventes sont supprimés définitivement. Une action cotée est radiée en même temps.",'Entreprise supprimée','Aucune entreprise.'],
  ru: ['Компании','Удалить компанию','Компания, её склад и история продаж удаляются без возможности восстановления. Размещённые акции снимаются с торгов.','Компания удалена','Компаний пока нет.'],
  nl: ['Bedrijven','Bedrijf verwijderen','Het bedrijf, de voorraad en de verkoopgeschiedenis worden definitief verwijderd. Een genoteerd aandeel wordt tegelijk van de beurs gehaald.','Bedrijf verwijderd','Nog geen bedrijven.'],
  el: ['Εταιρείες','Διαγραφή εταιρείας','Η εταιρεία, το απόθεμα και το ιστορικό πωλήσεών της διαγράφονται οριστικά. Μια εισηγμένη μετοχή διαγράφεται από το χρηματιστήριο.','Η εταιρεία διαγράφηκε','Δεν υπάρχουν εταιρείες.'],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...companyAdminRows[lang]);

const paidRows: Record<Lang, string[]> = {
  ko: ['배당 내역','누적 배당','지급일','보유 주식 가치','아직 지급된 배당이 없습니다','매일 한국시간 자정 자동 지급 · 미접속 포함','레버리지','투자금','배율','자동 청산 가격','포지션 열기','포지션 정리','자동 청산','정리 완료','Pro 이용권이 필요합니다','포지션을 열었습니다','포지션을 정리했습니다','가상 자금 · 평가액 0이면 자동 청산 · 손실은 투자금 한도','휴대폰 번호','현재 결제가 중단되어 있습니다','이용권 구매','30일 이용권 · 자동결제 없음','관리자 무료 이용','결제 내역','결제 확인 대기','결제 완료','결제 취소','결제 요청 실패','이용 종료','결제 내역이 없습니다'],
  en: ['Dividends','Total dividends','Payment date','Holdings value','No dividends yet','Daily at midnight Korea time · includes offline days','Leverage','Investment','Multiplier','Liquidation price','Open position','Close position','Liquidated','Closed','A Pro pass is required','Position opened','Position closed','Game cash · automatic liquidation at zero · loss limited to investment','Mobile number','Payments are currently paused','Buy pass','30-day pass · no automatic renewal','Free administrator access','Payment history','Awaiting confirmation','Paid','Cancelled','Payment request failed','Expires','No payments yet'],
  ja: ['配当履歴','配当合計','支払日','保有株の価値','配当はまだありません','毎日韓国時間0時・未接続中も支払い','レバレッジ','投資金','倍率','自動清算価格','ポジションを開く','ポジションを決済','自動清算','決済済み','Pro利用券が必要です','ポジションを開きました','決済しました','仮想資金・評価額0で清算・損失は投資額まで','携帯電話番号','決済は停止中です','利用券購入','30日間・自動更新なし','管理者は無料','決済履歴','確認待ち','決済完了','取消','決済失敗','利用期限','決済履歴はありません'],
  zh: ['分红记录','累计分红','支付日期','持仓价值','暂无分红','每天韩国时间午夜自动支付 · 离线也计入','杠杆','投资金额','倍数','清算价格','开仓','平仓','已清算','已平仓','需要Pro使用券','已开仓','已平仓','虚拟资金 · 价值为0自动清算 · 损失限于投入金额','手机号码','支付已暂停','购买使用券','30天 · 不自动续费','管理员免费','支付记录','等待确认','支付成功','已取消','支付请求失败','到期日','暂无支付记录'],
  fr: ['Dividendes','Total des dividendes','Date','Valeur des actions','Aucun dividende','Chaque jour à minuit en Corée · même hors ligne','Levier','Investissement','Multiplicateur','Prix de liquidation','Ouvrir','Clôturer','Liquidée','Clôturée','Pass Pro requis','Position ouverte','Position clôturée','Argent virtuel · liquidation à zéro · perte limitée à la mise','Téléphone mobile','Paiements suspendus','Acheter un pass','30 jours · sans renouvellement automatique','Administrateur gratuit','Paiements','Confirmation en attente','Payé','Annulé','Échec du paiement','Expiration','Aucun paiement'],
  ru: ['Дивиденды','Всего дивидендов','Дата','Стоимость акций','Дивидендов пока нет','Ежедневно в полночь по Корее · также офлайн','Плечо','Вложение','Множитель','Цена ликвидации','Открыть позицию','Закрыть позицию','Ликвидирована','Закрыта','Нужен Pro','Позиция открыта','Позиция закрыта','Игровые деньги · ликвидация при нуле · убыток не больше вложения','Мобильный номер','Платежи приостановлены','Купить доступ','30 дней · без автопродления','Администратору бесплатно','Платежи','Ожидает подтверждения','Оплачено','Отменено','Ошибка оплаты','Срок доступа','Платежей нет'],
  nl: ['Dividenden','Totaal dividend','Datum','Waarde aandelen','Nog geen dividenden','Dagelijks om middernacht in Korea · ook offline','Hefboom','Inleg','Factor','Liquidatieprijs','Positie openen','Positie sluiten','Geliquideerd','Gesloten','Pro-pas vereist','Positie geopend','Positie gesloten','Spelgeld · liquidatie bij nul · verlies beperkt tot inleg','Mobiel nummer','Betalingen gepauzeerd','Pas kopen','30 dagen · geen automatische verlenging','Beheerder gratis','Betalingen','Wacht op bevestiging','Betaald','Geannuleerd','Betaling mislukt','Verloopt','Nog geen betalingen'],
  el: ['Μερίσματα','Σύνολο μερισμάτων','Ημερομηνία','Αξία μετοχών','Δεν υπάρχουν μερίσματα','Καθημερινά τα μεσάνυχτα Κορέας · και εκτός σύνδεσης','Μόχλευση','Επένδυση','Πολλαπλασιαστής','Τιμή ρευστοποίησης','Άνοιγμα θέσης','Κλείσιμο θέσης','Ρευστοποιήθηκε','Έκλεισε','Απαιτείται Pro','Η θέση άνοιξε','Η θέση έκλεισε','Εικονικά χρήματα · ρευστοποίηση στο μηδέν · ζημία έως την επένδυση','Κινητό τηλέφωνο','Οι πληρωμές έχουν παύσει','Αγορά πακέτου','30 ημέρες · χωρίς αυτόματη ανανέωση','Δωρεάν για διαχειριστές','Πληρωμές','Αναμονή επιβεβαίωσης','Πληρώθηκε','Ακυρώθηκε','Αποτυχία πληρωμής','Λήξη','Δεν υπάρχουν πληρωμές'],
};
for (const lang of Object.keys(rows) as Lang[]) rows[lang].push(...paidRows[lang]);

const DICTS: Record<Lang, Dict> = Object.fromEntries(
  Object.entries(rows).map(([lang, vals]) => [lang, Object.fromEntries(K.map((k, i) => [k, vals[i] ?? rows.en[i]]))]),
) as Record<Lang, Dict>;

export function translate(lang: Lang, key: TKey): string {
  return DICTS[lang]?.[key] ?? DICTS.en[key] ?? key;
}

export const LangContext = createContext<Lang>("ko");
export function useT() {
  const lang = useContext(LangContext);
  return useCallback((key: TKey) => translate(lang, key), [lang]);
}
