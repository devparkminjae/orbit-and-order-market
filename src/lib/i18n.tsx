import { createContext, useContext } from "react";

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

const DICTS: Record<Lang, Dict> = Object.fromEntries(
  Object.entries(rows).map(([lang, vals]) => [lang, Object.fromEntries(K.map((k, i) => [k, vals[i] ?? rows.en[i]]))]),
) as Record<Lang, Dict>;

export function translate(lang: Lang, key: TKey): string {
  return DICTS[lang]?.[key] ?? DICTS.en[key] ?? key;
}

export const LangContext = createContext<Lang>("ko");
export function useT() {
  const lang = useContext(LangContext);
  return (key: TKey) => translate(lang, key);
}
