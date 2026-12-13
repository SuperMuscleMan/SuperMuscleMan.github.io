(() => {
  const posts = JSON.parse(document.querySelector('#posts').textContent).sort((a,b)=>b.date.localeCompare(a.date));
  const main = document.querySelector('main');
  const dialog = document.querySelector('#search');
  const query = document.querySelector('#query');
  const hits = document.querySelector('#hits');
  const escape = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const date = p => '<time datetime="'+escape(p.date)+'">'+escape(p.date.replaceAll('-','.'))+'</time>';
  const path = p => '#/note/'+encodeURIComponent(p.id);
  const art = {
    gauge:'<circle cx="23" cy="20" r="12"/><path d="M16 25a8 8 0 1 1 14 0m-7-4 5-5"/>',
    type:'<path d="M8 27 14 12h2l6 15M11 22h8m10-4h11m-6-4v4m-4 1c1 5 5 9 10 11m-1-11c-1 5-5 9-10 11"/>',
    signal:'<rect x="5" y="9" width="37" height="24" rx="5"/><path d="M10 23h7l4-8 4 12 4-7h8"/>',
    note:'<rect x="12" y="6" width="24" height="31" rx="4"/><path d="m17 17 2 2 4-4m2 3h5m-13 8 2 2 4-4m2 3h5"/>'
  };
  const row = p => '<li><a class="row" href="'+path(p)+'"><span class="icon"><svg viewBox="0 0 48 42" aria-hidden="true">'+(art[p.icon]||art.note)+'</svg></span><span><h3>'+escape(p.title)+'</h3><p>'+escape(p.summary)+'</p></span>'+date(p)+'</a></li>';
  const trace = '<svg viewBox="0 0 210 78" role="img" aria-label="转速波形示意，非实测"><rect width="210" height="78" rx="15" fill="#eaf1fb"/><path d="M14 20h182M14 39h182M14 58h182M40 12v55m34-55v55m34-55v55m34-55v55m34-55v55" stroke="#d4e2f4" fill="none"/><path d="M14 54h38l4-30 7 8 6-4 7 6 7-9 7 10 7-3 6 5 8-12 8 8 7-3 7 9 8-10 8 7 7-4 5 20h35" stroke="#3b76bd" stroke-width="2.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  function home(){
    const list=posts.map((p,i)=>{
      const main=i===0;
      const isNewYear=main || p.date.slice(0,4)!==posts[i-1].date.slice(0,4);
      const stamp=escape((isNewYear?p.date:p.date.slice(5)).replaceAll('-','.'));
      const category='<span class="category">'+escape(p.category)+'</span>';
      const headline='<h2>'+escape(p.title)+'</h2>';
      return '<li class="timeline-item'+(main?' is-featured':'')+'"><time datetime="'+escape(p.date)+'">'+stamp+'</time><div class="entry">'+category+(main?
        '<a class="feature" href="'+path(p)+'"><span>'+headline+'<span class="feature-link">阅读笔记</span></span><span class="trace">'+(p.icon==='gauge'?trace:'<svg viewBox="0 0 210 78" role="img" aria-label="按键事件示意"><rect width="210" height="78" rx="15" fill="#eaf1fb"/><path d="M18 54h35V24h65v30h74" fill="none" stroke="#3b76bd" stroke-width="2.2" stroke-linejoin="round"/><text x="58" y="18" fill="#526a85" font-size="10">DOWN</text><text x="123" y="48" fill="#526a85" font-size="10">UP</text></svg>')+'</span></a>':
        '<a class="timeline-link" href="'+path(p)+'">'+headline+'<p>'+escape(p.summary)+'</p></a>')+'</div></li>';
    }).join('');
    return '<section class="timeline-home" aria-labelledby="timeline-title"><div class="timeline-intro"><h1 id="timeline-title">折腾时间线</h1><p>按时间顺着看，每一步都有来处。</p></div>'+(list?'<ol class="timeline">'+list+'</ol>':'<p class="empty">还没有可显示的笔记。</p>')+'</section>';
  }
  const categories=['全部',...new Set(posts.map(p=>p.category))];
  let filter='全部';
  function archive(){
    const list=posts.filter(p=>filter==='全部'||p.category===filter);
    const grouped = {};
    for (const post of list) (grouped[post.date.substring(0,4)] ||= []).push(post);
    const years = Object.keys(grouped).sort((a,b)=>b.localeCompare(a)).map(year=>'<div class="section-head"><h2>'+escape(year)+'</h2></div><ul class="list">'+grouped[year].map(row).join('')+'</ul>').join('');
    return '<section class="page"><h1>归档</h1><p class="lede">按主题回看每一次探索。</p><div class="filters" role="group" aria-label="按主题筛选">'+categories.map(c=>'<button type="button" data-filter="'+escape(c)+'" aria-pressed="'+(c===filter)+'">'+escape(c)+'</button>').join('')+'</div>'+years+'</section>';
  }
  function article(p){
    return '<article class="page"><a class="quiet" href="#/archive">返回归档</a><h1>'+escape(p.title)+'</h1><div class="eyebrow"><strong>'+escape(p.category)+'</strong> · '+date(p)+' · '+escape(p.status||'示例笔记')+'</div><p class="lede">'+escape(p.summary)+'</p><div class="prose">'+p.body+'</div></article>';
  }
  function render(reset=true){
    const route=location.hash.slice(1)||'/';
    const current=route.startsWith('/note/')?'/archive':route;
    document.querySelectorAll('[data-nav]').forEach(a=>a.dataset.nav===current?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current'));
    if(route==='/') main.innerHTML=home();
    else if(route==='/archive') main.innerHTML=archive();
    else if(route==='/about')main.innerHTML='<section class="page"><h1>关于</h1><p class="lede">记录探索过程，也记录没想明白的地方。</p><div class="prose"><p>折腾笔记是一个个人实验手账。这里的示例用来展示记录方式：先写问题，举出证据，再说明哪些地方还要验证。</p><p>首批文章标为示例，后续记录将注明数据和验证范围。</p></div></section>';
    else{
      const p=posts.find(p=>route==='/note/'+encodeURIComponent(p.id));
      main.innerHTML=p?article(p):'<section class="page"><h1>找不到这篇笔记</h1><a class="quiet" href="#/archive">返回归档</a></section>';
    }
    if(reset)window.scrollTo(0,0);
  }
  main.addEventListener('click', e=>{
    const b=e.target.closest('[data-filter]');
    if(!b)return;
    filter=b.dataset.filter; render(false);
    [...main.querySelectorAll('[data-filter]')].find(a=>a.dataset.filter===filter)?.focus();
  });
  function updateSearch(){
    const q=query.value.trim().toLocaleLowerCase();
    const list=posts.filter(p=>[p.title,p.summary,p.category].some(s=>s.toLocaleLowerCase().includes(q)));
    hits.innerHTML=list.length?list.map(p=>'<a href="'+path(p)+'">'+escape(p.title)+'</a>').join(''):'<p class="empty">没有找到匹配的笔记。</p>';
  }
  function openSearch(){if(!dialog.open){dialog.showModal();query.focus();updateSearch();}}
  document.querySelector('.skip').addEventListener('click', e=>{e.preventDefault();main.focus();main.scrollIntoView();});
  document.querySelector('#searchToggle').addEventListener('click',openSearch);
  document.addEventListener('keydown',e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openSearch();}});
  query.addEventListener('input',updateSearch);
  hits.addEventListener('click',e=>{if(e.target.closest('a'))dialog.close();});
  window.addEventListener('hashchange',()=>{render();main.focus({preventScroll:true});});
  render();
})();
