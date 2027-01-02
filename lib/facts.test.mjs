import test from 'node:test';
import assert from 'node:assert/strict';
import { asked, facts, nextRun, splits, moved } from './facts.mjs';
import { buildMap } from './map.mjs';

test('사실 문장의 수치는 그래프에서 나온다', () => {
  const nodes = ['a', 'b', 'c'].map((id, i) => ({ id, name: id, slug: id, answers: 9 - i }));
  const out = facts(buildMap({ nodes, edges: [{ a: 'a', b: 'b', answers: 4 }] })).map((f) => f.text).join();
  assert.match(out, /4건/);
  assert.match(out, /3쌍 중 2쌍/);
  assert.match(out, /「c」/);
});

test('조사는 이름의 받침을 따른다', () => {
  const nodes = ['서울병원', '연세치과'].map((id) => ({ id, name: id, slug: id, answers: 5 }));
  assert.match(facts(buildMap({ nodes, edges: [{ a: '서울병원', b: '연세치과', answers: 4 }] }))[0].text, /(「서울병원」과 「연세치과」는|「연세치과」와 「서울병원」은)/);
});

test('AI별로 갈리는 사실은 matrix 횟수 그대로이고, 동률이면 말하지 않는다', () => {
  const surfaces = [{ model_id: 'x', name: 'X' }, { model_id: 'y', name: 'Y' }];
  const row = (name, x, y) => ({ name, slug: name, cells: [{ model_id: 'x', trials: 10, mentions: x }, { model_id: 'y', trials: 10, mentions: y }] });
  const [lead, gap] = splits({ surfaces, rows: [row('가', 9, 0), row('나', 2, 8)] });
  assert.match(lead.text, /X: 「가」, Y: 「나」/);
  assert.match(gap.text, /10건 중 9건.*10건 중 0건/);
  assert.deepEqual(splits({ surfaces, rows: [row('가', 5, 5), row('나', 5, 5)] }), []);
  assert.deepEqual(splits(null), []);
});

test('질문 결과는 말한 순서와 4주 합계를 그대로 옮긴다', () => {
  const out = asked({ question: { slug: 'q', text: '?' }, week_start: 'w', models: [{ model_id: 'x', name: 'X' }, { model_id: 'y', name: 'Y' }],
    responses: [{ model_id: 'x', entities: [{ slug: 'b', name: 'b', rank: 2 }, { slug: 'a', name: 'a', rank: 1 }] }],
    entities: [{ id: 1, slug: 'a', name: 'a' }], cells_4w: { cells: [{ entity_id: 1, trials: 4, mentions: 3 }, { entity_id: 1, trials: 4, mentions: 1 }] } });
  assert.deepEqual(out.models.map((m) => m.named.map((e) => e.name)), [['a', 'b'], []]);
  assert.deepEqual(out.words, {});
  assert.deepEqual(out.often, [{ id: 1, slug: 'a', name: 'a', mentions: 4, trials: 8 }].map((e) => ({ ...e, id: 1 })));
});

test('순위 변화는 범위 안에서 가장 큰 것 하나만 말한다', () => {
  const r = { week_start: '2026-12-27', previous_week: '2026-12-20', rankings: [
    { slug: 'a', name: '가', rank: 1, previous_rank: 1 }, { slug: 'b', name: '나', rank: 5, previous_rank: 12 },
    { slug: 'c', name: '다', rank: 9, previous_rank: null }, { slug: 'd', name: '라', rank: 40, previous_rank: 200 },
  ] };
  assert.match(moved(r).text, /「나」 12위 → 5위/);
  assert.equal(moved({ previous_week: '2026-12-20', rankings: [r.rankings[0]] }), null);
  assert.equal(moved(null), null);
});

test('질문 여러 개를 합치면 묻는 말에 따라 갈리는 폭을 말한다', async () => {
  const { spread } = await import('./facts.mjs');
  const r = spread([{ slug: 'a', left: 0, unsure: 0, all: 10, said: 60, saidLeft: 0 }, { slug: 'b', left: 7, unsure: 1, all: 10, said: 40, saidLeft: 25 }], '치과');
  assert.match(r.text, /0곳에서 7곳까지/); assert.match(r.more, /20개\(겹친 이름 포함\) 중 12개/); assert.equal(r.best, 'b');
  assert.match(r.more, /모두 100번 불렀고, 그중 예약할 수 있는 곳은 25번/);
  assert.equal(spread(null, '치과'), null);
});
test('다음 측정은 마지막 측정 주 뒤의 첫 일요일이다', () => {
  assert.equal(nextRun('2026-12-27', '2027-01-01'), '2027-01-03');
  assert.equal(nextRun('2026-12-27', '2027-01-03'), '2027-01-03');
  assert.equal(nextRun('2026-12-27', '2027-01-12'), '2027-01-17');
});

