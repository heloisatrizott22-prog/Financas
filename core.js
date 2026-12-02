// Minhas Finanças — telas e lógica (independente de onde os dados ficam salvos)
// store = { subscribe(onItems, onError), save(id|null, obj), remove(id), bulk(list of [id,obj], onProgress) }

export function iniciarApp(store, opts = {}) {
const CATS=["Mercado","Delivery e restaurantes","Combustível e pedágio","Seguro do carro","Carro (outros)","Casa","Contas da casa","Compras","Beleza","Academia","Saúde","Transporte (Uber)","Lazer","Viagem","Dízimo e doações","Assinaturas","Trabalho e ferramentas","Transferências (Zelle e outros)","Saque em dinheiro","Taxas e juros","Outros"];
const CATS_ENTRADA=["Salário","Renda","Trabalho","Reembolso","Presente","Outros"];
const MOTIVOS_DEP=["Salário da semana","Para pagar cartão ou conta","Dinheiro guardado","Outro motivo"];
const CONTAS_BANCO=["Santander conta corrente","Outra conta"];
const CONTAS=["Dinheiro","Cheque","Santander conta corrente","Santander cartão 3190","Cartão Consumers","Cartão Amazon","Cartão Macy's","Zelle"];
const MESES=["janeiro","fevereiro","março","abril","maio","junho","julho","agosto","setembro","outubro","novembro","dezembro"];
const $=s=>document.querySelector(s);
const money=n=>(n<0?"-":"")+"$"+Math.abs(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const iso=d=>d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate());
const parse=s=>{if(!s)return null;const[y,m,d]=s.split("-").map(Number);return new Date(y,m-1,d)};
const fmtData=d=>d?d.getDate()+" "+MESES[d.getMonth()].slice(0,3):"";
const today=()=>{const d=new Date();d.setHours(0,0,0,0);return d};
const mesDe=d=>d.getFullYear()+"-"+pad(d.getMonth()+1);

let items=[], view="inicio", mes=mesDe(new Date()), filtro="todas", contaFiltro="Todas", importando=false;

if(opts.nome&&$("#ola")) $("#ola").textContent="Olá, "+opts.nome+"!";
document.querySelectorAll(".nome-assist").forEach(e=>e.textContent=opts.assistente||"Lumi");
$("#hoje").textContent="Hoje é "+new Date().getDate()+" de "+MESES[new Date().getMonth()]+".";

function proxima(a){
  let d=parse(a.prox); if(!d) return null; const h=today(); let g=0;
  while(d<h && g++<600){ if(a.freq==="Anual") d.setFullYear(d.getFullYear()+1); else d.setMonth(d.getMonth()+1); }
  return d;
}
const porMes=a=>a.freq==="Anual"?(+a.valor||0)/12:(+a.valor||0);
const porAno=a=>a.freq==="Anual"?(+a.valor||0):(+a.valor||0)*12;
const of=t=>items.filter(i=>i.t===t&&!i.oculto&&!i.ignorar);
const soma=l=>l.reduce((s,x)=>s+(+x.valor||0),0);
// ---- moedas (US$ e R$) — nunca converte, cada moeda fica separada ----
const real=n=>"R$ "+(n||0).toLocaleString("pt-BR",{minimumFractionDigits:2,maximumFractionDigits:2});
const fmtM=(n,m)=>m==="BRL"?real(n):money(n);
const valorBem=b=>fmtM(+b.valor,b.moeda);
const somaM=(l,m)=>soma(l.filter(b=>(b.moeda==="BRL"?"BRL":"USD")===m));
const duas=(l)=>{const u=somaM(l,"USD"),r=somaM(l,"BRL");return {u,r}};
const duasTxt=(l,sep)=>{const {u,r}=duas(l);return money(u)+(r?(sep||" · ")+real(r):"")};
// ---- metas ----
const mesesAte=d=>{const h=today();return (d.getFullYear()-h.getFullYear())*12+(d.getMonth()-h.getMonth())};
function sobraMedia(){
  const n=new Date(); let tot=0,k=0;
  for(let i=1;i<=3;i++){const m=mesDe(new Date(n.getFullYear(),n.getMonth()-i,1));
    const e=soma(of("entrada").filter(x=>(x.data||"").slice(0,7)===m)), g=soma(of("gasto").filter(x=>(x.data||"").slice(0,7)===m));
    const temSal=items.some(x=>ehSalario(x)&&!x.oculto&&!x.ignorar&&(x.data||"").slice(0,7)===m);
    if(temSal&&(e||g)){tot+=e-g;k++}}
  return k?tot/k:null;
}
function infoMeta(g){
  const alvo=+g.alvo||0, tem=+g.tem||0, falta=Math.max(0,alvo-tem), pct=alvo>0?Math.min(100,tem/alvo*100):0;
  const p=parse(g.prazo); let meses=null, porMes=null;
  if(p&&falta>0){meses=Math.max(1,mesesAte(p));porMes=falta/meses}
  return {alvo,tem,falta,pct,meses,porMes,prazo:p};
}
const emojiMeta=g=>g.emoji||(/carro|auto|moto/i.test(g.nome||"")?"🚗":/casa|apart/i.test(g.nome||"")?"🏠":/viag/i.test(g.nome||"")?"✈️":/emerg|reserva/i.test(g.nome||"")?"🛟":g.tipo==="compra"?"🛍️":"🎯");
const mesAno=d=>MESES[d.getMonth()].slice(0,3)+"/"+String(d.getFullYear()).slice(2);
function rowMeta(g){
  const x=infoMeta(g), M=v=>fmtM(v,g.moeda), sm=g.moeda==="BRL"?null:sobraMedia(), L=[];
  L.push(x.falta>0?`Falta ${M(x.falta)}`+(g.tipo==="compra"?" para a entrada":""):"🎉 Meta alcançada!");
  if(x.porMes) L.push(`guarde ${M(x.porMes)}/mês até ${mesAno(x.prazo)}`);
  let L2="";
  if(g.tipo==="compra"&&+g.parcela>0){
    L2=`Depois: ${+g.nParcelas?g.nParcelas+"× ":""}${M(+g.parcela)}/mês`+(+g.nParcelas?` (total ${M(g.parcela*g.nParcelas+(+g.alvo||0))})`:"");
    if(sm>0) L2+=` · ${Math.round(g.parcela/sm*100)}% da sua sobra`;
  }
  let L3="";
  if(x.porMes&&sm!=null) L3=sm>=x.porMes?`✅ Cabe na sua sobra média (${money(sm)}/mês)`:`⚠️ Sua sobra média é ${money(sm)}/mês`;
  return `<button type="button" class="row" data-edit="${esc(g.id)}">${icE(emojiMeta(g))}<div class="main"><div class="t">${esc(g.nome)}</div><div class="bar"><i style="width:${Math.max(2,x.pct)}%"></i></div><div class="s">${Math.round(x.pct)}% · ${L.join(" · ")}</div>${L2?`<div class="s">${L2}</div>`:""}${L3?`<div class="s">${L3}</div>`:""}</div><div class="amt">${M(x.tem)}<small>de ${M(x.alvo)}</small></div></button>`;
}
const ordemData=(a,b)=>(b.data||"").localeCompare(a.data||"")||(b.criado||0)-(a.criado||0);

// mês com dados mais recente (para abrir a tela de gastos num mês que tem algo)
function ultimoMesComDados(){
  const ms=items.filter(i=>i.t==="gasto"||i.t==="entrada").map(i=>(i.data||"").slice(0,7)).filter(Boolean).sort();
  return ms.length?ms[ms.length-1]:mesDe(new Date());
}

function render(){
  const gastos=of("gasto"), entradas=of("entrada"), assins=of("assin"), bens=of("bem");
  const ativas=assins.filter(a=>a.status!=="cancelada");
  const mAtual=mesDe(new Date());
  const gMes=soma(gastos.filter(g=>(g.data||"").slice(0,7)===mAtual));
  const bG=bens.filter(b=>b.tipo!=="Investimento"), bI=bens.filter(b=>b.tipo==="Investimento");
  const metas=of("meta");
  const aMes=ativas.reduce((s,a)=>s+porMes(a),0);

  $("#s-patr").innerHTML=esc(money(somaM(bens,"USD")))+(somaM(bens,"BRL")?`<div class="val2">${esc(real(somaM(bens,"BRL")))}</div>`:"");
  $("#s-gastos").textContent=money(gMes);
  { const sal=items.filter(ehSalario); const n=new Date(); const ant=mesDe(new Date(n.getFullYear(),n.getMonth()-1,1));
    const sm=soma(sal.filter(i=>(i.data||"").slice(0,7)===mAtual)), sa=soma(sal.filter(i=>(i.data||"").slice(0,7)===ant));
    if($("#s-sal")) $("#s-sal").textContent=money(sm);
    if($("#s-sal-ant")) $("#s-sal-ant").textContent=nomeMesC(ant)+": "+money(sa); }
  { const n=new Date(); const ant=mesDe(new Date(n.getFullYear(),n.getMonth()-1,1)); const gAnt=soma(gastos.filter(g=>(g.data||"").slice(0,7)===ant));
    const el=$("#s-gastos-ant"); if(el) el.textContent=MESES[+ant.slice(5)-1][0].toUpperCase()+MESES[+ant.slice(5)-1].slice(1)+": "+money(gAnt); }
  $("#s-assin").textContent=money(aMes);
  const dv=l=>{const {u,r}=duas(l);return esc(money(u))+(r?`<div class="val2">${esc(real(r))}</div>`:"")};
  $("#s-guard").innerHTML=dv(bG);
  $("#s-inv").innerHTML=dv(bI);

  if($("#h-metas")) $("#h-metas").innerHTML=metas.length?'<h2>Metas</h2><div class="list">'+metas.map(rowMeta).join("")+"</div>":"";
  const h=today(), lim=new Date(h); lim.setDate(lim.getDate()+30);
  const prox=ativas.map(a=>({a,d:proxima(a)})).filter(x=>x.d&&x.d<=lim).sort((x,y)=>x.d-y.d);
  $("#prox").innerHTML=prox.length?prox.map(({a,d})=>{
    const dias=Math.round((d-h)/864e5);
    const quando=dias===0?"hoje":dias===1?"amanhã":"em "+dias+" dias";
    const aviso=a.status==="cancelar"?'<span class="pill p-cancelar">cancele antes</span> ':"";
    return `<button type="button" class="row" data-edit="${esc(a.id)}">${icE(a.emoji||emojiAuto(a.nome,"Assinaturas","gasto"))}<div class="main"><div class="t">${esc(a.nome)}</div><div class="s">${aviso}${fmtData(d)} · ${quando}</div></div><div class="amt">${money(+a.valor)}</div></button>`;
  }).join(""):'<div class="empty">Nenhuma cobrança nos próximos 30 dias.</div>';

  const ult=[...gastos,...entradas].sort(ordemData).slice(0,5);
  $("#ultimos").innerHTML=ult.length?ult.map(rowMov).join(""):'<div class="empty">Toque no + para anotar um gasto.</div>';

  // ---------- GASTOS ----------
  const [y,m]=mes.split("-").map(Number);
  $("#m-label").textContent=MESES[m-1][0].toUpperCase()+MESES[m-1].slice(1)+" "+y;
  const movsMes=items.filter(i=>!i.oculto&&!i.ignorar&&(i.t==="gasto"||i.t==="entrada"||i.t==="fatura"||i.t==="deposito")&&(i.data||"").slice(0,7)===mes);
  const contasMes=["Todas",...CONTAS.filter(c=>movsMes.some(i=>i.pag===c)),...[...new Set(movsMes.map(i=>i.pag).filter(c=>c&&!CONTAS.includes(c)))]];
  if(!contasMes.includes(contaFiltro)) contaFiltro="Todas";
  $("#g-contas").innerHTML=contasMes.length>2?contasMes.map(c=>`<button class="chip ${c===contaFiltro?"on":""}" data-conta="${esc(c)}">${esc(c)}</button>`).join(""):"";
  const vis=movsMes.filter(i=>contaFiltro==="Todas"||i.pag===contaFiltro);
  const gV=vis.filter(i=>i.t==="gasto"), eV=vis.filter(i=>i.t==="entrada");
  const totG=soma(gV), totE=soma(eV);
  $("#g-total").textContent=money(totG);
  $("#g-entr").textContent=money(totE);
  const saldo=totE-totG;
  { const dep=soma(vis.filter(i=>i.t==="deposito")); $("#g-saldo").textContent=(saldo>=0?"Sobrou ":"Faltou ")+money(Math.abs(saldo))+(dep?` · 🏧 depositou ${money(dep)}`:""); }
  $("#g-saldo").style.color=saldo>=0?"var(--accent)":"var(--red)";
  const porCat={}; gV.forEach(g=>porCat[g.cat||"Outros"]=(porCat[g.cat||"Outros"]||0)+(+g.valor||0));
  const cats=Object.entries(porCat).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]); const max=cats.length?cats[0][1]:1;
  $("#g-cats").innerHTML=cats.length?'<div class="lbl" style="font-size:13px;color:var(--muted)">Gastos por categoria</div>'+cats.map(([c,v])=>`<div class="catrow"><span>${esc(c)}</span><b>${money(v)}</b></div><div class="bar"><i style="width:${Math.max(3,v/max*100)}%"></i></div>`).join(""):'<div class="lbl" style="font-size:14px;color:var(--muted)">Nenhum gasto neste mês.</div>';
  $("#g-list").innerHTML=vis.length?[...vis].sort(ordemData).map(rowMov).join(""):'<div class="empty">Nada por aqui ainda.</div>';

  // importar extratos
  const temExtrato=items.some(i=>i.origem==="extrato");
  $("#g-import").innerHTML=(!temExtrato&&opts.extratoUrl)?`<div class="card" style="margin-bottom:12px"><b>Trazer os extratos de agosto a outubro</b><div class="note">São 196 lançamentos dos seus cartões e da conta Santander, já organizados por categoria.</div><div class="btns"><button class="btn pri" id="b-import" ${importando?"disabled":""}>${importando?"Importando…":"Importar agora"}</button></div><div class="note" id="imp-prog"></div></div>`:"";
  if($("#b-import")) $("#b-import").onclick=importarExtratos;

  // ---------- ASSINATURAS ----------
  $("#a-mes").textContent=money(aMes);
  $("#a-ano").textContent=money(ativas.reduce((s,a)=>s+porAno(a),0));
  $("#a-econ").textContent=money(assins.filter(a=>a.status==="cancelada").reduce((s,a)=>s+porAno(a),0));
  const ordem={cancelar:0,ativa:1,cancelada:2};
  const lista=assins.filter(a=>filtro==="todas"||a.status===filtro).sort((a,b)=>(ordem[a.status]-ordem[b.status])||porAno(b)-porAno(a));
  $("#a-list").innerHTML=lista.length?lista.map(a=>{
    const d=a.status!=="cancelada"?proxima(a):null;
    const lbl={ativa:"Ativa",cancelar:"Vou cancelar",cancelada:"Cancelada"}[a.status]||"Ativa";
    return `<button type="button" class="row ${a.status==="cancelada"?"dim":""}" data-edit="${esc(a.id)}">${icE(a.emoji||emojiAuto(a.nome,"Assinaturas","gasto"))}<div class="main"><div class="t">${esc(a.nome)}</div><div class="s"><span class="pill p-${esc(a.status||"ativa")}">${lbl}</span> ${esc(a.onde||"")}${d?" · próxima "+fmtData(d):""}</div></div><div class="amt">${money(+a.valor)}<small>${a.freq==="Anual"?"por ano":"por mês"}</small></div></button>`;
  }).join(""):'<div class="empty">Nenhuma assinatura aqui.</div>';

  // ---------- PATRIMÔNIO ----------
  $("#p-guard").innerHTML=dv(bG); $("#p-inv").innerHTML=dv(bI);
  const rowBem=b=>{
    const meta=+b.meta>0?`<div class="bar"><i style="width:${Math.min(100,(+b.valor||0)/(+b.meta)*100)}%"></i></div><div class="s">Meta ${b.moeda==="BRL"?real(+b.meta):money(+b.meta)} · ${Math.round((+b.valor||0)/(+b.meta)*100)}%</div>`:"";
    const at=b.atualizado?"atualizado em "+fmtData(parse(b.atualizado)):"";
    return `<button type="button" class="row" data-edit="${esc(b.id)}">${icE(b.emoji||(b.tipo==="Investimento"?"📈":"🐷"))}<div class="main"><div class="t">${esc(b.nome)} <span class="pill">${b.moeda==="BRL"?"R$":"US$"}</span></div><div class="s">${esc(b.onde||"")}${b.onde&&at?" · ":""}${at}</div>${meta}</div><div class="amt">${valorBem(b)}</div></button>`;
  };
  const ec=bens.filter(b=>b.tipo!=="Investimento"), iv=bens.filter(b=>b.tipo==="Investimento");
  {
    $("#p-metas").innerHTML=metas.length?metas.map(rowMeta).join(""):'<div class="empty">Toque em "+ Nova meta" para criar a meta do carro ou de juntar dinheiro.</div>';
    const sm=sobraMedia(); $("#m-sobra").textContent=sm==null?"":`Sobra média por mês (meses com salário registrado): ${money(sm)} (entradas menos gastos).`; }
  $("#p-econ").innerHTML=ec.length?ec.map(rowBem).join(""):'<div class="empty">Toque em "+ Adicionar guardado" para colocar poupança, caixinha ou dinheiro guardado.</div>';
  $("#p-invs").innerHTML=iv.length?iv.map(rowBem).join(""):'<div class="empty">Toque em "+ Adicionar investimento" para colocar ações, CDB, corretora…</div>';

  if(opts.afterRender) opts.afterRender(items);
}
const ICONES={"Mercado":"🛒","Delivery e restaurantes":"🍔","Combustível e pedágio":"⛽","Seguro do carro":"🚗","Carro (outros)":"🔧","Casa":"🏠","Contas da casa":"💡","Compras":"🛍️","Beleza":"💅","Academia":"🏋️","Saúde":"🩺","Transporte (Uber)":"🚕","Lazer":"🎉","Viagem":"✈️","Dízimo e doações":"⛪","Assinaturas":"🔁","Trabalho e ferramentas":"🧰","Transferências (Zelle e outros)":"↔️","Saque em dinheiro":"💵","Taxas e juros":"⚠️","Outros":"•","Renda":"💰","Salário":"💼","Pagamento de fatura":"💳"};
const ic=c=>`<div class="ic">${ICONES[c]||"•"}</div>`;
const EMOJIS=["☕","🍔","🍕","🥪","🍣","🍽️","🥐","🍦","🍺","🛵","🛒","🥦","🍎","⛽","🚕","🚗","🛣️","🛡️","🏋️","💅","💇","💊","🩺","👕","👟","👜","💍","📦","🎁","🏠","💡","📶","📱","💻","📺","🎵","🎬","🎮","✈️","🏨","🐶","👶","📚","🔨","🧰","📮","💸","💵","💳","⚠️","💰","🎉","⛪","❤️","🧾","🔁","🤖","☁️","🖼️","📊","🌸","🎨","📈","🐷","🏦","🔑","🧘"];
const EMO_RE=[
  [/chatgpt|claude|openai|gemini/i,"🤖"],[/icloud|dropbox|google one/i,"☁️"],[/google photos|fotos/i,"🖼️"],[/rocket money/i,"📊"],
  [/natural cycles|\bflo\b/i,"🌸"],[/microsoft|office|word/i,"💻"],[/midjourney|canva|adobe/i,"🎨"],[/dashpass/i,"🛵"],[/kinvo|investimento/i,"📈"],[/keyconnect|car key/i,"🔑"],[/stresswatch/i,"🧘"],
  [/caf[eé]|starbucks|dunkin|coffee/i,"☕"],[/pizza/i,"🍕"],[/burger|hamb[uú]rg|mcdonald|wendy|five guys/i,"🍔"],[/subway|sandu[ií]|sandwich/i,"🥪"],
  [/sushi|japon/i,"🍣"],[/a[cç]a[ií]|sorvete|ice cream/i,"🍦"],[/padaria|bakery|p[aã]o/i,"🥐"],[/cerveja|bar\b|drink|vinho/i,"🍺"],
  [/doordash|uber ?eats|ifood|delivery|grubhub/i,"🛵"],[/almo[cç]o|jantar|restaurante|comida|lanche|snack|cafe\b|seabra/i,"🍽️"],
  [/mercado|walmart|fine ?fare|save ?smart|costco|aldi|shoprite|feira|grocery/i,"🛒"],[/gasolina|combust|posto|citgo|sunoco|wawa|shell|exxon|jersey gas|phillips|bj'?s fuel/i,"⛽"],
  [/uber|lyft|t[aá]xi/i,"🚕"],[/ezpass|ped[aá]gio|toll/i,"🛣️"],[/geico|seguro/i,"🛡️"],[/carro|mec[aâ]nic|oficina/i,"🚗"],
  [/academia|personal|fitness|gym|pilates|treino|betterme|befit|lyfta/i,"🏋️"],[/unha|manicure|gloss|sobrancelha|depila/i,"💅"],[/sal[aã]o|cabelo|cabeleir/i,"💇"],
  [/farm[aá]cia|rem[eé]dio|cvs|walgreens/i,"💊"],[/m[eé]dico|dentista|consulta|hospital/i,"🩺"],[/roupa|tommy|camis|zara|h&m|macy/i,"👕"],[/sapato|t[eê]nis|dsw|nike/i,"👟"],
  [/bolsa|pandora|joia|j[oó]ia|anel|brinco/i,"💍"],[/amazon/i,"📦"],[/presente|gift/i,"🎁"],[/aluguel|rent|apf|management/i,"🏠"],[/luz|energia|pse&?g|eletric/i,"💡"],
  [/internet|wifi|verizon|t-?mobile|celular|telefone/i,"📶"],[/netflix|disney|peacock|hallmark|hbo|youtube|faith/i,"📺"],[/spotify|m[uú]sica/i,"🎵"],
  [/cinema|filme/i,"🎬"],[/airbnb|hotel/i,"🏨"],[/passagem|voo|viagem|airline/i,"✈️"],[/pet|cachorro|gato|ra[cç][aã]o/i,"🐶"],
  [/home depot|lowe'?s|ferramenta|milwaukee|material|obra|piso/i,"🔨"],[/usps|correio|fedex|ups\b/i,"📮"],[/zelle|transfer|nu\b/i,"💸"],
  [/saque|cash|atm/i,"💵"],[/multa|juros|taxa|fee/i,"⚠️"],[/igreja|d[ií]zimo|oferta|missa|par[oó]quia|church|tithe|doa[cç][aã]o/i,"⛪"],[/apple|icloud|chatgpt|microsoft|midjourney|assinatura|prime/i,"🔁"],
  [/sal[aá]rio|cliente|pagamento|dep[oó]sito|recebi|renda/i,"💰"]
];
function emojiAuto(desc,cat,tipo){
  const d=desc||"";
  if(tipo==="deposito") return "🏧";
  if(tipo==="fatura") return "💳";
  if(tipo==="entrada") return /cheque|check/i.test(d)?"🧾":(cat==="Salário"||/sal[aá]rio/i.test(d))?"💼":"💰";
  for(const [re,e] of EMO_RE) if(re.test(d)) return e;
  return ICONES[cat]&&ICONES[cat]!=="•"?ICONES[cat]:"💸";
}
const emojiDe=i=>i.emoji||(i.t==="entrada"&&i.pag==="Cheque"?"🧾":emojiAuto(i.desc,i.cat,i.t));
const icE=e=>`<div class="ic">${esc(e)}</div>`;
function montarGrade(grid,atual,onPick){
  grid.innerHTML=`<button type="button" class="auto" data-e="">✨ Automático (escolhe pelo nome)</button>`+EMOJIS.map(e=>`<button type="button" data-e="${e}" class="${e===atual?"on":""}">${e}</button>`).join("");
  grid.onclick=ev=>{const b=ev.target.closest("button");if(!b)return;onPick(b.dataset.e);grid.classList.add("hide")};
}
// ---------- SALÁRIO ----------
const ehSalario=i=>i.t==="entrada"&&!i.oculto&&!i.ignorar&&(i.cat==="Salário"||/sal[aá]rio/i.test(i.desc||""));
function formaRecebimento(i){
  const d=(i.desc||"").toLowerCase();
  if(i.pag==="Cheque"||/cheque|check/.test(d)) return "Cheque";
  if(i.pag==="Zelle"||/zelle/.test(d)) return "Zelle";
  if(i.pag==="Dinheiro"||/atm|cash|dinheiro/.test(d)) return "Dinheiro";
  return i.pag||"Outro";
}
const nomeMesC=m=>{const[y,mm]=m.split("-").map(Number);return MESES[mm-1][0].toUpperCase()+MESES[mm-1].slice(1)+(y!==new Date().getFullYear()?" "+y:"")};
function abrirSalario(){
  const sal=items.filter(ehSalario);
  const porMes={};
  sal.forEach(i=>{const m=(i.data||"").slice(0,7); if(!m) return; (porMes[m]=porMes[m]||{total:0,f:{},n:0}); porMes[m].total+=(+i.valor||0); porMes[m].n++; const f=formaRecebimento(i); porMes[m].f[f]=(porMes[m].f[f]||0)+(+i.valor||0);});
  const meses=Object.keys(porMes).sort().reverse();
  const max=Math.max(1,...meses.map(m=>porMes[m].total));
  const media=meses.length?meses.reduce((s,m)=>s+porMes[m].total,0)/meses.length:0;
  const ic={Cheque:"🧾",Zelle:"💸",Dinheiro:"💵"};
  form.innerHTML=`<h3>💼 Salário</h3>
    ${meses.length?`<div class="note" style="margin:0 0 12px">Média por mês: <b style="color:var(--ink)">${money(media)}</b></div>`+meses.map(m=>`<div class="card" style="margin-bottom:8px;padding:12px 14px"><div class="catrow" style="margin:0"><b>${esc(nomeMesC(m))}</b><b style="color:var(--accent)">${money(porMes[m].total)}</b></div><div class="bar"><i style="width:${Math.max(3,porMes[m].total/max*100)}%"></i></div><div class="note">${Object.entries(porMes[m].f).sort((a,b)=>b[1]-a[1]).map(([f,v])=>`${ic[f]||"💰"} ${esc(f)}: ${money(v)}`).join(" · ")}</div></div>`).join(""):`<div class="empty">Ainda não tem nada marcado como Salário. Ao lançar uma entrada, escolha a categoria <b>Salário</b>.</div>`}
    <div class="note">Entra aqui tudo que estiver na categoria <b>Salário</b> (ou com "salário" no nome), seja cheque, Zelle ou dinheiro.</div>
    <div class="btns"><button type="button" class="btn sec" id="sal-fechar">Fechar</button><button type="button" class="btn pri" id="sal-novo">+ Lançar salário</button></div>`;
  $("#sal-fechar").onclick=fechar;
  $("#sal-novo").onclick=()=>abrir("gasto",null,{t:"entrada",cat:"Salário",desc:"Salário"});
  bg.style.display="block"; requestAnimationFrame(()=>sheet.classList.add("open"));
}

function rowMov(g){
  if(g.t==="deposito") return `<button type="button" class="row" data-edit="${esc(g.id)}">${icE(g.emoji||"🏧")}<div class="main"><div class="t">${esc(g.desc||"Depósito no banco")}</div><div class="s">Depósito · ${esc(g.cat||"")} · ${fmtData(parse(g.data))}${g.conferido?' · <span style="color:var(--accent)">✓ no extrato</span>':""}</div></div><div class="amt" style="color:var(--muted)">${money(+g.valor)}<small>não é entrada nova</small></div></button>`;
  if(g.t==="entrada") return `<button type="button" class="row" data-edit="${esc(g.id)}">${icE(emojiDe(g))}<div class="main"><div class="t">${esc(g.desc||"Entrada")}</div><div class="s">${esc(g.pag||"")} · ${fmtData(parse(g.data))}${g.conferido?' · <span style="color:var(--accent)">'+(g.pag==="Cheque"?"✓ depositado":"✓ no extrato")+'</span>':""}</div></div><div class="amt" style="color:var(--accent)">+${money(+g.valor)}</div></button>`;
  if(g.t==="fatura") return `<button type="button" class="row dim" data-edit="${esc(g.id)}">${icE(emojiDe(g))}<div class="main"><div class="t">${esc(g.desc)}</div><div class="s">Pagamento de fatura (não conta como gasto) · ${fmtData(parse(g.data))}</div></div><div class="amt">${money(+g.valor)}</div></button>`;
  return `<button type="button" class="row" data-edit="${esc(g.id)}">${icE(emojiDe(g))}<div class="main"><div class="t">${esc(g.desc||g.cat)}</div><div class="s">${esc(g.cat||"")} · ${esc(g.pag||"")} · ${fmtData(parse(g.data))}${g.conferido?' · <span style="color:var(--accent)">✓ no extrato</span>':""}</div></div><div class="amt">${money(+g.valor)}</div></button>`;
}

// Importa lançamentos do extrato sem duplicar o que já foi lançado à mão
// Um lançamento seu (manual) e um do extrato são o mesmo?
function mesmoLancamento(m,e){
  if(m.t!==e.t||Math.abs((+m.valor)-(+e.valor))>=0.01) return false;
  const dm=parse(m.data), de=parse(e.data); if(!dm||!de) return false;
  const d=(e.desc||"").toLowerCase();
  const conta=m.pag===e.pag||(m.pag==="Zelle"&&/zelle/.test(d))||(m.pag==="Cheque"&&/cheque|check/.test(d));
  if(!conta) return false;
  const dif=(de-dm)/864e5;
  if(m.pag==="Cheque") return dif>=-1&&dif<=12;
  return Math.abs(dif)<=5;
}
// Confere tudo de novo: liga cada lançamento seu ao do extrato mais próximo e esconde a cópia do extrato
async function reconciliar(lista){
  const L=lista||items;
  const tt=i=>i.t==="gasto"||i.t==="entrada"||i.t==="deposito";
  const M=L.filter(i=>tt(i)&&i.origem!=="extrato"&&!i.ignorar);
  const E=L.filter(i=>tt(i)&&i.origem==="extrato"&&!i.ignorar);
  const pares=[];
  for(const m of M) for(const e of E) if(mesmoLancamento(m,e)) pares.push([Math.abs(parse(e.data)-parse(m.data)),m,e]);
  pares.sort((a,b)=>a[0]-b[0]);
  const mParaE=new Map(), eUsado=new Set();
  for(const [,m,e] of pares){ if(mParaE.has(m.id)||eUsado.has(e.id)) continue; mParaE.set(m.id,e.id); eUsado.add(e.id); }
  let mud=0;
  for(const m of M){
    const xid=mParaE.get(m.id)||null;
    if(!!m.conferido!==!!xid||(m.extratoId||null)!==xid){ const {id,...r}=m; await store.save(id,Object.assign({},r,{conferido:!!xid,extratoId:xid})); mud++; }
  }
  for(const e of E){
    const oc=eUsado.has(e.id);
    if(!!e.oculto!==oc){ const {id,...r}=e; await store.save(id,Object.assign({},r,{oculto:oc})); mud++; }
  }
  return {conferidos:eUsado.size,mudancas:mud,usados:eUsado};
}

// Importa lançamentos do extrato sem duplicar o que já foi lançado à mão
async function importarComConferencia(pares,prog){
  const existe=new Set(items.map(i=>i.id));
  const novos=pares.filter(([id])=>!existe.has(id));
  if(novos.length) await store.bulk(novos,prog);
  const novosIds=new Set(novos.map(([id])=>id));
  const junto=[...items.filter(i=>!novosIds.has(i.id)),...novos.map(([id,o])=>Object.assign({id},o))];
  const r=await reconciliar(junto);
  const conf=novos.filter(([id])=>r.usados.has(id)).length;
  return {novos:novos.length-conf,conferidos:conf};
}

async function importarExtratos(){
  if(importando) return; importando=true; render();
  try{
    const r=await fetch(opts.extratoUrl); const lista=await r.json();
    const pares=lista.map((o,i)=>["x"+String(i+1).padStart(3,"0"),o]);
    await importarComConferencia(pares,(feito)=>{const p=$("#imp-prog"); if(p) p.textContent=feito+" de "+pares.length});
    mes=ultimoMesComDados();
  }catch(e){ const p=$("#imp-prog"); if(p) p.textContent="Não consegui importar agora. Tente de novo."; }
  importando=false; render();
}

// ---------- NAVEGAÇÃO ----------
document.querySelectorAll("nav.tabs button").forEach(b=>b.onclick=()=>show(b.dataset.v));
let jaAbriuGastos=false;
function show(v){
  view=v;
  if(v==="gastos"&&!jaAbriuGastos){ jaAbriuGastos=true; const temMesAtual=items.some(i=>(i.t==="gasto"||i.t==="entrada")&&(i.data||"").slice(0,7)===mesDe(new Date())); if(!temMesAtual) mes=ultimoMesComDados(); render(); }
  ["inicio","gastos","assin","patr"].forEach(k=>$("#v-"+k).classList.toggle("hide",k!==v));
  document.querySelectorAll("nav.tabs button").forEach(b=>b.classList.toggle("on",b.dataset.v===v));
  window.scrollTo(0,0);
}
if($("#card-sal")) $("#card-sal").onclick=abrirSalario;
if($("#card-gastos")) $("#card-gastos").onclick=()=>{ show("gastos"); };
$("#m-prev").onclick=()=>{const[y,m]=mes.split("-").map(Number);mes=mesDe(new Date(y,m-2,1));render()};
$("#m-next").onclick=()=>{const[y,m]=mes.split("-").map(Number);mes=mesDe(new Date(y,m,1));render()};
$("#a-filtro").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;filtro=b.dataset.f;document.querySelectorAll("#a-filtro .chip").forEach(c=>c.classList.toggle("on",c===b));render()};
$("#g-contas").onclick=e=>{const b=e.target.closest(".chip");if(!b)return;contaFiltro=b.dataset.conta;render()};
document.addEventListener("click",e=>{const r=e.target.closest("[data-edit]");if(r){const it=items.find(i=>i.id===r.dataset.edit);if(it)abrir(it.t,it)}});
if($("#add-econ")) $("#add-econ").onclick=()=>abrir("bem",null,{tipo:"Economia"});
if($("#add-meta")) $("#add-meta").onclick=()=>abrir("meta",null,{tipo:"juntar"});
if($("#add-inv")) $("#add-inv").onclick=()=>abrir("bem",null,{tipo:"Investimento"});
if($("#add-assin")) $("#add-assin").onclick=()=>abrir("assin");
$("#fab").onclick=()=>{ if(view==="assin") abrir("assin"); else if(view==="patr") abrir("bem"); else abrir("gasto"); };

// ---------- FORMULÁRIO ----------
const sheet=$("#sheet"), bg=$("#sheet-bg"), form=$("#form");
function fechar(){sheet.classList.remove("open");setTimeout(()=>bg.style.display="none",200)}
bg.onclick=fechar;
const opts_=(arr,sel)=>{const a=arr.includes(sel)||!sel?arr:[...arr,sel];return a.map(o=>`<option ${o===sel?"selected":""}>${esc(o)}</option>`).join("")};
function seg(name,vals,sel){return `<div class="seg" data-seg="${name}">${vals.map(([v,l])=>`<button type="button" data-val="${esc(v)}" class="${v===sel?"on":""}">${esc(l)}</button>`).join("")}</div><input type="hidden" name="${name}" value="${esc(sel)}">`}

let editando=null, tipoForm=null, apagarArmado=false;
function abrir(t,it,pre){
  editando=it||null; tipoForm=(t==="entrada"||t==="fatura"||t==="deposito")?"gasto":t; apagarArmado=false; const v=it||pre||{};
  let html="";
  if(tipoForm==="gasto"){
    const tipo=v.t||"gasto";
    html=`<h3>${it?"Editar lançamento":"Novo lançamento"}</h3>
    <label>Tipo</label>${seg("tipo",[["gasto","Gasto"],["entrada","Entrada"],["deposito","Depósito"],["fatura","Pag. fatura"]],tipo)}
    <label>Valor ($)</label><input name="valor" type="number" inputmode="decimal" step="0.01" required value="${esc(v.valor??"")}">
    <label>Descrição</label><div class="descrow"><button type="button" class="emobtn" id="f-emoji">${esc(v.emoji||emojiAuto(v.desc,v.cat,tipo))}</button><input name="desc" id="f-desc" placeholder="Ex.: almoço, mercado, salário" value="${esc(v.desc||"")}"></div>
    <div class="emogrid hide" id="f-grid" style="margin-top:8px"></div><input type="hidden" name="emoji" value="${esc(v.emoji||"")}">
    <label>Categoria</label><select name="cat" id="f-cat">${opts_(tipo==="entrada"?CATS_ENTRADA:tipo==="deposito"?MOTIVOS_DEP:tipo==="fatura"?["Pagamento de fatura"]:CATS,v.cat||(tipo==="entrada"?"Salário":tipo==="deposito"?MOTIVOS_DEP[0]:"Mercado"))}</select>
    <label>Conta / forma de pagamento</label><select name="pag">${opts_(CONTAS,v.pag||"Dinheiro")}</select>
    <label>Data</label><input name="data" type="date" required value="${esc(v.data||iso(new Date()))}">`;
  } else if(t==="assin"){
    html=`<h3>${it?"Assinatura":"Nova assinatura"}</h3>
    <label>Status</label>${seg("status",[["ativa","Ativa"],["cancelar","Vou cancelar"],["cancelada","Cancelada"]],v.status||"ativa")}
    <label>Nome</label><div class="descrow"><button type="button" class="emobtn" id="f-emoji">${esc(v.emoji||emojiAuto(v.nome,"Assinaturas","gasto"))}</button><input name="nome" id="f-desc" required value="${esc(v.nome||"")}"></div>
    <div class="emogrid hide" id="f-grid" style="margin-top:8px"></div><input type="hidden" name="emoji" value="${esc(v.emoji||"")}">
    <div class="two"><div><label>Valor ($)</label><input name="valor" type="number" inputmode="decimal" step="0.01" min="0" required value="${esc(v.valor??"")}"></div>
    <div><label>Frequência</label><select name="freq">${opts_(["Mensal","Anual"],v.freq||"Mensal")}</select></div></div>
    <label>Onde é cobrada</label><input name="onde" placeholder="Apple, cartão, débito…" value="${esc(v.onde||"")}">
    <label>Próxima cobrança</label><input name="prox" type="date" value="${esc(v.prox||"")}">
    <label>Observação</label><input name="obs" value="${esc(v.obs||"")}">`;
  } else if(t==="meta"){
    const tp=v.tipo||"juntar";
    html=`<h3>${it?"Meta":"Nova meta"}</h3>
    <label>Tipo de meta</label>${seg("tipo",[["juntar","🐷 Juntar dinheiro"],["compra","🚗 Comprar parcelado"]],tp)}
    <label>Nome</label><div class="descrow"><button type="button" class="emobtn" id="f-emoji">${esc(emojiMeta(v))}</button><input name="nome" id="f-desc" required placeholder="Ex.: Carro, Reserva de emergência" value="${esc(v.nome||"")}"></div>
    <div class="emogrid hide" id="f-grid" style="margin-top:8px"></div><input type="hidden" name="emoji" value="${esc(v.emoji||"")}">
    <label>Moeda</label>${seg("moeda",[["USD","🇺🇸 Dólar (US$)"],["BRL","🇧🇷 Real (R$)"]],v.moeda||"USD")}
    <div class="two"><div><label id="l-alvo">${tp==="compra"?"Entrada":"Quero juntar"}</label><input name="alvo" type="number" inputmode="decimal" step="0.01" min="0" required value="${esc(v.alvo??"")}"></div>
    <div><label>Já tenho</label><input name="tem" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(v.tem??"")}"></div></div>
    ${it?`<label>Guardei mais agora</label><input name="mais" type="number" inputmode="decimal" step="0.01" placeholder="Soma ao que você já tem" value="">`:""}
    <label>Até quando (opcional)</label><input name="prazo" type="date" value="${esc(v.prazo||"")}">
    <div id="f-compra" class="${tp==="compra"?"":"hide"}">
      <label>Preço total (opcional)</label><input name="total" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(v.total||"")}">
      <div class="two"><div><label>Parcela por mês</label><input name="parcela" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(v.parcela||"")}"></div>
      <div><label>Nº de parcelas</label><input name="nParcelas" type="number" inputmode="numeric" step="1" min="0" value="${esc(v.nParcelas||"")}"></div></div>
    </div>`;
  } else {
    html=`<h3>${it?"Atualizar":"Adicionar economia ou investimento"}</h3>
    <label>Tipo</label>${seg("tipo",[["Economia","Guardado"],["Investimento","Investido"]],v.tipo||"Economia")}
    <label>Moeda</label>${seg("moeda",[["USD","🇺🇸 Dólar (US$)"],["BRL","🇧🇷 Real (R$)"]],v.moeda||"USD")}
    <label>Nome</label><input name="nome" required placeholder="Ex.: Reserva de emergência, Ações, Nubank" value="${esc(v.nome||"")}">
    <label>Valor atual (na moeda escolhida)</label><input name="valor" type="number" inputmode="decimal" step="0.01" required value="${esc(v.valor??"")}">
    <label>Onde está</label><input name="onde" placeholder="Banco, corretora, em casa…" value="${esc(v.onde||"")}">
    <label>Meta (opcional, mesma moeda)</label><input name="meta" type="number" inputmode="decimal" step="0.01" min="0" value="${esc(v.meta||"")}">`;
  }
  html+=`<div class="btns">${it?'<button type="button" class="btn del" id="b-del">Excluir</button>':""}<button type="button" class="btn sec" id="b-cancel">Fechar</button><button type="submit" class="btn pri">Salvar</button></div><div class="err" id="f-err"></div>`;
  form.innerHTML=html;
  form.querySelectorAll("[data-seg]").forEach(s=>s.onclick=e=>{
    const b=e.target.closest("button");if(!b)return;
    s.querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));
    form.elements[s.dataset.seg].value=b.dataset.val;
    if(tipoForm==="meta"&&s.dataset.seg==="tipo"){$("#f-compra").classList.toggle("hide",b.dataset.val!=="compra");$("#l-alvo").textContent=b.dataset.val==="compra"?"Entrada":"Quero juntar";}
    if(tipoForm==="gasto"&&s.dataset.seg==="tipo"){const c=$("#f-cat");const lst=b.dataset.val==="entrada"?CATS_ENTRADA:b.dataset.val==="deposito"?MOTIVOS_DEP:b.dataset.val==="fatura"?["Pagamento de fatura"]:CATS;c.innerHTML=opts_(lst,lst[0]);}
  });
  if(tipoForm==="meta"){
    const fe=$("#f-emoji"), fg=$("#f-grid");
    const atual=()=>emojiMeta({emoji:form.elements.emoji.value,nome:form.elements.nome.value,tipo:form.elements.tipo.value});
    fe.onclick=()=>{montarGrade(fg,form.elements.emoji.value,e=>{form.elements.emoji.value=e;fe.textContent=atual()});fg.classList.toggle("hide")};
    $("#f-desc").addEventListener("input",()=>{fe.textContent=atual()});
  }
  if(tipoForm==="assin"){
    const fe=$("#f-emoji"), fg=$("#f-grid");
    const atual=()=>form.elements.emoji.value||emojiAuto(form.elements.nome.value,"Assinaturas","gasto");
    fe.onclick=()=>{montarGrade(fg,form.elements.emoji.value,e=>{form.elements.emoji.value=e;fe.textContent=atual()});fg.classList.toggle("hide")};
    $("#f-desc").addEventListener("input",()=>{fe.textContent=atual()});
  }
  if(tipoForm==="gasto"){
    const fe=$("#f-emoji"), fg=$("#f-grid");
    const atual=()=>form.elements.emoji.value||emojiAuto(form.elements.desc.value,form.elements.cat.value,form.elements.tipo.value);
    fe.onclick=()=>{montarGrade(fg,form.elements.emoji.value,e=>{form.elements.emoji.value=e;fe.textContent=atual()});fg.classList.toggle("hide")};
    $("#f-desc").addEventListener("input",()=>{fe.textContent=atual()});
    form.elements.cat.addEventListener("change",()=>{fe.textContent=atual()});
  }
  $("#b-cancel").onclick=fechar;
  if(it) $("#b-del").onclick=apagar;
  bg.style.display="block"; requestAnimationFrame(()=>sheet.classList.add("open"));
}

