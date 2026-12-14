// Commander Brackets, beta update of 14 Dec 2026: five brackets, Bracket 4 = High-Power (≤6 Game Changers, ≤3 fast mana, no mass land denial), Bracket 5 = Unlimited
const {chromium}=require('playwright');
const GC=new Set(['Rhystic Study','Smothering Tithe','Cyclonic Rift','Demonic Tutor','Necropotence','Farewell','Humility','Mana Vault','Chrome Mox','Mox Diamond','Grim Monolith','Consecrated Sphinx']); // what a not-yet-updated Scryfall would say
const TXT={'Armageddon':'Destroy all lands.','Time Warp':'Target player takes an extra turn after this one.','Temporal Manipulation':'Take an extra turn after this one.'};
const card=(name,x={})=>({object:'card',name,mana_cost:'{1}',type_line:/Forest/.test(name)?'Basic Land — Forest':'Artifact',oracle_text:TXT[name]||'',set:'abc',set_name:'Test',collector_number:'1',released_at:'2020-01-01',color_identity:[],image_uris:{small:'https://img.test/a.jpg',normal:'https://img.test/n.jpg',art_crop:'https://img.test/c.jpg'},prices:{usd:'1.00'},border_color:'black',frame_effects:[],promo:false,full_art:false,game_changer:GC.has(name),cmc:1,keywords:[],...x});
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:1300,height:900}});const errs=[];
 await ctx.route(/api\.scryfall\.com/,async r=>{const u=decodeURIComponent(r.request().url());
  if(u.includes('/cards/collection')){const ids=JSON.parse(r.request().postData()).identifiers;return r.fulfill({json:{data:ids.map(i=>card(i.name||'Sol Ring'))}})}
  if(u.includes('/cards/search'))return r.fulfill({json:{data:[]}});
  if(u.includes('/cards/named')){const n=u.split('exact=')[1].replace(/\+/g,' ');return r.fulfill({json:card(n)})}
  return r.fulfill({status:404,json:{}})});
 await ctx.route(/open\.er-api\.com/,r=>r.fulfill({json:{rates:{SGD:1.25}}}));await ctx.route(/edhrec|fonts\.g|img\.test/,r=>r.fulfill({status:404,body:''}));
 await ctx.route(/data\/combos\.json/,r=>r.fulfill({json:{n:0,timestamp:'t',c:[]}}));
 const L=(cm,extra)=>[cm,...extra,'Sol Ring',...Array(60).fill('Forest')];const D=(cm,extra,bracket='2')=>({bracket,list:L(cm,extra),updatedAt:'2026-10-01T00:00:00Z'});
 const decks={'silverquill-the-disputant':D('Silverquill, the Disputant',['Rhystic Study','Smothering Tithe','Mana Vault']),
  'quintorius-history-chaser':D('Quintorius, History Chaser',['Rhystic Study','Smothering Tithe','Cyclonic Rift','Demonic Tutor','Necropotence','Farewell','Humility']),
  'zimone-infinite-analyst':D('Zimone, Infinite Analyst',['Armageddon']),
  'rootha-mastering-the-moment':D('Rootha, Mastering the Moment',['Time Warp','Temporal Manipulation']),
  'dina-essence-brewer':D('Dina, Essence Brewer',['Consecrated Sphinx','Time Warp']),
  'lyse-hext':D('Lyse Hext',['Mana Vault','Chrome Mox','Mox Diamond','Grim Monolith'],'4'),
  'witherbloom-the-balancer':D('Witherbloom, the Balancer',['Griselbrand']),
  'radagast-the-brown':D('Radagast of Rhosgobel',['Rhystic Study'],'4')};
 await ctx.addInitScript(d=>{if(!sessionStorage.getItem('seeded')){localStorage.clear();localStorage.setItem('decks',JSON.stringify(d));localStorage.setItem('filters',JSON.stringify({b:['2','3','4','cEDH'],c:[],m:'any'}));sessionStorage.setItem('seeded','1')}},decks);
 const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>d.dismiss());
 await pg.goto('http://localhost:8765/');await pg.waitForFunction(()=>/SGD \$/.test(document.querySelector('#sumbox summary')?.textContent||''),null,{timeout:20000});await pg.waitForTimeout(2500);
 const ok=(n,c,x='')=>console.log((c?'PASS ':'FAIL ')+n+(x?' — '+x:''));
 const groupOf=slug=>pg.evaluate(s=>{const el=document.querySelector(`.deck[data-slug="${s}"]`);if(!el)return 'NOT SHOWN';let g=el.closest('.grid').previousElementSibling;return g&&g.textContent},slug);
 const G=async(slug,want,why)=>{const g=await groupOf(slug);ok(why,new RegExp('^'+want).test(g||''),g)};
 await G('silverquill-the-disputant','Bracket 4 · High-Power','3 Game Changers, one of them fast mana (Mana Vault) → Bracket 4');
 await G('quintorius-history-chaser','Bracket 5 · Unlimited','7 Game Changers → Bracket 5 (and a filter saved before Bracket 5 existed does not hide it)');
 await G('zimone-infinite-analyst','Bracket 5 · Unlimited','mass land denial → Bracket 5');
 await G('rootha-mastering-the-moment','Bracket 4 · High-Power','two extra-turn cards → Bracket 4');
 await G('dina-essence-brewer','Bracket 2 · Battlecruiser','Consecrated Sphinx is no longer a Game Changer; one extra-turn card is fine → stays Bracket 2');
 await G('lyse-hext','Bracket 5 · Unlimited','4 fast-mana Game Changers in a deck set to 4 → Bracket 5');
 await G('witherbloom-the-balancer','Bracket 3 · Clash','Griselbrand (unbanned, new Game Changer) → Bracket 3 even though Scryfall has not flagged it');
 await G('radagast-the-brown','Bracket 4 · High-Power','a deck set to 4 with nothing forcing it higher stays 4');
 ok('filter has a Bracket 5 chip, switched on',await pg.$eval('.chip[data-b="5"]',e=>e.getAttribute('aria-pressed'))==='true');
 await pg.click('.deck[data-slug="silverquill-the-disputant"]');await pg.waitForSelector('#brwhy');await pg.click('#brwhy');await pg.waitForSelector('.brbox h4');await pg.waitForTimeout(400);
 let box=await pg.textContent('.brbox');
 ok('box: fast-mana row and Bracket 3 advice',/Fast-mana Game Changers \(1\)/.test(box)&&/Mana Vault/.test(box)&&/To fit Bracket 2 \(Battlecruiser\)/.test(box)&&/Cut all 3 Game Changers/.test(box),box.slice(0,400));
 ok('box: Sol Ring is not counted',!/Sol Ring(?! is not)/.test(box.replace(/Sol Ring is not a Game Changer[^·]*/g,'')),'');
 const opts=await pg.$$eval('#brsel option',o=>o.map(x=>x.textContent));ok('bracket picker shows the five new names',opts.join('|')==='Bracket 2 · Battlecruiser|Bracket 3 · Clash|Bracket 4 · High-Power|Bracket 5 · Unlimited|cEDH',opts.join('|'));
 await pg.click('#nav-decks');await pg.waitForSelector('.deck[data-slug="radagast-the-brown"]',{timeout:8000}).catch(async()=>{await pg.goBack();await pg.waitForSelector('.deck[data-slug="radagast-the-brown"]')});await pg.click('.deck[data-slug="radagast-the-brown"]');await pg.waitForSelector('#brhint');
 await pg.evaluate(()=>{const t=[...document.querySelectorAll('[role=tab]')].find(x=>/Your list/.test(x.textContent));t&&t.click()});await pg.waitForSelector('.brbox h4');await pg.waitForTimeout(400);
 box=await pg.textContent('.brbox');ok('a deck set to 4 is told that Bracket 4 changed meaning',/Bracket 4 \(High-Power\) — (fits|set by you)/.test(box)&&/Bracket 4 changed on 14 Dec 2026/.test(box),box.slice(0,300));
 console.log('errors',JSON.stringify(errs));await b.close()})();
