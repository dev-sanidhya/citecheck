function strip(s) { return String(s || '').replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(); }
function wc(s) { var t = strip(s); return t ? t.split(' ').length : 0; }
function tags(html, tag) { var out = [], re = new RegExp('<' + tag + '\\b[^>]*>([\\s\\S]*?)</' + tag + '>', 'gi'), m; while ((m = re.exec(html)) !== null) out.push(strip(m[1])); return out; }
function walk(o, types) {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o)) { o.forEach(function (x) { walk(x, types); }); return; }
  if (o['@type']) [].concat(o['@type']).forEach(function (t) { types.push(t); });
  if (o['@graph']) walk(o['@graph'], types);
}
function jsonLd(html) {
  var types = [], raw = [], re = /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi, m;
  while ((m = re.exec(html)) !== null) { raw.push(m[1]); try { walk(JSON.parse(m[1]), types); } catch (e) { types.push('INVALID'); } }
  return { types: types, raw: raw.join(' ') };
}
function metaContent(html, name) {
  var m = new RegExp('<meta[^>]+name=["\']' + name + '["\'][^>]*content=["\']([^"\']*)["\']', 'i').exec(html) || new RegExp('<meta[^>]+content=["\']([^"\']*)["\'][^>]+name=["\']' + name + '["\']', 'i').exec(html);
  return m ? m[1].trim() : '';
}
function host(u) { var m = /^https?:\/\/([^\/?#]+)/i.exec(u || ''); return m ? m[1].toLowerCase().replace(/^www\./, '') : ''; }

function audit(html) {
  var checks = [], ld = jsonLd(html);
  var add = function (id, max, got, title, fix) { checks.push({ id: id, max: max, got: got, title: title, fix: fix }); };
  var title = tags(html, 'title')[0] || '';
  add('title', 10, title.length >= 30 && title.length <= 65 ? 10 : title ? 5 : 0, 'Title tag', title ? 'Title is ' + title.length + ' characters. Aim for 30 to 65 and lead with the topic.' : 'Add a title tag of 30 to 65 characters.');
  var desc = metaContent(html, 'description');
  add('meta', 8, desc.length >= 70 && desc.length <= 160 ? 8 : desc ? 4 : 0, 'Meta description', desc ? 'Description is ' + desc.length + ' characters. Aim for 70 to 160.' : 'Add a meta description of 70 to 160 characters that answers the main question.');
  var h1 = tags(html, 'h1');
  add('h1', 8, h1.length === 1 ? 8 : h1.length ? 3 : 0, 'One clear H1', h1.length === 1 ? '' : h1.length ? 'There are ' + h1.length + ' H1 tags. Use exactly one.' : 'Add one H1 that states the topic.');
  var afterH1 = html.split(/<\/h1>/i)[1] || html;
  var firstP = tags(afterH1, 'p').filter(function (p) { return wc(p) >= 5; })[0] || '';
  var fw = wc(firstP);
  add('answer', 12, fw >= 12 && fw <= 60 ? 12 : fw ? 6 : 0, 'Answer-first opening', fw ? 'The first paragraph is ' + fw + ' words. Open with a direct 12 to 60 word answer that can be quoted on its own.' : 'Add an opening paragraph that answers the page question directly.');
  var heads = tags(html, 'h2').concat(tags(html, 'h3')), qs = heads.filter(function (h) { return /\?\s*$/.test(h); }).length;
  add('questions', 10, qs >= 3 ? 10 : qs ? 5 : 0, 'Question headings', qs >= 3 ? '' : 'Only ' + qs + ' question heading(s). Add at least 3 headings phrased as real buyer questions.');
  var hasFaq = ld.types.indexOf('FAQPage') > -1;
  add('faq', 10, hasFaq ? 10 : 0, 'FAQ schema', qs >= 1 && !hasFaq ? 'You have question headings but no FAQPage schema. Mark them up.' : 'Add FAQPage structured data for the questions you answer.');
  var core = ['Product', 'Article', 'BlogPosting', 'Organization', 'LocalBusiness', 'Service', 'BreadcrumbList'].filter(function (t) { return ld.types.indexOf(t) > -1; });
  add('schema', 10, core.length >= 2 ? 10 : core.length ? 6 : 0, 'Core structured data', ld.types.indexOf('INVALID') > -1 ? 'A JSON-LD block does not parse. Fix it first.' : core.length >= 2 ? '' : 'Found ' + (core.length ? core.join(', ') : 'none') + '. Add Product or Article plus Organization or BreadcrumbList.');
  var body = strip(html), nums = (body.match(/\b\d[\d,.]*\b/g) || []).length;
  var hasTable = /<table\b/i.test(html), lists = (html.match(/<(ul|ol)\b/gi) || []).length;
  add('facts', 12, (hasTable || lists >= 2 ? 6 : 0) + (nums >= 6 ? 6 : nums >= 3 ? 3 : 0), 'Structured, checkable facts', 'Use a comparison table or lists, and include specific numbers (prices, sizes, dates, counts). Found ' + nums + ' numbers, ' + (hasTable ? 'a table' : 'no table') + ', ' + lists + ' list(s).');
  var dated = /dateModified|datePublished/.test(ld.raw) || /<time\b/i.test(html), author = /"author"|rel=["']author["']|class=["'][^"']*author/i.test(html);
  add('fresh', 8, (dated ? 4 : 0) + (author ? 4 : 0), 'Freshness and authorship', (dated ? '' : 'No publish or update date. ') + (author ? '' : 'No named author or reviewer.'));
  var canon = (/<link[^>]+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i.exec(html) || [])[1] || '', own = host(canon);
  var hrefs = []; var re = /<a\b[^>]*href=["'](https?:\/\/[^"']+)["']/gi, m; while ((m = re.exec(html)) !== null) hrefs.push(m[1]);
  var ext = hrefs.filter(function (h) { return own ? host(h) !== own : true; }).length;
  add('sources', 6, ext >= 2 ? 6 : ext ? 3 : 0, 'Visible outside sources', ext >= 2 ? '' : 'Link to ' + (2 - ext) + ' more trusted source(s) that back your claims.');
  var imgs = html.match(/<img\b[^>]*>/gi) || [], noAlt = imgs.filter(function (i) { return !/\balt=["'][^"']+["']/i.test(i); }).length;
  add('alt', 6, !imgs.length || noAlt === 0 ? 6 : noAlt <= imgs.length / 2 ? 3 : 0, 'Image alt text', noAlt ? noAlt + ' of ' + imgs.length + ' images have no alt text.' : '');
  var score = checks.reduce(function (a, c) { return a + c.got; }, 0);
  return { score: score, checks: checks, types: ld.types };
}

function run(inputs) {
  var a = audit(inputs[0]);
  var label = a.score >= 80 ? 'Easy to cite' : a.score >= 55 ? 'Needs work' : 'Hard to cite';
  var items = a.checks.slice().sort(function (x, y) { return (y.max - y.got) - (x.max - x.got); }).map(function (c) {
    var lost = c.max - c.got;
    return { sev: lost === 0 ? 'ok' : lost >= c.max / 2 ? 'high' : 'medium', title: c.title + ' (' + c.got + '/' + c.max + ')', text: lost === 0 ? 'Good.' : c.fix };
  });
  return { stats: [['citability score', a.score + '/100'], ['verdict', label], ['schema found', a.types.length ? a.types.join(', ') : 'none']], items: items };
}

var SAMPLE_INPUTS = ['<html><head><title>Merino Wool Running Socks | Thermo</title><meta name="description" content="Merino socks."><link rel="canonical" href="https://shop.example.com/merino-socks"><script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"Merino Wool Running Socks","offers":{"@type":"Offer","price":"18.00"}}<\/script></head><body><h1>Merino Wool Running Socks</h1><p>Our socks are made with love and passion for the outdoors and for people who care about the planet, about comfort, about craft, about their feet and about everything that happens on the trails, the roads and the long weekends away that make a life worth living and that need the right pair of socks to begin with, whether you run, hike, travel or simply love warm feet.</p><h2>Features</h2><ul><li>Merino blend</li><li>Cushioned heel</li></ul><h2>Do merino socks stop odour?</h2><p>Yes. Merino fibre resists odour-causing bacteria, so a pair can be worn for several runs between washes.</p><h2>How do I wash them?</h2><p>Machine wash cold at 30 degrees and dry flat.</p><img src="a.jpg"><img src="b.jpg" alt="Grey merino sock"><a href="https://shop.example.com/size-guide">Size guide</a></body></html>'];
