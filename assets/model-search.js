/* Shared public model search. No price calculation or guessed model variants. */
"use strict";
window.SSModelSearch = (() => {
  function words(value) {
    return String(value || "").toLowerCase()
      .replace(/айф[оа]н|аифон|iphonе|ipohne|айфн|ifone/g,"iphone")
      .replace(/сяоми|ксиаоми|сяом[ий]/g,"xiaomi")
      .replace(/хонор|онор/g,"honor").replace(/хуавей|хуавэй/g,"huawei")
      .replace(/поко/g,"poco").replace(/реалми/g,"realme")
      .replace(/виво/g,"vivo").replace(/оппо/g,"oppo")
      .replace(/гугл/g,"google").replace(/пиксель/g,"pixel")
      .replace(/макс/g,"max").replace(/про/g,"pro").replace(/мини/g,"mini")
      .replace(/плюс/g,"plus").replace(/ультра/g,"ultra").replace(/ноут/g,"note")
      .replace(/([самх])(?=\s*\d)/g,c=>({"с":"s","а":"a","м":"m","х":"x"}[c]))
      .replace(/x8б/g,"x8b")
      .replace(/самсунг/g,"samsung").replace(/галакси/g,"galaxy")
      .replace(/редми/g,"redmi").replace(/макбук/g,"macbook").replace(/айпад/g,"ipad")
      .replace(/[^a-zа-яё0-9+]+/g," ").trim().split(/\s+/).filter(Boolean);
  }
  const norm = value => words(value).join("");
  function oneTypo(a,b) {
    if (Math.abs(a.length-b.length)>1 || a.replace(/[^0-9+]/g,"")!==b.replace(/[^0-9+]/g,"")) return false;
    let i=0;
    while(i<a.length && a[i]===b[i]) i++;
    if(a.length!==b.length) return a.length>b.length ? a.slice(i+1)===b.slice(i) : a.slice(i)===b.slice(i+1);
    return a.slice(i+1)===b.slice(i+1) || (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
  }
  function matches(value, labels) {
    const q=norm(value), tokens=words(value);
    if(!q)return !String(value||"").trim();
    return labels.some(label=>{
      const w=words(label);
      return norm(label).includes(q) || tokens.every(t=>w.some(k=>/\d/.test(t)?k===t:k.startsWith(t)));
    });
  }
  const fuzzy=(value,labels)=>norm(value).length>=5 && labels.some(label=>oneTypo(norm(value),norm(label)));
  function label(model) {
    const title=model.label||model.title;
    if(model.id==="redmi-note-12"&&!/\b4g\b/i.test(title)) return title+" 4G";
    return title;
  }
  function labels(model) {
    const title=label(model),brand=model.brand||"";
    return [title,brand+" "+title,title.replace(/^Samsung /i,"Samsung Galaxy "),title.replace(/^(Samsung |Google )/i,""),
      title.replace(/Galaxy\s+/i,""),brand+" "+title.replace(/Galaxy\s+/i,""),
      ...(model.id==="macbook-air-m1"?["MacBook Air M1","MacBook Air 13 M1 A2337"]:[]),
      ...(model.aliases||[])];
  }
  // An identical public name across different IDs is not evidence of an identical device.
  function ambiguous(rows) {
    const groups=new Map();
    for(const row of rows){
      const key=norm(row.catalogLabel||row.label||row.title);
      if(!key||!row.id)continue;
      if(!groups.has(key))groups.set(key,new Set());
      groups.get(key).add(row.id);
    }
    const result=new Map();
    for(const [key,ids] of groups)if(ids.size>1)for(const id of ids)result.set(id,key);
    return result;
  }
  return {norm,oneTypo,matches,fuzzy,label,labels,ambiguous};
})();