let salvando=false;
form.onsubmit=async e=>{
  e.preventDefault(); if(salvando) return;
  if(!store.ready()){$("#f-err").textContent="Ainda não conectou. Espere um pouco e tente de novo.";return}
  const f=Object.fromEntries(new FormData(form).entries());
  let doc;
  if(tipoForm==="gasto") doc={t:f.tipo,valor:+f.valor,desc:f.desc.trim(),cat:f.cat,pag:f.pag,data:f.data,criado:editando?.criado||Date.now(),origem:editando?.origem||"app",emoji:f.emoji||""};
  else if(tipoForm==="assin") doc={t:"assin",nome:f.nome.trim(),valor:+f.valor,freq:f.freq,status:f.status,onde:f.onde.trim(),prox:f.prox||"",obs:f.obs.trim(),emoji:f.emoji||""};
  else if(tipoForm==="meta") doc={t:"meta",tipo:f.tipo,moeda:f.moeda||"USD",nome:f.nome.trim(),emoji:f.emoji||"",alvo:+f.alvo,valor:+f.alvo,tem:Math.round(((+f.tem||0)+(+f.mais||0))*100)/100,prazo:f.prazo||"",total:+f.total||0,parcela:+f.parcela||0,nParcelas:Math.round(+f.nParcelas||0),criado:editando?.criado||Date.now()};
  else doc={t:"bem",tipo:f.tipo,moeda:f.moeda||"USD",nome:f.nome.trim(),valor:+f.valor,onde:f.onde.trim(),meta:f.meta?+f.meta:0,atualizado:iso(new Date())};
  if(!isFinite(doc.valor)){$("#f-err").textContent="Coloque um valor válido.";return}
  salvando=true;
  try{ await store.save(editando?editando.id:null,doc); fechar(); }
  catch(err){$("#f-err").textContent=(err&&err.code==="quota_exceeded")?"Espaço cheio: apague alguns lançamentos antigos.":"Não consegui salvar. Tente de novo."}
  salvando=false;
};
async function apagar(){
  if(!apagarArmado){apagarArmado=true;$("#b-del").textContent="Toque de novo";return}
  try{await store.remove(editando.id);fechar()}catch(e){$("#f-err").textContent="Não consegui excluir. Tente de novo."}
}

