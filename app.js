(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const canvas = $("#banner-canvas");
  const ctx = canvas.getContext("2d");
  const state = {
    username: "", profile: null, stats: null, avatarImage: null, avatarPromise: null, template: "esports",
    format: "youtube", width: 2560, height: 1440,
    displayName: "YOUR NAME", font: "Space Grotesk", background: "#0b1020",
    accent: "#a8ff60", textScale: 1, showAvatar: true,
    visible: { rapid: true, blitz: true, bullet: true, daily: true, record: true, peak: true, games: true }
  };
  const formats = {
    youtube: [2560, 1440], discord: [960, 540],
    twitter: [1500, 500], twitch: [1200, 480]
  };
  const palettes = {
    esports: ["#0b1020", "#a8ff60"], minimal: ["#e8e7e2", "#232b36"],
    neon: ["#100a20", "#d56cff"], crimson: ["#160d13", "#f04c5d"],
    grandmaster: ["#e8dfce", "#8d6a36"], cyber: ["#08151e", "#36e4d4"],
    clean: ["#f3f4f0", "#283c49"], gold: ["#100e0b", "#d6ad61"]
  };
  const templateNames = { esports:"DARK ESPORTS",minimal:"LESS. BUT BETTER.",neon:"AFTER DARK",crimson:"NO MERCY",grandmaster:"THE ROYAL GAME",cyber:"FUTURE STATE",clean:"PURE FORM",gold:"BUILT DIFFERENT" };
  const toast = (message) => {
    const node = $("#toast"); node.textContent = message; node.classList.add("show");
    clearTimeout(toast.timer); toast.timer = setTimeout(() => node.classList.remove("show"), 2600);
  };
  const setStatus = (message, kind = "") => {
    const node = $("#lookup-status"); node.textContent = message; node.className = "status " + kind;
  };
  const number = (value) => Number.isFinite(value) ? Math.round(value).toLocaleString("en-US") : "—";
  const safe = (value) => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function readMode(data, key) {
    const mode = data?.[key];
    return {
      rating: Number.isFinite(mode?.last?.rating) ? mode.last.rating : null,
      peak: Number.isFinite(mode?.best?.rating) ? mode.best.rating : null,
      win: Number.isFinite(mode?.record?.win) ? mode.record.win : null,
      loss: Number.isFinite(mode?.record?.loss) ? mode.record.loss : null,
      draw: Number.isFinite(mode?.record?.draw) ? mode.record.draw : null
    };
  }
  async function fetchPlayer(username) {
    const cacheKey = "knight-stats:" + username.toLowerCase();
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || "null");
      if (cached && Date.now() - cached.savedAt < 30 * 60 * 1000) return cached.data;
    } catch (_) {}
    const base = "https://api.chess.com/pub/player/" + encodeURIComponent(username);
    const headers = { "Accept": "application/json" };
    // Chess.com advises serial PubAPI requests; parallel calls can trigger 429 responses.
    const profileResponse = await fetch(base, { headers });
    if (profileResponse.status === 404) throw new Error("We couldn't find that Chess.com username. Check the spelling and try again.");
    if (!profileResponse.ok) throw new Error(profileResponse.status === 429 ? "Chess.com is receiving too many requests. Please wait a moment." : "Chess.com profile lookup failed (" + profileResponse.status + "). Please try again.");
    const profile = await profileResponse.json();
    const statsResponse = await fetch(base + "/stats", { headers });
    if (!statsResponse.ok && statsResponse.status !== 404) throw new Error(statsResponse.status === 429 ? "Chess.com rate limit reached. Please try again shortly." : "We found the player, but Chess.com statistics are temporarily unavailable.");
    const rawStats = statsResponse.ok ? await statsResponse.json() : {};
    const data = {
      profile,
      modes: {
        rapid: readMode(rawStats, "chess_rapid"),
        blitz: readMode(rawStats, "chess_blitz"),
        bullet: readMode(rawStats, "chess_bullet"),
        daily: readMode(rawStats, "chess_daily")
      }
    };
    try { localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), data })); } catch (_) {}
    return data;
  }
  function applyPlayer(data, username) {
    state.username = username;
    state.avatarImage = null; state.avatarPromise = null;
    state.profile = data.profile;
    state.stats = data.modes;
    const profile = data.profile;
    $("#profile-name").textContent = profile.username || username;
    $("#profile-subtitle").textContent = profile.title || profile.location || "Chess.com player";
    $("#profile-state").textContent = "CONNECTED";
    $("#display-name").value = profile.username || username;
    state.displayName = profile.username || username;
    const avatar = $("#profile-avatar");
    avatar.innerHTML = "";
    if (profile.avatar) {
      const img = document.createElement("img");
      img.src = profile.avatar; img.alt = "Chess.com avatar"; img.referrerPolicy = "no-referrer";
      img.onerror = () => { avatar.textContent = "♞"; };
      avatar.appendChild(img);
    } else avatar.textContent = "♞";
    render();
  }
  $("#lookup-form").addEventListener("submit", async (event) => {
    event.preventDefault();
    const username = $("#username").value.trim().replace(/^@/, "");
    if (!/^[a-zA-Z0-9_-]{2,25}$/.test(username)) { setStatus("Enter a valid Chess.com username.", "error"); return; }
    const button = $("#lookup-btn"); button.disabled = true; button.textContent = "…";
    setStatus("Fetching public player profile and statistics…");
    try {
      const data = await fetchPlayer(username);
      applyPlayer(data, username);
      setStatus("Player stats loaded successfully.", "success");
      toast("Player profile loaded");
    } catch (error) {
      setStatus(error.message || "Something went wrong. Please try again.", "error");
    } finally { button.disabled = false; button.textContent = "↗"; }
  });

  function statsForBanner() {
    const modes = state.stats || {};
    const rapid = modes.rapid || {}, blitz = modes.blitz || {}, bullet = modes.bullet || {}, daily = modes.daily || {};
    const records = [rapid, blitz, bullet, daily].filter(m => m.win !== null && m.loss !== null && m.draw !== null);
    const wins = records.reduce((s,m) => s + (m.win || 0), 0);
    const losses = records.reduce((s,m) => s + (m.loss || 0), 0);
    const draws = records.reduce((s,m) => s + (m.draw || 0), 0);
    const games = records.length ? wins + losses + draws : null;
    return {
      rapid: rapid.rating, blitz: blitz.rating, bullet: bullet.rating, daily: daily.rating,
      peak: [rapid.peak, blitz.peak, bullet.peak, daily.peak].filter(Number.isFinite).length ? Math.max(...[rapid.peak, blitz.peak, bullet.peak, daily.peak].filter(Number.isFinite)) : null,
      wins: records.length ? wins : null, losses: records.length ? losses : null, draws: records.length ? draws : null,
      games, winRate: games ? Math.round(wins / games * 100) : null
    };
  }
  function font(weight = 700, size = 40) { return weight + " " + Math.round(size * state.textScale) + "px '" + state.font + "'"; }
  function text(str, x, y, size, color, weight = 700, align = "left") {
    ctx.font = font(weight, size); ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = "alphabetic"; ctx.fillText(String(str), x, y);
  }
  function fitText(str, x, y, maxWidth, size, color, weight = 700, align = "left") {
    let current = size; ctx.font = font(weight, current);
    while (ctx.measureText(String(str)).width > maxWidth && current > 12) { current -= 2; ctx.font = font(weight, current); }
    text(str, x, y, current, color, weight, align);
  }
  function line(x1,y1,x2,y2,color,width=2) { ctx.strokeStyle=color;ctx.lineWidth=width;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke(); }
  function rect(x,y,w,h,color) { ctx.fillStyle=color;ctx.fillRect(x,y,w,h); }
  function circle(x,y,r,color) { ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill(); }
  function gradient(x,y,w,h,a,b,vertical=false) { const g=ctx.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);g.addColorStop(0,a);g.addColorStop(1,b);return g; }
  function base(bg = state.background) { rect(0,0,state.width,state.height,bg); }
  function drawAvatar(x,y,size,ring) {
    if (!state.showAvatar || !state.profile?.avatar) return false;
    if (!state.avatarImage && !state.avatarPromise) {
      state.avatarPromise = new Promise(resolve => {
        const img = new Image(); img.crossOrigin = "anonymous"; img.referrerPolicy = "no-referrer";
        img.onload = () => { state.avatarImage = img; resolve(true); render(); };
        img.onerror = () => { resolve(false); };
        img.src = state.profile.avatar;
      });
    }
    const img = state.avatarImage;
    if (!img) return true;
    ctx.save();ctx.beginPath();ctx.arc(x+size/2,y+size/2,size/2,0,Math.PI*2);ctx.clip();ctx.drawImage(img,x,y,size,size);ctx.restore();
    ctx.strokeStyle=ring;ctx.lineWidth=Math.max(2,size*.025);ctx.beginPath();ctx.arc(x+size/2,y+size/2,size/2,0,Math.PI*2);ctx.stroke();
    return true;
  }
  function statItems() {
    const s = statsForBanner(), out = [];
    if (state.visible.rapid) out.push(["RAPID",number(s.rapid)]);
    if (state.visible.blitz) out.push(["BLITZ",number(s.blitz)]);
    if (state.visible.bullet) out.push(["BULLET",number(s.bullet)]);
    if (state.visible.daily) out.push(["DAILY",number(s.daily)]);
    if (state.visible.peak) out.push(["PEAK",number(s.peak)]);
    if (state.visible.games) out.push(["GAMES",number(s.games)]);
    if (state.visible.record) out.push(["W / L / D · WIN RATE",s.wins===null?"—":number(s.wins)+" / "+number(s.losses)+" / "+number(s.draws)+" · "+s.winRate+"%"]);
    return out;
  }
  function commonName(color, size, x, y, maxWidth, align="left") { fitText((state.displayName || state.username || "YOUR NAME").toUpperCase(),x,y,maxWidth,size,color,800,align); }
  function esports() {
    const w=state.width,h=state.height,a=state.accent;
    base();ctx.fillStyle=gradient(w*.48,0,w*.52,h,"#1b2940","#080c17");ctx.fillRect(w*.48,0,w*.52,h);
    ctx.save();ctx.translate(w*.73,h*.5);ctx.rotate(-.25);rect(-w*.035,-h*.8,w*.07,h*1.6,a);ctx.restore();
    for(let i=0;i<9;i++)line(w*.58+i*w*.035,0,w*.58+i*w*.035,h,"#ffffff0c",2);
    rect(0,h*.79,w,h*.21,"#080b12");rect(w*.055,h*.18,w*.008,h*.55,a);
    text("PLAYER / "+(state.username||"CHESS.COM").toUpperCase(),w*.09,h*.22,Math.min(w*.017,24),"#aab4c6",500);
    commonName("#f5f7fb",Math.min(w*.09,130),w*.09,h*.43,w*.68);
    text("COMPETITIVE CHESS",w*.09,h*.51,Math.min(w*.022,30),a,700);
    const items=statItems(), cols=Math.min(3,items.length), cell=w*.2;
    items.forEach((it,i)=>{const col=i%cols,row=Math.floor(i/cols),x=w*.09+col*cell,y=h*.65+row*h*.14;text(it[0],x,y,Math.min(w*.017,25),"#8c96a8",500);text(it[1],x,y+h*.055,Math.min(w*.032,46),"#fff",700);});
    drawAvatar(w*.79,h*.28,Math.min(w*.14,h*.36),a);
    text("♞",w*.86,h*.77,Math.min(w*.1,130),a,700,"center");
    text("KNIGHT / STUDIO",w*.91,h*.94,Math.min(w*.016,23),"#7e899c",500,"right");
  }
  function minimal() {
    const w=state.width,h=state.height,a=state.accent;rect(0,0,w,h,state.background);rect(w*.07,h*.14,w*.008,h*.72,a);
    text("CHESS.COM  /  PLAYER PROFILE",w*.11,h*.22,Math.min(w*.014,20),"#727b86",500);
    commonName("#20252d",Math.min(w*.105,145),w*.11,h*.48,w*.72);
    text("A STUDY IN PRECISION.",w*.11,h*.57,Math.min(w*.022,29),a,700);
    const items=statItems();items.slice(0,4).forEach((it,i)=>{const x=w*.11+i*w*.19;text(it[0],x,h*.76,Math.min(w*.016,23),"#7e8790",500);text(it[1],x,h*.83,Math.min(w*.032,46),"#252b34",700);});
    drawAvatar(w*.78,h*.18,Math.min(w*.13,h*.32),a);
    text("EST. "+(state.profile?.joined?new Date(state.profile.joined*1000).getFullYear():"CHESS"),w*.89,h*.92,Math.min(w*.016,22),"#858b91",500,"right");
  }
  function neon() {
    const w=state.width,h=state.height,a=state.accent;rect(0,0,w,h,"#100a20");ctx.fillStyle=gradient(0,0,w,h,"#301052","#09091b");ctx.fillRect(0,0,w,h);
    for(let i=0;i<13;i++)line(i*w/12,0,i*w/12,h,"#c75aff20",1);
    for(let i=0;i<7;i++)line(0,i*h/6,w,i*h/6,"#c75aff20",1);
    circle(w*.78,h*.48,Math.min(w,h)*.3,"#a43cff12");circle(w*.78,h*.48,Math.min(w,h)*.23,"#d56cff0c");
    ctx.shadowColor=a;ctx.shadowBlur=25;text("♞",w*.78,h*.64,Math.min(w*.28,340),a,700,"center");ctx.shadowBlur=0;
    text("PLAYER // "+(state.username||"UNKNOWN").toUpperCase(),w*.08,h*.2,Math.min(w*.016,23),"#c9a8ff",500);
    commonName("#fff",Math.min(w*.09,132),w*.08,h*.43,w*.62);
    text("LEVEL UP YOUR GAME",w*.08,h*.53,Math.min(w*.022,31),a,700);
    const items=statItems();items.slice(0,4).forEach((it,i)=>{const x=w*.08+i*w*.15;text(it[0],x,h*.7,Math.min(w*.016,23),"#b19ac9",500);text(it[1],x,h*.77,Math.min(w*.031,45),"#fff",700);});
    drawAvatar(w*.69,h*.12,Math.min(w*.13,h*.28),a);
  }
  function crimson() {
    const w=state.width,h=state.height,a=state.accent;base("#130b10");
    ctx.fillStyle=gradient(0,0,w*.5,h,"#40121e","#130b10");ctx.fillRect(0,0,w*.5,h);
    ctx.beginPath();ctx.moveTo(w*.65,0);ctx.lineTo(w*.9,0);ctx.lineTo(w*.55,h);ctx.lineTo(w*.3,h);ctx.closePath();ctx.fillStyle=a;ctx.fill();
    rect(w*.06,h*.13,w*.25,h*.025,a);
    text("RANKED / UNCOMPROMISING",w*.06,h*.22,Math.min(w*.015,22),"#c4a8ae",500);
    commonName("#fff",Math.min(w*.1,145),w*.06,h*.43,w*.62);
    text("PLAY TO DOMINATE.",w*.06,h*.53,Math.min(w*.024,34),a,800);
    const items=statItems();items.slice(0,4).forEach((it,i)=>{const x=w*.06+i*w*.15;text(it[0],x,h*.73,Math.min(w*.016,23),"#a78d94",500);text(it[1],x,h*.8,Math.min(w*.031,45),"#fff",700);});
    text("♜",w*.78,h*.7,Math.min(w*.3,360),"#ffffff18",700,"center");drawAvatar(w*.73,h*.15,Math.min(w*.14,h*.3),a);
  }
  function grandmaster() {
    const w=state.width,h=state.height,a=state.accent;base("#e8dfce");
    rect(w*.04,h*.06,w*.92,h*.88,"#e8dfce");ctx.strokeStyle="#9a7a4e";ctx.lineWidth=Math.max(2,w*.001);ctx.strokeRect(w*.055,h*.09,w*.89,h*.82);
    text("THE ART OF THE GAME",w*.5,h*.2,Math.min(w*.016,22),"#8b704b",500,"center");
    text("♛",w*.5,h*.43,Math.min(w*.15,210),a,700,"center");
    commonName("#2a2824",Math.min(w*.08,116),w*.5,h*.57,w*.72,"center");
    line(w*.36,h*.64,w*.64,h*.64,"#9a7a4e",2);
    const items=statItems().slice(0,4);items.forEach((it,i)=>{const x=w*.27+i*w*.15;text(it[0],x,h*.75,Math.min(w*.015,21),"#88785e",500,"center");text(it[1],x,h*.81,Math.min(w*.029,42),"#332d25",700,"center");});
    drawAvatar(w*.83,h*.13,Math.min(w*.09,h*.2),a);
    text("CHESS.COM  •  "+(state.username||"PLAYER").toUpperCase(),w*.5,h*.89,Math.min(w*.015,21),"#8b704b",500,"center");
  }
  function cyber() {
    const w=state.width,h=state.height,a=state.accent;base("#07141d");
    ctx.fillStyle=gradient(0,0,w,h,"#092735","#080d18");ctx.fillRect(0,0,w,h);
    for(let i=0;i<12;i++){ctx.strokeStyle="#36e4d422";ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(w*.56+i*w*.045,0);ctx.lineTo(w*.56+i*w*.045,h);ctx.stroke();}
    ctx.beginPath();ctx.moveTo(w*.68,0);ctx.lineTo(w,0);ctx.lineTo(w,h);ctx.lineTo(w*.43,h);ctx.closePath();ctx.fillStyle="#36e4d411";ctx.fill();
    text("SYSTEM ONLINE  /  CHESS PROFILE",w*.08,h*.2,Math.min(w*.014,20),a,500);
    commonName("#f0ffff",Math.min(w*.09,132),w*.08,h*.43,w*.64);
    text("STRATEGY IS THE ADVANTAGE",w*.08,h*.52,Math.min(w*.019,28),"#a4c7ce",500);
    const items=statItems();items.slice(0,4).forEach((it,i)=>{const x=w*.08+i*w*.15;text(it[0],x,h*.72,Math.min(w*.016,23),"#6f9da7",500);text(it[1],x,h*.79,Math.min(w*.03,43),a,700);});
    text("⌘",w*.82,h*.65,Math.min(w*.23,300),a,700,"center");drawAvatar(w*.79,h*.12,Math.min(w*.12,h*.27),a);
  }
  function clean() {
    const w=state.width,h=state.height,a=state.accent;base("#f3f4f0");
    rect(0,0,w*.36,h,a);text("♗",w*.18,h*.62,Math.min(w*.27,360),"#ffffff",700,"center");
    text("CHESS.COM / PLAYER",w*.44,h*.2,Math.min(w*.014,20),"#6e777c",500);
    commonName("#202a30",Math.min(w*.085,120),w*.44,h*.4,w*.5);
    text("BUILT ON EVERY MOVE.",w*.44,h*.49,Math.min(w*.02,28),"#69767a",500);
    const items=statItems().slice(0,4);items.forEach((it,i)=>{const x=w*.44+(i%2)*w*.23,y=h*.66+Math.floor(i/2)*h*.15;text(it[0],x,y,Math.min(w*.016,23),"#7e898c",500);text(it[1],x,y+h*.055,Math.min(w*.032,46),"#26353a",700);});
    drawAvatar(w*.82,h*.12,Math.min(w*.1,h*.22),a);
  }
  function gold() {
    const w=state.width,h=state.height,a=state.accent;base("#100e0b");
    ctx.fillStyle=gradient(0,0,w,h,"#292012","#090908");ctx.fillRect(0,0,w,h);
    ctx.strokeStyle="#d6ad613b";ctx.lineWidth=2;ctx.strokeRect(w*.035,h*.06,w*.93,h*.88);
    for(let i=0;i<8;i++)line(w*.65+i*w*.04,0,w*.65+i*w*.04,h,"#d6ad6114",1);
    text("THE ROYAL GAME",w*.08,h*.2,Math.min(w*.014,20),a,500);
    commonName("#f7e9c9",Math.min(w*.09,132),w*.08,h*.43,w*.64);
    text("EXCELLENCE IS A HABIT.",w*.08,h*.52,Math.min(w*.02,29),"#c1aa7d",500);
    const items=statItems().slice(0,4);items.forEach((it,i)=>{const x=w*.08+i*w*.16;text(it[0],x,h*.72,Math.min(w*.016,23),"#a38c62",500);text(it[1],x,h*.79,Math.min(w*.031,45),"#f5e4bd",700);});
    text("♔",w*.83,h*.68,Math.min(w*.22,300),a,700,"center");drawAvatar(w*.79,h*.12,Math.min(w*.12,h*.27),a);
  }
  const renderers={esports,minimal,neon,crimson,grandmaster,cyber,clean,gold};
  function render() {
    const ratio=window.devicePixelRatio||1;
    canvas.width=state.width;canvas.height=state.height;
    canvas.style.aspectRatio=state.width+" / "+state.height;
    ctx.setTransform(1,0,0,1,0,0);
    (renderers[state.template]||esports)();
    $("#resolution-label").textContent=state.width+" × "+state.height+" PX";
  }
  function syncActivePalette() {
    document.querySelectorAll(".palette-swatch").forEach(button => {
      const matches = button.dataset.bg.toLowerCase() === state.background.toLowerCase()
        && button.dataset.accent.toLowerCase() === state.accent.toLowerCase();
      button.classList.toggle("active", matches);
    });
  }
  function syncPalette(template) {
    const palette=palettes[template]||palettes.esports;
    state.background=palette[0];state.accent=palette[1];
    $("#background-color").value=state.background;$("#accent-color").value=state.accent;
    $("#background-value").textContent=state.background.toUpperCase();$("#accent-value").textContent=state.accent.toUpperCase();
    document.querySelectorAll(".palette-swatch").forEach(button => button.classList.remove("active"));
  }
  $("#template-grid").addEventListener("click",event=>{
    const button=event.target.closest("[data-template]");if(!button)return;
    state.template=button.dataset.template;
    document.querySelectorAll(".template-card").forEach(el=>el.classList.toggle("active",el===button));
    syncPalette(state.template);render();
  });
  $("#display-name").addEventListener("input",e=>{state.displayName=e.target.value;render();});
  $("#font-family").addEventListener("change",e=>{state.font=e.target.value;document.fonts.ready.then(render);render();});
  $("#palette-presets").addEventListener("click",event=>{
    const button=event.target.closest("[data-bg]");if(!button)return;
    state.background=button.dataset.bg;state.accent=button.dataset.accent;
    $("#background-color").value=state.background;$("#accent-color").value=state.accent;
    $("#background-value").textContent=state.background.toUpperCase();
    $("#accent-value").textContent=state.accent.toUpperCase();
    syncActivePalette();
    render();
  });
  $("#background-color").addEventListener("input",e=>{state.background=e.target.value;$("#background-value").textContent=state.background.toUpperCase();syncActivePalette();render();});
  $("#accent-color").addEventListener("input",e=>{state.accent=e.target.value;$("#accent-value").textContent=state.accent.toUpperCase();syncActivePalette();render();});
  $("#text-size").addEventListener("input",e=>{state.textScale=Number(e.target.value)/100;$("#text-size-value").textContent=e.target.value+"%";render();});
  $("#show-avatar").addEventListener("change",e=>{state.showAvatar=e.target.checked;render();});
  document.querySelectorAll("[data-stat]").forEach(input=>input.addEventListener("change",e=>{state.visible[e.target.dataset.stat]=e.target.checked;render();}));
  $("#format").addEventListener("change",e=>{
    state.format=e.target.value;const custom=state.format==="custom";$("#custom-size").classList.toggle("hidden",!custom);
    if(!custom)[state.width,state.height]=formats[state.format];else{state.width=Number($("#custom-width").value)||1600;state.height=Number($("#custom-height").value)||900;}
    render();
  });
  function updateCustom(){state.width=Math.min(4096,Math.max(320,Number($("#custom-width").value)||1600));state.height=Math.min(4096,Math.max(180,Number($("#custom-height").value)||900));render();}
  $("#custom-width").addEventListener("change",updateCustom);$("#custom-height").addEventListener("change",updateCustom);
  $("#download-btn").addEventListener("click",async()=>{
    const button=$("#download-btn");button.disabled=true;button.querySelector("span").textContent="PREPARING PNG…";
    try{
      await document.fonts.ready;
      await new Promise(resolve=>requestAnimationFrame(()=>{render();requestAnimationFrame(resolve);}));
      canvas.toBlob(blob=>{
        if(!blob){toast("PNG export failed. Please try again.");return;}
        const url=URL.createObjectURL(blob),link=document.createElement("a");
        const user=(state.username||"chess-player").replace(/[^a-z0-9_-]/gi,"-");
        link.href=url;link.download="knight-studio-"+user+"-"+state.format+"-"+state.width+"x"+state.height+".png";
        document.body.appendChild(link);link.click();link.remove();URL.revokeObjectURL(url);toast("Your PNG banner is ready.");
      },"image/png");
    }catch(error){toast("Export failed: "+error.message);}
    finally{button.disabled=false;button.querySelector("span").textContent="DOWNLOAD PNG";}
  });
  document.fonts.ready.then(render);
  render();
})();