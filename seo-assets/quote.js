"use strict";
(() => {
 const root=document.querySelector("#prices"),form=document.querySelector("#quote-form"),search=document.querySelector("#model-search"),select=document.querySelector("#model-select"),status=document.querySelector("#quote-status"),results=document.querySelector("#quote-results");
 if(!root||!form)return;
 const api="https://mcp.smartshop.moscow/v1/quote";
 const kinds={smartphone:/смартфон|телефон|phone/i,laptop:/ноутбук|laptop|macbook/i,tablet:/планшет|tablet|ipad/i};
 const names={display:"Замена дисплея",battery:"Замена аккумулятора",charging:"Замена разъёма зарядки",camera:"Замена основной камеры",backglass:"Замена задней крышки",matrix:"Замена матрицы",keyboard:"Замена клавиатуры",trackpad:"Замена трекпада"};
 const tiers={original:"Оригинал",good_copy:"Аналог высокого качества",budget_copy:"Базовый аналог"};
 const money=new Intl.NumberFormat("ru-RU",{style:"currency",currency:"RUB",maximumFractionDigits:0});
 let models=[],seq=0;
 const norm=s=>String(s||"").toLowerCase().replace(/айф[оа]н/g,"iphone").replace(/самсунг/g,"samsung").replace(/сяоми/g,"xiaomi").replace(/редми/g,"redmi").replace(/поко/g,"poco").replace(/макбук/g,"macbook").replace(/айпад/g,"ipad").replace(/[^a-zа-яё0-9+]/g,"");
 async function request(payload){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),9000);
  try{const response=await fetch(api,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload),credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal});
  if(!response.ok)throw Error("HTTP "+response.status);const data=await response.json();if(data.currency!=="RUB")throw Error("currency");return data;}finally{clearTimeout(timer);}
 }
 function renderOptions(){
  const q=norm(search?.value),current=select.value;
  select.replaceChildren(new Option("Выберите модель",""));
  const matches=models.filter(m=>!q||[m.label,(m.brand||"")+" "+m.label,(m.brand||"")+" "+m.label.replace(/^Galaxy\s+/i,"")].some(s=>norm(s).includes(q))).slice(0,200);
  for(const m of matches) select.add(new Option(m.label,m.id));
  if(matches.some(m=>m.id===current))select.value=current;
  else if(matches.length===1)select.value=matches[0].id;
  status.textContent=matches.length?"Выберите устройство и нажмите «Показать цены»." : "Модель не найдена. Уточните стоимость у мастера.";
 }
 function add(tag,txt,parent,cls){const node=document.createElement(tag);node.textContent=txt;if(cls)node.className=cls;parent.append(node);return node;}
 async function show(id){
  if(!models.some(m=>m.id===id))return;
  const token=++seq;results.replaceChildren();status.textContent="Получаем цены…";
  try{
   const data=await request({action:"services",model:id});if(token!==seq)return;
   if(data.model!==id||!Array.isArray(data.services))throw Error("format");
   const selected=models.find(m=>m.id===id);let count=0;
   for(const service of data.services){
    if(!Object.hasOwn(names,service.id)||(root.dataset.service&&root.dataset.service!==service.id))continue;
    const valid=Object.entries(tiers).filter(([k])=>Number.isSafeInteger(service.prices?.[k])&&service.prices[k]>0);
    if(!valid.length)continue;
    add("h3",names[service.id],results);
    for(const [k,label] of valid){const row=add("div","",results,"price");add("span",label,row);add("b",money.format(service.prices[k]),row);count++;}
   }
   status.textContent=count?"Актуальные цены · "+selected.label:"Для выбранной модели и услуги нет готовой цены. Уточните у мастера.";
  }catch{if(token===seq)status.textContent="Прайс временно недоступен. Уточните стоимость у мастера.";}
 }
 async function init(){
  try{
   const data=await request({action:"catalog"});if(!Array.isArray(data.models))throw Error("catalog");
   const brand=root.dataset.brand?new RegExp(root.dataset.brand,"i"):null;
   const exact=root.dataset.model;
   models=data.models.filter(m=>typeof m.id==="string"&&typeof m.label==="string"&&m.label.trim()).filter(m=> exact ? m.id===exact || norm(m.label)===norm(exact) : kinds[root.dataset.type].test(String(m.type||""))&&(!brand||brand.test(m.label+" "+(m.brand||"")))).sort((a,b)=>a.label.localeCompare(b.label,"ru",{numeric:true}));
   if(exact&&models.length>1)models=models.filter(m=>m.id===exact);
   if(!models.length){status.textContent="Не удалось найти модель в актуальном каталоге. Уточните стоимость у мастера.";return;}
   form.hidden=false;renderOptions();
   if(exact&&models.length===1){select.value=models[0].id;await show(select.value);}
  }catch{status.textContent="Прайс временно недоступен. Уточните стоимость у мастера.";}
 }
 search?.addEventListener("input",()=>{seq++;results.replaceChildren();renderOptions();});
 select.addEventListener("change",()=>{seq++;results.replaceChildren();status.textContent="Нажмите «Показать цены».";});
 form.addEventListener("submit",e=>{e.preventDefault();if(select.value)show(select.value);});
 init();
})();
