// Qurilgandan keyin dist/index.html ga "yuklovchi" qo'yadi.
// Ilova ochilganda: internetdan kelgan yangiroq kod bo'lsa — o'shani, bo'lmasa ilova ichidagisini ishga tushiradi.
// Yangi kodni orqa fonda tekshirib, keyingi ochilishga saqlab qo'yadi. Yangi kod ishlamasa — eskisiga qaytadi.
import { readFileSync, writeFileSync } from 'fs';
const VER = Number(process.env.LIVE_VERSION || Math.floor(Date.now() / 1000));
const CDN = 'https://cdn.jsdelivr.net/gh/Abduvahobb/Kitobim@sahifam-live';
let html = readFileSync('dist/index.html', 'utf8');
const js = html.match(/<script type="module" crossorigin src="([^"]+)"><\/script>/);
const css = html.match(/<link rel="stylesheet" crossorigin href="([^"]+)">/);
if (!js || !css) throw new Error('index.html: script/css topilmadi');
html = html.replace(js[0], '').replace(css[0], '');
const boot = `<script>
(function(){
  var L={v:${VER},js:${JSON.stringify(js[1])},css:${JSON.stringify(css[1])}};
  var K='sahifam:live',ls=window.localStorage;
  function g(k){try{return ls.getItem(k)}catch(e){return null}}
  function s(k,v){try{ls.setItem(k,v)}catch(e){}}
  function addCss(h,t){var e;if(t){e=document.createElement('style');e.textContent=t}else{e=document.createElement('link');e.rel='stylesheet';e.href=h}document.head.appendChild(e)}
  function addJs(src){var e=document.createElement('script');e.type='module';e.src=src;document.head.appendChild(e)}
  var c=null;try{c=JSON.parse(g(K)||'null')}catch(e){}
  // oldingi safar yangi kod ishga tushmagan bo'lsa — uni ishlatmaymiz
  if(c&&g(K+'-try')==String(c.v)&&g(K+'-ok')!=String(c.v))s(K+'-bad',String(c.v));
  var use=c&&c.v>L.v&&c.js&&c.css&&g(K+'-bad')!=String(c.v);
  if(use){s(K+'-try',String(c.v));window.__LIVE=c.v;addCss(null,c.css);addJs(URL.createObjectURL(new Blob([c.js],{type:'text/javascript'})));setTimeout(function(){if(g(K+'-ok')!=String(c.v)){s(K+'-bad',String(c.v));location.reload()}},7000)}
  else{window.__LIVE=L.v;addCss(L.css);addJs(L.js)}
  window.__BUNDLED=L.v;
  setTimeout(function(){
    fetch('${CDN}/live.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(m){
      var have=Math.max(L.v,(c&&c.v)||0);
      if(!m||!(m.v>have))return;
      return Promise.all([fetch(m.js).then(function(r){if(!r.ok)throw 0;return r.text()}),fetch(m.css).then(function(r){if(!r.ok)throw 0;return r.text()})]).then(function(a){
        s(K,JSON.stringify({v:m.v,js:a[0],css:a[1]}));window.__LIVE_NEW=m.v;
        try{window.dispatchEvent(new Event('sahifam-update'))}catch(e){}
      });
    }).catch(function(){});
  },3000);
})();
</script>`;
html = html.replace('</head>', boot + '\n</head>');
writeFileSync('dist/index.html', html);
writeFileSync('dist/live-version.txt', String(VER));
console.log('live yuklovchi:', VER, js[1], css[1]);
