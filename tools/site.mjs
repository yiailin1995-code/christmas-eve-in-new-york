// Generate self-contained, crawlable localizations. No build system is needed on Vercel.
// Edit index.html outside the metadata markers, and edit the guide copy in guides.mjs.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
process.chdir(fileURLToPath(new URL('..', import.meta.url)));
const origin='https://new-york-christmas-eve.vercel.app';
const check=process.argv.includes('--check');
const esc = t => t.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const json = o => JSON.stringify(o).replaceAll('<','\\u003c');
const write=(file,s)=>{
  s=s.trimEnd()+'\n';
  // Root links become relative, so the site also works in a subfolder. A page with <base> resolves them from there.
  if(file.endsWith('.html')) {
    const up='../'.repeat(file.split('/').length-1);
    s=s.replace('<base href="/">','<base href="'+up+'">');
    const from=s.includes('<base ')?'':up;
    s=s.replace(/ (href|src)="\/(?!\/)([^"]*)"/g,(_,k,to)=>' '+k+'="'+(from+to||'./')+'"').replace(/(data-en-attr="(?:[^"]*\|)?href=)\//g,(_,k)=>k+from);
  }
  if(check) {
    if(readFileSync(file,'utf8')!==s) throw new Error(file+' is stale. Run node tools/site.mjs');
  } else {mkdirSync(dirname(file),{recursive:true});writeFileSync(file,s)}
};
const pages = [];
const brand = { en:'Christmas Eve in New York', zh:'纽约圣诞夜' };
const langs = { en:'en', zh:'zh-Hans' };
const gameRoutes = {en:'/en/',zh:'/zh/',default:'/'};
const gameTitle={en:'Christmas Eve in New York | Free 3D Multiplayer Photo Game',zh:'纽约圣诞夜｜在线逛洛克菲勒圣诞树，和朋友拍 3D 合影'};
const gameDescription={
  en:'Dress up, invite friends and walk through a snowy 3D Rockefeller Center. Pose at nine photo spots and save a Christmas postcard together in your browser.',
  zh:'在手机或电脑上体验纽约圣诞夜。换上冬装，邀请异地的朋友一起逛洛克菲勒中心，在九个机位摆姿势、拍合影，把昵称印上圣诞明信片。'
};
function siteGraph(){return {'@type':'WebSite','@id':origin+'/#site',url:origin+'/',name:brand.en,alternateName:brand.zh,inLanguage:Object.values(langs)}}
function gameGraph(lang){
  const url=origin+gameRoutes[lang];
  return {'@type':'VideoGame','@id':url+'#game',name:brand[lang],url,description:gameDescription[lang],inLanguage:langs[lang],
    image:origin+'/assets/preview'+(lang==='en'?'-en':'')+'.jpg',isAccessibleForFree:true,
    playMode:['https://schema.org/SinglePlayer','https://schema.org/MultiPlayer'],gamePlatform:'Web browser',
    applicationCategory:'GameApplication',operatingSystem:'Web',browserRequirements:'JavaScript, WebGL 2',
    offers:{'@type':'Offer',price:0,priceCurrency:'USD',url}};
}
function head(lang,route,alts,title,description,image,alt,graph,auto=false){
  const en=lang==='en',url=origin+route,og=en?'en_US':'zh_CN';
  pages.push(url);
  const meta=(key,value)=>'<meta '+(key.startsWith('og:')?'property':'name')+'="'+key+'" content="'+esc(value)+'">';
  const values={'description':description,'robots':'max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    'og:type':'website','og:site_name':brand[lang],'og:title':title,'og:description':description,'og:url':url,
    'og:locale':og,'og:locale:alternate':en?'zh_CN':'en_US','og:image':origin+image,'og:image:width':'1200','og:image:height':'630','og:image:alt':alt,
    'twitter:card':'summary_large_image','twitter:title':auto?gameTitle.en:title,'twitter:description':auto?gameDescription.en:description,
    'twitter:image':origin+(auto?'/assets/preview-en.jpg':image),'twitter:image:alt':auto?'The Rockefeller Center Christmas tree at night':alt};
  return [
    '<title'+(auto?' data-en="'+esc(gameTitle.en)+'"':'')+'>'+esc(title)+'</title>',
    '<link rel="canonical" href="'+url+'">',
    ...Object.entries(alts).map(([lang,path])=>'<link rel="alternate" hreflang="'+(langs[lang]||'x-default')+'" href="'+origin+path+'">'),
    ...Object.entries(values).map(([k,v])=>meta(k,v)),
    '<script type="application/ld+json">'+json({'@context':'https://schema.org','@graph':[siteGraph(),...graph]})+'</script>'
  ].join('\n')
}
// data-en is defined on text-only nodes in this game's template. Pre-render them and
// the translated attributes so opening /en/ never requires JS to discover the language.
function staticUI(html,en) {
  const translated=html.replace(/<([a-z][\w-]*)\b([^<>]*?) data-en="([^"]*)"([^<>]*)>([^<]*)<\/\1>/g,
    (_,tag,before,value,after,current)=>'<'+tag+before+after+'>'+(en?value:current)+'</'+tag+'>');
  if(translated.includes(' data-en="'))throw Error('Expected a text-only localization target');
  return translated.replace(/<([\w-]+)([^<>]*?) data-en-attr="([^"]*)"([^<>]*)>/g,(_,tag,a,attrs,b)=>{
    let out='<'+tag+a+b+'>';
    if(en)for(const pair of attrs.split('|')){
      const k=pair.slice(0,pair.indexOf('=')),v=pair.slice(k.length+1);
      const pattern=new RegExp(' '+k+'="[^"]*"');
      if(!pattern.test(out))throw Error('Missing '+k+' on '+out);
      out=out.replace(pattern,()=> ' '+k+'="'+v+'"');
    }
    return out
  });
}
const home=readFileSync('index.html','utf8');
for(const [edition,path] of Object.entries(gameRoutes)){
  const auto=edition==='default', lang=auto?'zh':edition,en=lang==='en', img='/assets/preview'+(en?'-en':'')+'.jpg';
  const meta=head(lang,path,gameRoutes,gameTitle[lang],gameDescription[lang],img,en?'The Rockefeller Center Christmas tree at night':'纽约洛克菲勒中心圣诞树夜景',[
    {'@type':'WebPage','@id':origin+path+'#page',url:origin+path,name:gameTitle[lang],description:gameDescription[lang],inLanguage:auto?Object.values(langs):langs[lang],isPartOf:{'@id':origin+'/#site'},mainEntity:{'@id':origin+gameRoutes[lang]+'#game'}},gameGraph(lang)
  ],auto);
  let markup=home.replace(/<!-- meta:start -->[\s\S]*?<!-- meta:end -->/,'<!-- meta:start -->\n'+meta+'\n<!-- meta:end -->');
  if(!auto){
    markup=staticUI(markup,en).replace('<html lang="zh-CN">','<html lang="'+(en?'en':'zh-CN')+'" data-edition="'+lang+'">')
      .replace('<head>','<head>\n<base href="/">')
      .replace('<!DOCTYPE html>','<!DOCTYPE html>\n<!-- Generated by tools/site.mjs from index.html. -->');
    if(en)markup=markup.replace('title="摄影与授权"','title="Photo credits"');
  }
  write(path.slice(1)+'index.html',markup)
}
if(!process.argv.includes('--game-only')){
  const {guides}=await import('./guides.mjs');
  for(const g of guides){
    const {lang,path,alts,title,description,image,alt,html,items}=g;
    const page=origin+path;
    const graph=[
      {'@type':'WebPage','@id':page+'#page',url:page,name:title,description,inLanguage:langs[lang],isPartOf:{'@id':origin+'/#site'},
        about:{'@id':origin+gameRoutes[lang]+'#game'},primaryImageOfPage:{'@type':'ImageObject',url:origin+image,width:1200,height:630,caption:alt},
        mainEntity:{'@type':'ItemList',numberOfItems:items.length,itemListElement:items.map(([name,desc],i)=>({
          '@type':'ListItem',position:i+1,name,description:desc,url:page+'#game-'+(i+1)
        }))}},gameGraph(lang)
    ];
    write(path.slice(1)+'index.html',html.replace('<!--metadata-->',head(lang,path,alts,title,description,image,alt,graph)));
  }
  write('sitemap.xml','<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'+pages.map(url=>'  <url><loc>'+url+'</loc></url>').join('\n')+'\n</urlset>');
  write('robots.txt','User-agent: *\nAllow: /\n\nSitemap: '+origin+'/sitemap.xml');
}
