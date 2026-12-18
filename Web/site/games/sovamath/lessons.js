// Sova's Math School: the curriculum.
// Russian-method math (number houses, making ten, bar models, "more by" problems, logic) for ages 4-10.
// Every lesson has short instruction slides and a generator that makes a fresh practice problem.
// Text is given in English and Russian; L.t(en, ru) picks the current language.

export const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const pick = (a) => a[R(0, a.length - 1)];
export const shuffle = (a) => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = R(0, i); [b[i], b[j]] = [b[j], b[i]]; } return b; };

// Russian noun after a number: 1 яблоко, 2 яблока, 5 яблок.
export function ru(n, forms) {
  const a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return forms[2];
  if (b === 1) return forms[0];
  if (b >= 2 && b <= 4) return forms[1];
  return forms[2];
}

const OBJ = [
  { e: '🍎', en: ['apple', 'apples'], ru: ['яблоко', 'яблока', 'яблок'] },
  { e: '🐟', en: ['fish', 'fish'], ru: ['рыбка', 'рыбки', 'рыбок'] },
  { e: '⭐', en: ['star', 'stars'], ru: ['звёздочка', 'звёздочки', 'звёздочек'] },
  { e: '🐞', en: ['ladybug', 'ladybugs'], ru: ['божья коровка', 'божьи коровки', 'божьих коровок'] },
  { e: '🍓', en: ['strawberry', 'strawberries'], ru: ['клубничка', 'клубнички', 'клубничек'] },
  { e: '🎈', en: ['balloon', 'balloons'], ru: ['шарик', 'шарика', 'шариков'] },
  { e: '🐥', en: ['chick', 'chicks'], ru: ['цыплёнок', 'цыплёнка', 'цыплят'] },
  { e: '🚗', en: ['car', 'cars'], ru: ['машинка', 'машинки', 'машинок'] },
];
const NAMES = [['Masha', 'Маша', 'Маши'], ['Misha', 'Миша', 'Миши'], ['Anya', 'Аня', 'Ани'], ['Petya', 'Петя', 'Пети'], ['Katya', 'Катя', 'Кати'], ['Sasha', 'Саша', 'Саши'], ['Ivan', 'Иван', 'Ивана'], ['Olga', 'Ольга', 'Ольги']];
// [english, russian nominative, russian genitive ("у Маши")]

// ---------- visual builders (HTML strings styled in index.html) ----------
const Q = '<b class="q">?</b>';
const num = (v) => (v === '?' ? Q : `<b>${v}</b>`);
export const V = {
  // Objects in rows of five: the Russian method teaches seeing 5 at a glance.
  objs(e, n, cls = '') {
    let h = `<div class="objs ${cls}">`;
    for (let i = 0; i < n; i++) h += `<span class="${i % 5 === 4 ? 'g5' : ''}">${e}</span>`;
    return h + '</div>';
  },
  dice(n) {
    const P = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
    let h = '<div class="die">';
    for (let i = 0; i < 9; i++) h += `<i class="${P[n].includes(i) ? 'on' : ''}"></i>`;
    return h + '</div>';
  },
  // Number house (домик числа): the roof is the whole, the two rooms are its parts.
  house(top, a, b, dots) {
    const room = (v, c) => `<div class="room ${c}">${num(v)}${dots && v !== '?' ? `<small>${'●'.repeat(v)}</small>` : ''}</div>`;
    return `<div class="house"><div class="roof">${num(top)}</div><div class="rooms">${room(a, 'r1')}${room(b, 'r2')}</div></div>`;
  },
  // Ten frame: a = first colour, b = second colour, rest empty.
  frame(a, b = 0) {
    let h = '<div class="frame">';
    for (let i = 0; i < 10; i++) h += `<i class="${i < a ? 'c1' : i < a + b ? 'c2' : ''}"></i>`;
    return h + '</div>';
  },
  frames(a, b) { // two ten frames for sums past ten
    const first = Math.min(10, a + b);
    const a1 = Math.min(a, 10), b1 = first - a1;
    return `<div class="frames">${V.frame(a1, b1)}${V.frame(0, a + b - first)}</div>`;
  },
  eq(s) { return `<div class="eq">${s.replace(/\?/g, Q).replace(/□/g, '<b class="box"></b>')}</div>`; },
  // Bar model: rows of segments [{v, w, c}], with an optional brace label on top for the whole.
  bar(rows, whole) {
    let h = '<div class="bars">';
    if (whole !== undefined) h += `<div class="whole"><span>${num(whole)}</span></div>`;
    rows.forEach((row) => {
      h += `<div class="barrow">${row.label ? `<em>${row.label}</em>` : ''}<div class="bar">`;
      row.parts.forEach((p) => { h += `<div class="seg ${p.c || ''}" style="flex:${p.w}">${num(p.v)}</div>`; });
      h += '</div></div>';
    });
    return h + '</div>';
  },
  sticks(t, o) {
    let h = '<div class="sticks">';
    for (let i = 0; i < t; i++) h += '<span class="bundle"><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i><i></i></span>';
    for (let i = 0; i < o; i++) h += '<span class="one"><i></i></span>';
    return h + '</div>';
  },
  grid(r, c, e) {
    let h = `<div class="arr" style="grid-template-columns:repeat(${c},1fr)">`;
    for (let i = 0; i < r * c; i++) h += `<span>${e}</span>`;
    return h + '</div>';
  },
  frac(k, n) { return `<span class="frac"><b>${k}</b><b>${n}</b></span>`; },
  fracbar(n, k) {
    let h = '<div class="fbar">';
    for (let i = 0; i < n; i++) h += `<i class="${i < k ? 'on' : ''}"></i>`;
    return h + '</div>';
  },
  row(items) { return `<div class="seq">${items.map((x) => `<span>${x === '?' ? Q : x}</span>`).join('')}</div>`; },
  tri(top, a, b) { return `<div class="tri"><b class="t">${num(top)}</b><span>${num(a)}<i>×</i>${num(b)}</span></div>`; },
  side(l, r, el, er) { return `<div class="sides"><div><small>${el}</small>${l}</div><div><small>${er}</small>${r}</div></div>`; },
};

