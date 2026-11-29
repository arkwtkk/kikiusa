// ききウサ：本の中身（字幕・章・題名）から言葉を拾い、写真を選ぶ（画面に依存しない）
// 集め先（v0.8）：日本語版ウィキペディアの記事の代表画像と記事の中の写真、ウィキメディア・コモンズ、
// Openverse（Flickr などの CC の写真）、Pexels・Pixabay（鍵を設定したときだけ）。

const API = 'https://ja.wikipedia.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const SPARQL = 'https://query.wikidata.org/sparql';
const OPENVERSE = 'https://api.openverse.org/v1/images/';
const enc = encodeURIComponent;
// ウィキペディアの決まり：どのアプリからの問い合わせか分かるようにする。写真の幅は決まった幅（1280）だけを使う
const HDR = { headers: { 'Api-User-Agent': 'KikiUsa (https://arkwtkk.github.io/kikiusa/)' } };

// ---- 性的な写真・裸の写真を使わない ----
// ファイル名・説明・タグ・コモンズの分類にこの言葉があれば使わない（英語・日本語）
export const NSFW = /(nud(e|es|ity|ism|ist)|naked|penis|phall|vagin|vulv|clitor|labia|genital|testic|scrot|foreskin|circumcis|erotic|porn|\bsex(ual|uality|y|ed|ing)?\b|masturb|ejacul|erect(ion|ile)|semen|sperm|nipple|breast|topless|bottomless|buttock|\bbutt\b|\banus\b|\banal\b|intercourse|coitus|fetish|bdsm|bondage|lingerie|underwear|bikini|strip(per|tease|ping)|hentai|nsfw|\bxxx\b|orgasm|condom|dildo|\bdick\b|\bcock\b|pussy|\btits?\b|boob|obscen|lewd|bath(ing|er)s?\b|sauna|onsen|hottie|\bbabes?\b|glamou?r|gravure|pin-?up|\bjk\b|schoolgirl|nazi|hitler|swastika|hakenkreuz|wehrmacht|auschwitz|birkenau|dachau|theresienstadt|buchenwald|treblinka|holocaust|concentration camp|arbeit macht frei|macht arbeit frei|cleavage|upskirt|panties|thong|genocide|massacre|corpse|dead bod|\bgore\b|execution|lynch|裸|ヌード|性器|陰茎|陰部|陰毛|男根|女陰|性交|性行為|ポルノ|乳房|乳首|おっぱい|エロ|わいせつ|猥褻|春画|下着|入浴|混浴|グラビア|セクシー|女子高生|ナチ|死体|遺体|強制収容所|虐殺)/i;
export const isUnsafe = (...texts) => texts.some(t => t && NSFW.test(String(t).replace(/_/g, ' ')));
// 人が主役の写真（肖像・人々・授賞式など）。「人物の写真も集める」がオフのときは使わない
export const PEOPLE = new RegExp([
  'portrait|headshot|selfie|\\bpeople\\b|\\bpersons?\\b|\\bm[ae]n\\b|\\bwom[ae]n\\b|\\bgirls?\\b|\\bboys?\\b|\\bguys?\\b|\\blad(y|ies)\\b|\\bgentlem[ae]n\\b|\\bmale\\b|\\bfemale\\b',
  '\\bchild(ren)?\\b|\\bkids?\\b|\\bbab(y|ies)\\b|\\bteen|student|\\bpupils?\\b|schoolboy|\\bfamil(y|ies)\\b|\\bcouples?\\b|\\bbride|\\bgroom\\b|wedding|\\bfriends\\b|\\bmembers?\\b|graduat|\\bclass of\\b',
  'actors?\\b|actress|singers?\\b|dancers?\\b|performer|musician|\\bband\\b|politician|president|minister|\\bmayor\\b|\\bofficers?\\b|\\bpolice|soldier|\\btroops?\\b|recruits?\\b|cadets?\\b|marines?\\b|sailors?\\b|airm[ae]n|seabees|\\busmc\\b|\\bnavy\\b|\\barmy\\b',
  'workers?\\b|employee|engineer|scientist|\\bself\\b|self-portrait|\\bstaff\\b|volunteer|nurses?\\b|doctors?\\b|teachers?\\b|\\bchefs?\\b|waiter|waitress|businessm|\\bplayers?\\b|athlete|\\bteam\\b|\\bcrowd|audience|spectator|participants?|attendees?|delegat|listen(s|ing)?\\b',
  '\\bbirths\\b|\\bdeaths\\b|\\(born|award|ceremon|interview|press conference|\\bvisit(s|ed|ing)?\\b|festival|concert|parade|protest|demonstrat|\\bfaces?\\b|smil(e|ing)|\\bpos(e|es|ing)\\b|model\\b|cosplay',
  '肖像|人物|人々|人たち|ポートレート|女性|男性|女の子|男の子|少女|少年|子供|子ども|こども|赤ちゃん|家族|親子|カップル|夫婦|学生|生徒|児童|ビジネスマン|サラリーマン|モデル|笑顔|群衆|観客|兵士|警察官|ダンサー|選手|女子|男子|美人|美女|コスプレ|花嫁|若者|老人|高齢者|人間',
  '(^|[,、，\\s])(人|顔|女|男|子)($|[,、，\\s])',
].join('|'), 'i');
export const isPeople = (...texts) => texts.some(t => t && PEOPLE.test(String(t).replace(/_/g, ' ')));
// 写真そのものの名前（ファイル名・題名）を説明文に使えるように整える。意味のない名前なら空
export function photoName(name) {
  let t = String(name || '').replace(/^(File|ファイル):/i, '').replace(/\.(jpe?g|png|webp|tiff?)$/i, '').replace(/_/g, ' ');
  t = t.replace(/\(\s*\d{6,}\s*\)/g, ' ').replace(/\b(IMG|DSC|DSCN|DSCF|PXL|P\d{3,})[ _-]?\d+\b/gi, ' ').replace(/\b\d{8}[ _-]?\d{0,6}\b/g, ' ')
    .replace(/\s*[-–]\s*panoramio\b/i, ' ').replace(/\s+/g, ' ').trim();
  if (t.length < 3 || /^[\d\s._-]+$/.test(t)) return '';
  return t.length > 60 ? t.slice(0, 58) + '…' : t;
}
// 写真を探す言葉にしないもの（体・裸などの言葉から写真を探すと、性的な写真が出やすい）
const UNSAFE_TERM = /(裸|ヌード|性器|陰|男根|性交|性行為|ポルノ|乳|おっぱい|エロ|わいせつ|猥褻|春画|下着|入浴|混浴|身体|肉体|人体|体型|体つき|素肌|肌|風呂|浴場|温泉|ストリップ|セックス|ボディ|ランジェリー|ビキニ|水着|ベッド|寝室|愛撫|官能|情事|不倫|売春|娼|風俗)/;
export const unsafeTerm = (w) => UNSAFE_TERM.test(String(w || ''));
// コモンズのファイルの分類を調べ、性的・裸の分類があるファイル名の集まりを返す（50件ずつ）
export async function unsafeFiles(fileNames, fetchFn = fetch, people = null) {
  const bad = new Set();
  const pids = new Map();
  const files = [...new Set(fileNames.filter(Boolean))];
  for (const f of files) if (isUnsafe(f)) bad.add(normFile(f));
  const rest = files.filter(f => !bad.has(normFile(f)));
  for (let i = 0; i < rest.length; i += 50) {
    const part = rest.slice(i, i + 50);
    const u = `${COMMONS}?action=query&format=json&formatversion=2&origin=*&prop=categories|imageinfo&iiprop=extmetadata&iiextmetadatafilter=ImageDescription|ObjectName|Categories&cllimit=max&titles=${enc(part.map(f => 'File:' + f).join('|'))}`;
    const j = await getJson(fetchFn, u, HDR);
    for (const pg of ((j.query || {}).pages || [])) {
      const name = normFile(pg.title);
      const cats = (pg.categories || []).map(c => c.title).join(' ');
      const md = (pg.imageinfo && pg.imageinfo[0] && pg.imageinfo[0].extmetadata) || {};
      const desc = ['ImageDescription', 'ObjectName', 'Categories'].map(k => md[k] && md[k].value).join(' ').replace(/<[^>]+>/g, ' ');
      if (isUnsafe(cats, desc)) bad.add(name);
      else if (people && isPeople(name, cats, desc)) people.add(name);
      else if (people && pg.pageid) pids.set(pg.pageid, name);
    }
  }
  // 人物の写真がオフなら、コモンズの「写っているもの」（構造化データ）に人がいる写真も外す（調べられなければ文字だけで判断）
  if (people && pids.size) {
    try { for (const id of await depictsPeople([...pids.keys()], fetchFn)) people.add(pids.get(id)); } catch { }
  }
  return bad;
}
// コモンズの「写っているもの」（P180）に人（人間・人の集まり・職業の人など）があるファイルの pageid を返す
const HUMAN_CLS = ['Q5', 'Q215627', 'Q2472587', 'Q16334295', 'Q12737077', 'Q28640'];
export async function depictsPeople(pageids, fetchFn = fetch) {
  const dep = new Map();   // 写っているもの（Q）→ pageid の集まり
  for (let i = 0; i < pageids.length; i += 50) {
    const part = pageids.slice(i, i + 50);
    const j = await getJson(fetchFn, `${COMMONS}?action=wbgetentities&format=json&origin=*&props=claims&ids=${part.map(x => 'M' + x).join('|')}`, HDR);
    for (const [mid, ent] of Object.entries(j.entities || {})) {
      const st = ((ent.statements || ent.claims || {}).P180) || [];
      for (const c of st) {
        const q = c && c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value && c.mainsnak.datavalue.value.id;
        if (!q) continue;
        if (!dep.has(q)) dep.set(q, new Set());
        dep.get(q).add(Number(String(mid).slice(1)));
      }
    }
  }
  const out = new Set();
  const qs = [...dep.keys()];
  for (let i = 0; i < qs.length; i += 150) {
    const part = qs.slice(i, i + 150);
    const q = `SELECT DISTINCT ?x WHERE { VALUES ?x { ${part.map(x => 'wd:' + x).join(' ')} } VALUES ?h { ${HUMAN_CLS.map(x => 'wd:' + x).join(' ')} } { ?x wdt:P31 ?h } UNION { ?x wdt:P279* ?h } UNION { ?x wdt:P31/wdt:P279* ?h } }`;
    const j = await getJson(fetchFn, `${SPARQL}?format=json&query=${enc(q)}`, { headers: { Accept: 'application/sparql-results+json', ...HDR.headers } });
    for (const b of ((j.results || {}).bindings || [])) for (const id of (dep.get(String(b.x.value).split('/').pop()) || [])) out.add(id);
  }
  return out;
}
// Openverse の写真をもう一度調べる（前に集めた写真の点検用）
export async function unsafeOpenverse(ids, fetchFn = fetch, people = null) {
  const bad = new Set();
  for (const id of ids) {
    try {
      const j = await getJson(fetchFn, `${OPENVERSE}${encodeURIComponent(id)}/`);
      const tags = (j.tags || []).map(t => t.name).join(' ');
      if (j.mature || isUnsafe(j.title, tags)) bad.add(id);
      else if (people && isPeople(j.title, tags)) people.add(id);
    } catch (e) { if (e && e.status === 404) continue; throw e; }
  }
  return bad;
}
export const THUMB = 1280;

