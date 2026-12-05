import React, { useEffect, useMemo, useState } from "react";
import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const supabase = url && key ? createClient(url, key) : null;
const VOWELS = "AAAAEEEEIIIIOOOOUU";
const CONSONANTS = "BBCCDDFFGGLLLMMMNNNNPPQRRRRSSSSTTTTVZ";
const ALPHABET = "ABCDEFGHILMNOPQRSTUVZ";
const makeCode = () => Math.random().toString(36).slice(2, 7).toUpperCase();
const pick = s => s[Math.floor(Math.random() * s.length)];
function drawLetters() {
  const a = Array.from({length: 5}, () => pick(VOWELS));
  while (a.length < 10) a.push(pick(CONSONANTS));
  for (let i=a.length-1;i>0;i--) { const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; }
  return a;
}
function makeGroups(players) {
  const shuffled = [...players].sort(() => Math.random() - .5);
  const n = shuffled.length;
  if (n < 3 || n === 5) return null;
  let fours = Math.floor(n / 4), rem = n % 4;
  if (rem === 1) { fours--; rem += 4; }
  const sizes = [...Array(fours).fill(4), ...Array(rem ? [3,0,0,0][rem-1] : 0).fill(3)];
  // Robust partition into groups of 3 and 4.
  let remaining=n, counts=[];
  while (remaining>0) {
    if (remaining%4===0) { counts.push(4); remaining-=4; }
    else { counts.push(3); remaining-=3; }
  }
  let at=0;
  return counts.map((size,i)=>({name:`Gruppo ${i+1}`,players:shuffled.slice(at,at+=size)}));
}
function wordScore(word) { return [...word.trim()].length; }
function canBuild(word, letters) {
  const pool = [...letters]; 
  for (const c of word.toUpperCase().replaceAll("'", "")) {
    const i=pool.indexOf(c); if(i<0) return false; pool.splice(i,1);
  }
  return true;
}
export default function App() {
  const [screen,setScreen]=useState("home"), [name,setName]=useState("");
  const [code,setCode]=useState(""), [room,setRoom]=useState(null), [players,setPlayers]=useState([]);
  const [host,setHost]=useState(false), [groups,setGroups]=useState([]), [letters,setLetters]=useState([]);
  const [round,setRound]=useState(0), [endsAt,setEndsAt]=useState(null), [seconds,setSeconds]=useState(300);
  const [word,setWord]=useState(""), [words,setWords]=useState([]), [scores,setScores]=useState({});
  const [notice,setNotice]=useState("");
  const [playerId,setPlayerId]=useState(()=>sessionStorage.getItem("paroliamo_pid") || crypto.randomUUID());
  useEffect(()=>sessionStorage.setItem("paroliamo_pid",playerId),[playerId]);

  useEffect(()=>{
    if(!supabase || !room?.id) return;
    const channel=supabase.channel(`room-${room.id}`).on("postgres_changes",{event:"*",schema:"public",table:"paroliamo_rooms",filter:`id=eq.${room.id}`},payload=>setRoom(payload.new))
      .on("postgres_changes",{event:"*",schema:"public",table:"paroliamo_players",filter:`room_id=eq.${room.id}`},()=>loadPlayers(room.id))
      .on("postgres_changes",{event:"*",schema:"public",table:"paroliamo_words",filter:`room_id=eq.${room.id}`},()=>loadWords(room.id))
      .subscribe();
    loadPlayers(room.id); loadWords(room.id);
    return ()=>{supabase.removeChannel(channel)};
  },[room?.id]);
  async function loadPlayers(id) {
    const {data}=await supabase.from("paroliamo_players").select("*").eq("room_id",id).order("created_at");
    if(data) setPlayers(data);
  }
  async function loadWords(id) {
    const {data}=await supabase.from("paroliamo_words").select("*").eq("room_id",id);
    if(data) setWords(data);
  }
  useEffect(()=>{
    if(!endsAt) return;
    const tick=()=>setSeconds(Math.max(0,Math.ceil((new Date(endsAt).getTime()-Date.now())/1000)));
    tick(); const t=setInterval(tick,250); return ()=>clearInterval(t);
  },[endsAt]);
  useEffect(()=>{ if(seconds===0 && room?.status==="playing" && host) finishRound(); },[seconds]);

  const myPlayer=players.find(p=>p.player_key===playerId);
  const myWords=words.filter(w=>w.player_key===playerId && w.round_no===round);
  const leaderboard=useMemo(()=>{
    const totals={}; players.forEach(p=>totals[p.player_key]={name:p.name,points:0});
    words.forEach(w=>{ if(totals[w.player_key]) totals[w.player_key].points+=w.points; });
    return Object.values(totals).sort((a,b)=>b.points-a.points);
  },[players,words]);

  async function createRoom() {
    if(!supabase){setNotice("Prima configura Supabase seguendo README.md.");return;}
    if(!name.trim()) return setNotice("Scrivi il tuo nome.");
    const roomCode=makeCode();
    const {data,error}=await supabase.from("paroliamo_rooms").insert({code:roomCode,host_key:playerId,status:"lobby",round_no:0}).select().single();
    if(error) return setNotice(error.message);
    setRoom(data);setCode(roomCode);setHost(true);await joinPlayer(data.id);setScreen("lobby");
  }
  async function joinRoom() {
    if(!supabase){setNotice("Prima configura Supabase seguendo README.md.");return;}
    if(!name.trim() || !code.trim()) return setNotice("Inserisci nome e codice partita.");
    const {data,error}=await supabase.from("paroliamo_rooms").select("*").eq("code",code.trim().toUpperCase()).single();
    if(error || !data) return setNotice("Codice partita non trovato.");
    const {count}=await supabase.from("paroliamo_players").select("*",{count:"exact",head:true}).eq("room_id",data.id);
    if(count>=20) return setNotice("La partita ha già raggiunto il limite di 20 giocatori.");
    setRoom(data);setHost(data.host_key===playerId);await joinPlayer(data.id);setScreen(data.status==="lobby"?"lobby":"game");
  }
  async function joinPlayer(roomId) {
    const {error}=await supabase.from("paroliamo_players").upsert({room_id:roomId,player_key:playerId,name:name.trim()},{onConflict:"room_id,player_key"});
    if(error) setNotice(error.message); else loadPlayers(roomId);
  }
  async function startRound() {
    if(!host) return;
    const g=makeGroups(players);
    if(!g) return setNotice(players.length===5?"Con 5 giocatori non è possibile creare gruppi solo da 3 o 4. Aggiungete un sesto partecipante.":"Servono almeno 3 giocatori.");
    const l=drawLetters(), end=new Date(Date.now()+300000).toISOString();
    await supabase.from("paroliamo_rooms").update({status:"playing",round_no:round+1,groups:g,letters:l,ends_at:end}).eq("id",room.id);
    setGroups(g);setLetters(l);setRound(round+1);setEndsAt(end);setSeconds(300);setWords([]);setScreen("game");
  }
  async function submitWord(e) {
    e.preventDefault(); const w=word.trim().toLocaleLowerCase("it");
    if(!w) return;
    if(w.length<2 || !canBuild(w,letters)) return setNotice("La parola non si può formare con queste lettere.");
    if(myWords.some(x=>x.word.toLowerCase()===w)) return setNotice("Hai già inserito questa parola.");
    // The starter checks spelling through a lightweight dictionary endpoint; teacher can review disputed words.
    try {
      const r=await fetch(`https://api.datamuse.com/words?sp=${encodeURIComponent(w)}&max=1&v=it`);
      const d=await r.json();
      if(!d.some(x=>x.word?.toLowerCase()===w)) return setNotice("Parola non riconosciuta. Controlla l'ortografia.");
    } catch { return setNotice("Verifica del dizionario non disponibile: riprova."); }
    const {error}=await supabase.from("paroliamo_words").insert({room_id:room.id,round_no:round,player_key:playerId,word:w,points:wordScore(w)});
    if(error) setNotice(error.message); else {setWord("");setNotice("");loadWords(room.id);}
  }
  async function finishRound() {
    if(!host) return;
    await supabase.from("paroliamo_rooms").update({status:round>=5?"finished":"between",ends_at:null}).eq("id",room.id);
    setEndsAt(null);setScreen(round>=5?"results":"between");
  }
  async function nextRound() { setRound(round); await startRound(); }
  useEffect(()=>{if(room?.status==="playing"){setLetters(room.letters||[]);setGroups(room.groups||[]);setRound(room.round_no);setEndsAt(room.ends_at);loadWords(room.id);setScreen("game");} else if(room?.status==="between") setScreen("between"); else if(room?.status==="finished") setScreen("results");},[room?.status,room?.round_no]);

  const fmt=s=>`${String(Math.floor(s/60)).padStart(2,"0")}:${String(s%60).padStart(2,"0")}`;
  if(screen==="home") return <main className="shell"><header><span className="logo">Aa</span><div><h1>PAROLIAMO</h1><p>La sfida delle parole</p></div></header><section className="panel"><div className="eyebrow">GIOCA INSIEME</div><h2>Quante parole riesci a trovare?</h2><p className="muted">Entra in una partita con i tuoi compagni e mettiti alla prova!</p><label>Il tuo nome</label><input value={name} onChange={e=>setName(e.target.value)} placeholder="Es. Amina" maxLength="24"/><button className="primary" onClick={createRoom}>Crea una partita</button><div className="or">oppure entra in una partita</div><label>Codice partita</label><input value={code} onChange={e=>setCode(e.target.value.toUpperCase())} placeholder="ES. A7K2P" maxLength="5"/><button className="secondary" onClick={joinRoom}>Entra</button>{notice&&<p className="notice">{notice}</p>}</section><footer>Massimo 20 giocatori · 5 manche · 5 minuti per manche</footer></main>;
  return <main className="shell wide"><header><span className="logo">Aa</span><div><h1>PAROLIAMO</h1><p>Partita <b>{room?.code||code}</b></p></div><span className="spacer"/><span className="pill">{players.length}/20 giocatori</span></header>
    {screen==="lobby"&&<section className="panel"><div className="eyebrow">SALA D'ATTESA</div><h2>Pronti a giocare?</h2><div className="codebox"><small>CODICE DA CONDIVIDERE</small><strong>{room?.code}</strong></div><h3>Giocatori collegati</h3><div className="players">{players.map(p=><span className="player" key={p.id}>{p.name}</span>)}</div><p className="muted">Il gioco creerà gruppi da 3 o 4 persone. I gruppi cambieranno a ogni manche.</p>{host&&<button className="primary" onClick={startRound}>Inizia la prima manche</button>}{notice&&<p className="notice">{notice}</p>}</section>}
    {screen==="game"&&<><section className="gamehead"><div><div className="eyebrow">MANche {round} DI 5</div><h2>Trova più parole che puoi!</h2></div><div className={`timer ${seconds<60?"urgent":""}`}>{fmt(seconds)}</div></section><section className="panel"><div className="eyebrow">LE 10 LETTERE</div><div className="tiles">{letters.map((l,i)=><span key={i}>{l}</span>)}</div><p className="muted center">Usa ogni lettera al massimo una volta, se compare una sola volta.</p><form className="wordform" onSubmit={submitWord}><input value={word} onChange={e=>setWord(e.target.value)} placeholder="Scrivi una parola..." autoComplete="off"/><button className="primary">Aggiungi</button></form>{notice&&<p className="notice">{notice}</p>}<div className="mywords"><h3>Le tue parole <span>{myWords.reduce((s,w)=>s+w.points,0)} punti</span></h3>{myWords.length?myWords.map(w=><div className="wordrow" key={w.id}><b>{w.word}</b><span>+{w.points}</span></div>):<p className="muted">Le parole che trovi appariranno qui.</p>}</div></section><section className="panel"><h3>Le squadre di questa manche</h3><div className="teams">{groups.map((g,i)=><div className="team" key={i}><b>{g.name}</b><p>{g.players.map(p=>p.name).join(" · ")}</p></div>)}</div></section></>}
    {screen==="between"&&<section className="panel"><div className="eyebrow">MANCHE {round} COMPLETATA</div><h2>Ottimo lavoro!</h2><p className="muted">Tra poco si formeranno nuove squadre casuali.</p><h3>Classifica provvisoria</h3>{leaderboard.map((p,i)=><div className="rank" key={p.name}><b>{i+1}. {p.name}</b><strong>{p.points} pt</strong></div>)}{host&&<button className="primary" onClick={startRound}>{round===4?"Inizia la quinta manche":"Rimescola e continua"}</button>}</section>}
    {screen==="results"&&<section className="panel"><div className="eyebrow">FINE DELLA PARTITA</div><h2>La classifica finale</h2>{leaderboard.map((p,i)=><div className={`rank ${i===0?"winner":""}`} key={p.name}><b>{i===0?"🏆 ":""}{i+1}. {p.name}</b><strong>{p.points} pt</strong></div>)}<p className="muted">Complimenti a tutti! Avete giocato con le parole italiane.</p></section>}
  </main>;
}