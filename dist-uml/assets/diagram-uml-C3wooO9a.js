(function(){const s=document.createElement("link").relList;if(s&&s.supports&&s.supports("modulepreload"))return;for(const a of document.querySelectorAll('link[rel="modulepreload"]'))t(a);new MutationObserver(a=>{for(const l of a)if(l.type==="childList")for(const r of l.addedNodes)r.tagName==="LINK"&&r.rel==="modulepreload"&&t(r)}).observe(document,{childList:!0,subtree:!0});function o(a){const l={};return a.integrity&&(l.integrity=a.integrity),a.referrerPolicy&&(l.referrerPolicy=a.referrerPolicy),a.crossOrigin==="use-credentials"?l.credentials="include":a.crossOrigin==="anonymous"?l.credentials="omit":l.credentials="same-origin",l}function t(a){if(a.ep)return;a.ep=!0;const l=o(a);fetch(a.href,l)}})();const h=[{key:"cimientos",label:"cimientos()",variable:!1,message:"1. Cimientos (fijo): la base de hormigón y el piso de madera interior son idénticos en TODAS las casas."},{key:"columnas",label:"columnas()",variable:!1,message:"2. Columnas (fijo): se levanta la estructura portante y las vigas superiores. Es el esqueleto común de la plantilla."},{key:"paredTrasera",label:"paredTrasera()",variable:!1,message:"3. Pared trasera (fijo): la plantilla levanta los muros alrededor de las columnas sin repetir código."},{key:"paredIzquierda",label:"paredIzquierda()",variable:!1,message:"4. Pared izquierda (fijo): incluye vanos reales de ventana. Paso compartido por todas las subclases."},{key:"paredDerecha",label:"paredDerecha()",variable:!1,message:"5. Pared derecha (fijo): cierra el lateral derecho manteniendo la misma geometría base."},{key:"paredFrontal",label:"paredFrontal()",variable:!1,message:"6. Pared frontal (fijo): deja el acceso abierto para entrar a la casa en primera persona."},{key:"ventanas",label:"ventanas()",variable:!1,message:"7. Ventanas (fijo): coloca marcos low-poly y vidrios translúcidos en todos los vanos."},{key:"puerta",label:"puerta()",variable:!0,message:"⚡ 8. Puerta (paso variable): cada diseño sobrescribe qué puerta instalar. ¡Acércate o pulsa E para entrar!"},{key:"techo",label:"techo()",variable:!1,message:"9. Techo (fijo): cubre la estructura con vigas interiores visibles si miras hacia arriba desde adentro."},{key:"extra",label:"extra()",variable:!0,isHook:!0,message:"⚡ 10. Hook extra(): gancho opcional que cada subclase decide si implementa o deja vacío."}],b=[{hex:16051416,name:"Crema"},{hex:16766430,name:"Rosa"},{hex:12969215,name:"Celeste"},{hex:13628108,name:"Menta"},{hex:16769686,name:"Sol"},{hex:15130872,name:"Lavanda"}],f=[{hex:14702402,name:"Terracota"},{hex:3900150,name:"Azul"},{hex:3055195,name:"Bosque"},{hex:8146431,name:"Violeta"},{hex:3752530,name:"Pizarra"}],g={normal:{label:"Normal",emoji:"🚪",method:"puertaNormal"},garaje:{label:"Garaje",emoji:"🚗",method:"puertaGaraje"},arco:{label:"Arco",emoji:"🟣",method:"puertaArco"},vidrio:{label:"Vidrio",emoji:"🪟",method:"puertaVidrio"}},x={concreto:{label:"Concreto",emoji:"🏛️"},madera:{label:"Madera",emoji:"🪵"},piedra:{label:"Piedra",emoji:"🪨"}},C={celeste:{label:"Celeste",emoji:"💠"},calido:{label:"Cálido",emoji:"☀️"},espejo:{label:"Espejo",emoji:"🪞"}},d={colorParedes:b[0].hex,colorTecho:f[0].hex,estiloColumnas:"concreto",tonoVentanas:"celeste"},y=[{id:"casa1",shortLabel:"Casa 1",name:"Clásica",emoji:"🏡",className:"CasaClasica",parentClassName:"Casa",tagline:"Hereda toda la plantilla tal cual",x:-7.5,z:-10.5,rotY:0,defaultOverrides:()=>({colorParedes:null,colorTecho:null,puerta:null,extras:new Set})},{id:"casa2",shortLabel:"Casa 2",name:"Tragaluz",emoji:"🔥",className:"CasaTragaluz",parentClassName:"Casa",tagline:"Sobrescribe el hook extra() con chimenea y tragaluz",x:7.5,z:-10.5,rotY:0,defaultOverrides:()=>({colorParedes:null,colorTecho:null,puerta:null,extras:new Set(["chimenea","tragaluz"])})},{id:"casa3",shortLabel:"Casa 3",name:"Garaje",emoji:"🚗",className:"CasaGaraje",parentClassName:"Casa",tagline:"Sobrescribe puerta() con portón amplio de garaje",x:-13.5,z:4.5,rotY:Math.PI/2,defaultOverrides:()=>({colorParedes:null,colorTecho:3900150,puerta:"garaje",extras:new Set})},{id:"casa4",shortLabel:"Casa 4",name:"Eco Moderna",emoji:"🌿",className:"CasaEcologica",parentClassName:"Casa",tagline:"Puerta de vidrio, techo bosque, paneles solares y jardín",x:13.5,z:4.5,rotY:-Math.PI/2,defaultOverrides:()=>({colorParedes:13628108,colorTecho:3055195,puerta:"vidrio",extras:new Set(["solar","arbol","porche"])})}];function c(e){return"#"+e.toString(16).padStart(6,"0")}function j(){return{timestamp:Date.now(),eventLabel:"Esperando cambios desde :5173...",eventScope:"init",builtCount:10,selectedPlotId:"casa1",baseConfig:{...d},plots:y.map(e=>{const s=e.defaultOverrides(),o=Array.from(s.extras);return{id:e.id,shortLabel:e.shortLabel,name:e.name,emoji:e.emoji,className:e.className,parentClassName:e.parentClassName,overrides:{colorParedes:s.colorParedes,colorTecho:s.colorTecho,puerta:s.puerta,extras:o},effective:{colorParedes:s.colorParedes??d.colorParedes,colorTecho:s.colorTecho??d.colorTecho,puerta:s.puerta??"normal",extras:o}}})}}const P=document.getElementById("uml-app");P.innerHTML=`
  <header class="uml-topbar">
    <div class="uml-title">
      <span>Diagrama UML · Método Plantilla</span>
      <span id="livePill" class="live-pill"><span class="live-dot"></span>Conectando...</span>
    </div>
    <div id="eventBadge" class="event-badge">⚡ Listo</div>
  </header>
  <main id="umlStage" class="uml-stage"></main>
`;const n=document.getElementById("livePill"),T=document.getElementById("eventBadge"),L=document.getElementById("umlStage");function $(e,s){const o=[];if(e.overrides.colorParedes!==null){const a=c(e.overrides.colorParedes);o.push(`<div class="uml-method">+ colorParedes() <span class="swatch-dot" style="background:${a}"></span> ${a}</div>`)}if(e.overrides.colorTecho!==null){const a=c(e.overrides.colorTecho);o.push(`<div class="uml-method">+ colorTecho() <span class="swatch-dot" style="background:${a}"></span> ${a}</div>`)}e.overrides.puerta!==null&&o.push(`<div class="uml-method">+ puerta() → ${g[e.overrides.puerta].method}()</div>`),e.overrides.extras.length>0&&o.push(`<div class="uml-method">+ extra() → ${e.overrides.extras.map(a=>`${a}()`).join(", ")}</div>`);const t=o.length>0?o.join(""):'<div class="muted-note">// hereda todo de Casa</div>';return`
    <div class="uml-box ${s?"selected":""}">
      <div class="uml-head">${e.className}</div>
      <div class="uml-comp">
        <div class="uml-attr muted-note">${e.shortLabel} · ${e.name}</div>
      </div>
      <div class="uml-comp">
        ${t}
      </div>
    </div>
  `}function m(e){var u,v;const s=((u=x[e.baseConfig.estiloColumnas])==null?void 0:u.label)??e.baseConfig.estiloColumnas,o=((v=C[e.baseConfig.tonoVentanas])==null?void 0:v.label)??e.baseConfig.tonoVentanas,t=c(e.baseConfig.colorParedes),a=c(e.baseConfig.colorTecho),l=h.map((i,p)=>`<div class="${p===e.builtCount-1?"note-line act":p<e.builtCount?"note-line done":"note-line pending"}">${i.label};</div>`).join(""),r=i=>i===e.builtCount-1?"active-step":"";L.innerHTML=`
    <div class="uml-top-row">
      <div class="uml-box abstract-box">
        <div class="uml-head abstract">
          <span class="uml-stereo">«abstract»</span>
          Casa
        </div>
        <div class="uml-comp">
          <div class="uml-attr">+ estiloColumnas: ${s}</div>
          <div class="uml-attr">+ colorParedes: <span class="swatch-dot" style="background:${t}"></span> ${t}</div>
          <div class="uml-attr">+ colorTecho: <span class="swatch-dot" style="background:${a}"></span> ${a}</div>
          <div class="uml-attr">+ tonoVentanas: ${o}</div>
        </div>
        <div class="uml-comp">
          <div class="uml-method">+ construir()</div>
          <div class="uml-method ${r(0)}">+ cimientos()</div>
          <div class="uml-method ${r(1)}">+ columnas()</div>
          <div class="uml-method ${r(2)}">+ paredes()</div>
          <div class="uml-method ${r(6)}">+ ventanas()</div>
          <div class="uml-method abstract-m ${r(7)}">+ puerta()</div>
          <div class="uml-method ${r(8)}">+ techo()</div>
          <div class="uml-method abstract-m ${r(9)}">+ extra()</div>
        </div>
      </div>

      <div class="note-connector"></div>

      <div class="uml-note">
        ${l}
      </div>
    </div>

    <svg class="uml-tree" viewBox="0 0 1000 54" preserveAspectRatio="none" aria-hidden="true">
      <!-- Hollow UML generalization triangle pointing up to Casa -->
      <polygon points="500,2 490,18 510,18" fill="#232428" stroke="#9ca3af" stroke-width="2" />
      <line x1="500" y1="18" x2="500" y2="30" stroke="#9ca3af" stroke-width="2" />
      <!-- Horizontal distribution bar across the 4 child columns -->
      <line x1="120" y1="30" x2="880" y2="30" stroke="#9ca3af" stroke-width="2" />
      <line x1="120" y1="30" x2="120" y2="54" stroke="#9ca3af" stroke-width="2" />
      <line x1="373" y1="30" x2="373" y2="54" stroke="#9ca3af" stroke-width="2" />
      <line x1="627" y1="30" x2="627" y2="54" stroke="#9ca3af" stroke-width="2" />
      <line x1="880" y1="30" x2="880" y2="54" stroke="#9ca3af" stroke-width="2" />
    </svg>

    <div class="uml-children-row">
      ${e.plots.map(i=>$(i,i.id===e.selectedPlotId)).join("")}
    </div>
  `,T.textContent=`⚡ ${e.eventLabel}`}function E(){fetch("/api/state").then(s=>s.ok?s.json():null).then(s=>{s&&s.plots&&m(s)}).catch(()=>{});const e=new EventSource("/api/events");e.onopen=()=>{n.classList.add("connected"),n.innerHTML='<span class="live-dot"></span>En vivo (:5173 → :5175)'},e.onmessage=s=>{try{const o=JSON.parse(s.data);o&&o.plots&&m(o)}catch{}},e.onerror=()=>{n.classList.remove("connected"),n.innerHTML='<span class="live-dot"></span>Reconectando...'}}m(j());E();