// よく出るが写真にならない言葉
export const STOP = new Set((
  '自分 自身 今日 明日 昨日 今年 去年 来年 毎日 毎年 時間 時代 時期 当時 最近 最初 最後 最高 最大 最近 以上 以下 以外 以前 以後 ' +
  '一番 一緒 一人 一度 一方 一部 一般 一年 二人 三人 全部 全体 全員 大切 大事 大変 大学 本当 本人 本日 本書 本来 本気 ' +
  '問題 必要 関係 場合 結果 部分 社会 世界 人間 人生 気持 気持ち 理由 方法 状況 経験 意味 意識 意見 言葉 仕事 会社 ' +
  '子供 子ども 両親 家族 先生 生活 生徒 学生 学校 友人 友達 仲間 相手 自宅 家庭 年代 年齢 記憶 時点 現在 今回 前回 次回 ' +
  '日本 日本人 東京 国内 海外 地方 地域 全国 各地 場所 位置 周囲 周辺 中心 目的 目標 内容 情報 話題 記事 新聞 番組 ' +
  '可能 可能性 不安 安心 心配 興味 関心 感謝 努力 苦労 成功 失敗 挑戦 決断 判断 決定 選択 変化 影響 効果 結論 ' +
  '一つ 二つ 何度 何人 何年 何回 数年 数日 数人 多数 少数 大勢 様々 色々 特別 普通 当然 自然 確か 実際 実は ' +
  '開始 終了 発表 説明 紹介 報告 指摘 発言 質問 回答 対応 対策 検討 議論 調査 分析 研究 開発 作業 活動 行動 ' +
  '会議 会見 会長 社長 部長 課長 担当 責任 役割 立場 地位 能力 才能 実力 魅力 特徴 傾向 状態 条件 基準 原因 ' +
  '経営 経済 企業 事業 業界 市場 価格 売上 利益 費用 予算 資金 収入 給料 現場 組織 制度 政策 政府 国民 個人 ' +
  '昭和 平成 令和 戦前 戦後 戦中 前半 後半 中盤 終盤 上旬 中旬 下旬 午前 午後 夕方 夜中 半分 全然 結局 一応 ' +
  'ページ スタート ゴール イメージ ポイント テーマ ケース パターン タイプ レベル スタイル チーム メンバー グループ ' +
  'システム サービス プロジェクト チャンス アイデア ストーリー エピソード メッセージ コメント ニュース データ ' +
  '履歴書 舞台 物語 生涯 自伝 回想 半生 人物 作品 連載 第一 最終 序章 終章 前編 後編'
).split(/\s+/).filter(Boolean));