// Answer choices: n unique numbers near the answer, inside [lo, hi].
function near(ans, lo, hi, n = 3) {
  const s = new Set([ans]);
  let guard = 0;
  while (s.size < n && guard++ < 200) {
    const v = ans + R(-3, 3);
    if (v >= lo && v <= hi) s.add(v);
  }
  for (let v = lo; s.size < n && v <= hi; v++) s.add(v);
  return shuffle([...s]).map((v) => ({ v: String(v), label: String(v) }));
}

// ---------- lessons ----------
// Problem shape: { say, html, input: 'choice' | 'pad', choices, answer, hint, explain }
export const BANDS = [
  { id: 'A', ages: '4–5', en: 'Little Owls', ru: 'Совята', color: '#ff9f43' },
  { id: 'B', ages: '6–7', en: 'Young Owls', ru: 'Юные совы', color: '#2ec4b6' },
  { id: 'C', ages: '8–10', en: 'Wise Owls', ru: 'Мудрые совы', color: '#7b61ff' },
];

export const LESSONS = [
  // ===== Ages 4-5 =====
  {
    id: 'count', band: 'A', icon: '🍎', en: 'Counting', ru: 'Считаем',
    teach: (L) => [
      { text: L.t('Let\'s count! Touch each one and say a number: one, two, three…', 'Давай считать! Дотронься до каждого и назови число: один, два, три…'), html: V.objs('🍎', 3) },
      { text: L.t('Owls line things up in rows of five. A full row is always 5!', 'Совы ставят всё в ряды по пять. Полный ряд — это всегда 5!'), html: V.objs('⭐', 7) },
    ],
    gen(L) {
      const n = R(1, 10), o = pick(OBJ);
      return {
        say: L.t(`How many ${o.en[1]}?`, `Сколько ${o.ru[2]}?`),
        html: V.objs(o.e, n), input: 'choice', choices: near(n, 1, 10), answer: String(n),
        hint: L.t('Touch each one and count. A full row is 5, then keep counting: 6, 7, 8…', 'Дотронься до каждого и считай. Полный ряд — 5, дальше: 6, 7, 8…'),
        explain: L.t(`There are ${n}.`, `Их ${n}.`),
      };
    },
  },
  {
    id: 'dice', band: 'A', icon: '🎲', en: 'Quick Look', ru: 'Быстрый взгляд',
    teach: (L) => [
      { text: L.t('Dice dots make pictures. Five looks like an X with a dot in the middle.', 'Точки на кубике — это картинки. Пять похоже на крестик с точкой в центре.'), html: V.dice(5) },
      { text: L.t('Try to know the number just by looking, without counting!', 'Попробуй узнать число одним взглядом, не считая!'), html: V.dice(4) + V.dice(6) },
    ],
    gen(L) {
      const n = R(1, 6);
      return {
        say: L.t('How many dots?', 'Сколько точек?'),
        html: V.dice(n), input: 'choice', choices: near(n, 1, 6), answer: String(n),
        hint: L.t('Look for the corners first. Is there a dot in the middle?', 'Сначала посмотри на уголки. Есть ли точка в середине?'),
        explain: L.t(`That picture is ${n}.`, `Эта картинка — ${n}.`),
      };
    },
  },
  {
    id: 'compare', band: 'A', icon: '⚖️', en: 'More or Less', ru: 'Больше, меньше',
    teach: (L) => [
      { text: L.t('Which side has more? Make pairs, one from each side.', 'Где больше? Составь пары: по одному с каждой стороны.'), html: V.side(V.objs('🐥', 4), V.objs('🐥', 2), '', '') },
      { text: L.t('The side with some left over has more. If nobody is left over, they are the same!', 'Где остались лишние — там больше. Если лишних нет — поровну!'), html: '' },
    ],
    gen(L) {
      const o = pick(OBJ);
      let a = R(1, 9), b = R(1, 9);
      if (Math.random() < 0.2) b = a;
      const ans = a > b ? 'L' : a < b ? 'R' : 'S';
      return {
        say: L.t('Where are there more?', 'Где больше?'),
        html: V.side(V.objs(o.e, a, 'sm'), V.objs(o.e, b, 'sm'), L.t('Left', 'Слева'), L.t('Right', 'Справа')),
        input: 'choice', answer: ans,
        choices: [{ v: 'L', label: L.t('⬅ Left', '⬅ Слева') }, { v: 'S', label: L.t('Same', 'Поровну') }, { v: 'R', label: L.t('Right ➡', 'Справа ➡') }],
        hint: L.t('Match them in pairs. Where some are left over, there are more.', 'Соедини парами. Где остались лишние — там больше.'),
        explain: L.t(`Left has ${a}, right has ${b}.`, `Слева ${a}, справа ${b}.`),
      };
    },
  },
  {
    id: 'house5', band: 'A', icon: '🏠', en: 'Number Houses', ru: 'Домики чисел',
    teach: (L) => [
      { text: L.t('This is a number house. The number on the roof lives here: 5.', 'Это домик числа. На крыше живёт число 5.'), html: V.house(5, 2, 3, true) },
      { text: L.t('5 can split into two rooms: 2 and 3. Together they make 5 again!', '5 можно разделить на две комнаты: 2 и 3. Вместе они снова 5!'), html: V.house(5, 4, 1, true) },
    ],
    gen(L) {
      const top = R(2, 6), a = R(1, top - 1);
      return {
        say: L.t(`The roof says ${top}. One room has ${a}. How many in the other room?`, `На крыше ${top}. В одной комнате ${a}. Сколько в другой?`),
        html: V.house(top, a, '?', true), input: 'choice', choices: near(top - a, 0, 6), answer: String(top - a),
        hint: L.t(`Count up from ${a} until you reach ${top}. How many steps?`, `Считай от ${a} до ${top}. Сколько шагов?`) + V.objs('⚫', a) + V.objs('⚪', top - a),
        explain: L.t(`${a} and ${top - a} make ${top}.`, `${a} и ${top - a} — это ${top}.`),
      };
    },
  },
  {
    id: 'pattern', band: 'A', icon: '🔴', en: 'What Comes Next?', ru: 'Что дальше?',
    teach: (L) => [
      { text: L.t('A pattern repeats again and again. Red, blue, red, blue…', 'Узор повторяется снова и снова. Красный, синий, красный, синий…'), html: V.row(['🔴', '🔵', '🔴', '🔵', '🔴', '🔵']) },
      { text: L.t('Find the part that repeats, and you will know what comes next!', 'Найди, что повторяется, — и узнаешь, что будет дальше!'), html: V.row(['🟡', '🟡', '🟢', '🟡', '🟡', '🟢']) },
    ],
    gen(L) {
      const pool = shuffle(['🔴', '🔵', '🟡', '🟢', '🟣', '🔺', '⭐', '🟦']);
      const unit = pick([[0, 1], [0, 1, 1], [0, 0, 1], [0, 1, 2]]).map((i) => pool[i]);
      const seq = [];
      for (let i = 0; seq.length < 7; i++) seq.push(unit[i % unit.length]);
      const ans = unit[7 % unit.length];
      const opts = shuffle([...new Set([ans, ...unit, pool[3]])].slice(0, 3));
      if (!opts.includes(ans)) opts[0] = ans;
      return {
        say: L.t('What comes next?', 'Что дальше?'),
        html: V.row([...seq, '?']), input: 'choice', answer: ans, choices: shuffle(opts).map((x) => ({ v: x, label: x })),
        hint: L.t('Say the pattern out loud from the start. Which part repeats?', 'Назови узор вслух с начала. Что повторяется?'),
        explain: L.t('The pattern repeats: ', 'Узор повторяется: ') + unit.join(' '),
      };
    },
  },
  {
    id: 'odd', band: 'A', icon: '🧩', en: 'Odd One Out', ru: 'Что лишнее?',
    teach: (L) => [
      { text: L.t('Three of these belong together. One does not!', 'Три предмета подходят друг к другу. Один — лишний!'), html: V.row(['🍎', '🍌', '🐶', '🍐']) },
      { text: L.t('The dog is not a fruit. It is the odd one out!', 'Собака — не фрукт. Она лишняя!'), html: '' },
    ],
    gen(L) {
      const CATS = [
        { en: 'fruit', ru: 'фрукты', items: ['🍎', '🍌', '🍐', '🍇', '🍒', '🍊'] },
        { en: 'animals', ru: 'животные', items: ['🐶', '🐱', '🐰', '🐻', '🐸', '🦊'] },
        { en: 'things that go', ru: 'транспорт', items: ['🚗', '🚌', '🚲', '🚂', '✈️', '🚀'] },
        { en: 'clothes', ru: 'одежда', items: ['👕', '👖', '🧦', '🧢', '👗', '🧤'] },
      ];
      const [a, b] = shuffle(CATS);
      const three = shuffle(a.items).slice(0, 3), odd = pick(b.items);
      return {
        say: L.t('Which one does not belong?', 'Что лишнее?'),
        html: '', input: 'choice', answer: odd, choices: shuffle([...three, odd]).map((x) => ({ v: x, label: x })),
        hint: L.t('Three of them are the same kind of thing. Which kind?', 'Три из них — одного вида. Какого?'),
        explain: L.t(`The others are ${a.en}.`, `Остальные — ${a.ru}.`),
      };
    },
  },
  {
    id: 'addpics', band: 'A', icon: '➕', en: 'Adding Pictures', ru: 'Складываем',
    teach: (L) => [
      { text: L.t('2 chicks, and 3 more come. Put them together!', '2 цыплёнка, и пришли ещё 3. Соединим их!'), html: V.objs('🐥', 2) + '<div class="op">+</div>' + V.objs('🐥', 3) },
      { text: L.t('Start at 2 and count on: 3, 4, 5. That makes 5 in all.', 'Начни с 2 и считай дальше: 3, 4, 5. Всего 5.'), html: V.objs('🐥', 5) },
    ],
    gen(L) {
      const a = R(1, 5), b = R(1, 5), o = pick(OBJ);
      return {
        say: L.t(`${a} ${a === 1 ? o.en[0] : o.en[1]} and ${b} more. How many in all?`, `${a} и ещё ${b}. Сколько всего?`),
        html: V.objs(o.e, a) + '<div class="op">+</div>' + V.objs(o.e, b), input: 'choice', choices: near(a + b, 2, 10), answer: String(a + b),
        hint: L.t(`Start at ${a} and count on ${b} more.`, `Начни с ${a} и прибавь по одному ещё ${b}.`),
        explain: `${a} + ${b} = ${a + b}`,
      };
    },
  },

  // ===== Ages 6-7 =====
  {
    id: 'bonds10', band: 'B', icon: '🏠', en: 'Houses up to 10', ru: 'Состав чисел до 10',
    teach: (L) => [
      { text: L.t('Every number lives in a house with two rooms. 10 can be 7 and 3.', 'Каждое число живёт в домике с двумя комнатами. 10 — это 7 и 3.'), html: V.house(10, 7, 3) + V.frame(7, 3) },
      { text: L.t('Learn the houses by heart. They make adding and taking away fast!', 'Выучи домики наизусть. С ними легко складывать и вычитать!'), html: V.house(8, 5, 3) },
    ],
    gen(L) {
      const top = R(6, 10), a = R(1, top - 1);
      return {
        say: L.t(`${top} is ${a} and what?`, `${top} — это ${a} и сколько?`),
        html: V.house(top, a, '?') + V.frame(a, 0), input: 'pad', answer: String(top - a),
        hint: L.t(`Fill the ten frame up to ${top}. How many empty squares do you need?`, `Заполни рамку до ${top}. Сколько пустых клеток нужно?`) + V.frame(a, top - a),
        explain: `${a} + ${top - a} = ${top}`,
      };
    },
  },
  {
    id: 'maketen', band: 'B', icon: '🔟', en: 'Jump Through Ten', ru: 'Сложение через десяток',
    teach: (L) => [
      { text: L.t('8 + 5. First fill up to ten! 8 needs 2 more to make 10.', '8 + 5. Сначала дополним до десяти! Восьмёрке нужно 2.'), html: V.frames(8, 5) },
      { text: L.t('Split 5 into 2 and 3. 8 + 2 = 10, then 10 + 3 = 13.', 'Разложим 5 на 2 и 3. 8 + 2 = 10, а 10 + 3 = 13.'), html: V.house(5, 2, 3) + V.eq('8 + 2 + 3 = 13') },
    ],
    gen(L) {
      const a = R(6, 9), b = R(11 - a, 9), fill = 10 - a, rest = b - fill;
      return {
        say: L.t(`${a} plus ${b}`, `${a} плюс ${b}`),
        html: V.eq(`${a} + ${b} = ?`) + V.frames(a, b), input: 'pad', answer: String(a + b),
        hint: L.t(`${a} needs ${fill} to make 10. Split ${b} into ${fill} and ${rest}.`, `Числу ${a} до десяти нужно ${fill}. Разложи ${b} на ${fill} и ${rest}.`) + V.house(b, fill, rest),
        explain: `${a} + ${fill} = 10, 10 + ${rest} = ${a + b}`,
      };
    },
  },
  {
    id: 'subten', band: 'B', icon: '➖', en: 'Take Away Through Ten', ru: 'Вычитание через десяток',
    teach: (L) => [
      { text: L.t('13 − 5. First go back down to ten: 13 − 3 = 10.', '13 − 5. Сначала вернёмся к десяти: 13 − 3 = 10.'), html: V.eq('13 − 3 = 10') },
      { text: L.t('We took 3 of the 5. 2 are left to take: 10 − 2 = 8.', 'Из 5 мы отняли 3. Осталось отнять 2: 10 − 2 = 8.'), html: V.house(5, 3, 2) + V.eq('10 − 2 = 8') },
    ],
    gen(L) {
      const a = R(11, 18), b = R(a - 9, 9), down = a - 10, rest = b - down;
      return {
        say: L.t(`${a} minus ${b}`, `${a} минус ${b}`),
        html: V.eq(`${a} − ${b} = ?`), input: 'pad', answer: String(a - b),
        hint: L.t(`First take ${down} to get to 10. Split ${b} into ${down} and ${rest}.`, `Сначала отними ${down}, чтобы получить 10. Разложи ${b} на ${down} и ${rest}.`) + V.house(b, down, rest),
        explain: `${a} − ${down} = 10, 10 − ${rest} = ${a - b}`,
      };
    },
  },
  {
    id: 'missing', band: 'B', icon: '🔲', en: 'Mystery Box', ru: 'Окошко',
    teach: (L) => [
      { text: L.t('A box hides a number. □ + 4 = 9. What is in the box?', 'В окошке спряталось число. □ + 4 = 9. Что в окошке?'), html: V.eq('□ + 4 = 9') },
      { text: L.t('Use the house: the whole is 9, one part is 4. The other part is 9 − 4 = 5.', 'Помогает домик: целое 9, одна часть 4. Другая часть: 9 − 4 = 5.'), html: V.house(9, '?', 4) },
    ],
    gen(L) {
      const c = R(6, 20), b = R(1, c - 1), a = c - b, t = R(0, 3);
      const forms = [[`□ + ${b} = ${c}`, a, V.house(c, '?', b)], [`${a} + □ = ${c}`, b, V.house(c, a, '?')], [`${c} − □ = ${a}`, b, V.house(c, a, '?')], [`□ − ${b} = ${a}`, c, V.house('?', a, b)]];
      const [s, ans, h] = forms[t];
      return {
        say: L.t('What number is hiding in the box?', 'Какое число спряталось в окошке?'),
        html: V.eq(s), input: 'pad', answer: String(ans),
        hint: L.t('Draw the number house. Which number is the whole (the roof)?', 'Нарисуй домик. Какое число — целое (на крыше)?') + h,
        explain: s.replace('□', ans),
      };
    },
  },
  {
    id: 'signs', band: 'B', icon: '🐊', en: 'Greater or Less', ru: 'Больше или меньше',
    teach: (L) => [
      { text: L.t('The sign is a hungry mouth. It always opens toward the bigger number!', 'Знак — это голодный ротик. Он всегда открыт к большему числу!'), html: V.eq('7 > 3') },
      { text: L.t('Work out each side first, then compare.', 'Сначала посчитай каждую сторону, потом сравни.'), html: V.eq('5 + 4 = 9') },
    ],
    gen(L) {
      const mk = () => { const x = R(2, 10), y = R(1, 9); return Math.random() < 0.5 ? [`${x} + ${y}`, x + y] : [`${x + y} − ${y}`, x]; };
      const [ls, lv] = mk();
      let rv = Math.random() < 0.3 ? lv : lv + R(-3, 3);
      if (rv < 0) rv = lv;
      const rs = Math.random() < 0.5 ? String(rv) : (() => { const y = R(0, Math.min(rv, 6)); return `${rv - y} + ${y}`; })();
      const ans = lv > rv ? '>' : lv < rv ? '<' : '=';
      return {
        say: L.t('Greater, less, or equal?', 'Больше, меньше или равно?'),
        html: V.eq(`${ls} <b class="box"></b> ${rs}`), input: 'choice', answer: ans,
        choices: ['<', '=', '>'].map((x) => ({ v: x, label: x })),
        hint: L.t(`Work out each side: the left is ${lv}. What is the right?`, `Посчитай каждую сторону: слева ${lv}. А справа?`),
        explain: `${lv} ${ans} ${rv}`,
      };
    },
  },
  {
    id: 'tens', band: 'B', icon: '🪵', en: 'Tens and Ones', ru: 'Десятки и единицы',
    teach: (L) => [
      { text: L.t('Ten sticks tied together make a bundle: one ten.', 'Десять палочек, связанных вместе, — это пучок, один десяток.'), html: V.sticks(1, 0) },
      { text: L.t('3 bundles and 4 sticks: 3 tens and 4 ones make 34.', '3 пучка и 4 палочки: 3 десятка и 4 единицы — это 34.'), html: V.sticks(3, 4) },
    ],
    gen(L) {
      const t = R(1, 9), o = R(0, 9), n = t * 10 + o;
      if (Math.random() < 0.5) {
        return {
          say: L.t('What number is this?', 'Какое это число?'),
          html: V.sticks(t, o), input: 'pad', answer: String(n),
          hint: L.t('Count the bundles by tens: 10, 20, 30… then add the single sticks.', 'Считай пучки десятками: 10, 20, 30… потом прибавь отдельные палочки.'),
          explain: L.t(`${t} tens and ${o} ones = ${n}`, `${t} дес. и ${o} ед. = ${n}`),
        };
      }
      const askT = Math.random() < 0.5;
      return {
        say: askT ? L.t(`How many tens are in ${n}?`, `Сколько десятков в числе ${n}?`) : L.t(`How many ones are in ${n}?`, `Сколько единиц в числе ${n}?`),
        html: V.eq(String(n)), input: 'choice', answer: String(askT ? t : o), choices: near(askT ? t : o, 0, 9, 4),
        hint: L.t('The left digit tells the tens. The right digit tells the ones.', 'Левая цифра — десятки. Правая — единицы.'),
        explain: L.t(`${n} = ${t} tens and ${o} ones`, `${n} = ${t} дес. ${o} ед.`),
      };
    },
  },
  {
    id: 'barpart', band: 'B', icon: '📊', en: 'Story Problems', ru: 'Задачи',
    teach: (L) => [
      { text: L.t('Draw a story as a bar. The whole bar is everything. Its pieces are the parts.', 'Нарисуй задачу полоской. Вся полоска — это целое, кусочки — части.'), html: V.bar([{ parts: [{ v: 5, w: 5, c: 'p1' }, { v: 3, w: 3, c: 'p2' }] }], 8) },
      { text: L.t('To find the whole, add the parts. To find a part, take the other part away from the whole.', 'Чтобы найти целое, сложи части. Чтобы найти часть, вычти из целого другую часть.'), html: V.bar([{ parts: [{ v: 5, w: 5, c: 'p1' }, { v: '?', w: 3, c: 'p2' }] }], 8) },
    ],
    gen(L) {
      const N = pick(NAMES), t = R(0, 2);
      if (t === 0) {
        const a = R(3, 12), b = R(2, 8);
        return {
          say: L.t(`${N[0]} has ${a} red balloons and ${b} blue balloons. How many balloons in all?`, `У ${N[2]} красных шариков: ${a}, синих: ${b}. Сколько всего шариков?`),
          html: V.bar([{ parts: [{ v: a, w: a, c: 'p1' }, { v: b, w: b, c: 'p2' }] }], '?'), input: 'pad', answer: String(a + b),
          hint: L.t('We know both parts. The whole is the parts added together.', 'Обе части известны. Целое — это части вместе.'),
          explain: `${a} + ${b} = ${a + b}`,
        };
      }
      if (t === 1) {
        const c = R(11, 20), b = R(5, c - 2);
        return {
          say: L.t(`There were ${c} birds on a tree. ${b} flew away. How many are left?`, `На дереве было ${c} ${ru(c, ['птица', 'птицы', 'птиц'])}. Улетело ${b}. Сколько осталось?`),
          html: V.bar([{ parts: [{ v: b, w: b, c: 'p2' }, { v: '?', w: c - b, c: 'p1' }] }], c), input: 'pad', answer: String(c - b),
          hint: L.t('We know the whole and one part. Take the part away from the whole.', 'Известно целое и одна часть. Вычти часть из целого.'),
          explain: `${c} − ${b} = ${c - b}`,
        };
      }
      const c = R(9, 20), a = R(3, c - 2);
      return {
        say: L.t(`${N[0]} has ${c} sweets. ${a} are chocolates, the rest are lollipops. How many lollipops?`, `У ${N[2]} ${c} ${ru(c, ['конфета', 'конфеты', 'конфет'])}. Шоколадных: ${a}, остальные — леденцы. Сколько леденцов?`),
        html: V.bar([{ parts: [{ v: a, w: a, c: 'p1' }, { v: '?', w: c - a, c: 'p2' }] }], c), input: 'pad', answer: String(c - a),
        hint: L.t('The whole is all the sweets. Take away the chocolates.', 'Целое — все конфеты. Вычти шоколадные.'),
        explain: `${c} − ${a} = ${c - a}`,
      };
    },
  },

  // ===== Ages 8-10 =====
  {
    id: 'arrays', band: 'C', icon: '🟦', en: 'Groups and Rows', ru: 'Ряды и группы',
    teach: (L) => [
      { text: L.t('3 rows with 4 in each row. Instead of 4 + 4 + 4, write 3 × 4.', '3 ряда по 4 в каждом. Вместо 4 + 4 + 4 пишем 3 × 4.'), html: V.grid(3, 4, '🍓') },
      { text: L.t('Multiplying is fast adding of equal groups: 3 × 4 = 12.', 'Умножение — это быстрое сложение одинаковых групп: 3 × 4 = 12.'), html: V.eq('4 + 4 + 4 = 3 × 4 = 12') },
    ],
    gen(L) {
      const r = R(2, 6), c = R(2, 9), o = pick(OBJ);
      return {
        say: L.t(`${r} rows of ${c}. How many in all?`, `Рядов: ${r}, в каждом по ${c}. Сколько всего?`),
        html: V.grid(r, c, o.e), input: 'pad', answer: String(r * c),
        hint: L.t(`Count by ${c}s, once for each row: `, `Считай по ${c}, по разу на каждый ряд: `) + Array.from({ length: r }, (_, i) => c * (i + 1)).slice(0, -1).join(', ') + '…',
        explain: `${r} × ${c} = ${r * c}`,
      };
    },
  },
  {
    id: 'times', band: 'C', icon: '✖️', en: 'Times Tables', ru: 'Таблица умножения',
    teach: (L) => [
      { text: L.t('Owl tricks! × 5 is half of × 10: 6 × 5 = 60 ÷ 2 = 30.', 'Хитрости совы! × 5 — это половина от × 10: 6 × 5 = 60 : 2 = 30.'), html: V.eq('6 × 5 = 30') },
      { text: L.t('× 9 is × 10 take away one group: 7 × 9 = 70 − 7 = 63.', '× 9 — это × 10 минус одна группа: 7 × 9 = 70 − 7 = 63.'), html: V.eq('7 × 9 = 63') },
    ],
    gen(L) {
      const a = R(2, 9), b = R(2, 9), k = [9, 5, 4, 2, 6, 3, 8, 7].find((x) => x === a || x === b), o = k === a ? b : a;
      const TR = {
        2: L.t(`× 2 is doubling: ${o} + ${o}.`, `× 2 — это удвоить: ${o} + ${o}.`),
        3: L.t(`× 3 is double, then one more group: ${o * 2} + ${o}.`, `× 3 — удвой и прибавь ещё раз: ${o * 2} + ${o}.`),
        4: L.t(`× 4 is double, then double again: ${o * 2}, ${o * 4}.`, `× 4 — удвой и ещё раз удвой: ${o * 2}, ${o * 4}.`),
        5: L.t(`× 5 is half of × 10: ${o * 10} ÷ 2.`, `× 5 — половина от × 10: ${o * 10} : 2.`),
        6: L.t(`× 6 is × 5 plus one more group: ${o * 5} + ${o}.`, `× 6 — это × 5 и ещё одна группа: ${o * 5} + ${o}.`),
        7: L.t(`× 7 is × 5 plus × 2: ${o * 5} + ${o * 2}.`, `× 7 — это × 5 и × 2: ${o * 5} + ${o * 2}.`),
        8: L.t(`× 8 is double three times: ${o * 2}, ${o * 4}, ${o * 8}.`, `× 8 — удвой три раза: ${o * 2}, ${o * 4}, ${o * 8}.`),
        9: L.t(`× 9 is × 10 take away one group: ${o * 10} − ${o}.`, `× 9 — это × 10 минус одна группа: ${o * 10} − ${o}.`),
      };
      return {
        say: L.t(`${a} times ${b}`, `${a} умножить на ${b}`),
        html: V.eq(`${a} × ${b} = ?`), input: 'pad', answer: String(a * b),
        hint: TR[k], explain: `${a} × ${b} = ${a * b}`,
      };
    },
  },
  {
    id: 'divide', band: 'C', icon: '➗', en: 'Sharing (Division)', ru: 'Деление',
    teach: (L) => [
      { text: L.t('12 ÷ 3 means: share 12 into 3 equal groups. Each group gets 4.', '12 : 3 — раздели 12 на 3 равные группы. В каждой по 4.'), html: V.grid(3, 4, '🍎') },
      { text: L.t('Division undoes multiplication. Ask: 3 × what = 12?', 'Деление — обратно умножению. Спроси себя: 3 × сколько = 12?'), html: V.tri(12, 3, 4) },
    ],
    gen(L) {
      const b = R(2, 9), q = R(2, 9), a = b * q;
      return {
        say: L.t(`${a} divided by ${b}`, `${a} разделить на ${b}`),
        html: V.eq(`${a} ÷ ${b} = ?`), input: 'pad', answer: String(q),
        hint: L.t(`Think: ${b} × what = ${a}?`, `Подумай: ${b} × сколько = ${a}?`) + V.tri(a, b, '?'),
        explain: `${b} × ${q} = ${a}, ${L.t('so', 'значит')} ${a} ÷ ${b} = ${q}`,
      };
    },
  },
  {
    id: 'order', band: 'C', icon: '🧮', en: 'Order of Operations', ru: 'Порядок действий',
    teach: (L) => [
      { text: L.t('Brackets first! Then × and ÷. Then + and − from left to right.', 'Сначала скобки! Потом × и :. Потом + и − слева направо.'), html: V.eq('(2 + 3) × 4 = 20') },
      { text: L.t('No brackets? Multiply first: 2 + 3 × 4 = 2 + 12 = 14.', 'Без скобок? Сначала умножаем: 2 + 3 × 4 = 2 + 12 = 14.'), html: V.eq('2 + 3 × 4 = 14') },
    ],
    gen(L) {
      const a = R(2, 9), b = R(2, 9), c = R(2, 6), d = R(1, Math.min(9, a * c - 1)), t = R(0, 3);
      const F = [
        [`${a} + ${b} × ${c}`, a + b * c, `${b} × ${c} = ${b * c}, ${a} + ${b * c} = ${a + b * c}`],
        [`(${a} + ${b}) × ${c}`, (a + b) * c, `${a} + ${b} = ${a + b}, ${a + b} × ${c} = ${(a + b) * c}`],
        [`${a} × ${c} − ${d}`, a * c - d, `${a} × ${c} = ${a * c}, ${a * c} − ${d} = ${a * c - d}`],
        [`${a * c + b + 10} − ${a} × ${c}`, b + 10, `${a} × ${c} = ${a * c}, ${a * c + b + 10} − ${a * c} = ${b + 10}`],
      ];
      const [s, v, ex] = F[t];
      return {
        say: L.t('Solve it in the right order.', 'Реши в правильном порядке.'),
        html: V.eq(`${s} = ?`), input: 'pad', answer: String(v),
        hint: t === 1 ? L.t('Brackets come first!', 'Сначала действие в скобках!') : L.t('Multiply first, then add or subtract.', 'Сначала умножение, потом сложение или вычитание.'),
        explain: ex,
      };
    },
  },
  {
    id: 'barcompare', band: 'C', icon: '📏', en: '"More By" Problems', ru: 'Задачи «на … больше»',
    teach: (L) => [
      { text: L.t('Ivan has 8 stamps. Olga has 3 more. Draw two bars: Olga\'s is Ivan\'s plus 3.', 'У Ивана 8 марок. У Ольги на 3 больше. Рисуем две полоски: у Ольги — как у Ивана и ещё 3.'), html: V.bar([{ label: L.t('Ivan', 'Иван'), parts: [{ v: 8, w: 8, c: 'p1' }] }, { label: L.t('Olga', 'Ольга'), parts: [{ v: 8, w: 8, c: 'p1' }, { v: 3, w: 3, c: 'p2' }] }]) },
      { text: L.t('"How many more?" means find the difference: take the smaller from the bigger.', '«На сколько больше?» — найди разницу: из большего вычти меньшее.'), html: V.eq('11 − 8 = 3') },
    ],
    gen(L) {
      const [A, B] = shuffle(NAMES).slice(0, 2), t = R(0, 2), a = R(8, 40), d = R(3, 15);
      const st = ['марка', 'марки', 'марок'];
      if (t === 0) {
        return {
          say: L.t(`${A[0]} has ${a} stamps. ${B[0]} has ${d} more. How many stamps does ${B[0]} have?`, `У ${A[2]} ${a} ${ru(a, st)}. У ${B[2]} на ${d} больше. Сколько марок у ${B[2]}?`),
          html: V.bar([{ label: L.t(A[0], A[1]), parts: [{ v: a, w: a, c: 'p1' }] }, { label: L.t(B[0], B[1]), parts: [{ v: a, w: a, c: 'p1' }, { v: d, w: d, c: 'p2' }] }]), input: 'pad', answer: String(a + d),
          hint: L.t('"More by" means: the same amount, plus the extra. Add.', '«На … больше» — столько же и ещё. Складываем.'),
          explain: `${a} + ${d} = ${a + d}`,
        };
      }
      if (t === 1) {
        const big = a + d;
        return {
          say: L.t(`${A[0]} has ${big} stamps. ${B[0]} has ${d} fewer. How many stamps does ${B[0]} have?`, `У ${A[2]} ${big} ${ru(big, st)}. У ${B[2]} на ${d} меньше. Сколько марок у ${B[2]}?`),
          html: V.bar([{ label: L.t(A[0], A[1]), parts: [{ v: big, w: big, c: 'p1' }] }, { label: L.t(B[0], B[1]), parts: [{ v: '?', w: a, c: 'p1' }, { v: d, w: d, c: 'gap' }] }]), input: 'pad', answer: String(a),
          hint: L.t('"Fewer by" means: the same amount, without the extra. Subtract.', '«На … меньше» — столько же, но без лишнего. Вычитаем.'),
          explain: `${big} − ${d} = ${a}`,
        };
      }
      const b = a + d;
      return {
        say: L.t(`${A[0]} has ${a} stamps and ${B[0]} has ${b}. How many more does ${B[0]} have?`, `У ${A[2]} ${a} ${ru(a, st)}, а у ${B[2]} — ${b}. На сколько больше марок у ${B[2]}?`),
        html: V.bar([{ label: L.t(A[0], A[1]), parts: [{ v: a, w: a, c: 'p1' }] }, { label: L.t(B[0], B[1]), parts: [{ v: a, w: a, c: 'p1' }, { v: '?', w: d, c: 'p2' }] }]), input: 'pad', answer: String(d),
        hint: L.t('Find the difference: take the smaller number from the bigger one.', 'Найди разницу: из большего вычти меньшее.'),
        explain: `${b} − ${a} = ${d}`,
      };
    },
  },
  {
    id: 'fractions', band: 'C', icon: '🍕', en: 'Fractions', ru: 'Доли и дроби',
    teach: (L) => [
      { text: L.t('Cut a bar into 4 equal parts. One part is one quarter: 1/4.', 'Разрежем полоску на 4 равные части. Одна часть — одна четверть: 1/4.'), html: V.fracbar(4, 1) },
      { text: L.t('To find 1/3 of 12, share 12 into 3 equal parts: 12 ÷ 3 = 4.', 'Чтобы найти 1/3 от 12, раздели 12 на 3 равные части: 12 : 3 = 4.'), html: V.fracbar(3, 1) + V.eq('12 ÷ 3 = 4') },
    ],
    gen(L) {
      const t = R(0, 2), n = R(2, 8);
      if (t === 0) {
        const k = R(1, n - 1);
        const opts = shuffle([[k, n], [n - k, n], [k, n + 1 === k ? n + 2 : n + 1]].filter((x, i, arr) => arr.findIndex((y) => y[0] === x[0] && y[1] === x[1]) === i));
        return {
          say: L.t('What part of the bar is coloured?', 'Какая часть полоски закрашена?'),
          html: V.fracbar(n, k), input: 'choice', answer: `${k}/${n}`, choices: opts.map(([x, y]) => ({ v: `${x}/${y}`, label: V.frac(x, y) })),
          hint: L.t('The bottom number is how many equal parts in all. The top is how many are coloured.', 'Внизу — сколько всего равных частей. Вверху — сколько закрашено.'),
          explain: `${k}/${n}`,
        };
      }
      const m = n * R(2, 6), k = t === 1 || n === 2 ? 1 : R(2, n - 1);
      return {
        say: L.t(`What is ${k} out of ${n} parts of ${m}?`, `Сколько составляют ${k}/${n} от ${m}?`),
        html: `<div class="eq">${V.frac(k, n)} <span>${L.t('of', 'от')}</span> <b>${m}</b> = ${Q}</div>` + V.fracbar(n, k), input: 'pad', answer: String((m / n) * k),
        hint: k === 1 ? L.t(`Share ${m} into ${n} equal parts: ${m} ÷ ${n}.`, `Раздели ${m} на ${n} равных частей: ${m} : ${n}.`)
          : L.t(`First one part: ${m} ÷ ${n} = ${m / n}. Then take ${k} parts.`, `Сначала одна часть: ${m} : ${n} = ${m / n}. Потом возьми ${k} части.`),
        explain: k === 1 ? `${m} ÷ ${n} = ${m / n}` : `${m} ÷ ${n} = ${m / n}, ${m / n} × ${k} = ${(m / n) * k}`,
      };
    },
  },
  {
    id: 'rules', band: 'C', icon: '🔢', en: 'Number Detective', ru: 'Найди правило',
    teach: (L) => [
      { text: L.t('Number chains follow a secret rule. 2, 5, 8, 11… each time + 3.', 'Цепочки чисел подчиняются тайному правилу. 2, 5, 8, 11… каждый раз + 3.'), html: V.row([2, 5, 8, 11, '?']) },
      { text: L.t('Rules can multiply too: 3, 6, 12, 24… each time × 2.', 'Правило может быть и умножением: 3, 6, 12, 24… каждый раз × 2.'), html: V.row([3, 6, 12, 24, '?']) },
    ],
    gen(L) {
      const t = R(0, 3);
      let s = [], rule = '';
      if (t === 0) { const d = R(2, 9), x = R(1, 20); s = [0, 1, 2, 3, 4].map((i) => x + d * i); rule = `+ ${d}`; }
      if (t === 1) { const d = R(2, 9), x = R(40, 90); s = [0, 1, 2, 3, 4].map((i) => x - d * i); rule = `− ${d}`; }
      if (t === 2) { const m = pick([2, 3]), x = R(1, 5); s = [0, 1, 2, 3, 4].map((i) => x * m ** i); rule = `× ${m}`; }
      if (t === 3) { const a = R(3, 7), b = R(1, a - 1), x = R(1, 10); s = [x]; for (let i = 1; i < 5; i++) s.push(s[i - 1] + (i % 2 ? a : -b)); rule = `+ ${a}, − ${b}`; }
      return {
        say: L.t('Find the rule. What number comes next?', 'Найди правило. Какое число следующее?'),
        html: V.row([...s.slice(0, 4), '?']), input: 'pad', answer: String(s[4]),
        hint: L.t(`Look at each step: ${s[0]} → ${s[1]} → ${s[2]}. Is it +, −, or ×?`, `Посмотри на каждый шаг: ${s[0]} → ${s[1]} → ${s[2]}. Это +, − или ×?`),
        explain: L.t(`The rule is ${rule}.`, `Правило: ${rule}.`),
      };
    },
  },
  {
    id: 'mental', band: 'C', icon: '🧠', en: 'Mental Math Tricks', ru: 'Устный счёт',
    teach: (L) => [
      { text: L.t('Round to make it easy! 99 + 46 = 100 + 46 − 1 = 145.', 'Округляй, чтобы было проще! 99 + 46 = 100 + 46 − 1 = 145.'), html: V.eq('99 + 46 = 145') },
      { text: L.t('Remember 25 × 4 = 100. So 25 × 8 = 200 and 25 × 12 = 300.', 'Запомни: 25 × 4 = 100. Значит, 25 × 8 = 200, а 25 × 12 = 300.'), html: V.eq('25 × 4 = 100') },
    ],
    gen(L) {
      const t = R(0, 4);
      if (t === 0) { const k = pick([99, 98, 49, 199]), n = R(12, 88), r = k === 49 ? 50 : k + (100 - (k % 100)); return { s: `${k} + ${n}`, v: k + n, h: L.t(`${k} is ${r} − ${r - k}. Do ${r} + ${n}, then take away ${r - k}.`, `${k} — это ${r} − ${r - k}. Сделай ${r} + ${n}, потом отними ${r - k}.`) }; }
      if (t === 1) { const n = R(6, 24) * 2; return { s: `${n} × 5`, v: n * 5, h: L.t(`× 5 is half of × 10: ${n * 10} ÷ 2.`, `× 5 — половина от × 10: ${n * 10} : 2.`) }; }
      if (t === 2) { const k = R(2, 9) * 4; return { s: `25 × ${k}`, v: 25 * k, h: L.t(`25 × 4 = 100. How many 4s are in ${k}?`, `25 × 4 = 100. Сколько четвёрок в числе ${k}?`) }; }
      if (t === 3) { const n = R(21, 95); return { s: `${n} − 9`, v: n - 9, h: L.t(`Take away 10, then give 1 back: ${n - 10} + 1.`, `Отними 10 и прибавь 1: ${n - 10} + 1.`) }; }
      const n = R(11, 69), m = R(1, 3) * 10; return { s: `${n} + ${m}`, v: n + m, h: L.t(`Only the tens change: ${Math.floor(n / 10)} tens + ${m / 10} tens.`, `Меняются только десятки: ${Math.floor(n / 10)} дес. + ${m / 10} дес.`) };
    },
  },
];

// The mental-math generator returns a compact form; normalise it like the others.
const mental = LESSONS.find((l) => l.id === 'mental');
const mentalGen = mental.gen;
mental.gen = (L) => {
  const { s, v, h } = mentalGen(L);
  return { say: L.t('Work it out in your head.', 'Посчитай в уме.'), html: V.eq(`${s} = ?`), input: 'pad', answer: String(v), hint: h, explain: `${s} = ${v}` };
};