// ---------- CATEGORIA AUTOMÁTICA ----------
const PALAVRAS=[
  [/caf[eé]|starbucks|almo[cç]o|jantar|lanche|pizza|restaurante|doordash|uber ?eats|ifood|subway|padaria|bakery|comida|mcdonald|burger|sorvete|a[cç]a[ií]/i,"Delivery e restaurantes"],
  [/mercado|supermercado|walmart|fine ?fare|save ?smart|target|costco|aldi|feira|shoprite|bj'?s(?! fuel)/i,"Mercado"],
  [/gasolina|combust|posto|citgo|sunoco|wawa|shell|exxon|ezpass|ped[aá]gio|jersey gas|phillips/i,"Combustível e pedágio"],
  [/uber|lyft|t[aá]xi|[oô]nibus|metr[oô]|trem|nj ?transit/i,"Transporte (Uber)"],
  [/geico|seguro/i,"Seguro do carro"],
  [/academia|personal|la fitness|gym|pilates/i,"Academia"],
  [/sal[aã]o|unha|cabelo|gloss|sobrancelha|depila|beleza|manicure/i,"Beleza"],
  [/farm[aá]cia|rem[eé]dio|m[eé]dico|dentista|cvs|walgreens|consulta/i,"Saúde"],
  [/aluguel|rent|luz|[aá]gua|internet|g[aá]s de casa|pse&g|conta de/i,"Contas da casa"],
  [/netflix|spotify|disney|apple|icloud|prime|assinatura|youtube/i,"Assinaturas"],
  [/home depot|lowe'?s|ferramenta|material|piso|obra/i,"Trabalho e ferramentas"],
  [/amazon|roupa|sapato|loja|shopping|tommy|pandora|presente/i,"Compras"],
  [/cinema|show|festa|bar|balada|passeio/i,"Lazer"],
  [/airbnb|hotel|passagem|voo|viagem/i,"Viagem"],
  [/zelle|transfer/i,"Transferências (Zelle e outros)"],
  [/d[ií]zimo|missa|igreja|oferta|doa[cç][aã]o|par[oó]quia|church|tithe/i,"Dízimo e doações"]
];
function adivinharCat(desc,tipo){
  if(tipo==="entrada"){
    const d=(desc||"").trim().toLowerCase();
    if(/sal[aá]rio|pagamento do trabalho|paycheck/.test(d)) return "Salário";
    const igual=d?[...items].filter(i=>i.t==="entrada"&&(i.desc||"").toLowerCase()===d).sort(ordemData)[0]:null;
    if(igual&&igual.cat) return igual.cat;
    return "Salário";
  }
  const d=(desc||"").trim().toLowerCase(); if(!d) return null;
  const igual=[...items].filter(i=>i.t==="gasto"&&(i.desc||"").toLowerCase()===d).sort(ordemData)[0];
  if(igual&&igual.cat) return igual.cat;
  for(const [re,c] of PALAVRAS) if(re.test(d)) return c;
  return null;
}
function adivinharConta(txt){
  const t=(txt||"").toLowerCase();
  if(/cheque|\bcheck\b/.test(t)) return "Cheque";
  if(/consumers/.test(t)) return "Cartão Consumers";
  if(/amazon/.test(t)&&/cart[aã]o/.test(t)) return "Cartão Amazon";
  if(/macy/.test(t)) return "Cartão Macy's";
  if(/santander.*cart[aã]o|cart[aã]o.*santander|3190/.test(t)) return "Santander cartão 3190";
  if(/d[eé]bito|santander/.test(t)) return "Santander conta corrente";
  if(/zelle/.test(t)) return "Zelle";
  if(/dinheiro|cash/.test(t)) return "Dinheiro";
  return null;
}

// ---------- TOAST ----------
let toastTimer=null;
function toast(msg,acao,fn){
  document.querySelectorAll(".toast").forEach(t=>t.remove());
  const t=document.createElement("div"); t.className="toast";
  const sp=document.createElement("span"); sp.textContent=msg; t.appendChild(sp);
  if(acao){const b=document.createElement("button");b.textContent=acao;b.onclick=()=>{t.remove();fn()};t.appendChild(b)}
  document.body.appendChild(t); clearTimeout(toastTimer); toastTimer=setTimeout(()=>t.remove(),5000);
}
async function salvarRapido(doc){
  const id="m"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
  await store.save(id,doc);
  return id;
}

// ---------- LANÇAR RÁPIDO ----------
const L={tipo:"gasto",cents:0,catManual:false,emoji:""};
function lEmoji(){ if(!$("#l-emoji")) return; if(L.tipo==="deposito"){$("#l-emoji").textContent=L.emoji||"🏧";return} let cat=$("#l-cat").value; if(cat==="Categoria…") cat=adivinharCat($("#l-desc").value,L.tipo)||""; $("#l-emoji").textContent=L.emoji||emojiAuto($("#l-desc").value,cat,L.tipo); }
const elL=$("#lancar");
function fillSelect(sel,lista,val){sel.innerHTML=lista.map(o=>`<option ${o===val?"selected":""}>${esc(o)}</option>`).join("")}
function ultimaConta(){const u=[...items].filter(i=>i.t==="gasto"&&i.origem==="app").sort(ordemData)[0];return (u&&u.pag)||"Dinheiro"}
function lRender(){
  const v=$("#l-valor"); v.textContent=money(L.cents/100); v.classList.toggle("zero",L.cents===0);
  $("#l-ok").disabled=L.cents===0;
  $("#l-ok").textContent=L.tipo==="entrada"?"Lançar entrada":L.tipo==="deposito"?"Registrar depósito":"Lançar gasto";
  elL.querySelectorAll(".tipo button").forEach(b=>b.classList.toggle("on",b.dataset.tipo===L.tipo));
}
function abrirLancar(){
  if(!elL) return;
  L.tipo="gasto"; L.cents=0; L.catManual=false; L.emoji=""; if($("#l-grid")) $("#l-grid").classList.add("hide");
  $("#l-desc").value="";
  fillSelect($("#l-cat"),["Categoria…",...CATS],"Categoria…");
  fillSelect($("#l-conta"),CONTAS,ultimaConta());
  lRender(); lEmoji(); elL.classList.add("open");
}
function fecharLancar(){ elL.classList.remove("open"); if(location.hash==="#lancar") history.replaceState(null,"",location.pathname+location.search); }
if(elL){
  $("#b-plus").onclick=abrirLancar;
  $("#l-x").onclick=fecharLancar;
  elL.querySelectorAll(".tipo button").forEach(b=>b.onclick=()=>{
    L.tipo=b.dataset.tipo;
    if(L.tipo==="deposito"){ fillSelect($("#l-cat"),MOTIVOS_DEP,MOTIVOS_DEP[0]); fillSelect($("#l-conta"),CONTAS_BANCO,CONTAS_BANCO[0]); }
    else { fillSelect($("#l-cat"),L.tipo==="entrada"?CATS_ENTRADA:["Categoria…",...CATS],L.tipo==="entrada"?"Salário":"Categoria…"); fillSelect($("#l-conta"),CONTAS,ultimaConta()); }
    L.catManual=false; lRender(); lEmoji();
  });
  $("#l-teclado").onclick=e=>{
    const b=e.target.closest("button"); if(!b) return;
    if(b.dataset.k==="del") L.cents=Math.floor(L.cents/10);
    else { const d=b.textContent; const n=L.cents*(d==="00"?100:10)+(d==="00"?0:+d); if(n<1e9) L.cents=n; }
    if(navigator.vibrate) try{navigator.vibrate(8)}catch(_){}
    lRender();
  };
  $("#l-desc").oninput=()=>{ if(!L.catManual&&L.tipo!=="deposito"){ const c=adivinharCat($("#l-desc").value,L.tipo); if(c) $("#l-cat").value=c; } lEmoji(); };
  $("#l-emoji").onclick=()=>{ const g=$("#l-grid"); montarGrade(g,L.emoji,e=>{L.emoji=e;lEmoji()}); g.classList.toggle("hide"); };
  $("#l-desc").onkeydown=e=>{ if(e.key==="Enter"){ e.preventDefault(); e.target.blur(); } };
  $("#l-cat").onchange=()=>{L.catManual=true;lEmoji()};
  $("#l-mais").onclick=()=>{ const v=L.cents?L.cents/100:""; const desc=$("#l-desc").value; fecharLancar(); abrir("gasto",null,{t:L.tipo,valor:v,desc,emoji:L.emoji}); };
  $("#l-ok").onclick=async()=>{
    if(!store.ready()){toast("Ainda conectando… tente de novo em instantes.");return}
    let cat=$("#l-cat").value; if(cat==="Categoria…") cat=adivinharCat($("#l-desc").value,L.tipo)||(L.tipo==="entrada"?"Renda":"Outros");
    const dsc=$("#l-desc").value.trim()||(L.tipo==="deposito"?"Depósito — "+cat.toLowerCase():"");
    const doc={t:L.tipo,valor:L.cents/100,desc:dsc,cat,pag:$("#l-conta").value,data:iso(new Date()),criado:Date.now(),origem:"app",emoji:L.emoji||""};
    $("#l-ok").disabled=true;
    try{ const id=await salvarRapido(doc); fecharLancar(); toast((L.tipo==="entrada"?"Entrada de ":L.tipo==="deposito"?"Depósito de ":"Gasto de ")+money(doc.valor)+" lançado","Desfazer",()=>store.remove(id)); }
    catch(_){ toast("Não consegui salvar. Tente de novo."); lRender(); }
  };
}

// ---------- ASSISTENTE ----------
const elC=$("#chat");
const NOME_A=opts.assistente||"Lumi";
const SUGS=["Qual meu saldo?","Quanto gastei este mês?","Gastei 20 no café","Próximas cobranças","Quanto gastei com delivery?","Maiores gastos do mês","Quanto pago de assinaturas?"];
let conversaIniciada=false;
function bolha(txt,quem,acao){
  const d=document.createElement("div"); d.className="msg "+(quem==="eu"?"eu":"ela"); d.textContent=txt;
  if(acao){const b=document.createElement("button");b.className="acao";b.textContent=acao.rotulo;b.onclick=()=>{b.remove();acao.fn()};d.appendChild(b)}
  $("#c-msgs").appendChild(d); $("#c-msgs").scrollTop=1e9;
}
function abrirChat(){
  if(!elC) return;
  elC.classList.add("open");
  if(!conversaIniciada){
    conversaIniciada=true;
    const h=new Date().getHours(); const sauda=h<12?"Bom dia":h<18?"Boa tarde":"Boa noite";
    bolha(`${sauda}${opts.nome?", "+opts.nome:""}! Eu sou a ${NOME_A}. Posso te dizer seu saldo, quanto você gastou, quais cobranças estão chegando, ou anotar um gasto, é só escrever "gastei 15 no almoço".`,"ela");
  }
  $("#c-sugs").innerHTML=SUGS.map(s=>`<button type="button">${esc(s)}</button>`).join("");
}
function fecharChat(){ elC.classList.remove("open"); if(location.hash==="#assistente") history.replaceState(null,"",location.pathname+location.search); }
if(elC){
  $("#b-ask").onclick=abrirChat;
  $("#c-x").onclick=fecharChat;
  $("#c-sugs").onclick=e=>{const b=e.target.closest("button"); if(b) perguntar(b.textContent)};
  $("#c-form").onsubmit=e=>{e.preventDefault(); const t=$("#c-in").value.trim(); if(!t) return; $("#c-in").value=""; perguntar(t)};
}

const MESES_RE=MESES.map(m=>m.normalize("NFD").replace(/[̀-ͯ]/g,""));
const semAcento=s=>s.normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
function mesDaFrase(t){
  const n=new Date();
  if(/m[eê]s passado|ultimo m[eê]s/.test(t)) return mesDe(new Date(n.getFullYear(),n.getMonth()-1,1));
  for(let i=0;i<12;i++){ if(new RegExp("\\b"+MESES_RE[i]+"\\b").test(t)){ const y=i>n.getMonth()?n.getFullYear()-1:n.getFullYear(); return y+"-"+pad(i+1);} }
  return mesDe(n);
}
const nomeMes=m=>{const[y,mm]=m.split("-").map(Number);return MESES[mm-1]+(y!==new Date().getFullYear()?" de "+y:"")};
function lerValor(t){ const m=t.match(/\$?\s*(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)/); if(!m) return null;
  let v=m[1]; if(/[.,]\d{1,2}$/.test(v)){ v=v.replace(/[.,](\d{1,2})$/,"#$1").replace(/[.,]/g,"").replace("#","."); } else v=v.replace(/[.,]/g,""); return {v:parseFloat(v),raw:m[0]}; }

function perguntar(txt){
  bolha(txt,"eu");
  setTimeout(()=>responder(txt),250);
}
async function responder(txt){
  const t=semAcento(txt);
  const gastos=of("gasto"), entradas=of("entrada"), assins=of("assin"), bens=of("bem");
  const ativas=assins.filter(a=>a.status!=="cancelada");

  // Depósito no banco
  if(/\b(depositei|deposito de|fiz um deposito)\b/.test(t)&&lerValor(t)){
    const {v}=lerValor(txt);
    const motivo=/salario|semana/.test(t)?MOTIVOS_DEP[0]:/cartao|pagar|conta|fatura/.test(t)?MOTIVOS_DEP[1]:/guardad|reserva/.test(t)?MOTIVOS_DEP[2]:MOTIVOS_DEP[3];
    if(!store.ready()){bolha("Ainda estou conectando, tente de novo em instantes.","ela");return}
    try{
      const id=await salvarRapido({t:"deposito",valor:v,desc:"Depósito — "+motivo.toLowerCase(),cat:motivo,pag:"Santander conta corrente",data:iso(new Date()),criado:Date.now(),origem:"app",emoji:"🏧"});
      bolha(`Anotado 🏧\nDepósito de ${money(v)} no Santander\nMotivo: ${motivo}\n(Não conta como dinheiro novo.)`,"ela",{rotulo:"Desfazer",fn:async()=>{await store.remove(id);bolha("Pronto, apaguei esse depósito.","ela")}});
    }catch(_){bolha("Não consegui salvar agora. Tente de novo.","ela")}
    return;
  }
  // Anotar gasto/entrada
  const ehGasto=/\b(gastei|paguei|comprei|anota|lanca|lancar|gasto de|saiu)\b/.test(t);
  const ehEntrada=/\b(recebi|ganhei|entrou|caiu|vendi)\b/.test(t);
  if((ehGasto||ehEntrada)&&lerValor(t)){
    const {v,raw}=lerValor(txt);
    const B=w=>new RegExp("(?<![\\p{L}\\p{N}])(?:"+w+")(?![\\p{L}\\p{N}])","giu");
    let desc=txt.replace(raw,"")
      .replace(B("cart[aã]o|d[eé]bito|dinheiro|cash|cheque|check|consumers|amazon|santander|macy'?s|zelle|3190"),"")
      .replace(B("gastei|paguei|comprei|anota|lança|lanca|lançar|lancar|gasto de|saiu|recebi|ganhei|entrou|caiu|vendi|dólares|dolares|reais|dollars?|bucks|hoje|ontem"),"")
      .replace(B("no|na|num|numa|em|de|do|da|com|pra|para|pro|um|uma|o|a|e"),"").replace(/\s+/g," ").trim();
    desc=desc.charAt(0).toUpperCase()+desc.slice(1);
    const tipo=ehEntrada&&!ehGasto?"entrada":"gasto";
    const cat=adivinharCat(desc,tipo)||(tipo==="entrada"?"Renda":"Outros");
    const conta=adivinharConta(txt)||"Dinheiro";
    if(!store.ready()){bolha("Ainda estou conectando, tente de novo em instantes.","ela");return}
    try{
      const id=await salvarRapido({t:tipo,valor:v,desc,cat,pag:conta,data:iso(new Date()),criado:Date.now(),origem:"app"});
      bolha(`Anotado ✅\n${tipo==="entrada"?"Entrada":"Gasto"} de ${money(v)}${desc?" — "+desc:""}\nCategoria: ${cat} · ${conta}`,"ela",{rotulo:"Desfazer",fn:async()=>{await store.remove(id);bolha("Pronto, apaguei esse lançamento.","ela")}});
    }catch(_){bolha("Não consegui salvar agora. Tente de novo.","ela")}
    return;
  }

  // Cancelei X
  const mc=t.match(/\bcancelei\s+(?:o |a |os |as )?(.+)/);
  if(mc){
    const alvo=mc[1].trim(); const a=assins.find(x=>semAcento(x.nome).includes(alvo)||alvo.includes(semAcento(x.nome).split(/[ —-]/)[0]));
    if(!a){bolha(`Não achei "${mc[1]}" nas suas assinaturas. Confira o nome na aba Assinaturas.`,"ela");return}
    const antes=Object.assign({},a); delete antes.id;
    await store.save(a.id,Object.assign({},antes,{status:"cancelada"}));
    bolha(`Marquei ${a.nome} como cancelada 🎉 Você economiza ${money(porAno(a))} por ano.`,"ela",{rotulo:"Desfazer",fn:async()=>{await store.save(a.id,antes);bolha("Voltei para como estava.","ela")}});
    return;
  }

  if(/\bmetas?\b|carro|falta para|quanto falta/.test(t)&&of("meta").length){
    const ms=of("meta"); const q=ms.filter(g=>t.includes(semAcento(g.nome||"").split(" ")[0]));
    const l=(q.length?q:ms).map(g=>{const x=infoMeta(g);const M=v=>fmtM(v,g.moeda);return `${emojiMeta(g)} ${g.nome}: tem ${M(x.tem)} de ${M(x.alvo)} (${Math.round(x.pct)}%)`+(x.falta>0?`\n   falta ${M(x.falta)}`+(x.porMes?`, guarde ${M(x.porMes)}/mês até ${mesAno(x.prazo)}`:""):" 🎉")+(g.tipo==="compra"&&+g.parcela>0?`\n   parcela depois: ${M(+g.parcela)}/mês`:"")});
    const sm=sobraMedia();
    bolha(l.join("\n\n")+(sm!=null?`\n\nSua sobra média: ${money(sm)}/mês.`:""),"ela"); return;
  }
  if(/guardad|economi|investid|patrimonio|reserva/.test(t)){
    bolha(`Guardado: ${duasTxt(bens.filter(b=>b.tipo!=="Investimento"))}\nInvestido: ${duasTxt(bens.filter(b=>b.tipo==="Investimento"))}\nTotal: ${duasTxt(bens)}${!bens.length?"\n\nVocê ainda não cadastrou nada na aba Patrimônio.":""}`,"ela");
    return;
  }
  const mes=mesDaFrase(t);
  const doMes=l=>l.filter(i=>(i.data||"").slice(0,7)===mes);
  const gM=doMes(gastos), eM=doMes(entradas);
  const totG=soma(gM), totE=soma(eM);
  const semDados=!gM.length&&!eM.length;
  const dica=()=>{ if(!semDados) return ""; const um=ultimoMesComDados(); return um!==mes?`\n(Ainda não tem lançamentos em ${nomeMes(mes)}. Seu último mês com dados é ${nomeMes(um)}: pergunte "quanto gastei em ${MESES[+um.slice(5)-1]}".)`:""; };

  if(/salario/.test(t)){
    const sal=items.filter(ehSalario).filter(i=>(i.data||"").slice(0,7)===mes);
    const f={}; sal.forEach(i=>{const k=formaRecebimento(i); f[k]=(f[k]||0)+(+i.valor||0)});
    bolha(`Salário em ${nomeMes(mes)}: ${money(soma(sal))}${Object.keys(f).length?"\n"+Object.entries(f).map(([k,v])=>`• ${k}: ${money(v)}`).join("\n"):""}`,"ela");
    return;
  }
  if(/saldo|sobrou|quanto (eu )?tenho|como (eu )?to|como estou|resumo/.test(t)){
    const s=totE-totG;
    bolha(`Em ${nomeMes(mes)}:\n• Entradas: ${money(totE)}\n• Gastos: ${money(totG)}\n• ${s>=0?"Sobrou":"Faltou"}: ${money(Math.abs(s))}\n\nGuardado: ${duasTxt(bens.filter(b=>b.tipo!=="Investimento"))}\nInvestido: ${duasTxt(bens.filter(b=>b.tipo==="Investimento"))}${dica()}`,"ela");
    return;
  }
  if(/cobranc|vai cobrar|vence|vencimento|proxim|chegando|debitar|descontar/.test(t)){
    const h=today(); const lim=new Date(h); lim.setDate(lim.getDate()+(/semana/.test(t)?7:30));
    const l=ativas.map(a=>({a,d:proxima(a)})).filter(x=>x.d&&x.d<=lim).sort((x,y)=>x.d-y.d);
    if(!l.length){bolha("Nenhuma cobrança de assinatura nesse período 🙌","ela");return}
    bolha("Próximas cobranças:\n"+l.map(({a,d})=>`• ${fmtData(d)} — ${a.nome} ${money(+a.valor)}${a.status==="cancelar"?" ⚠️ cancelar":""}`).join("\n")+`\n\nTotal: ${money(l.reduce((s,x)=>s+(+x.a.valor||0),0))}`,"ela");
    return;
  }
  if(/assinatura/.test(t)){
    const pm=ativas.reduce((s,a)=>s+porMes(a),0);
    const top=[...ativas].sort((a,b)=>porAno(b)-porAno(a)).slice(0,5);
    const canc=assins.filter(a=>a.status==="cancelada");
    bolha(`Você tem ${ativas.length} assinaturas ativas: ${money(pm)} por mês (${money(pm*12)} por ano).\n\nAs que mais pesam por ano:\n${top.map(a=>`• ${a.nome}: ${money(porAno(a))}`).join("\n")}${canc.length?`\n\nJá cancelou ${canc.length}, economizando ${money(canc.reduce((s,a)=>s+porAno(a),0))} por ano 👏`:""}`,"ela");
    return;
  }
  if(/maior(es)? gasto|onde (eu )?mais gast|top/.test(t)){
    const top=[...gM].sort((a,b)=>b.valor-a.valor).slice(0,5);
    if(!top.length){bolha(`Não tem gastos em ${nomeMes(mes)}.${dica()}`,"ela");return}
    bolha(`Maiores gastos de ${nomeMes(mes)}:\n${top.map(g=>`• ${g.desc||g.cat}: ${money(g.valor)}`).join("\n")}`,"ela");
    return;
  }
  if(/quanto|gastei|gasto|gastos/.test(t)){
    // categoria ou palavra específica
    const limpo=t.replace(new RegExp("\\b("+MESES_RE.join("|")+")\\b","g")," ").replace(/\b(este|esse|neste|nesse|deste|desse|ultimo)\s+mes\b|\bmes passado\b|\bmes\b/g," ").replace(/[?!.]/g," ").replace(/\s+/g," ").trim();
    const mm=limpo.match(/\b(?:gastei|gasto|gastos|paguei|dei|doei)\s+(?:com|em|no|na|de)\s+(.+)$/)||limpo.match(/\b(?:com|no|na)\s+(.+)$/);
    const resto=mm?mm[1].replace(/\s+(em|de|no|na)$/,"").trim():"";
    let alvo=null;
    if(resto&&resto.length>2&&!/^(gastei|gasto|gastos|quanto)$/.test(resto)){
      const cat=CATS.find(c=>semAcento(c).includes(resto)||resto.split(" ").some(w=>w.length>3&&semAcento(c).includes(w)))||adivinharCat(resto,"gasto");
      const porCat=cat?gM.filter(g=>g.cat===cat):[];
      const porDesc=gM.filter(g=>semAcento(g.desc||"").includes(resto));
      const l=porCat.length>=porDesc.length?porCat:porDesc;
      alvo=cat&&porCat.length>=porDesc.length?cat:resto;
      if(l.length||cat){ bolha(`Com ${alvo} em ${nomeMes(mes)}: ${money(soma(l))} (${l.length} lançamento${l.length===1?"":"s"}).${dica()}`,"ela"); return; }
    }
    const pc={}; gM.forEach(g=>pc[g.cat||"Outros"]=(pc[g.cat||"Outros"]||0)+(+g.valor||0));
    const top=Object.entries(pc).sort((a,b)=>b[1]-a[1]).slice(0,4);
    bolha(`Em ${nomeMes(mes)} você gastou ${money(totG)}.${top.length?"\n\nOnde mais foi:\n"+top.map(([c,v])=>`• ${c}: ${money(v)}`).join("\n"):""}${dica()}`,"ela");
    return;
  }
  if(/^(oi|ola|bom dia|boa tarde|boa noite|e ai|hey)\b/.test(t)){ bolha(`Oi${opts.nome?", "+opts.nome:""}! Em que posso ajudar?`,"ela"); return; }
  if(/obrigad|valeu/.test(t)){ bolha("Imagina! 💚","ela"); return; }
  bolha(`Ainda não sei responder isso 😅 Tente assim:\n• "Qual meu saldo?"\n• "Quanto gastei com mercado em outubro?"\n• "Gastei 35 no salão no cartão Consumers"\n• "Recebi 800 de cliente"\n• "Próximas cobranças"\n• "Cancelei o Spotify"`,"ela");
}

// ---------- ATALHOS (#lancar, #assistente) ----------
function rota(){ if(location.hash==="#lancar") abrirLancar(); else if(location.hash==="#assistente") abrirChat(); }
window.addEventListener("hashchange",rota);
setTimeout(rota,0);

render();
let jaConferiu=false;
store.subscribe(list=>{items=list;render();
  if(!jaConferiu&&store.ready()&&items.some(i=>i.origem==="extrato")){ jaConferiu=true; setTimeout(()=>reconciliar().catch(()=>{}),1500); }
});
return { render, abrir, abrirLancar, abrirChat, perguntar, importarComConferencia, reconciliar, getItems:()=>items };
}
