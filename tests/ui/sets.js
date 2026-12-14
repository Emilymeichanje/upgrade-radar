// New sets panel: one Update button → sets from Scryfall, new cards per deck, mechanics, engine check, report, "+N since" tracking
const {chromium}=require('playwright');
const CI={'Radagast of Rhosgobel':['G'],'Isshin, Two Heavens as One':['R','W','B']};
const card=(name,x={})=>({object:'card',name,mana_cost:'{1}',type_line:CI[name]?'Legendary Creature — Human':'Creature — Bear',oracle_text:'',set:'abc',set_name:'Test',collector_number:'1',released_at:'2020-01-01',color_identity:CI[name]||[],image_uris:{small:'https://img.test/a.jpg',normal:'https://img.test/n.jpg',art_crop:'https://img.test/c.jpg'},prices:{usd:'1.00'},border_color:'black',frame_effects:[],promo:false,full_art:false,cmc:1,keywords:[],power:'2',toughness:'2',...x});
const day=n=>new Date(Date.now()+n*864e5).toISOString().slice(0,10);
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:800}});const errs=[];let round=1;const asked=[];
 const NEW=()=>[card('Green Flyer',{oracle_text:'Flying',keywords:['Flying'],color_identity:['G'],set:'nxt',released_at:day(30)}),
   card('Zorb Adept',{oracle_text:'Zorbify 3 (To zorbify, do something nobody has seen before.)',keywords:['Zorbify'],color_identity:['G'],set:'nxt',released_at:day(30)}),
   card('Mardu Thing',{oracle_text:'Haste',keywords:['Haste'],color_identity:['R','W'],set:'nxt',released_at:day(30)}),
   ...(round>1?[card('Late Reveal',{oracle_text:'Trample',keywords:['Trample'],color_identity:['G'],set:'nxt',released_at:day(30)})]:[])];
 await ctx.route(/api\.scryfall\.com/,async r=>{const u=decodeURIComponent(r.request().url());
  if(/\/sets(\?|$)/.test(u))return r.fulfill({json:{object:'list',data:[{code:'nxt',name:'Next Big Set',released_at:day(30),set_type:'expansion',card_count:280,digital:false},{code:'old',name:'Ancient Set',released_at:'2019-01-01',set_type:'expansion',card_count:200,digital:false},{code:'dig',name:'Digital Thing',released_at:day(10),set_type:'expansion',card_count:50,digital:true},{code:'rec',name:'Recent Set',released_at:day(-20),set_type:'expansion',card_count:250,digital:false},{code:'tok',name:'Tokens',released_at:day(-5),set_type:'token',card_count:20,digital:false}]}});
  if(u.includes('/cards/collection')){const ids=JSON.parse(r.request().postData()).identifiers;return r.fulfill({json:{data:ids.map(i=>card(i.name||'Sol Ring'))}})}
  if(u.includes('/cards/search')){asked.push(u);if(/e:nxt/.test(u))return r.fulfill({json:{data:NEW()}});if(/e:rec/.test(u))return r.fulfill({json:{data:[card('Old Reliable',{oracle_text:'Vigilance',keywords:['Vigilance'],color_identity:['W'],set:'rec',released_at:day(-20)})]}});return r.fulfill({json:{data:NEW()}})}
  if(u.includes('/cards/named')){const n=u.split('exact=')[1].replace(/\+/g,' ');return r.fulfill({json:card(n)})}
  return r.fulfill({status:404,json:{}})});
 await ctx.route(/open\.er-api\.com/,r=>r.fulfill({json:{rates:{SGD:1.25}}}));await ctx.route(/edhrec|fonts\.g|img\.test/,r=>r.fulfill({status:404,body:''}));
 const L=(cm,extra)=>[cm,...extra,...Array(60).fill('Forest')];
 const decks={'radagast-the-brown':{bracket:'2',list:L('Radagast of Rhosgobel',['Sol Ring']),updatedAt:'2026-10-01T00:00:00Z'},'isshin-two-heavens-as-one':{bracket:'3',list:L('Isshin, Two Heavens as One',['Sol Ring']),updatedAt:'2026-10-20T00:00:00Z'}};
 await ctx.addInitScript(d=>{if(!sessionStorage.getItem('seeded')){localStorage.clear();localStorage.setItem('decks',JSON.stringify(d));sessionStorage.setItem('seeded','1')}},decks);
 const pg=await ctx.newPage();pg.on('pageerror',e=>errs.push(e.message));pg.on('dialog',d=>d.dismiss());
 await pg.goto('http://localhost:8765/');await pg.waitForSelector('.deck[data-slug="radagast-the-brown"]',{timeout:20000});await pg.waitForTimeout(1500);
 const ok=(n,c,x='')=>console.log((c?'PASS ':'FAIL ')+n+(x?' — '+x:''));
 await pg.click('#filtbtn').catch(()=>{});await pg.click('#setsbtn');await pg.click('#setsgo');
 await pg.waitForFunction(()=>/^Updated/.test(document.querySelector('#setsmsg').textContent)||/failed/.test(document.querySelector('#setsmsg').textContent),null,{timeout:60000});
 const msg=await pg.textContent('#setsmsg');const txt=await pg.textContent('#setsres');
 ok('update finishes',/^Updated/.test(msg),msg);
 const rows=await pg.$$eval('.setrow',e=>e.map(x=>x.dataset.set));ok('only paper sets from the last four months or upcoming, upcoming first',JSON.stringify(rows)==='["nxt","rec"]',JSON.stringify(rows));
 const nx=await pg.textContent('.setrow[data-set=nxt]');
 ok('upcoming set shows its date and cards revealed so far',/in 30 days|in 29 days/.test(nx)&&/3 new cards revealed so far/.test(nx),nx.slice(0,200));
 ok('unknown mechanic is called out as new and its card as not playable',/new mechanic: Zorbify/.test(nx)&&/1 not playable as written/.test(nx)&&/Zorbify ×1 — not in the engine/.test(nx),nx.slice(0,400));
 ok('a known keyword is not flagged',/Flying ×1(?! —)/.test(nx),nx.slice(200,500));
 const fit=await pg.$$eval('.setrow[data-set=nxt] .setfit',e=>e.map(x=>x.textContent.trim()));ok('cards are counted per deck by colour identity (green deck 2, Mardu deck 1)',fit.includes('Radagast of Rhosgobel 2')&&fit.includes('Isshin, Two Heavens as One 1')&&fit[0]==='Radagast of Rhosgobel 2',JSON.stringify(fit));
 const [dl]=await Promise.all([pg.waitForEvent('download'),pg.click('#setsdl')]);const rep=JSON.parse(require('fs').readFileSync(await dl.path(),'utf8'));ok('report for Claude lists the set, the mechanic and the unread card text',rep.sets[0].code==='nxt'&&rep.sets[0].mechanics.some(m=>m.k==='Zorbify'&&!m.inEngine)&&rep.cards.some(c=>c[1]==='Zorb Adept'&&/Zorbify 3/.test(c[4])&&c[9].some(l=>/^MISSING/.test(l))),JSON.stringify(rep).slice(0,300));
 ok('summary line',/2 sets \(upcoming first\), 4 new cards, 1 the Playtest engine cannot play/.test(txt),txt.slice(0,160));
 const over=await pg.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth);ok('fits a phone screen (no sideways scroll)',over<=1,String(over));
 if(process.env.SHOT){await pg.click('.setrow[data-set=nxt] > summary');await pg.screenshot({path:process.env.SHOT,fullPage:false});await pg.click('.setrow[data-set=nxt] > summary')}
 round=2;await pg.click('#setsgo');await pg.waitForFunction(()=>/4 new cards revealed/.test(document.querySelector('.setrow[data-set=nxt]')?.textContent||''),null,{timeout:60000});
 const nx2=await pg.textContent('.setrow[data-set=nxt]');ok('a second update shows what was revealed since the last one',/\+1 since \d{4}-\d\d-\d\d/.test(nx2),nx2.slice(0,220));
 await pg.click('.setrow[data-set=nxt] > summary');await pg.click('.setrow[data-set=nxt] .setfit');await pg.waitForFunction(()=>/Printed on or after/.test(document.body.textContent),null,{timeout:20000});await pg.waitForFunction(()=>document.body.textContent.includes('Green Flyer'),null,{timeout:8000}).catch(()=>{});
 const st=await pg.evaluate(()=>({cur:/Radagast/.test(document.querySelector('.hero,h2')?.textContent||document.body.textContent.slice(0,4000))?'radagast-the-brown':'?',tab:/Printed on or after/.test(document.body.textContent)?'new':'?',hidden:document.querySelector('#setspanel').hidden,body:document.body.textContent.includes('Green Flyer'),since:document.querySelector('#since').value}));
 ok('tapping a deck opens its New cards tab with the set\'s cards',st.cur==='radagast-the-brown'&&st.tab==='new'&&st.hidden&&st.body,JSON.stringify(st));
 console.log('errors',JSON.stringify(errs));await b.close()})();