// 言葉の末尾がこれなら、ひとまとまりの名前ではないことが多い
const BAD_END = /(的|性|化|中|後|前|間|頃|際|等|達|用|感|度|年|月|日|時|分|秒|歳|回|円|人|者|目|点|側|面|上|下|内|外|方|毎|以|頃|程|件|割|倍|枚|個|本|冊|台|軒|杯)$/;
const TITLE_SUF = /(監督|選手|社長|会長|教授|先生|博士|夫人|議員|総理|首相|大臣|知事|市長|将軍|師匠|和尚|上人|親方|名誉教授)$/;
const NUMERIC = /^[一二三四五六七八九十百千万億兆〇零半数何毎各第両]+/;

// 文章から言葉（漢字のつながり・カタカナのつながり）を数える
export function termsIn(text, into = new Map(), weight = 1) {
  const s = String(text || '').normalize('NFKC');
  const add = (w) => {
    if (w.length < 2 || STOP.has(w) || unsafeTerm(w)) return;
    into.set(w, (into.get(w) || 0) + weight);
  };
  for (const m of s.matchAll(/[\p{Script=Han}々〆ヶ]{2,10}/gu)) {
    let w = m[0];
    // 「市川崑監督」→「市川崑」（肩書きを外す）
    const b = w.replace(TITLE_SUF, '');
    if (b !== w && b.length >= 2) w = b;
    if (NUMERIC.test(w) || BAD_END.test(w)) continue;
    add(w);
  }
  for (const m of s.matchAll(/[\p{Script=Katakana}ー・]{3,30}/gu)) {
    const w = m[0].replace(/^[・ー]+|[・ー]+$/g, '');
    if (w.length < 3) continue;
    const parts = w.split('・').filter(x => x.length >= 2);
    if (parts.length > 1) {
      // 「メンバー・イメージ」のような並べただけのものは外し、名前（ニューヨーク・ヤンキース）は残す
      if (parts.some(x => STOP.has(x))) { parts.forEach(x => { if (x.length >= 3) add(x); }); continue; }
    }
    if (w.length <= 15) add(w);
  }
  return into;
}

// 本を W 秒ごとの区切りに分け、区切りごとの文章（字幕）と章の名前を集める
export function buildWindows(book, W) {
  const wins = [];
  (book.files || []).forEach((f, fi) => {
    const dur = f.duration || 0;
    const n = Math.max(1, Math.ceil(dur / W));
    const cues = f.cues || [];
    for (let k = 0; k < n; k++) {
      const s = k * W, e = Math.min(dur || Infinity, (k + 1) * W);
      const text = cues.filter(c => c[1] > s && c[0] < e).map(c => c[2]).join('\n');
      const chapters = (book.chapters || []).filter(c => c.file === fi && c.start >= s && c.start < e).map(c => c.title);
      wins.push({ file: fi, s, e, text, chapters });
    }
  });
  return wins;
}

// 区切りごとに、その区切りらしい言葉を点数の高い順に並べる
export function rankWindows(wins, top = 8) {
  const per = wins.map(w => {
    const m = termsIn(w.text);
    for (const t of w.chapters) termsIn(t, m, 2);   // 章の名前は少し重く見る
    return m;
  });
  const df = new Map();
  for (const m of per) for (const k of m.keys()) df.set(k, (df.get(k) || 0) + 1);
  const N = wins.length;
  wins.forEach((w, i) => {
    const m = per[i];
    w.all = m;
    w.terms = [...m.entries()]
      .map(([k, tf]) => [k, tf * (1 + 0.15 * Math.min(k.length, 8)) * Math.log(1 + N / (df.get(k) || 1)) * (tf >= 2 ? 1.3 : 1)])
      .sort((a, b) => b[1] - a[1])
      .slice(0, top)
      .map(x => x[0]);
  });
  return wins;
}

// 本全体でよく出る言葉（字幕のない本・区切りに写真がないときに使う）
export function bookTerms(book, n = 30) {
  const m = new Map();
  termsIn(book.title, m, 4);
  for (const c of book.chapters || []) termsIn(c.title, m, 2);
  for (const f of book.files || []) for (const c of f.cues || []) termsIn(c[2], m);
  return [...m.entries()].filter(([, v]) => v >= 2).sort((a, b) => b[1] - a[1]).slice(0, n).map(x => x[0]);
}

// 写真として出してよいか（地図・紋章・ロゴ・図などは外す）
export function goodImage(info) {
  if (!info || !info.thumb || !info.file) return false;
  const f = info.file;
  if (/\.(svg|gif|tif|tiff|pdf|djvu|webm|ogv)$/i.test(f)) return false;
  if (/(flag|map|logo|emblem|crest|locator|seal|coat[_ ]of[_ ]arms|signature|icon|symbol|diagram|chart|graph|地図|紋|旗|ロゴ|位置図|系図)/i.test(f)) return false;
  if ((info.w || 0) < 400 || (info.h || 0) < 250) return false;
  if (isUnsafe(f, info.title)) return false;
  return true;
}

const pageInfo = (p) => p && !p.missing && !(p.pageprops && 'disambiguation' in p.pageprops)
  ? {
    title: p.title, file: p.thumbnail ? p.pageimage : null, thumb: p.thumbnail ? p.thumbnail.source : null,
    w: p.thumbnail ? p.thumbnail.width : 0, h: p.thumbnail ? p.thumbnail.height : 0,
    en: (p.langlinks && p.langlinks[0] && (p.langlinks[0].title || p.langlinks[0]['*'])) || null,
    qid: (p.pageprops && p.pageprops.wikibase_item) || null,
  }
  : null;

export const normTitle = (t) => String(t || '').normalize('NFKC').replace(/\s*[(（][^)）]*[)）]\s*$/, '').replace(/[・･\s=＝]/g, '');

// 言葉（記事名）→ 記事の代表画像。50件ずつまとめて問い合わせる
export async function wikiLookup(titles, fetchFn = fetch, size = THUMB) {
  const out = new Map();
  for (let i = 0; i < titles.length; i += 50) {
    const part = titles.slice(i, i + 50);
    const u = `${API}?action=query&format=json&formatversion=2&origin=*&redirects=1&prop=pageimages|pageprops|langlinks&piprop=thumbnail|name&pithumbsize=${size}&pilimit=50&ppprop=disambiguation|wikibase_item&lllang=en&lllimit=max&titles=${encodeURIComponent(part.join('|'))}`;
    const j = await fetchFn(u, HDR).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
    const q = j.query || {};
    const final = new Map();   // 元の言葉 → 最後にたどり着いた記事名
    for (const t of part) final.set(t, t);
    for (const n of q.normalized || []) for (const [k, v] of final) if (v === n.from) final.set(k, n.to);
    for (const r of q.redirects || []) for (const [k, v] of final) if (v === r.from) final.set(k, r.to);
    const byTitle = new Map((q.pages || []).map(p => [p.title, p]));
    for (const [k, v] of final) {
      const info = pageInfo(byTitle.get(v));
      // 別の意味の記事に転送された（「港町」→「港湾都市」）ものは、あとで後回しにする
      // 「・」・空白・（かっこ）の違いは同じ意味として扱う（セントラルパーク→セントラル・パーク）
      if (info) out.set(k, { ...info, moved: !normTitle(v).includes(normTitle(k)) });
    }
  }
  return out;
}

