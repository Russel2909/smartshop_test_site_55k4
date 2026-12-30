"use strict";
(async () => {
  if(!window.SSModelSearch)await import("/assets/model-search.js?v=1");
 const root=document.querySelector("#prices"),form=document.querySelector("#quote-form"),search=document.querySelector("#model-search"),select=document.querySelector("#model-select"),status=document.querySelector("#quote-status"),results=document.querySelector("#quote-results");
 if(!root||!form)return;
 const api="https://mcp.smartshop.moscow/v1/quote";
 const kinds={smartphone:/смартфон|телефон|phone/i,laptop:/ноутбук|laptop|macbook/i,tablet:/планшет|tablet|ipad/i};
 const names={display:"Замена дисплея",battery:"Замена аккумулятора",charging:"Замена разъёма зарядки",camera:"Замена основной камеры",backglass:"Замена задней крышки",matrix:"Замена матрицы",keyboard:"Замена клавиатуры",trackpad:"Замена трекпада"};
 const tiers={original:"Оригинал",good_copy:"Аналог высокого качества",budget_copy:"Базовый аналог"};
 const money=new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB",maximumFractionDigits:0});
 let models=[],seq=0;
 const tools=window.SSModelSearch, norm=tools.norm;
 let ambiguous=new Map(), optionLimit=200;
 const more=document.createElement("button");
 more.type="button";more.hidden=true;more.textContent="Показать ещё модели";
 select.after(more);
 more.addEventListener("click",()=>{optionLimit+=200;renderOptions();});
 const event=(name,source="live")=>window.dispatchEvent(new CustomEvent("ss:"+name,{detail:{source}}));
 function unresolved(model){return ambiguous.has(model.id);}
 async function request(payload){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{const response=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal});
  if(!response.ok)throw Error("HTTP "+response.status);const data=await response.json();if(data.currency!=="RUB")throw Error("currency");return data;}finally{clearTimeout(timer);}
 }
 function renderOptions(){
  const q=search?.value||"",current=select.value;
  select.replaceChildren(new Option("Выберите модель",""));
  let matches=models.filter(m=>tools.matches(q,tools.labels(m)));
  const fuzzy=!matches.length&&norm(q).length>=5;
  if(fuzzy)matches=models.filter(m=>tools.fuzzy(q,tools.labels(m)));
  const seen=new Set();
  matches=matches.filter(m=>{const key=ambiguous.get(m.id);if(!key)return true;if(seen.has(key))return false;seen.add(key);return true;});
  for(const m of matches.slice(0,optionLimit))select.add(new Option(tools.label(m)+(unresolved(m)?" — уточнить модификацию":""),m.id));
  if([...select.options].some(o=>o.value===current))select.value=current;
  else if(matches.length===1&&!fuzzy&&!unresolved(matches[0]))select.value=matches[0].id;
  more.hidden=matches.length<=optionLimit;
  more.textContent="Показать ещё · осталось "+Math.max(0,matches.length-optionLimit);
  status.textContent=matches.length?(fuzzy?"Возможно, вы имели в виду: ":"")+"Найдено: "+matches.length+". Выберите устройство.":"Модель не найдена. Уточните стоимость у мастера.";
 }
 function add(tag,txt,parent,cls){const node=document.createElement(tag);node.textContent=txt;if(cls)node.className=cls;parent.append(node);return node;}
 async function show(id){
  const selected=models.find(m=>m.id===id);if(!selected)return;
  const token=++seq;results.replaceChildren();
  if(unresolved(selected)){status.textContent="Нужно уточнить модификацию устройства у мастера. Не выбирайте цену по одинаковому названию.";return;}
  status.textContent="Получаем цены…";
  try{
   const data=await request({action:"services",model:id});if(token!==seq)return;
   if(data.model!==id||!Array.isArray(data.services))throw Error("format");
   let count=0;
   for(const service of data.services){
    if(!Object.hasOwn(names,service.id)||(root.dataset.service&&root.dataset.service!==service.id))continue;
    const valid=Object.entries(tiers).filter(([k])=>Number.isSafeInteger(service.prices?.[k])&&service.prices[k]>0);
    if(!valid.length)continue;
    add("h3",names[service.id],results);
    for(const [k,label] of valid){const row=add("div","",results,"price");add("span",label,row);add("b",money.format(service.prices[k]),row);count++;}
   }
   status.textContent=count?"Актуальные цены · "+tools.label(selected):"Для выбранной модели и услуги нет готовой цены. Уточните у мастера.";
   event(count?"price-view":"quote-unavailable");
  }catch{if(token===seq){status.textContent="Прайс временно недоступен. Уточните стоимость у мастера.";event("quote-unavailable");}}
 }
 async function init(){
  try{
   const data=await request({action:"catalog"});if(!Array.isArray(data.models))throw Error("catalog");
   ambiguous=tools.ambiguous(data.models);
   const brand=root.dataset.brand?new RegExp(root.dataset.brand,"i"):null;
   const exact=root.dataset.model;
   models=data.models.filter(m=>typeof m.id==="string"&&typeof m.label==="string"&&m.label.trim()).filter(m=> exact ? m.id===exact || norm(m.label)===norm(exact) : kinds[root.dataset.type].test(String(m.type||""))&&(!brand||brand.test(m.label+" "+(m.brand||"")))).sort((a,b)=>a.label.localeCompare(b.label,"ru",{numeric:true}));
   models=[...new Map(models.map(m=>[m.id,m])).values()];
   if(exact&&models.some(m=>m.id===exact))models=models.filter(m=>m.id===exact);
   if(!models.length){status.textContent="Не удалось найти модель в актуальном каталоге. Уточните стоимость у мастера.";return;}
   form.hidden=false;renderOptions();
   if(exact&&models.length===1){select.value=models[0].id;await show(select.value);}
  }catch{status.textContent="Прайс временно недоступен. Уточните стоимость у мастера.";event("quote-unavailable");}
 }
 search?.addEventListener("input",()=>{seq++;optionLimit=200;results.replaceChildren();renderOptions();});
 select.addEventListener("change",()=>{seq++;results.replaceChildren();status.textContent="Нажмите «Показать цены».";});
 form.addEventListener("submit",e=>{e.preventDefault();if(select.value)show(select.value);});
 init();
})();
