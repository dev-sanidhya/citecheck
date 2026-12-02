const T=require('../mktest.js')(__dirname);
const {ctx}=T;
const page=(over)=>'<html><head>'+(over.head||'')+'</head><body>'+(over.body||'')+'</body></html>';
const good='<html><head><title>How Long Do Merino Running Socks Last? A Buyer Guide</title><meta name="description" content="Merino running socks usually last 400 to 800 miles. See wear data, care steps and how to choose the right cushion level for your run."><link rel="canonical" href="https://shop.example.com/merino"><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"Product","name":"Socks","dateModified":"2026-11-30","author":{"@type":"Person","name":"Ana"}},{"@type":"FAQPage"},{"@type":"BreadcrumbList"}]}</script></head><body><h1>How long do merino running socks last?</h1><p>Merino running socks usually last 400 to 800 miles of running, or about a year of regular use, before the heel thins out and cushioning fades.</p><h2>How many miles is that in months?</h2><p>About 8 to 12 months at 15 miles a week.</p><h2>Do merino socks stop odour?</h2><p>Yes.</p><h2>How should I wash them?</h2><p>Cold, 30 degrees, flat dry.</p><table><tr><td>Weight</td><td>62 g</td></tr></table><ul><li>400 miles</li></ul><ul><li>800 miles</li></ul><time datetime="2026-11-30">30 Nov 2026</time><a href="https://example.org/study">study</a><a href="https://example.net/guide">guide</a><img src="a.jpg" alt="Merino sock"></body></html>';
// strip and words
T.eq('strip removes tags and scripts', ctx.strip('<p>Hi <b>there</b></p><script>x()</script>'), 'Hi there');
T.eq('word count', ctx.wc('<p>one two  three</p>'), 3);
T.eq('tags extracts all', ctx.tags('<h2>A</h2><h2>B?</h2>', 'h2'), ['A', 'B?']);
T.eq('host strips www', ctx.host('https://www.Example.com/x'), 'example.com');
T.eq('meta both attribute orders', ctx.metaContent('<meta content="hello" name="description">', 'description'), 'hello');
// json-ld
T.eq('graph types', ctx.jsonLd('<script type="application/ld+json">{"@graph":[{"@type":"Product"},{"@type":["Organization","LocalBusiness"]}]}</script>').types, ['Product', 'Organization', 'LocalBusiness']);
T.eq('invalid json-ld flagged', ctx.jsonLd('<script type="application/ld+json">{bad</script>').types, ['INVALID']);
// a strong page
let a = ctx.audit(good);
T.truthy('good page scores 90+', a.score >= 90);
T.eq('good page no invalid schema', a.types.indexOf('INVALID'), -1);
// an empty page
a = ctx.audit('<html><body><p>hi</p></body></html>');
T.truthy('empty page scores under 25', a.score < 25);
// individual checks
const sc = (h, id) => ctx.audit(h).checks.find(c => c.id === id).got;
T.eq('title in range', sc(page({ head: '<title>A good title that is long enough to count</title>' }), 'title'), 10);
T.eq('short title partial', sc(page({ head: '<title>Hi</title>' }), 'title'), 5);
T.eq('no title zero', sc(page({}), 'title'), 0);
T.eq('two h1 partial', sc(page({ body: '<h1>A</h1><h1>B</h1>' }), 'h1'), 3);
T.eq('one h1 full', sc(page({ body: '<h1>A</h1>' }), 'h1'), 8);
T.eq('answer-first full', sc(page({ body: '<h1>A</h1><p>This is a direct answer that has more than twelve words in it so it can be quoted on its own.</p>' }), 'answer'), 12);
T.eq('long opening partial', sc(page({ body: '<h1>A</h1><p>' + 'word '.repeat(90) + '</p>' }), 'answer'), 6);
T.eq('three question headings', sc(page({ body: '<h2>Why?</h2><h2>How?</h2><h3>When?</h3>' }), 'questions'), 10);
T.eq('one question heading', sc(page({ body: '<h2>Why?</h2>' }), 'questions'), 5);
T.eq('faq schema', sc(page({ head: '<script type="application/ld+json">{"@type":"FAQPage"}</script>' }), 'faq'), 10);
T.truthy('faq advice when questions exist', ctx.audit(page({ body: '<h2>Why?</h2>' })).checks.find(c => c.id === 'faq').fix.indexOf('Mark them up') > -1);
T.eq('two core schemas', sc(page({ head: '<script type="application/ld+json">[{"@type":"Product"},{"@type":"Organization"}]</script>' }), 'schema'), 10);
T.eq('one core schema', sc(page({ head: '<script type="application/ld+json">{"@type":"Article"}</script>' }), 'schema'), 6);
T.truthy('invalid schema advice', ctx.audit(page({ head: '<script type="application/ld+json">{x</script>' })).checks.find(c => c.id === 'schema').fix.indexOf('does not parse') > -1);
T.eq('facts: table and numbers', sc(page({ body: '<table></table><p>1 2 3 4 5 6 7</p>' }), 'facts'), 12);
T.eq('fresh: date only', sc(page({ body: '<time>now</time>' }), 'fresh'), 4);
T.eq('fresh: date and author', sc(page({ body: '<time>now</time><span class="author">Ana</span>' }), 'fresh'), 8);
T.eq('sources use canonical host', sc(page({ head: '<link rel="canonical" href="https://a.com/x">', body: '<a href="https://a.com/y">in</a><a href="https://b.com">out1</a><a href="https://c.com">out2</a>' }), 'sources'), 6);
T.eq('own links are not outside sources', sc(page({ head: '<link rel="canonical" href="https://a.com/x">', body: '<a href="https://a.com/y">in</a>' }), 'sources'), 0);
T.eq('alt: none missing', sc(page({ body: '<img src="a" alt="x">' }), 'alt'), 6);
T.eq('alt: all missing', sc(page({ body: '<img src="a"><img src="b">' }), 'alt'), 0);
T.eq('alt: no images is fine', sc(page({}), 'alt'), 6);
// the sample page
const s = ctx.audit(ctx.SAMPLE_INPUTS[0]);
T.truthy('sample scores between 25 and 75', s.score > 25 && s.score < 75);
T.truthy('sample flags the fluffy opening', s.checks.find(c => c.id === 'answer').got < 12);
T.truthy('sample has two question headings', s.checks.find(c => c.id === 'questions').got === 5);
// the result shape
const r = ctx.run(ctx.SAMPLE_INPUTS);
T.eq('run has stats and items', [r.stats.length, r.items.length], [3, 11]);
T.truthy('worst problems first', r.items[0].sev !== 'ok');
T.eq('max points add to 100', ctx.audit(good).checks.reduce((x, c) => x + c.max, 0), 100);
T.done();