test('맨 처음 댄 이름을 세고, AI가 스스로 정보가 없다고 적은 이름만 고른다', async () => {
  const { admitted, openers } = await import('./facts.mjs');
  const text = '제조 브랜드로는 가연구소가 있습니다.\n제공된 자료에는 나치과의 정보가 없어 확인하기 어렵습니다.\n다치과는 자료가 많습니다. 라치과 정보는 없습니다.';
  assert.deepEqual(admitted(text, ['가연구소', '나치과', '다치과', '라치과']), ['나치과', '라치과']);
  assert.deepEqual(admitted(undefined, ['가']), []);
  const m = (name, slug, blank = []) => ({ name, named: slug ? [{ slug, name: slug }] : [], blank });
  const r = openers([{ week: '2026-12-27', models: [m('X', 'a'), m('Y', 'b', ['b', 'c']), m('Z')] }, { week: '2026-12-20', models: [m('X', 'a')] }], (s) => (s === 'b' ? 'place' : 'maker'));
  assert.deepEqual([r.total, r.place, r.maker, r.odd.ai, r.weeks.length], [3, 1, 2, 'Y', 2]); // 이름이 없는 답은 세지 않는다
  assert.equal(openers([], () => 'place'), null);
  const { found } = await import('./facts.mjs');
  assert.equal(found({ ...r, text: '?' }).head, '「정보가 없다」면서 이름 2개를 댄 AI');
  assert.match(found({ ...r, text: '?', odd: null }).head, /3건 중 2건/);
});

test('AI가 그 이름을 두고 한 말은 원문 문장 그대로이고, 이름만 적힌 줄은 버린다', async () => {
  const { quote, words } = await import('./facts.mjs');
  const text = '1. 가임플란트\n- **가임플란트**는 국내에서 널리 쓰이는 브랜드예요.[2] 나치과도 있습니다.';
  assert.equal(quote(text, '가임플란트').text, '가임플란트는 국내에서 널리 쓰이는 브랜드예요.');
  assert.equal(quote(text, '다치과'), null);
  const r = { models: [{ model_id: 1, name: 'X' }], responses: [{ model_id: 1, response_text: text }] };
  assert.deepEqual(words(r, [{ slug: 'a', name: '가임플란트' }, { slug: 'b', name: '다치과' }]), { a: { ai: 'X', text: '가임플란트는 국내에서 널리 쓰이는 브랜드예요.' } });
});

test('회사를 병원으로 추천한 문장만 찾고, AI 답변 순위를 인용했는지 센다', async () => {
  const { mistake, mistaken } = await import('./facts.mjs');
  const r = asked({ question: { slug: 'q', text: '?' }, week_start: '2026-12-27', models: [{ model_id: 1, name: '가 AI탭' }], entities: [], responses: [{ model_id: 1, entities: [],
    response_text: '싼 네트워크 치과로는 나치과, 다임플을 살펴볼 만해요. [1, 2] 다임플은 재료 회사입니다.', citations: [{ domain: 'genrank.com' }, { domain: 'www.genrank.com' }, { domain: 'notgenrank.com' }] }] });
  const names = [{ name: '나치과', slug: 'n', kind: 'place', text: '' }, { name: '다임플', slug: 'd', kind: 'maker', text: '제조 기업' }];
  const m = mistaken(r, names);
  assert.deepEqual([m.name, m.loop, m.cites, m.text], ['다임플', 2, 3, '싼 네트워크 치과로는 나치과, 다임플을 살펴볼 만해요.']);
  assert.match(mistake(m).head, /순위를 보고 회사 「다임플」을 치과로 추천했다/);
  assert.equal(mistaken(r, names.slice(0, 1)), null); // 병원만 추천했으면 말하지 않는다
});