// 検索で関係のありそうな記事を探す（題名・作者から）
export async function wikiSearch(q, fetchFn = fetch, limit = 8, size = THUMB) {
  if (!q || !q.trim()) return [];
  const u = `${API}?action=query&format=json&formatversion=2&origin=*&generator=search&gsrnamespace=0&gsrlimit=${limit}&gsrsearch=${encodeURIComponent(q)}&prop=pageimages|pageprops&piprop=thumbnail|name&pithumbsize=${size}&ppprop=disambiguation`;
  const j = await fetchFn(u, HDR).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  const pages = ((j.query || {}).pages || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
  return pages.map(pageInfo).filter(Boolean);
}

export function stripHtml(s) {
  return String(s || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
}

// 画像ファイル → 撮影者・ライセンス（写真のすみに出す）
export async function wikiCredits(files, fetchFn = fetch) {
  const out = new Map();
  for (let i = 0; i < files.length; i += 50) {
    const part = files.slice(i, i + 50);
    const u = `${API}?action=query&format=json&formatversion=2&origin=*&prop=imageinfo&iiprop=extmetadata&iiextmetadatafilter=Artist|LicenseShortName&titles=${encodeURIComponent(part.map(f => 'File:' + f).join('|'))}`;
    let j;
    try { j = await fetchFn(u, HDR).then(r => r.json()); } catch { continue; }
    const q = j.query || {};
    const norm = new Map((q.normalized || []).map(n => [n.to, n.from]));
    for (const p of q.pages || []) {
      const md = p.imageinfo && p.imageinfo[0] && p.imageinfo[0].extmetadata;
      if (!md) continue;
      const from = (norm.get(p.title) || p.title).replace(/^(File|ファイル):/, '');
      let artist = stripHtml(md.Artist && md.Artist.value);
      if (artist.length > 40) artist = artist.slice(0, 39) + '…';
      out.set(from, { artist, license: stripHtml(md.LicenseShortName && md.LicenseShortName.value) });
    }
  }
  return out;
}

export function creditText(term, cr, site = 'ウィキペディア') {
  let who = cr && cr.artist ? String(cr.artist) : '';
  if (who.length > 40) who = who.slice(0, 39) + '…';
  const lic = cr && cr.license ? cr.license : '';
  const src = [who, lic].filter(Boolean).join('／');
  return `${term}　写真：${src ? src + '・' : ''}${site}`;
}

// ---------------- 集め先（v0.8） ----------------
export const normFile = (f) => String(f || '').replace(/^(File|ファイル|Image|画像):/i, '').replace(/_/g, ' ').trim();

async function getJson(fetchFn, url, opt) {
  const r = await fetchFn(url, opt);
  if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
  return r.json();
}

// imageinfo の付いたファイルのページ → 写真の候補
function fileCand(p, site, src) {
  const ii = p && p.imageinfo && p.imageinfo[0];
  if (!ii) return null;
  const file = normFile(p.title);
  const c = { file, thumb: ii.thumburl || ii.url, w: ii.width || 0, h: ii.height || 0, fileName: file, site, src, key: 'f:' + file, name: photoName(file) };
  if (ii.mime && !/^image\/(jpeg|png|webp)$/.test(ii.mime)) return null;
  return goodImage(c) ? c : null;
}

// 記事の中の写真（代表画像のほかに、記事に載っている写真）
export async function wikiArticleImages(title, fetchFn = fetch) {
  const u = `${API}?action=query&format=json&formatversion=2&origin=*&titles=${enc(title)}&generator=images&gimlimit=50&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=${THUMB}`;
  const j = await getJson(fetchFn, u, HDR);
  return ((j.query || {}).pages || []).map(p => fileCand(p, 'ウィキペディア', 'wiki')).filter(Boolean);
}

// ウィキメディア・コモンズの検索
// 人物の写真がオフのとき、探す言葉に足す（人が写った写真を探さない）
export const NO_PEOPLE_Q = ' -people -person -portrait -woman -women -man -men -girl -girls -boy -boys -student -students -children -soldiers -police -officers -crowd -team -family -couple -model';
export async function commonsSearch(q, fetchFn = fetch, limit = 12, noPeople = false, page = 1) {
  const u = `${COMMONS}?action=query&format=json&formatversion=2&origin=*&generator=search&gsrnamespace=6&gsrlimit=${limit}${page > 1 ? '&gsroffset=' + (page - 1) * limit : ''}&gsrsearch=${enc(q + ' filetype:bitmap -nude -naked -nudity -penis -vagina -vulva -genitals -erotic -pornography -sexual -topless -breasts' + (noPeople ? NO_PEOPLE_Q : ''))}&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=${THUMB}`;
  const j = await getJson(fetchFn, u, HDR);
  const pages = ((j.query || {}).pages || []).slice().sort((a, b) => (a.index || 0) - (b.index || 0));
  return pages.map(p => fileCand(p, 'ウィキメディア・コモンズ', 'commons')).filter(Boolean);
}

const OV_SITE = { flickr: 'Flickr', wikimedia: 'ウィキメディア', nappy: 'nappy', rawpixel: 'rawpixel', stocksnap: 'StockSnap' };
export function ovLicense(r) {
  const l = String(r.license || '').toLowerCase();
  if (l === 'cc0') return 'CC0';
  if (l === 'pdm') return 'パブリックドメイン';
  return l ? `CC ${l.toUpperCase()}${r.license_version ? ' ' + r.license_version : ''}` : '';
}
// Openverse（Flickr などのクリエイティブ・コモンズの写真）。英語の言葉で探す
export async function openverseSearch(q, fetchFn = fetch, n = 10, noPeople = false, page = 1) {
  const u = `${OPENVERSE}?q=${enc(q + (noPeople ? NO_PEOPLE_Q : ''))}&page_size=${n}&mature=false${page > 1 ? '&page=' + page : ''}`;
  const j = await getJson(fetchFn, u);
  return (j.results || []).filter(r => r.url && !(r.width && r.width < 400) && !(r.height && r.height < 250)
    && !/\.(svg|gif|tiff?)(\?|$)/i.test(r.url) && !r.mature
    && !isUnsafe(r.title, r.url, (r.tags || []).map(t => t.name).join(' '))).map(r => ({
    thumb: r.url, alt: `${OPENVERSE}${r.id}/thumb/?full_size=true`, w: r.width || 0, h: r.height || 0,
    key: 'ov:' + r.id, src: 'openverse', name: photoName(r.title), meta: [r.title, (r.tags || []).map(t => t.name).join(' ')].join(' '), site: `${OV_SITE[r.source] || r.source || 'Openverse'}（Openverse）`,
    credit: { artist: r.creator || '', license: ovLicense(r) },
  }));
}

// Pexels（鍵が要る）
export async function pexelsSearch(q, key, fetchFn = fetch, n = 8, locale = '', page = 1) {
  const u = `https://api.pexels.com/v1/search?query=${enc(q)}&per_page=${n}&orientation=landscape${locale ? '&locale=' + locale : ''}${page > 1 ? '&page=' + page : ''}`;
  const j = await getJson(fetchFn, u, { headers: { Authorization: key } });
  return (j.photos || []).filter(p => p.src && p.src.large2x && !isUnsafe(p.alt, p.url)).map(p => ({
    thumb: p.src.large2x, w: p.width || 0, h: p.height || 0, key: 'px:' + p.id, src: 'pexels', site: 'Pexels', name: photoName(p.alt), meta: p.alt || '',
    credit: { artist: p.photographer || '' },
  }));
}

// Pixabay（鍵が要る）
export async function pixabaySearch(q, key, fetchFn = fetch, n = 8, lang = '', page = 1) {
  const u = `https://pixabay.com/api/?key=${enc(key)}&q=${enc(String(q).slice(0, 100))}&image_type=photo&safesearch=true&per_page=${Math.max(3, n)}${lang ? '&lang=' + lang : ''}${page > 1 ? '&page=' + page : ''}`;
  const j = await getJson(fetchFn, u);
  return (j.hits || []).filter(h => h.largeImageURL && !isUnsafe(h.tags, h.pageURL)).map(h => ({
    thumb: h.largeImageURL, w: h.imageWidth || 0, h: h.imageHeight || 0, key: 'pb:' + h.id, src: 'pixabay', site: 'Pixabay', meta: h.tags || '',
    credit: { artist: h.user || '' },
  }));
}

// 鍵が使えるか（設定で貼ったとき）
export async function testKey(kind, key, fetchFn = fetch) {
  try {
    if (kind === 'pexels') await pexelsSearch('nature', key, fetchFn, 1);
    else await pixabaySearch('nature', key, fetchFn, 3);
    return true;
  } catch (e) { if (e.status === 401 || e.status === 403 || e.status === 400) return false; throw e; }
}

// 人の名前か（ウィキデータで「人間」のもの）。人には似た別人の写真が出る集め先を使わない
export async function personSet(qids, fetchFn = fetch) {
  const out = new Set();
  const ids = [...new Set(qids.filter(q => /^Q\d+$/.test(q || '')))];
  for (let i = 0; i < ids.length; i += 200) {
    const part = ids.slice(i, i + 200);
    const q = `SELECT ?item WHERE { VALUES ?item { ${part.map(x => 'wd:' + x).join(' ')} } ?item wdt:P31 wd:Q5 }`;
    const j = await getJson(fetchFn, `${SPARQL}?format=json&query=${enc(q)}`, { headers: { Accept: 'application/sparql-results+json', ...HDR.headers } });
    for (const b of ((j.results || {}).bindings || [])) out.add(String(b.item.value).split('/').pop());
  }
  return out;
}

// 何の名前か（ウィキデータ）：人・場所・建物・団体・行事・作品。どれでもなければ一般的な言葉（ワークショップ・花屋・仏像・バレエ）。
// 返すのは qid → Set('person'|'place'|'structure'|'org'|'event'|'work')
export const KINDS = { Q5: 'person', Q2221906: 'place', Q811979: 'structure', Q43229: 'org', Q1656682: 'event', Q386724: 'work', Q17537576: 'work' };
export async function classify(qids, fetchFn = fetch) {
  const out = new Map();
  const ids = [...new Set(qids.filter(q => /^Q\d+$/.test(q || '')))];
  for (let i = 0; i < ids.length; i += 150) {
    const part = ids.slice(i, i + 150);
    const q = `SELECT ?item ?cls WHERE { VALUES ?item { ${part.map(x => 'wd:' + x).join(' ')} } VALUES ?cls { ${Object.keys(KINDS).map(k => 'wd:' + k).join(' ')} } ?item wdt:P31/wdt:P279* ?cls }`;
    const j = await getJson(fetchFn, `${SPARQL}?format=json&query=${enc(q)}`, { headers: { Accept: 'application/sparql-results+json', ...HDR.headers } });
    for (const b of ((j.results || {}).bindings || [])) {
      const id = String(b.item.value).split('/').pop(), k = KINDS[String(b.cls.value).split('/').pop()];
      if (!k) continue;
      if (!out.has(id)) out.set(id, new Set());
      out.get(id).add(k);
    }
  }
  return out;
}

// テーマにしない言葉（気持ち・働き方など、写真にすると本と関係のない物になりやすい。アルバイト → 英語の記事名「Arbeit」でドイツの職業安定所の写真になった）
const THEME_STOP = new Set('アルバイト パート バイト 部屋 感情 怒り 気持ち 記憶 恋愛 恋 愛 夢 希望 不安 会話 生活 仕事 職場 性別 自分 大人 人間 性格 関係 想像 世界 現実'.split(' '));
// 本のテーマの候補：本のあちこち（区切りの15%以上）に出る言葉。『spring』ならバレエ・ダンサー・振付
export function themeCandidates(wins, n = 12) {
  const N = wins.length;
  const tf = new Map(), df = new Map();
  for (const w of wins) for (const [k, v] of (w.all || new Map())) { tf.set(k, (tf.get(k) || 0) + v); df.set(k, (df.get(k) || 0) + 1); }
  const minDf = N >= 4 ? Math.max(2, Math.ceil(N * 0.15)) : 1;
  return [...tf.keys()].filter(k => df.get(k) >= minDf && tf.get(k) >= 3 && !THEME_STOP.has(k))
    .sort((a, b) => (df.get(b) * Math.log(1 + tf.get(b))) - (df.get(a) * Math.log(1 + tf.get(a))))
    .slice(0, n);
}

// 本に合う写真を選ぶ（まだダウンロードしない）。
// 返すのは [{term, label, file(音声の番号)|null, t(秒)|null, thumb, alt?, fileName?, credit?, site, src, key}]
// 区切りごとに perWin 枚まで：1) 記事の代表画像 2) その言葉の、ほかの集め先の写真を順番に（記事の中の写真・Pexels・Pixabay・コモンズ・Openverse）
export async function planAutoImages(book, { fetchFn = fetch, max = 40, perWin = 3, ban = [], keys = {}, ovMax = 8, interval = 60, people = true, themeMax = 3, avoid = [], page = 1 } = {}) {
  // page：追加で集めるとき（2回目以降）は、集め先の検索結果の次のページを使い、テーマも1つずつ増やす（5つまで）
  themeMax = Math.min(5, themeMax + Math.max(0, page - 1));
  const total = (book.files || []).reduce((s, f) => s + (f.duration || 0), 0) || 60;
  // 区切りの長さ：本の長さ÷（最大枚数÷区切りの枚数）。ただし切り替えの間隔×区切りの枚数より短くしない（出せない写真を集めない）
  const W = Math.max(60, perWin * interval, total / Math.ceil(max / perWin));   // 本の終わりまで行き渡るように（上限なし）
  const wins = rankWindows(buildWindows(book, W));
  const banned = new Set(ban);
  const avoidSet = new Set(avoid);   // 集め直すとき：前に集めた写真（記事の代表画像のほか）はなるべく使わない
  // 『』でくくられた名前（本の中で作品として出てくるもの）
  const quoted = new Set();
  const qText = [book.title, ...(book.chapters || []).map(c => c.title), ...(book.files || []).flatMap(f => (f.cues || []).map(c => c[2]))].join('\n').normalize('NFKC');
  for (const m of qText.matchAll(/『([^』]{1,40})』/g)) quoted.add(m[1].trim());
  const bterms = bookTerms(book);
  const themeCand = themeCandidates(wins).filter(t => !banned.has(t));
  const cand = [];
  const seen = new Set();
  const push = (t) => { if (!seen.has(t) && !banned.has(t)) { seen.add(t); cand.push(t); } };
  themeCand.forEach(push);
  for (const w of wins) w.terms.forEach(push);
  bterms.forEach(push);
  const lookup = await wikiLookup(cand.slice(0, 450), fetchFn);
  for (const [k, v] of [...lookup]) if (banned.has(v.title)) lookup.delete(k);
  const notes = { bad: {}, errors: 0, themes: [] };
  // 何の名前か（ウィキデータ）。届かなければ「特定のもの」として扱う（前の版と同じく代表画像と記事の写真だけ）
  let kinds = null;
  try { kinds = await classify([...lookup.values()].map(v => v.qid), fetchFn); } catch { kinds = null; notes.noKinds = true; }
  const kindOf = (info) => {
    if (!kinds || !info.qid) return 'named?';
    const k = kinds.get(info.qid);
    if (!k || !k.size) return 'concept';
    return k.has('person') ? 'person' : 'named';
  };
  const isWork = (info) => !!(kinds && info.qid && kinds.get(info.qid) && kinds.get(info.qid).has('work'));
  // 作品の名前は、本の中で『』でくくられているときだけ使う（「変身」→ カフカの『変身』のように、普通の言葉と同じ名前の作品を避ける）
  const workOk = (term, info) => quoted.has(term) || quoted.has(info.title);

  const usedKey = new Set();
  const usedLead = new Set();
  const out = [];
  let ovLeft = ovMax;
  const usedName = new Set();
  const nameKey = (c) => c.name ? c.src + ':' + String(c.name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') : '';
  const add = (c, info, label, file, t, kind) => {
    if (!c || usedKey.has(c.key) || banned.has(c.key)) return false;
    if (!c.lead && avoidSet.has(c.key)) return false;
    const nk = nameKey(c);
    if (nk && usedName.has(nk)) return false;   // 同じ名前の写真（同じ人が続けて撮ったもの）は1枚だけ
    if (nk) usedName.add(nk);
    usedKey.add(c.key);
    if (c.fileName) usedKey.add('f:' + normFile(c.fileName));
    // 説明文は写真そのものの名前（探した言葉と写真が違うことがあるため）。記事の代表画像は記事の名前
    out.push({ term: info.title, label: c.name || label, file, t, thumb: c.thumb, alt: c.alt, fileName: c.fileName, credit: c.credit, site: c.site, src: c.src, key: c.key, kind, lead: !!c.lead, meta: c.meta });
    return true;
  };
  const takeLead = (info, file, t) => {
    if (!goodImage(info) || usedLead.has(info.title)) return false;
    const c = { thumb: info.thumb, fileName: info.file, site: 'ウィキペディア', src: 'wiki', key: 'f:' + normFile(info.file), lead: true };
    if (!add(c, info, info.title, file, t, kindOf(info))) return false;
    usedLead.add(info.title);
    return true;
  };
  const runJobs = async (jobs) => {
    // 集め先はそれぞれ別のサイトなので、同時に問い合わせる（混ぜる順は jobs の順のまま）
    const lists = await Promise.all(jobs.map(async ([name, fn]) => {
      try { return await fn(); }
      catch (e) {
        if ((name === 'pexels' || name === 'pixabay') && e && (e.status === 401 || e.status === 403 || e.status === 400)) notes.bad[name] = true;
        if (name === 'openverse' && e && e.status === 429) ovLeft = 0;
        notes.errors++;
        return [];
      }
    }));
    const merged = [];
    for (let k = 0; lists.some(l => l.length > k); k++) for (const l of lists) if (l[k]) merged.push(l[k]);
    return merged;
  };
  const stockJobs = (q, ja) => {
    const jobs = [];
    if (keys.pixabay && !notes.bad.pixabay) jobs.push(['pixabay', () => pixabaySearch(q, keys.pixabay, fetchFn, 10, ja ? 'ja' : '', page)]);
    if (keys.pexels && !notes.bad.pexels) jobs.push(['pexels', () => pexelsSearch(q, keys.pexels, fetchFn, 10, ja ? 'ja-JP' : '', page)]);
    return jobs;
  };
  const fresh = (c) => c && !usedKey.has(c.key) && !banned.has(c.key) && !(!c.lead && avoidSet.has(c.key)) && !(nameKey(c) && usedName.has(nameKey(c))) && !(c.fileName && usedKey.has('f:' + normFile(c.fileName)));
  // 人物の写真がオフのとき：探した写真を先に調べ、人が写っている写真を外す。人の写真が多い言葉（制服・教室など）は、その言葉の写真をまるごと使わない
  const screen = async (list) => {
    if (people || !list.length) return list;
    const ppl = new Set();
    const files = list.filter(c => c.fileName && c.src !== 'wiki').map(c => c.fileName);
    if (files.length) { try { await unsafeFiles(files, fetchFn, ppl); } catch { } }
    const isP = (c) => (c.fileName && ppl.has(normFile(c.fileName))) || isPeople(c.name, c.meta);
    const n = list.filter(isP).length;
    if (list.length >= 3 && n / list.length >= 0.35) return [];
    return list.filter(c => c.lead || !isP(c));
  };

  // 特定のもの（場所・建物・団体・行事・作品）と人：代表画像のほかに、記事の中の写真・写真サイト・コモンズ・Openverse
  const ext = new Map();
  const nextExt = async (term) => {
    let st = ext.get(term);
    if (!st) {
      const info = lookup.get(term);
      const person = kindOf(info) !== 'named' || isWork(info);   // 人と、何か分からないもの。作品も（英語の題名で探すと別の物が出る）
      const jobs = [];
      if (!person) jobs.push(...stockJobs(info.en || info.title, !info.en));
      jobs.push(['wiki', () => wikiArticleImages(info.title, fetchFn)]);
      if (!person) {
        jobs.push(['commons', () => commonsSearch(info.en || info.title, fetchFn, 12, !people, page)]);
        if (info.en && ovLeft > 0) { ovLeft--; jobs.push(['openverse', () => openverseSearch(info.en, fetchFn, 10, !people, page)]); }
      }
      st = { list: await screen(await runJobs(jobs)), i: 0 };
      ext.set(term, st);
    }
    while (st.i < st.list.length) { const c = st.list[st.i++]; if (fresh(c)) return c; }
    return null;
  };

  // 本のテーマ（本のあちこちに出る、人の名前でない言葉）：写真サイト・コモンズ・Openverse で雰囲気の写真を探す
  const themes = [];
  for (const t of (kinds ? themeCand : [])) {   // 何の名前か分からなければテーマは使わない（人の名前かもしれないため）
    const info = lookup.get(t);
    // テーマは一般的な言葉だけ。作品・場所・人の名前（例：作中の人名「レイコ」→ 作品「REIKO」に転送）は使わない
    if (!info || kindOf(info) !== 'concept') continue;
    if (themes.some(x => x.info.title === info.title)) continue;
    themes.push({ term: t, info });
    if (themes.length >= (people ? themeMax : themeMax + 3)) break;   // 人物の写真がオフなら、人の写真ばかりのテーマを飛ばせるように多めに
  }
  notes.themes = themes.map(x => x.info.moved ? x.term : x.info.title);
  let themeList = null, themeI = 0;
  const nextTheme = async () => {
    if (!themeList) {
      // 2番目以降のテーマは、いちばんのテーマと組み合わせて探す（例：「バレエ ワークショップ」）。本の雰囲気から外れにくくする
      const nameOf = (x, en) => x.info.moved ? x.term : (en ? x.info.en : x.info.title);
      const search = async (th, main) => {
        const { term, info } = th;
        const ja = info.moved || !info.en;
        const mainEn = main && !!main.info.en && !main.info.moved;
        const pre = !main ? '' : ja ? nameOf(main, false) + ' ' : mainEn ? main.info.en + ' ' : '';
        const q = pre + (info.moved ? term : (info.en || info.title));
        const jobs = [...stockJobs(q, ja)];
        const cq = pre + (info.en || info.title);
        if (!info.moved) jobs.push(['commons', () => commonsSearch(cq, fetchFn, 20, !people, page)]);
        if (!info.moved && info.en && ovLeft > 0) { ovLeft--; jobs.push(['openverse', () => openverseSearch(cq, fetchFn, 20, !people, page)]); }
        const list = await screen(await runJobs(jobs));
        return list.map(c => ({ c, info, label: info.moved ? term : info.title }));
      };
      // いちばんのテーマ：写真が残る最初のテーマ（人物の写真がオフで、人の写真ばかりの言葉は飛ばす）
      let main = null, mainList = [], rest = themes;
      for (let k = 0; k < themes.length; k++) {
        const l = await search(themes[k], null);
        if (l.length) { main = themes[k]; mainList = l; rest = themes.slice(k + 1); break; }
      }
      const others = main ? (await Promise.all(rest.map(async th => [th, await search(th, main)]))).filter(([, l]) => l.length).slice(0, themeMax - 1) : [];
      const perTheme = main ? [mainList, ...others.map(([, l]) => l)] : [];
      notes.themes = main ? [main, ...others.map(([th]) => th)].map(x => x.info.moved ? x.term : x.info.title) : [];
      // テーマを順番に1枚ずつ
      themeList = [];
      for (let k = 0; perTheme.some(l => l.length > k); k++) for (const l of perTheme) if (l[k]) themeList.push(l[k]);
    }
    while (themeI < themeList.length) { const x = themeList[themeI++]; if (fresh(x.c)) return x; }
    return null;
  };

  // ひとつの区切りを埋める：1) 特定のもの（と、設定でオンなら人）の写真 2) 残りはテーマの写真
  const fill = async (terms, file, tAt, limit) => {
    // 転送で別の記事になった言葉は、その記事が特定のもの（場所など）なら使う（港町→港湾都市は一般的な言葉なので使わない）
    // 転送された言葉は、転送先が作品でなく、日本語の名前のときだけ使う（作中の人名が同じ名前の作品・英字名の別物に転送されるのを避ける）
    const movedOk = (v) => kindOf(v) === 'named' && !(kinds && kinds.get(v.qid) && kinds.get(v.qid).has('work')) && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(v.title);
    const infos = terms.map(t => [t, lookup.get(t)]).filter(([, v]) => v && (!v.moved || movedOk(v)));
    const named = infos.filter(([t, v]) => { const k = kindOf(v); if (isWork(v) && !workOk(t, v)) return false; return k === 'named' || k === 'named?' || (people && k === 'person'); });
    let got = 0;
    // 1) 代表画像（テーマの写真のために1枠空ける。テーマがなければ全部）
    const leadMax = themes.length && limit > 1 ? limit - 1 : limit;
    for (const [, info] of named) {
      if (got >= leadMax || out.length >= max) break;
      if (takeLead(info, file, tAt(got))) got++;
    }
    // 2) テーマの写真を1枚
    if (themes.length && got < limit && out.length < max) {
      const x = await nextTheme();
      if (x && add(x.c, { title: x.label }, x.label, file, tAt(got), 'theme')) got++;
    }
    // 3) 上位の特定のものから、ほかの集め先の写真
    const top = named.slice(0, 3);
    let progress = true;
    while (got < limit && out.length < max && progress) {
      progress = false;
      for (const [term, info] of top) {
        if (got >= limit || out.length >= max) break;
        const c = await nextExt(term);
        if (c && add(c, info, c.src === 'wiki' ? `${info.title}（記事の写真）` : info.title, file, tAt(got), kindOf(info))) { got++; progress = true; }
      }
    }
    // 4) まだ空いていればテーマの写真で埋める
    while (themes.length && got < limit && out.length < max) {
      const x = await nextTheme();
      if (!x) break;
      if (add(x.c, { title: x.label }, x.label, file, tAt(got), 'theme')) got++;
    }
    return got;
  };

  for (const w of wins) {
    if (out.length >= max) break;
    await fill(w.terms, w.file, (k) => w.s + (w.e - w.s) * k / perWin, perWin);
  }
  // 字幕のない本などで少ないときは、本全体の言葉で足す（時刻なし＝合間に出す）。
  // 題名や作者名での検索はしない（同じ名前の別人の写真が出るため）
  if (out.length < 4) await fill(bterms, null, () => null, Math.min(max, 8) - out.length);
  const safe = await finalCheck(out, fetchFn, people, notes);
  safe.notes = notes;
  return safe;
}

// 最後に、ウィキペディア・コモンズの写真はコモンズの分類を調べ、性的・裸の写真を外す。調べられなければ使わない
async function finalCheck(out, fetchFn, people, notes) {
  const files = out.filter(x => x.fileName).map(x => x.fileName);
  let bad = null;
  const ppl = people ? null : new Set();   // 人物の写真がオフなら、人が主役の写真も外す
  if (files.length) {
    for (let k = 0; k < 2 && !bad; k++) {   // 混んでいたら1回だけ待って調べ直す
      try { bad = await unsafeFiles(files, fetchFn, ppl); }
      catch { if (k === 0) await new Promise(r => setTimeout(r, 2000)); }
    }
    if (!bad) { bad = new Set(files.map(normFile)); notes.errors = (notes.errors || 0) + 1; }
  }
  const safe = out.filter(x => {
    if (x.fileName && bad && bad.has(normFile(x.fileName))) return false;
    if (isUnsafe(x.term, x.label, x.meta)) return false;
    if (!people && !x.lead && ((x.fileName && ppl.has(normFile(x.fileName))) || isPeople(x.label, x.meta))) return false;
    return true;
  });
  for (const x of safe) delete x.meta;
  return safe;
}

// 自分で決めたテーマ（例：「花」「東京駅、夜景」）で写真を集める（v0.9.8）。
// 「、」「,」で区切ると別々のテーマ、空白で区切った言葉は組み合わせて探す。どの写真も「合間の写真」（場所に縛らない）。
// page：同じテーマで2回目以降は、集め先の検索結果の次のページから
export function splitThemes(text) {
  return [...new Set(String(text || '').normalize('NFKC').split(/[、,，;；\n]+/).map(x => x.replace(/\s+/g, ' ').trim()).filter(x => x.length >= 1).map(x => x.slice(0, 40)))].slice(0, 5);
}
export async function planThemeImages(themes, { fetchFn = fetch, max = 40, people = true, ban = [], keys = {}, page = {} } = {}) {
  const banned = new Set(ban);
  const notes = { bad: {}, errors: 0, themes: [], found: {} };
  const words = [...new Set(themes.flatMap(t => t.split(' ')).filter(w => w && !unsafeTerm(w)))];
  let lookup = new Map();
  try { lookup = await wikiLookup(words.slice(0, 50), fetchFn); } catch { notes.errors++; }
  const lists = await Promise.all(themes.map(async (theme) => {
    const parts = theme.split(' ').filter(Boolean);
    if (!parts.length || parts.some(w => unsafeTerm(w)) || isUnsafe(theme)) return [];
    // 英語の名前が分かる言葉は英語で（コモンズ・Openverse は英語のほうが多い）、分からなければそのまま
    const enParts = parts.map(w => { const v = lookup.get(w); return v && v.en && !v.moved ? v.en : null; });
    const allEn = enParts.every(Boolean) || parts.every(w => /^[\x20-\x7e]+$/.test(w));
    const en = parts.map((w, i) => enParts[i] || w).join(' ');
    const pg = Math.max(1, page[theme] || 1);
    const jobs = [];
    if (keys.pixabay) jobs.push(['pixabay', () => pixabaySearch(allEn ? en : theme, keys.pixabay, fetchFn, 20, allEn ? '' : 'ja', pg)]);
    if (keys.pexels) jobs.push(['pexels', () => pexelsSearch(allEn ? en : theme, keys.pexels, fetchFn, 20, allEn ? '' : 'ja-JP', pg)]);
    jobs.push(['commons', () => commonsSearch(en, fetchFn, 30, !people, pg)]);
    if (allEn) jobs.push(['openverse', () => openverseSearch(en, fetchFn, 20, !people, pg)]);
    const got = await Promise.all(jobs.map(async ([name, fn]) => {
      try { return await fn(); }
      catch (e) { if ((name === 'pexels' || name === 'pixabay') && e && (e.status === 401 || e.status === 403 || e.status === 400)) notes.bad[name] = true; notes.errors++; return []; }
    }));
    let list = [];
    for (let k = 0; got.some(l => l.length > k); k++) for (const l of got) if (l[k]) list.push(l[k]);
    // 人物の写真がオフなら、人が写っている写真を外す（自分で決めたテーマなので、言葉ごと捨てることはしない）
    if (!people && list.length) {
      const ppl = new Set();
      const files = list.filter(c => c.fileName).map(c => c.fileName);
      if (files.length) { try { await unsafeFiles(files, fetchFn, ppl); } catch { } }
      list = list.filter(c => !((c.fileName && ppl.has(normFile(c.fileName))) || isPeople(c.name, c.meta)));
    }
    return list.map(c => ({ c, theme }));
  }));
  const out = [], usedKey = new Set(), usedName = new Set();
  for (let k = 0; out.length < max && lists.some(l => l.length > k); k++) {
    for (const l of lists) {
      const x = l[k];
      if (!x || out.length >= max) continue;
      const c = x.c;
      if (usedKey.has(c.key) || banned.has(c.key) || (c.fileName && banned.has('f:' + normFile(c.fileName)))) continue;
      const nk = c.name ? c.src + ':' + String(c.name).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '') : '';
      if (nk && usedName.has(nk)) continue;
      usedKey.add(c.key); if (nk) usedName.add(nk);
      out.push({ term: x.theme, label: c.name || x.theme, file: null, t: null, thumb: c.thumb, alt: c.alt, fileName: c.fileName, credit: c.credit, site: c.site, src: c.src, key: c.key, kind: 'theme', lead: false, meta: c.meta, mine: true });
    }
  }
  const safe = await finalCheck(out, fetchFn, people, notes);
  for (const t of themes) notes.found[t] = safe.filter(x => x.term === t).length;
  notes.themes = themes.slice();
  safe.notes = notes;
  return safe;
}

// 集めた写真を「interval 秒ごとに切り替える」予定表にする。
// その区切りに合う写真（t が区切りの中）があればそれ、なければ前に出した写真から古い順に繰り返す。
export function autoSchedule(book, pool, interval = 60) {
  const items = [];
  if (!pool || !pool.length) return items;
  // テーマ（雰囲気）の写真は、本のどこに出してもよい「合間の写真」として回す（同じ写真ばかりにしない）
  const isFiller = (x) => x.file == null || x.t == null || x.kind === 'theme';
  const anchored = pool.filter(x => !isFiller(x)).slice().sort((a, b) => a.file - b.file || a.t - b.t);
  const fillers = pool.filter(isFiller);
  const lastShown = new Map();   // blobId → 何番目に出したか
  let step = 0, prev = null;
  // まだ出していない「合間の写真」を先に、その後は出した順の古いものから
  let curFile = 0, curS = 0;
  const pickFiller = () => {
    const shownIds = [...lastShown.keys()];
    const fresh = fillers.find(x => !lastShown.has(x.blobId) && x.blobId !== prev);
    if (fresh) return fresh;
    // まだ出していない「その場の写真」のうち、もう過ぎた場所のもの（新しい順）を合間に
    const stale = anchored.filter(x => !lastShown.has(x.blobId) && x.blobId !== prev && (x.file < curFile || (x.file === curFile && x.t < curS)));
    if (stale.length) return stale[stale.length - 1];
    let best = null, bestAt = Infinity;
    for (const id of shownIds) {
      if (id === prev) continue;
      const at = lastShown.get(id);
      if (at < bestAt) { bestAt = at; best = id; }
    }
    return best ? pool.find(x => x.blobId === best) : (pool.find(x => x.blobId !== prev) || pool[0]);
  };
  (book.files || []).forEach((f, fi) => {
    const dur = f.duration || 0;
    const mine = anchored.filter(x => x.file === fi);
    const n = Math.max(1, Math.ceil(dur / interval));
    for (let k = 0; k < n; k++) {
      const s = k * interval, e = (k + 1) * interval;
      curFile = fi; curS = s;
      // 今の場所（s〜e）の写真で、まだ出していないもの。なければ1つ前の間隔のもの（遅れて出さない）
      let x = mine.find(y => !lastShown.has(y.blobId) && y.t >= s && y.t < e && y.blobId !== prev)
        || mine.find(y => !lastShown.has(y.blobId) && y.t >= s - interval && y.t < s && y.blobId !== prev) || null;
      if (!x) x = pickFiller();
      if (!x) continue;
      if (x.blobId === prev && pool.length > 1) continue;
      items.push({ blobId: x.blobId, file: fi, s, caption: x.caption || x.term, auto: true });
      lastShown.set(x.blobId, step++);
      prev = x.blobId;
    }
  });
  return items;
}
