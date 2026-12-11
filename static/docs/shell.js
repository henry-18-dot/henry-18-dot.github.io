/* Layout only. Article markup belongs to content/ and is never rewritten here. */
(() => {
  const root = document.documentElement, article = document.querySelector('#quartz-body article');
  const header = document.querySelector('.notebook-head');
  if (!header || (!article && document.body.dataset.slug !== '404') || root.dataset.docs) return;
  const language = {
    'zh-Hans': ['文档','目录','本页内容','筛选页面','界面语言','主题','跟随系统','浅色','深色','缩小字号','重置字号','放大字号','后退','前进','当前显示原文','暂无匹配页面','查阅正文','显示目录'],
    'zh-Hant-HK': ['文件','目錄','本頁內容','篩選頁面','介面語言','主題','跟隨系統','淺色','深色','縮小字體','重設字體','放大字體','返回','前往下一頁','目前顯示原文','找不到相符頁面','跳至正文','顯示目錄'],
    en: ['Docs','Contents','On this page','Filter pages','Interface language','Theme','System','Light','Dark','Decrease text size','Reset text size','Increase text size','Back','Forward','Showing the original text','No matching pages','Skip to content','Show contents']
  };
  const groups = [
    ['adulthood','成长','成長','Adulthood'],['art','艺术','藝術','Art'],
    ['developing','开发','開發','Development'],['engineering','工程','工程','Engineering'],
    ['psycho','心理','心理','Psychology'],['research','研究','研究','Research'],['Affairs','作品','作品','Works']
  ];
  const codes = {'en':'en','zh-Hant-HK':'zh-hant-hk'};
  const contentLang = Object.keys(codes).find(k => location.pathname.toLowerCase().startsWith('/'+codes[k]+'/')) || 'zh-Hans';
  const storage = {
    get(k){try{return localStorage.getItem('henry.docs.'+k)}catch{return null}},
    set(k,v){try{localStorage.setItem('henry.docs.'+k,v)}catch{}}
  };
  let lang = language[storage.get('lang')] ? storage.get('lang') : contentLang;
  let theme = ['system','light','dark'].includes(storage.get('theme')) ? storage.get('theme') : 'system';
  let scale = Math.max(85,Math.min(150,Number(storage.get('scale')) || 100));
  let items = [];
  const t = n => language[lang][n];
  const el = (tag,attrs={},...children) => {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k,v])=>node.setAttribute(k,v));
    node.append(...children);
    return node;
  };
  const css = el('link',{rel:'stylesheet',href:new URL('shell.css', document.currentScript?.src || location.origin+'/static/docs/shell.js')});
  document.head.append(css);
  const btn = (id,label,icon,fn) => {
    const b=el('button',{type:'button',id},icon);
    b.setAttribute('aria-label',label);b.title=label;b.addEventListener('click',fn);return b;
  };
  const local = url => encodeURI(url);
  const route = slug => '/'+(slug === 'index' ? '' : slug.endsWith('/index') ? slug.slice(0,-5) : slug+'.html');
  const equivalent = slug => slug.replace(/^(en|zh-hant-hk)\//i,'');
  const currentSlug = () => document.body.dataset.slug || 'index';
  const groupLabel = name => {
    const g = groups.find(a=>a[0]===name);
    return g ? g[lang==='en'?3:lang==='zh-Hant-HK'?2:1] : null;
  };

  root.dataset.docs='true';
  const main=document.querySelector('#quartz-body .center');
  if(main) main.id = main.id || 'docs-content';
  const skip=el('a',{class:'docs-skip',href:'#docs-content'});
  const mast = el('div',{class:'docs-mast'});
  const start = el('div',{class:'docs-start'});
  const menu = btn('docs-menu',t(17),'☰',()=>{
    const open = root.dataset.docsMenu !== 'open';
    root.dataset.docsMenu = open ? 'open' : 'closed';
    menu.setAttribute('aria-expanded',String(open));
    if(open) filter.focus(); else menu.focus();
  });
  menu.setAttribute('aria-controls','docs-nav');
  menu.setAttribute('aria-expanded','false');
  const brand=el('a',{href:'/',class:'docs-brand'},el('span',{class:'docs-mark','aria-hidden':'true'},'H'),el('span',{lang:'en'},'Henry'));
  const tag=el('span',{class:'docs-tag'});
  const toolbar=el('div',{class:'docs-tools'});
  const back=btn('docs-back',t(12),'←',()=>history.back());
  const forward=btn('docs-forward',t(13),'→',()=>history.forward());
  const minus=btn('docs-minus',t(9),'A−',()=>setScale(scale-10));
  const reset=btn('docs-reset',t(10),'100%',()=>setScale(100));
  const plus=btn('docs-plus',t(11),'A+',()=>setScale(scale+10));
  const size=el('div',{class:'docs-size'},minus,reset,plus);
  const picker=el('select',{id:'docs-language'},
    el('option',{value:'zh-Hans',lang:'zh-Hans'},'简体中文'),
    el('option',{value:'zh-Hant-HK',lang:'zh-Hant-HK'},'繁體中文（香港）'),
    el('option',{value:'en',lang:'en'},'English'));
  const modes=el('select',{id:'docs-theme'});
  const nav=el('nav',{id:'docs-nav',class:'docs-nav'});
  const navTitle=el('div',{class:'docs-nav-title'});
  const filter=el('input',{type:'search',class:'docs-search',id:'docs-search',autocomplete:'off'});
  const list=el('div',{class:'docs-tree'});
  const toc=el('nav',{class:'docs-toc'});
  const status=el('div',{class:'docs-original',role:'status'});
  header.classList.add('docs-header');
  header.replaceChildren(skip,mast);
  start.append(menu,brand,tag);
  toolbar.append(el('div',{class:'docs-history'},back,forward),size,picker,modes);
  mast.append(start,toolbar);
  nav.append(navTitle,filter,list);
  if(main){
    main.before(nav);
    main.after(toc);
    main.prepend(status);
    if(article) article.lang=contentLang;
  }
  function setScale(v){
    scale=Math.min(150,Math.max(85,v));
    root.style.setProperty('--docs-scale',scale/100);
    reset.textContent=scale+'%';
    minus.disabled=scale<=85;plus.disabled=scale>=150;
    storage.set('scale',scale);
  }
  function setTheme(v){
    theme=v; root.dataset.docsTheme=v; modes.value=v; storage.set('theme',v);
  }
  function samePage(row){return row.slug===currentSlug() || row.path===location.pathname}
  function drawTree(){
    const q=filter.value.trim().toLocaleLowerCase();
    const visible=new Map();
    const score = row => codes[lang] && row.slug.startsWith(codes[lang]+'/') ? 2 : equivalent(row.slug)===row.slug ? 1 : 0;
    items.forEach(row=>{
      const base=equivalent(row.slug);
      const previous=visible.get(base);
      if(!previous || score(row)>score(previous)) visible.set(base,row);
    });
    const navGroups=new Map(groups.map(g=>[g[0],[]]));
    if(q || !window.matchMedia('(min-width: 801px)').matches) navGroups.set('',[]);
    visible.forEach((row,base)=>{
      const key=base.includes('/')?base.split('/')[0]:'';
      if(!navGroups.has(key) && key) navGroups.set(key,[]);
      if(navGroups.has(key) && (!q || (row.title+' '+base+' '+(groupLabel(key)||'')).toLocaleLowerCase().includes(q)))
        navGroups.get(key).push({...row,base});
    });
    list.replaceChildren();
    for(const [key,rows] of navGroups){
      if(!rows.length) continue;
      const landing=rows.find(r=>r.base===key+'/index');
      const active=key && equivalent(currentSlug()).startsWith(key+'/');
      const section=el('details',{class:'docs-group'});
      section.open=Boolean(active||q||!key);
      section.append(el('summary',{},groupLabel(key)||landing?.title||t(0)));
      function appendRows(parent, collection, prefix) {
        collection.sort((a,b)=>Number(a.base!==prefix+'index')-Number(b.base!==prefix+'index') ||
          a.base.localeCompare(b.base,undefined,{numeric:true}));
        const folders = new Map();
        for(const row of collection){
          const rest=row.base.slice(prefix.length);
          if(rest.includes('/')){
            const folder=rest.split('/')[0];
            if(!folders.has(folder)) folders.set(folder,[]);
            folders.get(folder).push(row);
            continue;
          }
          const a=el('a',{href:local(row.path),class:'docs-nav-link',lang: row.slug.startsWith('en/')?'en':row.slug.startsWith('zh-hant-hk/')?'zh-Hant-HK':'zh-Hans'},row.title);
          if(samePage(row)) a.setAttribute('aria-current','page');
          parent.append(a);
        }
        for(const [folder,descendants] of folders){
          const branch=prefix+folder+'/';
          const sub=el('details',{class:'docs-group docs-subgroup'});
          sub.open=Boolean(q||equivalent(currentSlug()).startsWith(branch));
          sub.append(el('summary',{},descendants.find(r=>r.base===branch+'index')?.title||folder));
          appendRows(sub,descendants,branch);
          parent.append(sub);
        }
      }
      appendRows(section,rows,key?key+'/':'');
      list.append(section);
    }
    if(!list.children.length) list.append(el('p',{class:'docs-empty'},t(15)));
  }
  function drawToc(){
    toc.replaceChildren();
    const headings=[...document.querySelectorAll('#quartz-body article h2[id],#quartz-body article h3[id]')];
    if(!headings.length) return;
    toc.append(el('div',{class:'docs-nav-title'},t(2)));
    for(const h of headings) toc.append(el('a',{href:'#'+encodeURIComponent(h.id),class:h.tagName==='H3'?'docs-toc-sub':''},h.dataset.heading || h.textContent.trim()));
  }
  function labels(){
    root.lang=lang; if(main) main.lang=contentLang; status.lang=lang;
    skip.textContent=t(16);
    tag.textContent=t(0);
    navTitle.textContent=t(1);nav.setAttribute('aria-label',t(1));toc.setAttribute('aria-label',t(2));
    filter.placeholder=t(3);filter.setAttribute('aria-label',t(3));
    picker.value=lang;picker.setAttribute('aria-label',t(4));
    modes.replaceChildren(...['system','light','dark'].map((v,i)=>el('option',{value:v},t(6+i))));
    modes.setAttribute('aria-label',t(5));modes.value=theme;
    status.textContent=t(14);
    status.hidden=lang===contentLang;
    [[minus,9],[reset,10],[plus,11],[back,12],[forward,13],[menu,17]].forEach(([control,i])=>{control.setAttribute('aria-label',t(i));control.title=t(i)});
    drawTree();drawToc();
  }
  picker.addEventListener('change',()=>{
    lang=picker.value;storage.set('lang',lang);
    const base=equivalent(currentSlug());
    const target=codes[lang]?codes[lang]+'/'+base:base;
    const match=items.find(x=>x.slug===target);
    if(match && !samePage(match)){location.assign(local(match.path));return;}
    labels();
  });
  modes.addEventListener('change',()=>setTheme(modes.value));
  filter.addEventListener('input',drawTree);
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && root.dataset.docsMenu==='open'){menu.click();}
  });
  window.addEventListener('pageshow',()=>{
    const saved=storage.get('lang');
    if(language[saved]) lang=saved;
    setScale(Number(storage.get('scale'))||100);
    setTheme(storage.get('theme')||'system'); labels();
  });
  setScale(scale);setTheme(theme);labels();
  fetch('/static/contentIndex.json').then(r=>{if(!r.ok) throw Error('index');return r.json()})
    .then(data=>{
      items=Object.entries(data).map(([slug,row])=>({slug,title:row.title||slug,path:route(slug)}));
      drawTree();
    }).catch(()=>{
      items=groups.map(g=>({slug:g[0]+'/index',title:groupLabel(g[0]),path:'/'+g[0]+'/'}));drawTree();
    });
})();
