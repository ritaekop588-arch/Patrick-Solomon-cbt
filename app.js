(() => {
  "use strict";
  const DB_NAME = "my-offline-cbt", DB_VERSION = 1, STORE = "banks";
  const $ = id => document.getElementById(id);
  let db, activeQuestions = [], answers = [], current = 0, timerId = null, endAt = 0, submitted = false, currentBankName = "";

  function openDB() {
    return new Promise((resolve,reject) => {
      const req = indexedDB.open(DB_NAME,DB_VERSION);
      req.onupgradeneeded = () => { if(!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE,{keyPath:"id"}); };
      req.onsuccess = () => resolve(req.result); req.onerror = () => reject(req.error);
    });
  }
  function store(mode="readonly"){ return db.transaction(STORE,mode).objectStore(STORE); }
  function getAll(){ return new Promise((res,rej)=>{const r=store().getAll();r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
  function saveBank(bank){ return new Promise((res,rej)=>{const r=store("readwrite").put(bank);r.onsuccess=()=>res();r.onerror=()=>rej(r.error);});}
  function deleteBank(id){ return new Promise((res,rej)=>{const r=store("readwrite").delete(id);r.onsuccess=()=>res();r.onerror=()=>rej(r.error);});}
  const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
  function safe(s){return String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function show(section){["home","exam","results"].forEach(x=>$(x).classList.toggle("hidden",x!==section));window.scrollTo(0,0);}
  function parseTxt(raw){
    const lines=raw.replace(/\r/g,"").split("\n"); const blocks=[]; let b=[];
    for(const line of lines){if(!line.trim()){if(b.length)blocks.push(b);b=[];}else b.push(line.trim());}if(b.length)blocks.push(b);
    const qs=[];
    for(const block of blocks){
      let q="",opts={},answer="",explanation="",reading=false;
      for(const line of block){
        let m;
        if((m=line.match(/^(?:Q(?:UESTION)?\s*\d*[\).:]?\s*)?(.+)/i)) && !/^[A-D]\s*[.)\:]/i.test(line) && !/^ANSWER\s*:/i.test(line) && !/^EXPLANATION\s*:/i.test(line)){q += (q?" ":"")+m[1];reading=true;continue;}
        if((m=line.match(/^([A-D])\s*[.):]\s*(.*)$/i))){opts[m[1].toUpperCase()]=m[2];continue;}
        if((m=line.match(/^ANSWER\s*:\s*([A-D])\b/i))){answer=m[1].toUpperCase();continue;}
        if((m=line.match(/^EXPLANATION\s*:\s*(.*)$/i))){explanation=m[1];continue;}
        if(/^EXPLANATION\s*:/i.test(line)) explanation=line.replace(/^EXPLANATION\s*:/i,"").trim();
        else if(answer && explanation) explanation+=" "+line;
        else if(!Object.keys(opts).length) q+=(q?" ":"")+line;
      }
      if(q && ["A","B","C","D"].every(k=>opts[k]!==undefined) && answer) qs.push({id:uid(),question:q.replace(/^\d+[\).]\s*/,""),options:opts,answer,explanation});
    }
    return qs;
  }
  async function refreshBanks(){
    const banks=await getAll(); const sel=$("bankSelect"); const chosen=sel.value;
    sel.innerHTML='<option value="">Choose a question bank</option>';
    $("bankList").innerHTML="";
    if(!banks.length){$("bankList").textContent="No saved banks yet."; $("startBtn").disabled=true;return;}
    banks.sort((a,b)=>a.name.localeCompare(b.name));
    for(const b of banks){
      const o=document.createElement("option");o.value=b.id;o.textContent=`${b.name} (${b.questions.length} questions)`;sel.append(o);
      const div=document.createElement("div");div.className="bank";
      div.innerHTML=`<div class="row"><div><strong>${safe(b.name)}</strong><div class="muted small">${b.questions.length} questions</div></div><button class="danger small" data-delete="${safe(b.id)}">Delete</button></div>`;
      $("bankList").append(div);
    }
    if(banks.some(b=>b.id===chosen))sel.value=chosen;
    $("startBtn").disabled=!sel.value;
    $("bankList").querySelectorAll("[data-delete]").forEach(btn=>btn.addEventListener("click",async()=>{if(confirm("Delete this question bank?")){await deleteBank(btn.dataset.delete);await refreshBanks();}}));
  }
  $("bankSelect").addEventListener("change",()=>{$("startBtn").disabled=!$("bankSelect").value;});
  $("duration").addEventListener("change",()=> $("customTimeWrap").classList.toggle("hidden",$("duration").value!=="custom"));
  $("manageBtn").onclick=()=>{$("entryCard").scrollIntoView({behavior:"smooth"});};
  $("uploadTxtBtn").onclick=async()=>{
    const f=$("txtFile").files[0], name=$("bankName").value.trim();
    if(!f){$("entryMessage").textContent="Choose a TXT file first.";return;}
    if(!name){$("entryMessage").textContent="Enter a subject or question-bank name.";return;}
    try{const qs=parseTxt(await f.text());if(!qs.length){$("entryMessage").textContent="No valid questions found. Check the TXT format and try again.";return;}
      await saveBank({id:uid(),name,questions:qs,createdAt:new Date().toISOString()});$("entryMessage").textContent=`Imported ${qs.length} questions successfully.`;$("txtFile").value="";await refreshBanks();
    }catch(e){$("entryMessage").textContent="Could not read this file.";console.error(e);}
  };
  $("addManualBtn").onclick=async()=>{
    const name=$("bankName").value.trim(), q=$("manualQuestion").value.trim(), opts={A:$("optA").value.trim(),B:$("optB").value.trim(),C:$("optC").value.trim(),D:$("optD").value.trim()};
    if(!name||!q||Object.values(opts).some(x=>!x)){ $("entryMessage").textContent="Enter a bank name, question and all four options.";return;}
    const ans=$("correctAnswer").value, exp=$("manualExplanation").value.trim();
    const banks=await getAll();let bank=banks.find(b=>b.name.toLowerCase()===name.toLowerCase());
    if(!bank)bank={id:uid(),name,questions:[],createdAt:new Date().toISOString()};
    bank.questions.push({id:uid(),question:q,options:opts,answer:ans,explanation:exp});await saveBank(bank);
    ["manualQuestion","optA","optB","optC","optD","manualExplanation"].forEach(id=>$(id).value="");
    $("entryMessage").textContent=`Question saved to ${bank.name}.`;await refreshBanks();
  };
  function renderQuestion(){
    const q=activeQuestions[current];$("questionCounter").textContent=`Question ${current+1} of ${activeQuestions.length}`;
    $("questionText").textContent=q.question;$("options").innerHTML="";
    for(const k of ["A","B","C","D"]){
      const lab=document.createElement("label");lab.className="option"+(answers[current]===k?" selected":"");
      lab.innerHTML=`<input type="radio" name="answer" value="${k}" ${answers[current]===k?"checked":""}><span><strong>${k}.</strong> ${safe(q.options[k])}</span>`;
      lab.querySelector("input").onchange=()=>{answers[current]=k;renderQuestion();};$("options").append(lab);
    }
    $("prevBtn").disabled=current===0;$("nextBtn").disabled=current===activeQuestions.length-1;
    $("progressBar").style.width=((current+1)/activeQuestions.length*100)+"%";
    $("answeredCount").textContent=`${answers.filter(Boolean).length} of ${activeQuestions.length} answered`;
    document.querySelectorAll("#questionGrid button").forEach((b,i)=>{b.classList.toggle("current",i===current);b.classList.toggle("answered",!!answers[i]);});
  }
  function buildGrid(){
    const grid=$("questionGrid");grid.innerHTML="";
    activeQuestions.forEach((q,i)=>{const b=document.createElement("button");b.textContent=i+1;b.onclick=()=>{current=i;renderQuestion();};grid.append(b);});
  }
  function startExam(){
    const banksCache=null;getAll().then(banks=>{
      const bank=banks.find(b=>b.id===$("bankSelect").value);if(!bank)return;
      activeQuestions=bank.questions;answers=Array(activeQuestions.length).fill(null);current=0;submitted=false;currentBankName=bank.name;
      const mins=$("duration").value==="custom"?Number($("customTime").value):Number($("duration").value);
      if(!Number.isFinite(mins)||mins<1||mins>600){alert("Enter a duration between 1 and 600 minutes.");return;}
      endAt=Date.now()+mins*60000;$("examBankName").textContent=bank.name;buildGrid();show("exam");renderQuestion();tick();clearInterval(timerId);timerId=setInterval(tick,500);
    });
  }
  function tick(){const left=Math.max(0,Math.ceil((endAt-Date.now())/1000));$("timer").textContent=String(Math.floor(left/60)).padStart(2,"0")+":"+String(left%60).padStart(2,"0");if(left<=0&&!submitted)submitExam(true);}
  function submitExam(auto=false){
    if(submitted)return;
    if(!auto&&!confirm("Submit this examination now?"))return;
    submitted=true;clearInterval(timerId);
    const total=activeQuestions.length,correct=activeQuestions.reduce((n,q,i)=>n+(answers[i]===q.answer?1:0),0),unanswered=answers.filter(a=>!a).length;
    const pct=total?Math.round(correct/total*100):0;
    $("scoreSummary").innerHTML=`<div class="row"><div><div class="muted small">Score</div><div style="font-size:2rem;font-weight:800">${correct}/${total}</div></div><div><div class="muted small">Percentage</div><div style="font-size:2rem;font-weight:800">${pct}%</div></div></div><p>${unanswered} unanswered · ${total-correct-unanswered} incorrect</p><p class="muted small">${auto?"Time expired; examination submitted automatically.":"Examination submitted."}</p>`;
    $("review").innerHTML="";
    activeQuestions.forEach((q,i)=>{
      const ok=answers[i]===q.answer,card=document.createElement("div");card.className="card "+(ok?"correct":"wrong");
      card.innerHTML=`<strong>Question ${i+1}</strong><p>${safe(q.question)}</p><p><strong>Your answer:</strong> ${answers[i]?answers[i]+". "+safe(q.options[answers[i]]):"Not answered"}</p><p><strong>Correct answer:</strong> ${q.answer}. ${safe(q.options[q.answer])}</p>${q.explanation?`<p><strong>Explanation:</strong> ${safe(q.explanation)}</p>`:""}<strong>${ok?"Correct":"Incorrect"}</strong>`;
      $("review").append(card);
    });
    show("results");
  }
  $("startBtn").onclick=startExam;$("prevBtn").onclick=()=>{if(current>0){current--;renderQuestion();}};$("nextBtn").onclick=()=>{if(current<activeQuestions.length-1){current++;renderQuestion();}};
  $("submitBtn").onclick=()=>submitExam(false);$("newExamBtn").onclick=()=>{show("home");refreshBanks();};
  $("reviewToggleBtn").onclick=()=>{$("review").classList.toggle("hidden");$("reviewToggleBtn").textContent=$("review").classList.contains("hidden")?"Review answers":"Hide review";};
  $("exportAllBtn").onclick=async()=>{const banks=await getAll();download("cbt-backup.json",JSON.stringify({format:"my-offline-cbt-backup-v1",banks},null,2),"application/json");};
  $("importBackupBtn").onclick=()=>$("backupFile").click();
  $("backupFile").onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const data=JSON.parse(await f.text());if(!Array.isArray(data.banks))throw Error("Invalid backup");for(const b of data.banks){if(b.name&&Array.isArray(b.questions))await saveBank(b);}await refreshBanks();alert("Backup restored.");}catch(err){alert("This backup file is not valid.");}e.target.value="";};
  function download(name,data,type){const a=document.createElement("a"),url=URL.createObjectURL(new Blob([data],{type}));a.href=url;a.download=name;a.click();URL.revokeObjectURL(url);}
  $("review").classList.add("hidden");
  openDB().then(async x=>{db=x;await refreshBanks();}).catch(e=>{alert("Local storage could not be opened. Please use a modern browser such as Chrome.");console.error(e);});
  if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(console.warn));}
})();