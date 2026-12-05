(function (SP) {
  'use strict';
  // すべてオリジナルの生き物。look は sprites.js の描画パラメーター。
  const C = (id, name, look, text, next) => ({ id, name, look, text, next: next || 0 });
  SP.CREATURES = [
    C(1, 'ツキミミ', { b: 'beast', c1: '#f3e3a3', c2: '#fff6d8', c3: '#e58a9a', ears: 'long', tail: 'puff', s: .7 }, '長い耳で月の音を聞く。満月の夜は眠らない。', 2),
    C(2, 'ツキノウサ', { b: 'beast', c1: '#e9cf7a', c2: '#fff3c7', c3: '#d9667e', ears: 'long', tail: 'puff', x: ['moon'], s: .85 }, '額の三日月が光ると遠くまで跳べる。', 3),
    C(3, 'ミカヅキオウ', { b: 'beast', c1: '#d8b54a', c2: '#fff0b0', c3: '#b9466a', ears: 'long', tail: 'puff', x: ['moon', 'cape'], s: 1 }, '月の光を集めたマントで夜空を渡る。'),
    C(4, 'ホシトカゲ', { b: 'beast', c1: '#4fc4a8', c2: '#d8fff0', c3: '#ffe45a', ears: 'none', tail: 'star', s: .7 }, 'しっぽの星は小さな流れ星のかけら。', 5),
    C(5, 'リュウセイ', { b: 'beast', c1: '#3a8ad0', c2: '#cfeaff', c3: '#bff4ff', ears: 'horn', tail: 'flame', s: .85 }, '走ると青い流れ星のような尾を引く。', 6),
    C(6, 'ギンガリュウ', { b: 'beast', c1: '#7b5bd6', c2: '#d7c8ff', c3: '#ffe45a', ears: 'horn', tail: 'flame', wing: 'dragon', s: 1 }, '翼をひろげると星座が浮かび上がる。'),
    C(7, 'ワタボシ', { b: 'round', c1: '#ffffff', c2: '#ffd1e6', c3: '#ff9ac6', x: ['fluff'], s: .6 }, '風にのって丘から丘へ旅をする。', 8),
    C(8, 'ワタグモ', { b: 'round', c1: '#f4f7ff', c2: '#cfe0ff', c3: '#8fb4ff', x: ['fluff', 'cloud'], s: .95 }, '雨の前の日は少し重くなる。'),
    C(9, 'ホタルムシ', { b: 'bug', c1: '#9ccf54', c2: '#fff27a', c3: '#5d8f2c', wing: 'bug', s: .6 }, 'おしりの明かりで仲間と話す。', 10),
    C(10, 'ホタルビ', { b: 'bug', c1: '#5fa45a', c2: '#fffa9a', c3: '#2f6f3a', wing: 'bug', x: ['glow'], s: .9 }, '夏の夜、森をひとつの灯りに変える。'),
    C(11, 'コロイシ', { b: 'rock', c1: '#a8a29a', c2: '#d6d0c6', c3: '#6f6a64', s: .6 }, '坂道を見つけると転がらずにいられない。', 12),
    C(12, 'ゴロイワ', { b: 'rock', c1: '#8e877e', c2: '#c4bcb0', c3: '#5c564f', x: ['arms'], s: .85 }, '岩山で昼寝をすると見分けがつかない。', 13),
    C(13, 'オオイワザン', { b: 'rock', c1: '#77706a', c2: '#b8ae9f', c3: '#4a4540', x: ['arms', 'peak'], s: 1 }, '背中の峰に小さな雪が積もっている。'),
    C(14, 'ネコボシ', { b: 'beast', c1: '#3e4c8a', c2: '#a9b6ff', c3: '#ffe45a', ears: 'cat', tail: 'star', s: .7 }, 'しっぽの星で流れ星を釣ろうとする。', 15),
    C(15, 'ネコヨゾラ', { b: 'beast', c1: '#26306a', c2: '#8794ef', c3: '#ffe45a', ears: 'cat', tail: 'star', x: ['spots'], s: .9 }, '体の模様は生まれた夜の星空。'),
    C(16, 'ヒカリギツネ', { b: 'beast', c1: '#f2c14e', c2: '#fff1c2', c3: '#ffffff', ears: 'fox', tail: 'fluffy', s: .75 }, '朝日を浴びると毛並みが金色にかがやく。', 17),
    C(17, 'ホムラギツネ', { b: 'beast', c1: '#e8572f', c2: '#ffd2a0', c3: '#ffe45a', ears: 'fox', tail: 'flame', x: ['crest'], s: 1 }, '尾の炎は怒ると青く変わる。'),
    C(18, 'ヨルハネ', { b: 'bird', c1: '#4a4f9a', c2: '#c7c3ff', c3: '#f2b442', wing: 'bird', s: .7 }, '首をくるりと回して夜を見張る。', 19),
    C(19, 'ヨルノツバサ', { b: 'bird', c1: '#2d2f74', c2: '#a6a2ff', c3: '#f2b442', wing: 'bird', x: ['crest'], s: 1 }, '音を立てずに空を横切る。'),
    C(20, 'ホシクラゲ', { b: 'jelly', c1: '#8ad8f0', c2: '#e2f8ff', c3: '#ff8fc2', s: .7 }, '波間で星の形に光る。', 21),
    C(21, 'ギンクラゲ', { b: 'jelly', c1: '#c9d6e8', c2: '#ffffff', c3: '#7fb6ff', x: ['glow'], s: .95 }, '銀色の傘は月の光をはね返す。'),
    C(22, 'カイガラン', { b: 'shell', c1: '#f4a6b8', c2: '#ffe3ea', c3: '#ffffff', s: .7 }, '貝の中には小さな真珠の顔。', 23),
    C(23, 'カイガラオウ', { b: 'shell', c1: '#d9708e', c2: '#ffd0dc', c3: '#fff3a0', x: ['crown'], s: 1 }, '浜で一番大きな貝殻を王冠にしている。'),
    C(24, 'ハッパムシ', { b: 'worm', c1: '#b4d84a', c2: '#f0ffc0', c3: '#ff7ab0', s: .65 }, '葉っぱを一日に三枚食べる。', 25),
    C(25, 'ハナビラチョウ', { b: 'bug', c1: '#f28fb3', c2: '#ffe0ec', c3: '#7a4aa0', wing: 'petal', s: .95 }, '花びらの羽で甘い香りをふりまく。'),
    C(26, 'ドロモグ', { b: 'beast', c1: '#5f6f96', c2: '#c8d4f0', c3: '#ff9a3a', ears: 'none', tail: 'none', x: ['nose'], s: .65 }, '土の中の宝物を鼻で探す。', 27),
    C(27, 'ドロモグラ', { b: 'beast', c1: '#46557a', c2: '#b4c2e6', c3: '#ff8a2a', ears: 'none', tail: 'none', x: ['nose', 'claws'], s: .9 }, '一晩で丘の下にトンネルを通す。'),
    C(28, 'ヒトダマ', { b: 'wisp', c1: '#7fa8ff', c2: '#dbe8ff', c3: '#3f5fc4', s: .65 }, '夜道でうしろから明かりを貸してくれる。', 29),
    C(29, 'オニビダマ', { b: 'wisp', c1: '#9a6bff', c2: '#e6d9ff', c3: '#5a2fb0', x: ['horns'], s: .95 }, 'いたずら好きで灯りを吹き消す。'),
    C(30, 'ユキダルン', { b: 'snow', c1: '#ffffff', c2: '#dfefff', c3: '#ff7a3a', s: .7 }, '冬になると子どもたちの横に並ぶ。', 31),
    C(31, 'ユキダルオウ', { b: 'snow', c1: '#f5fbff', c2: '#cfe6ff', c3: '#ff7a3a', x: ['crown'], s: 1 }, '吹雪を呼んで谷を白くぬりかえる。'),
    C(32, 'シズクン', { b: 'drop', c1: '#5fb6f2', c2: '#d6f0ff', c3: '#2a78c4', s: .6 }, '朝つゆから生まれる。', 33),
    C(33, 'オオシズク', { b: 'drop', c1: '#3f8fe0', c2: '#c4e6ff', c3: '#1e5aa0', x: ['bubbles'], s: .95 }, '体の中に小さな虹を閉じこめている。'),
    C(34, 'キノコロ', { b: 'shroom', c1: '#e0523f', c2: '#fff2e0', c3: '#ffffff', s: .65 }, '雨の次の日にぽこっと生える。', 35),
    C(35, 'キノコモリ', { b: 'shroom', c1: '#b5476f', c2: '#ffe8d0', c3: '#ffe45a', x: ['spores'], s: 1 }, '背中のキノコで小さな森をつくる。'),
    C(36, 'コオリペン', { b: 'bird', c1: '#3b6fb0', c2: '#ffffff', c3: '#ffb23a', wing: 'flipper', s: .8 }, '氷の上をおなかで滑るのが得意。'),
    C(37, 'ユメヒツジ', { b: 'sheep', c1: '#f7eaff', c2: '#a98bd6', c3: '#ffd86a', s: .85 }, 'もこもこの毛にさわると眠くなる。'),
    C(38, 'モチモチ', { b: 'round', c1: '#f6f1dc', c2: '#ffffff', c3: '#ffb08a', x: ['blush'], s: .8 }, 'どんな形にもなれるが、寝るとまるくなる。'),
    C(39, 'イナビカリ', { b: 'beast', c1: '#e8f0ff', c2: '#ffffff', c3: '#4a8cff', ears: 'fox', tail: 'bolt', x: ['crest'], s: .8 }, 'しっぽの稲妻で夜空に光の線を描く。'),
    C(40, 'ホウキボシ', { b: 'bird', c1: '#ff9a3a', c2: '#fff0c0', c3: '#ff4a6a', wing: 'bird', x: ['crest', 'trail'], s: 1 }, '百年に一度、夜明けの空を横切る。'),
    C(41, 'アマノガワ', { b: 'serp', c1: '#3a3f9a', c2: '#d9e0ff', c3: '#ffe45a', x: ['stars'], s: 1 }, '天の川そのものだと語られる伝説の竜。')
  ];
  SP.byId = id => SP.CREATURES[id - 1];
  SP.prevOf = id => SP.CREATURES.find(c => c.next === id);

  SP.TABLES = {
    akatsuki: {
      id: 'akatsuki', name: 'あかつき台', sub: '夜明けの島をめぐる',
      pal: { floor1: '#3b2150', floor2: '#7a3157', floor3: '#d8734a', wall: '#ffe2a8', wall2: '#ff9f5a', lamp: '#ffd23a', glow: '#ffef9a', accent: '#ff5a7a', ink: '#24112f' },
      areas: [
        { name: 'はじまりの丘', sky: '#ffb36b', land: '#7cc65a', common: [1, 7, 11, 24, 26], rare: [14] },
        { name: 'ほたる森', sky: '#2c4a3a', land: '#3d7a3a', common: [9, 24, 34, 18, 16], rare: [38] },
        { name: 'ゆうやけ浜', sky: '#ff8a5a', land: '#ffd98a', common: [22, 32, 20, 4], rare: [39] },
        { name: 'いわやま洞', sky: '#4a3a3a', land: '#8e877e', common: [11, 26, 4, 28], rare: [16] },
        { name: 'ひまわり畑', sky: '#8fd0ff', land: '#ffd23a', common: [7, 9, 1, 24, 34], rare: [37] },
        { name: 'かざん道', sky: '#5a1f1f', land: '#c4502f', common: [4, 11, 16, 28], rare: [17] }
      ],
      special: { name: 'ほうき星の丘', sky: '#1c1240', land: '#ff9a3a', common: [40], rare: [40] }
    },
    yozora: {
      id: 'yozora', name: 'よぞら台', sub: '星ふる夜の島をめぐる',
      pal: { floor1: '#0f1c46', floor2: '#1f3f7a', floor3: '#3a7ac4', wall: '#cfe6ff', wall2: '#7ab8ff', lamp: '#7affea', glow: '#d8fff8', accent: '#ff7ad0', ink: '#08102a' },
      areas: [
        { name: 'ねむり湖', sky: '#1a2a5a', land: '#3f8fe0', common: [20, 32, 22, 18], rare: [37] },
        { name: 'つきの原', sky: '#20204a', land: '#9ab86a', common: [1, 14, 7, 18], rare: [39] },
        { name: 'こおりの谷', sky: '#9ad0ff', land: '#e8f6ff', common: [30, 36, 11, 32], rare: [21] },
        { name: 'ゆめの塔', sky: '#3a2060', land: '#a98bd6', common: [28, 37, 14, 18], rare: [38] },
        { name: 'ほしふる港', sky: '#14204a', land: '#5fb6f2', common: [22, 20, 32, 14], rare: [36] },
        { name: 'もりの奥', sky: '#10301f', land: '#3d7a3a', common: [24, 34, 9, 26], rare: [16] }
      ],
      special: { name: '天の川', sky: '#05061a', land: '#3a3f9a', common: [41], rare: [41] }
    }
  };

  SP.RANKS = [
    { name: 'ほし玉', mul: 1, c1: '#ffffff', c2: '#ff5a5a' },
    { name: 'ぎん星', mul: 2, c1: '#ffffff', c2: '#4a8cff' },
    { name: 'きん星', mul: 3, c1: '#fff3a0', c2: '#e0a020' },
    { name: 'にじ星', mul: 5, c1: '#ffffff', c2: 'rainbow' }
  ];

  SP.SLOT = [
    { id: 'pts', label: '10万てん' },
    { id: 'pts2', label: '30万てん' },
    { id: 'rank', label: 'ランクアップ' },
    { id: 'catch', label: 'ホカク開始' },
    { id: 'evo', label: 'シンカ開始' },
    { id: 'kick', label: 'ダブルキック' },
    { id: 'save', label: 'セーブ60秒' },
    { id: 'bonus', label: 'ボーナス×2' },
    { id: 'stage', label: 'ボーナスステージ' },
    { id: 'extra', label: 'エクストラボール' }
  ];

  SP.STAGES = {
    hori: { name: 'ホリホリ広場', boss: 'オオホリ', time: 90 },
    wisp: { name: 'ヒトダマの間', boss: 'オオヒトダマ', time: 90 }
  };
})(globalThis.SP = globalThis.SP || {});
