const test = require('node:test');
const assert = require('node:assert/strict');
const { scan, validate, language, exportData } = require('../extension/core.js');

function find(text, mode, query, sensitive = false) {
  return scan([text], { mode, query, sensitive }).hits.map(h => text.slice(h.start, h.end));
}
test('prefix and suffix keep whole identifiers and honor case', () => {
  const text = 'BAA AA-8 aa_3, Aa-8 阿尔法 北港';
  assert.deepEqual(find(text, 'prefix', 'aa'), ['AA-8', 'aa_3', 'Aa-8']);
  assert.deepEqual(find(text, 'suffix', '-8', true), ['AA-8', 'Aa-8']);
  assert.deepEqual(find(text, 'prefix', 'AA', true), ['AA-8']);
  assert.deepEqual(find(text, 'suffix', '港'), ['北港']);
});
test('fixed digits never take a slice of a longer run', () => {
  assert.deepEqual(find('id003b 44 1234 012 １２３', 'digits', '3'), ['003', '012']);
  for (const n of ['0','3.5','33','01','-1']) assert.equal(validate({mode:'digits',query:n}), 'badLength');
});
test('whole-token wildcards consume code points and never execute expressions', () => {
  assert.deepEqual(find('Q-a7 Q-7 Q-𠮷7 XQ-77 Q-777', 'wild', 'Q-?7'), ['Q-a7', 'Q-𠮷7']);
  assert.deepEqual(find('cab caab cb acb C__b', 'wild', 'c*b'), ['cab', 'caab', 'cb', 'C__b']);
  assert.deepEqual(find('c b c.b', 'wild', 'c*b'), []);
  for (const s of ['.*','(a+)+','one two','?'.repeat(65)]) assert.ok(validate({mode:'wild', query:s}));
  assert.equal(validate({mode:'prefix',query:' '}), 'empty');
  assert.throws(() => scan(['text'],{mode:'unknown',query:'text'}));
});
test('output uses document order with 1-based lines and UTF-16 columns', () => {
  const docs = [{name:'=a.txt',text:'🟦 HX-42\r\nHX-81'}, {name:'=a.txt',text:'中 HX-19'}];
  const options = { mode:'wild', query:'hx-??', sensitive:false };
  const { hits, partial } = scan(docs.map(x => x.text), options);
  assert.equal(partial, false);
  assert.deepEqual(hits.map(h => [h.doc,h.start,h.end]), [[0,3,8],[0,10,15],[1,2,7]]);
  const report = exportData(docs, hits, options, partial);
  assert.deepEqual(report.matches.map(m => [m.source,m.file,m.line,m.column,m.text]),
    [[1,'=a.txt',1,4,'HX-42'],[1,'=a.txt',2,1,'HX-81'],[2,'=a.txt',1,3,'HX-19']]);
});
test('limits distinguish exact counts from truncated results', () => {
  const rule = {mode:'wild',query:'x*'};
  assert.equal(scan(['x '.repeat(1000)],rule).partial, false);
  const over = scan(['x '.repeat(1001)],rule);
  assert.equal(over.hits.length, 1000);
  assert.equal(over.partial, true);
  assert.deepEqual(find('x'.repeat(200000),'wild','x*'+'x'.repeat(59)+'y'), []);
});
test('only explicit simplified Chinese overrides English', () => {
  for (const x of [null,undefined,0,'zh','zh-TW','fr','en','toString']) assert.equal(language(x),'en');
  assert.equal(language('zh-CN'),'zh-CN');
});
