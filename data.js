// 自動車の種類あての問題を作る（ブラウザと node の両方で使う）。
// 中身は、e-Gov 法令検索の道路交通法施行規則 第2条（自動車の種類の表）に書いてあることだけ（2026-11-17 に読んだ。下の SRC）。
// 1問は、車両総重量・最大積載量・乗車定員・総排気量・車の形などを見て、自動車の種類（8つ）を選ぶ。正解したら2段目「この種類は、どのなかま？」を選ぶ。
// 運転免許で運転できる車の範囲・免許の取り方・試験の対策は扱わない。数は表の境目（以上・未満・以下）で決まり、問題の数から答えを計算できる（QA が別の計算で解き直す）。
// 乱数 R は呼ぶ回数が毎回同じになるように使う（sort の比較の中では引かない）。同じ tag なら、どの端末でも同じ問題になる。
// KINDS は最後に足すだけにし、足す種類には since:"YYYY-MM-DD"（出し始める日・公開の翌日以降）を付ける。
// 日の抽選はその日にあった種類だけから選ぶので、過去の日と今日の5問は変わらない。言い回しは足さない（保存ずみの tag から別の文ができるため）。
(function (root) {
  "use strict";
  const LV = ["やさしい", "ふつう", "むずかしい"];

  // 出典（画面の「なぜ」に出す）
  const SRC = {
    kisoku: ["e-Gov 法令検索「道路交通法施行規則」第2条", "https://laws.e-gov.go.jp/law/335M50000002060"],
  };

  // 選び肢になる種類（8。施行規則 第2条の表の順）
  const LEVELS = ["大型自動車", "中型自動車", "準中型自動車", "普通自動車", "大型特殊自動車", "大型自動二輪車", "普通自動二輪車", "小型特殊自動車"];
  // 種類 → なかま（2段目）
  const GRP_OF = { "大型自動車": "yonrin", "中型自動車": "yonrin", "準中型自動車": "yonrin", "普通自動車": "yonrin", "大型特殊自動車": "tokushu", "大型自動二輪車": "nirin", "普通自動二輪車": "nirin", "小型特殊自動車": "tokushu" };
  const GROUPS = {
    yonrin: { name: "重さ・人数で分けるなかま", sub: "トラック・バス・乗用車など" },
    nirin: { name: "二輪のなかま", sub: "オートバイなど" },
    tokushu: { name: "特殊な形のなかま", sub: "ローラ・農耕作業用など" },
  };
  const GRP_WHY = {
    yonrin: "大型・中型・準中型・普通の4つは、車両総重量・最大積載量・乗車定員で分けます（道路交通法施行規則 第2条）。",
    nirin: "大型自動二輪車と普通自動二輪車は、二輪の自動車です。総排気量0.400リットルか定格出力20.00キロワットを超えるかで分けます。",
    tokushu: "大型特殊自動車と小型特殊自動車は、ロード・ローラや農耕作業用自動車などの特殊な形の自動車です。大きさと速さで分けます。",
  };

  // part:ri:begin（shared-workflows の template/parts/data/ri.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  const ri = (R, a, b) => a + Math.floor(R() * (b - a + 1));
  // part:ri:end
  // part:shuffle:begin（shared-workflows の template/parts/data/shuffle.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function shuffle(R, a) { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = ri(R, 0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; }
  // part:shuffle:end
  // part:pickN:begin（shared-workflows の template/parts/data/pickN.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function pickN(R, a, n) { return shuffle(R, a).slice(0, n); }
  // part:pickN:end
  const kg = (n) => n.toLocaleString("en-US") + "kg";
  const step = (R, a, b, s) => a + s * ri(R, 0, Math.floor((b - a) / s)); // a〜b を s きざみで

  // 選び肢：やさしいは3つ（まぎらわしい種類 near を入れない）、ふつうは4つ、むずかしいは4つ（near を1つ必ず入れる）
  function distract(R, a, lv, near) {
    const all = LEVELS.map((_, i) => i).filter((i) => i !== a);
    if (lv === 0) return pickN(R, all.filter((i) => !near.includes(i)), 2);
    if (lv === 1) return pickN(R, all, 3);
    const nb = all.filter((i) => near.includes(i)), rest = all.filter((i) => !near.includes(i));
    return [...pickN(R, nb, 1), ...pickN(R, rest, 2)];
  }

  // 車の形の文（spec から作る。QA は spec を別の計算で解き直す）
  function say(sp) {
    if (sp.form === "car") return sp.p ? `車両総重量${kg(sp.w)}・最大積載量${kg(sp.p)}・乗車定員${sp.n}人の${sp.what}。` : `車両総重量${kg(sp.w)}・乗車定員${sp.n}人の${sp.what}（荷物を積む所なし）。`;
    if (sp.form === "bike") return sp.kw != null ? `定格出力${sp.kw.toFixed(2)}キロワットの電動機の、二輪の自動車。` : `総排気量${sp.cc.toFixed(3)}リットルのエンジンの、二輪の自動車。`;
    return `長さ${sp.L.toFixed(2)}m・幅${sp.W.toFixed(2)}m・高さ${sp.H.toFixed(2)}mで、最高速度が時速${sp.v}kmの${sp.what}。`;
  }
  const TOKU = ["農耕作業用自動車", "フォーク・リフト", "ショベル・ローダ", "ロード・ローラ", "タイヤ・ローラ", "モータ・スイーパ"];
  // gen(R) は spec を返す。v に入れる数は spec の値そのもの
  function carQ(a, gen, near, media) {
    return (R, lv) => {
      const sp = gen(R), ds = distract(R, a, lv, near);
      return { type: "act", media, q: say(sp) + "　自動車の種類は？", spec: sp, opts: shuffle(R, [a, ...ds]).map((i) => LEVELS[i]), ans: LEVELS[a], rev: false, v: `${Object.values(sp).join(",")}:${ds.join(".")}` };
    };
  }
  // id：種類、lv：難しさ、ans：答え、look：1回目のヒント、key：2回目のヒント（条文の言葉）、why：説明、gen：数の作り方、near：まぎらわしい種類、media：問いの見出し
  const K = (id, lv, ans, look, key, why, gen, near = [], media = "重さと人数") => {
    const name = NAME[id];
    if (!name) throw new Error("帳の名前が無い: " + id);
    const a = LEVELS.indexOf(ans), nr = near.map((n) => LEVELS.indexOf(n));
    if (a < 0 || nr.some((i) => i < 0)) throw new Error("種類の名前がちがう: " + id);
    return { id, lv, a, ans, grp: GRP_OF[ans], near: nr, name, look, key, why, src: ["kisoku"], make: carQ(a, gen, nr, media) };
  };
  // 帳に出す名前（種類ごと）
  const NAME = {
    "bus-l": "大きなバス（定員30人以上）", joyo: "乗用車", "truck-l": "大きなトラック（11,000kg以上）", "bike-l": "大きなオートバイ（0.400L超え）", "bike-m": "中くらいのオートバイ（0.400L以下）", roller: "ロード・ローラなど",
    "bus-m": "マイクロバス（定員11〜29人）", "truck-m": "中くらいのトラック（7,500kg以上）", "truck-j": "小さめのトラック（3,500kg以上）", "van-f": "バン（3,500kg未満）", kotoku: "小さく遅い特殊自動車", "bike-kw": "電動のオートバイ（20kW超え）",
    "w-11000": "ちょうど11,000kg", "w-7500": "ちょうど7,500kg", "w-3500": "ちょうど3,500kg", "n-30": "ちょうど定員30人", "n-11": "ちょうど定員11人", "p-junchu": "積載量2,000kg以上", "p-ogata": "積載量6,500kg以上", "cc-400": "ちょうど0.400L", "toku-fast": "時速15kmを超える特殊自動車", "toku-big": "大きさが超える特殊自動車",
  };
  const car = (w, p, n, what) => ({ form: "car", w, p, n, what });

  const KINDS = [
    // ---- やさしい（ひとつの数がはっきり大きい・小さい） ----
    K("bus-l", 0, "大型自動車", "乗車定員に注目しましょう。", "大型自動車：…乗車定員が三〇人以上のもの",
      "乗車定員が30人以上の自動車は、大型自動車です（道路交通法施行規則 第2条）。",
      (R) => car(step(R, 12000, 16000, 500), 0, ri(R, 40, 60), "バス"), ["中型自動車"]),
    K("joyo", 0, "普通自動車", "どの数も小さいですね。", "普通自動車：…いずれにも該当しない自動車",
      "車両総重量3,500kg未満・最大積載量2,000kg未満・乗車定員10人以下なら、普通自動車です（道路交通法施行規則 第2条）。",
      (R) => car(step(R, 1200, 2400, 100), ri(R, 0, 1) ? 0 : step(R, 200, 500, 50), ri(R, 4, 7), "乗用車"), ["準中型自動車"]),
    K("truck-l", 0, "大型自動車", "車両総重量に注目しましょう。", "大型自動車：…車両総重量が一一、〇〇〇キログラム以上のもの",
      "車両総重量が11,000kg以上の自動車は、大型自動車です（道路交通法施行規則 第2条）。",
      (R) => { const w = step(R, 20000, 25000, 500); return car(w, step(R, 10000, 13000, 500), ri(R, 2, 3), "トラック"); }, ["中型自動車"]),
    K("bike-l", 0, "大型自動二輪車", "総排気量に注目しましょう。", "大型自動二輪車：総排気量が〇・四〇〇リットルを超え…",
      "総排気量が0.400リットルを超えるエンジンの二輪の自動車は、大型自動二輪車です（道路交通法施行規則 第2条）。",
      (R) => ({ form: "bike", cc: step(R, 600, 1300, 50) / 1000, kw: null }), ["普通自動二輪車"], "エンジンの大きさ"),
    K("bike-m", 0, "普通自動二輪車", "総排気量に注目しましょう。", "普通自動二輪車：二輪の自動車で…大型自動二輪車…以外のもの",
      "総排気量が0.400リットル以下（定格出力20.00キロワット以下）の二輪の自動車は、普通自動二輪車です（道路交通法施行規則 第2条）。",
      (R) => ({ form: "bike", cc: step(R, 150, 250, 25) / 1000, kw: null }), ["大型自動二輪車"], "エンジンの大きさ"),
    K("roller", 0, "大型特殊自動車", "大きさと速さを見ましょう。", "大型特殊自動車：…ロード・ローラ…で、小型特殊自動車以外のもの",
      "ロード・ローラなどの特殊自動車で、小型特殊自動車の大きさ・速さに当てはまらないものは、大型特殊自動車です（道路交通法施行規則 第2条）。",
      (R) => ({ form: "toku", L: step(R, 500, 700, 10) / 100, W: step(R, 200, 250, 5) / 100, H: step(R, 290, 330, 5) / 100, v: ri(R, 20, 40), what: ["ロード・ローラ", "ホイール・クレーン", "グレーダ"][ri(R, 0, 2)] }), ["小型特殊自動車"], "大きさと速さ"),
    // ---- ふつう（中くらいの数） ----
    K("bus-m", 1, "中型自動車", "乗車定員に注目しましょう。", "中型自動車：…乗車定員が一一人以上二九人以下のもの",
      "乗車定員が11人以上29人以下の自動車は、中型自動車です（車両総重量などが大型に当たらないとき。道路交通法施行規則 第2条）。",
      (R) => car(step(R, 4500, 7000, 100), 0, ri(R, 12, 28), "マイクロバス"), ["大型自動車", "普通自動車"]),
    K("truck-m", 1, "中型自動車", "車両総重量に注目しましょう。", "中型自動車：…車両総重量が七、五〇〇キログラム以上一一、〇〇〇キログラム未満のもの",
      "車両総重量が7,500kg以上11,000kg未満の自動車は、中型自動車です（ほかの数が大型に当たらないとき。道路交通法施行規則 第2条）。",
      (R) => { const w = step(R, 8000, 10500, 100); return car(w, step(R, 3000, 4000, 100), ri(R, 2, 3), "トラック"); }),
    K("truck-j", 1, "準中型自動車", "車両総重量に注目しましょう。", "準中型自動車：…車両総重量が三、五〇〇キログラム以上七、五〇〇キログラム未満のもの",
      "車両総重量が3,500kg以上7,500kg未満の自動車は、準中型自動車です（ほかの数が中型・大型に当たらないとき。道路交通法施行規則 第2条）。",
      (R) => { const w = step(R, 4000, 7000, 100); return car(w, step(R, 1500, 1900, 100), ri(R, 2, 3), "トラック"); }),
    K("van-f", 1, "普通自動車", "3つの数を全部見ましょう。", "普通自動車：…いずれにも該当しない自動車",
      "車両総重量3,500kg未満・最大積載量2,000kg未満・乗車定員10人以下のトラックやバンは、普通自動車です（道路交通法施行規則 第2条）。",
      (R) => car(step(R, 2500, 3400, 100), step(R, 1000, 1500, 50), ri(R, 2, 6), "バン"), ["準中型自動車"]),
    K("kotoku", 1, "小型特殊自動車", "大きさと速さを見ましょう。", "小型特殊自動車：…一五キロメートル毎時を超える速度を出すことができない構造のもの",
      "長さ4.70m・幅1.70m・高さ2.00m以下で、時速15kmを超える速さを出せない特殊自動車は、小型特殊自動車です（道路交通法施行規則 第2条）。",
      (R) => ({ form: "toku", L: step(R, 250, 400, 10) / 100, W: step(R, 120, 160, 5) / 100, H: step(R, 150, 190, 5) / 100, v: ri(R, 8, 15), what: TOKU[ri(R, 0, 2)] }), ["大型特殊自動車"], "大きさと速さ"),
    K("bike-kw", 1, "大型自動二輪車", "定格出力に注目しましょう。", "大型自動二輪車：…定格出力が二〇・〇〇キロワットを超える原動機を有する二輪の自動車",
      "定格出力が20.00キロワットを超える電動機の二輪の自動車は、大型自動二輪車です（道路交通法施行規則 第2条）。",
      (R) => ({ form: "bike", cc: null, kw: step(R, 2500, 6000, 250) / 100 }), ["普通自動二輪車"], "モーターの大きさ"),
    // ---- むずかしい（境目の数・ひとつだけ大きい数） ----
    K("w-11000", 2, "大型自動車", "「以上」か「未満」かを思い出しましょう。", "大型自動車：…車両総重量が一一、〇〇〇キログラム以上のもの",
      "11,000kgちょうどは「11,000kg以上」に入るので、大型自動車です。中型自動車は「11,000kg未満」です（道路交通法施行規則 第2条）。",
      (R) => car(11000, step(R, 4000, 6000, 100), ri(R, 2, 3), "トラック"), ["中型自動車"]),
    K("w-7500", 2, "中型自動車", "「以上」か「未満」かを思い出しましょう。", "中型自動車：…車両総重量が七、五〇〇キログラム以上一一、〇〇〇キログラム未満のもの",
      "7,500kgちょうどは「7,500kg以上」に入るので、中型自動車です。準中型自動車は「7,500kg未満」です（道路交通法施行規則 第2条）。",
      (R) => car(7500, step(R, 2500, 4000, 100), ri(R, 2, 3), "トラック"), ["準中型自動車"]),
    K("w-3500", 2, "準中型自動車", "「以上」か「未満」かを思い出しましょう。", "準中型自動車：…車両総重量が三、五〇〇キログラム以上七、五〇〇キログラム未満のもの",
      "3,500kgちょうどは「3,500kg以上」に入るので、準中型自動車です。3,500kg未満なら普通自動車です（道路交通法施行規則 第2条）。",
      (R) => car(3500, step(R, 1000, 1700, 100), ri(R, 2, 3), "トラック"), ["普通自動車"]),
    K("n-30", 2, "大型自動車", "乗車定員の境目を思い出しましょう。", "大型自動車：…乗車定員が三〇人以上のもの",
      "乗車定員30人は「30人以上」に入るので、大型自動車です。中型自動車は「11人以上29人以下」です（道路交通法施行規則 第2条）。",
      (R) => car(step(R, 6000, 7000, 100), 0, 30, "バス"), ["中型自動車"]),
    K("n-11", 2, "中型自動車", "乗車定員の境目を思い出しましょう。", "中型自動車：…乗車定員が一一人以上二九人以下のもの",
      "乗車定員11人は「11人以上29人以下」に入るので、中型自動車です。重さが軽くても、定員で中型になります（道路交通法施行規則 第2条）。",
      (R) => car(step(R, 3000, 3400, 100), 0, 11, "ワゴン"), ["普通自動車"]),
    K("p-junchu", 2, "準中型自動車", "最大積載量も見ましょう。", "準中型自動車：…最大積載量が二、〇〇〇キログラム以上四、五〇〇キログラム未満のもの",
      "車両総重量が3,500kg未満でも、最大積載量が2,000kg以上4,500kg未満なら準中型自動車です（道路交通法施行規則 第2条）。",
      (R) => { const p = step(R, 2000, 2200, 50); return car(step(R, 3300, 3400, 50), p, 2, "トラック"); }, ["普通自動車"]),
    K("p-ogata", 2, "大型自動車", "最大積載量も見ましょう。", "大型自動車：…最大積載量が六、五〇〇キログラム以上のもの",
      "車両総重量が11,000kg未満でも、最大積載量が6,500kg以上なら大型自動車です（道路交通法施行規則 第2条）。",
      (R) => car(step(R, 10500, 10900, 100), step(R, 6500, 7000, 100), 2, "トラック"), ["中型自動車"]),
    K("cc-400", 2, "普通自動二輪車", "「超え」の意味を思い出しましょう。", "大型自動二輪車：総排気量が〇・四〇〇リットルを超え…",
      "0.400リットルちょうどは「0.400リットルを超え」に入らないので、普通自動二輪車です（道路交通法施行規則 第2条）。",
      () => ({ form: "bike", cc: 0.4, kw: null }), ["大型自動二輪車"], "エンジンの大きさ"),
    K("toku-fast", 2, "大型特殊自動車", "速さに注目しましょう。", "小型特殊自動車：…一五キロメートル毎時を超える速度を出すことができない構造のもの",
      "大きさが小型特殊自動車の範囲でも、時速15kmを超える速さを出せる特殊自動車は、大型特殊自動車です（道路交通法施行規則 第2条）。",
      (R) => ({ form: "toku", L: step(R, 300, 450, 10) / 100, W: step(R, 130, 165, 5) / 100, H: step(R, 160, 195, 5) / 100, v: ri(R, 20, 35), what: TOKU[ri(R, 0, 2)] }), ["小型特殊自動車"], "大きさと速さ"),
    K("toku-big", 2, "大型特殊自動車", "大きさの上限を思い出しましょう。", "小型特殊自動車：…長さ四・七〇メートル以下、幅一・七〇メートル以下…",
      "時速15km以下でも、長さ4.70m・幅1.70m・高さ2.00mのどれかを超える特殊自動車は、大型特殊自動車です（道路交通法施行規則 第2条）。",
      (R) => ({ form: "toku", L: step(R, 480, 600, 10) / 100, W: step(R, 175, 220, 5) / 100, H: step(R, 150, 190, 5) / 100, v: ri(R, 8, 15), what: TOKU[ri(R, 0, 2)] }), ["小型特殊自動車"], "大きさと速さ"),
  ];
  const BY = Object.fromEntries(KINDS.map((k) => [k.id, k]));
  const kindsOf = (lv, date) => KINDS.filter((k) => k.lv === lv && (!date || !k.since || k.since <= date)).map((k) => k.id);

  // part:seedOf:begin（shared-workflows の template/parts/data/seedOf.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function seedOf(str) { let h = 2166136261; for (const ch of String(str)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  // part:seedOf:end
  // part:rng:begin（shared-workflows の template/parts/data/rng.js の写し。ここでは直さない。node scripts/sync-template.mjs で写す）
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  // part:rng:end

  // 1問を作る。tag は「種類|種」（例 "bus-l|2026-11-18:d0"）。同じ tag ならいつも同じ問題
  function make(tag) {
    const [kind] = String(tag).split("|"), k = Object.prototype.hasOwnProperty.call(BY, kind) ? BY[kind] : null;
    if (!k) return null;
    const p = k.make(rng(seedOf(tag)), k.lv);
    return { tag, kind, lv: k.lv, name: k.name, look: k.look, key: k.key, why: k.why, grp: k.grp, gwhy: GRP_WHY[k.grp], src: k.src.map((s) => SRC[s]), ...p };
  }
  // 同じ問題かを見分ける鍵（種類・言い方・選び肢の組）
  const keyOf = (P) => `${P.kind}:${P.q}:${P.opts.slice().sort().join("/")}`;

  // 今日の5問（やさしい2・ふつう2・むずかしい1）。種類は重ねない
  function dailyTags(date) {
    const R = rng(seedOf("day:" + date)), e = pickN(R, kindsOf(0, date), 2), n = pickN(R, kindsOf(1, date), 2), h = pickN(R, kindsOf(2, date), 1);
    return [...e, ...n, ...h].map((id, i) => `${id}|${date}:d${i}`);
  }
  // 上級の3問（むずかしいだけ・今日の5問のむずかしいとは別の種類）。2026-12-23 から、前の日の上級の種類を出さず、前の2日の種類も後回しにする（種類が足りないときは前の日の種類を最小限だけ使う）。それより前の日は作ったときのまま
  const HARD_FROM = "2026-12-23";
  const dayBefore = (d) => new Date(Date.parse(d + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
  const hardMemo = new Map();
  function hardOld(date) {
    const dh = dailyTags(date)[4].split("|")[0], R = rng(seedOf("hard:" + date)), h = pickN(R, kindsOf(2, date).filter((x) => x !== dh), 3);
    return h.map((id, i) => `${id}|${date}:h${i}`);
  }
  function hardTags(date) {
    if (date < HARD_FROM) return hardOld(date);
    const tagsOf = (d) => (d < HARD_FROM ? hardOld(d) : hardMemo.get(d));
    const chain = [];
    for (let d = date; d >= HARD_FROM && !hardMemo.has(d); d = dayBefore(d)) chain.push(d);
    for (const d of chain.reverse()) {
      const dh = dailyTags(d)[4].split("|")[0], R = rng(seedOf("hard:" + d));
      const p1 = new Set(tagsOf(dayBefore(d)).map((t) => t.split("|")[0])), p2 = new Set(tagsOf(dayBefore(dayBefore(d))).map((t) => t.split("|")[0]));
      const cand = kindsOf(2, d).filter((x) => x !== dh);
      const tiers = [cand.filter((x) => !p1.has(x) && !p2.has(x)), cand.filter((x) => !p1.has(x) && p2.has(x)), cand.filter((x) => p1.has(x))];
      const h = [];
      for (const t of tiers) h.push(...pickN(R, t, 3 - h.length));
      hardMemo.set(d, h.map((id, i) => `${id}|${d}:h${i}`));
    }
    return hardMemo.get(date).slice();
  }

  const JDS = { KINDS, BY, GROUPS, GRP_OF, GRP_WHY, LV, SRC, LEVELS, ORGS: LEVELS, kindsOf, seedOf, rng, make, keyOf, dailyTags, hardTags, pickN };
  if (typeof module !== "undefined" && module.exports) module.exports = JDS; else root.JDS = JDS;
})(typeof self !== "undefined" ? self : this);
