// Check the committed HTML as served, without a JS framework or a network connection.
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';

process.chdir(fileURLToPath(new URL('..',import.meta.url)));
execFileSync(process.execPath,['tools/site.mjs','--check'],{stdio:'inherit'});
const read = f => readFileSync(f,'utf8');
const urls = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m=>m[1]);
const origin = new URL(urls[0]).origin;
assert.equal(urls.length,7);
assert.equal(new Set(urls).size,urls.length);
assert.ok(read('robots.txt').includes('Sitemap: '+origin+'/sitemap.xml'));
assert.ok(!/Disallow:\s*\/\s*$/m.test(read('robots.txt')));
const html = new Map(urls.map(url=>[url,read(new URL(url).pathname.slice(1)+'index.html')]));
const alternate = /<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g;
const tags = markup => Object.fromEntries([...markup.matchAll(alternate)].map(([,lang,href])=>[lang,href]));
for(const [url,page] of html) {
  assert.equal(new URL(url).origin,origin);
  assert.ok(url.endsWith('/')&&!url.includes('?'),url);
  assert.equal(page.match(/<h1[ >]/g)?.length,1,url);
  assert.equal(page.match(/rel="canonical"/g)?.length,1,url);
  assert.ok(page.includes('rel="canonical" href="'+url+'"'),url);
  assert.ok(page.includes('property="og:url" content="'+url+'"'),url);
  assert.ok(!page.includes('noindex'),url);
  assert.ok(!/(?: (?:href|src)="|\bhref=)\//.test(page),url+' has a link that only works at the root of a domain');
  const langs=tags(page);
  assert.deepEqual(Object.keys(langs).sort(),['en','x-default','zh-Hans']);
  assert.ok(Object.values(langs).includes(url),url);
  for(const other of Object.values(langs)) {
    assert.ok(html.has(other),other);
    assert.deepEqual(tags(html.get(other)),langs,other);
  }
  const graph=JSON.parse(page.match(/<script type="application\/ld\+json">(.+?)<\/script>/)[1])['@graph'];
  const entry=graph.find(obj=>obj['@type']==='WebPage');
  assert.equal(entry.url,url);
  assert.ok(graph.some(obj=>obj['@type']==='VideoGame'&&obj.isAccessibleForFree));
  const ids=[...page.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length,url);
  for(const [,ref] of page.matchAll(/(?:\s(?:src|href)|(?:property="og:image"|name="twitter:image") content)="([^"]+)"/g)) {
    const asset=new URL(ref,new URL(page.match(/<base href="([^"]+)">/)?.[1]??'',url));
    if(asset.origin!==origin)continue;
    if(asset.hash)assert.ok(ids.includes(asset.hash.slice(1)),ref);
    const target=asset.pathname.slice(1);
    assert.ok(existsSync(target+(asset.pathname.endsWith('/')?'index.html':'')),url+' links to '+ref);
  }
  if(url.includes('-games')) {
    assert.ok(!/figures\.bin|src\/(?:main|entry)\.js|three\.module/.test(page),url);
    const list=entry.mainEntity;
    assert.equal(list['@type'],'ItemList');
    assert.equal(list.itemListElement.length,3);
    for(const item of list.itemListElement) {
      assert.ok(page.includes('<h3>'+item.name+'</h3>'),item.name);
      assert.ok(ids.includes(new URL(item.url).hash.slice(1)),item.url);
      assert.ok(page.includes('<p>'+item.description+'</p>'),item.name);
    }
    assert.ok(page.includes('class="cta" href="'+(url===langs.en?'../en/':'../../zh/')+'"'),url);
    if(url===langs.en) {
      const keyword=new URL(url).pathname.slice(1,-1).replaceAll('-',' ');
      for(const tag of ['title','h1']) {
        const heading=page.split('<'+tag+'>')[1].split('</'+tag+'>')[0].replace(/<[^>]+>/g,'');
        assert.ok(heading.toLowerCase().includes(keyword),keyword);
      }
    }
  }
}
console.log('Verified 7 static pages, language pairs, metadata, game instructions and local links.');
