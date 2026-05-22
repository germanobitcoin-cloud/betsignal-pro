// AdminPanel.jsx — Painel administrativo com Supabase
// Instale: npm install @supabase/supabase-js

import { useState, useEffect } from "react";
import {
  supabase, getGames, addGame, updateGame, deleteGame,
  updateGameStatus, getUsers, getStats
} from "./supabase";

const LEAGUES = [
  "Champions League","Premier League","La Liga","Bundesliga",
  "Ligue 1","Brasileirão Série A","Copa do Brasil","Serie A","MLS","Europa League"
];
const TIPS = [
  "Vitória Casa","Vitória Fora","Empate","Over 0.5","Over 1.5","Over 2.5","Over 3.5",
  "Under 1.5","Under 2.5","Ambas Marcam","Não Ambas Marcam",
  "Dupla Chance 1X","Dupla Chance X2","Dupla Chance 12","Vence & Over 2.5","Outro"
];
const FLAGS = {
  "Champions League":"🏆","Premier League":"🏴󠁧󠁢󠁥󠁮󠁧󠁿","La Liga":"🇪🇸",
  "Bundesliga":"🇩🇪","Ligue 1":"🇫🇷","Brasileirão Série A":"🇧🇷",
  "Copa do Brasil":"🇧🇷","Serie A":"🇮🇹","MLS":"🇺🇸","Europa League":"🌍"
};
const statusCfg = {
  pending:{ label:"Pendente", color:"#f59e0b", bg:"rgba(245,158,11,0.12)", border:"rgba(245,158,11,0.3)", icon:"⏳" },
  won:    { label:"Ganhou",   color:"#10b981", bg:"rgba(16,185,129,0.12)", border:"rgba(16,185,129,0.3)", icon:"✅" },
  lost:   { label:"Perdeu",   color:"#ef4444", bg:"rgba(239,68,68,0.12)",  border:"rgba(239,68,68,0.3)",  icon:"❌" },
};

const emptyForm = {
  match:"", league:"Champions League", time:"", match_date:"",
  tip:"Over 2.5", odds:"", confidence:75, status:"pending", analysis:""
};

const inputStyle = {
  background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",
  borderRadius:"10px",padding:"10px 14px",color:"white",fontSize:"14px",
  outline:"none",width:"100%",fontFamily:"inherit",transition:"border-color 0.2s",
};

function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div style={{
      position:"fixed",top:"24px",right:"24px",zIndex:9999,
      background:toast.type==="error"?"rgba(239,68,68,0.15)":"rgba(16,185,129,0.15)",
      border:`1px solid ${toast.type==="error"?"rgba(239,68,68,0.4)":"rgba(16,185,129,0.4)"}`,
      borderRadius:"12px",padding:"14px 20px",fontSize:"14px",fontWeight:"600",
      color:toast.type==="error"?"#ef4444":"#10b981",
      backdropFilter:"blur(20px)",animation:"toastIn 0.3s ease",
      display:"flex",alignItems:"center",gap:"10px",
      boxShadow:"0 8px 32px rgba(0,0,0,0.4)",
    }}>
      {toast.type==="error"?"❌":"✅"} {toast.msg}
    </div>
  );
}

function StatCard({ icon, label, value, color }) {
  return (
    <div style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.08)",
      borderRadius:"16px",padding:"20px",flex:1,minWidth:"110px"}}>
      <div style={{fontSize:"22px",marginBottom:"8px"}}>{icon}</div>
      <div style={{fontSize:"26px",fontWeight:"800",color:color||"white",
        letterSpacing:"-0.04em",fontFamily:"DM Mono,monospace"}}>{value}</div>
      <div style={{fontSize:"11px",color:"rgba(255,255,255,0.4)",marginTop:"4px",letterSpacing:"0.04em"}}>{label}</div>
    </div>
  );
}

export default function AdminPanel() {
  const [games, setGames]           = useState([]);
  const [users, setUsers]           = useState([]);
  const [stats, setStats]           = useState({ total:0, won:0, lost:0, pending:0, rate:0 });
  const [form, setForm]             = useState(emptyForm);
  const [editId, setEditId]         = useState(null);
  const [showForm, setShowForm]     = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [toast, setToast]           = useState(null);
  const [filter, setFilter]         = useState("all");
  const [search, setSearch]         = useState("");
  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [activeSection, setActiveSection] = useState("games");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPass, setAdminPass]   = useState("");
  const [authed, setAuthed]         = useState(false);
  const [authErr, setAuthErr]       = useState("");

  const showToast = (msg, type="success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const [g, s, u] = await Promise.all([getGames(), getStats(), getUsers()]);
      setGames(g); setStats(s); setUsers(u);
    } catch(e) { showToast("Erro ao carregar dados: "+e.message, "error"); }
    finally { setLoading(false); }
  };

  useEffect(() => {
    if (!authed) return;
    loadData();
    // Realtime
    const channel = supabase.channel("admin-changes")
      .on("postgres_changes",{event:"*",schema:"public",table:"games"},loadData)
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [authed]);

  // Simple admin password gate (replace with proper auth in production)
  const ADMIN_EMAIL = "admin@betsignalpro.com"; // ← mude para o seu email
  const handleAdminLogin = async () => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: adminEmail, password: adminPass
      });
      if (error) throw error;
      // check if is admin via metadata or email
      setAuthed(true);
    } catch(e) {
      setAuthErr("Credenciais inválidas.");
    }
  };

  if (!authed) return (
    <div style={{minHeight:"100vh",background:"#07090f",display:"flex",
      alignItems:"center",justifyContent:"center",fontFamily:"'DM Sans',sans-serif"}}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700;800&display=swap');*{box-sizing:border-box;margin:0;padding:0}`}</style>
      <div style={{width:"340px",background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.08)",
        borderRadius:"20px",padding:"36px",display:"flex",flexDirection:"column",gap:"14px"}}>
        <div style={{textAlign:"center",marginBottom:"8px"}}>
          <div style={{fontSize:"32px",marginBottom:"8px"}}>🔐</div>
          <h2 style={{fontSize:"20px",fontWeight:"800",color:"white"}}>Admin BetSignal</h2>
          <p style={{fontSize:"13px",color:"rgba(255,255,255,0.35)",marginTop:"4px"}}>Acesso restrito</p>
        </div>
        <input style={{...inputStyle}} type="email" placeholder="Email admin"
          value={adminEmail} onChange={e=>setAdminEmail(e.target.value)}/>
        <input style={{...inputStyle}} type="password" placeholder="Senha"
          value={adminPass} onChange={e=>setAdminPass(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&handleAdminLogin()}/>
        {authErr && <p style={{fontSize:"13px",color:"#ef4444",textAlign:"center"}}>{authErr}</p>}
        <button onClick={handleAdminLogin} style={{
          background:"linear-gradient(135deg,#3b82f6,#6366f1)",border:"none",
          borderRadius:"12px",padding:"13px",color:"white",fontSize:"14px",
          fontWeight:"800",cursor:"pointer",fontFamily:"inherit",
        }}>Entrar no painel</button>
      </div>
    </div>
  );

  const handleSubmit = async () => {
    if (!form.match||!form.time||!form.match_date||!form.odds) {
      showToast("Preencha todos os campos obrigatórios.","error"); return;
    }
    setSaving(true);
    try {
      if (editId) {
        const updated = await updateGame(editId, form);
        setGames(g => g.map(x => x.id===editId ? updated : x));
        showToast("Jogo atualizado!");
      } else {
        const created = await addGame(form);
        setGames(g => [created, ...g]);
        showToast("Jogo adicionado!");
      }
      setForm(emptyForm); setEditId(null); setShowForm(false);
    } catch(e) { showToast("Erro: "+e.message,"error"); }
    finally { setSaving(false); }
  };

  const handleDelete = async (id) => {
    try {
      await deleteGame(id);
      setGames(g => g.filter(x => x.id!==id));
      setDeleteConfirm(null);
      showToast("Jogo removido.","error");
      await getStats().then(setStats);
    } catch(e) { showToast("Erro ao remover: "+e.message,"error"); }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await updateGameStatus(id, status);
      setGames(g => g.map(x => x.id===id ? {...x, status} : x));
      showToast(`Status: ${statusCfg[status].label}`);
      await getStats().then(setStats);
    } catch(e) { showToast("Erro: "+e.message,"error"); }
  };

  const filtered = games.filter(g => {
    const mf = filter==="all" || g.status===filter;
    const ms = g.match.toLowerCase().includes(search.toLowerCase()) ||
               g.league.toLowerCase().includes(search.toLowerCase());
    return mf && ms;
  });

  return (
    <div style={{minHeight:"100vh",background:"#07090f",color:"white",fontFamily:"'DM Sans',sans-serif",display:"flex"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700;800&family=DM+Mono:wght@400;500&display=swap');
        *{box-sizing:border-box;margin:0;padding:0}
        input,select,textarea{color-scheme:dark}
        input:focus,select:focus,textarea:focus{border-color:rgba(99,179,237,0.5)!important}
        input::placeholder,textarea::placeholder{color:rgba(255,255,255,0.25)}
        select option{background:#13182a}
        @keyframes slideDown{from{opacity:0;transform:translateY(-12px)}to{opacity:1;transform:translateY(0)}}
        @keyframes toastIn{from{opacity:0;transform:translateX(40px)}to{opacity:1;transform:translateX(0)}}
        @keyframes spin{to{transform:rotate(360deg)}}
        .row:hover{background:rgba(255,255,255,0.025)!important}
      `}</style>

      <Toast toast={toast}/>

      {/* Delete Modal */}
      {deleteConfirm && (
        <div onClick={()=>setDeleteConfirm(null)} style={{
          position:"fixed",inset:0,background:"rgba(0,0,0,0.7)",zIndex:1000,
          display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(6px)"}}>
          <div onClick={e=>e.stopPropagation()} style={{
            background:"#10151f",border:"1px solid rgba(255,255,255,0.1)",
            borderRadius:"20px",padding:"32px",maxWidth:"340px",width:"90%",
            animation:"slideDown 0.25s ease",textAlign:"center"}}>
            <div style={{fontSize:"40px",marginBottom:"16px"}}>🗑️</div>
            <h3 style={{fontSize:"18px",fontWeight:"800",marginBottom:"8px"}}>Remover jogo?</h3>
            <p style={{fontSize:"14px",color:"rgba(255,255,255,0.5)",marginBottom:"24px"}}>Esta ação não pode ser desfeita.</p>
            <div style={{display:"flex",gap:"10px"}}>
              <button onClick={()=>setDeleteConfirm(null)} style={{flex:1,padding:"12px",borderRadius:"12px",
                border:"1px solid rgba(255,255,255,0.1)",background:"rgba(255,255,255,0.05)",
                color:"rgba(255,255,255,0.7)",cursor:"pointer",fontSize:"14px",fontWeight:"700",fontFamily:"inherit"}}>
                Cancelar
              </button>
              <button onClick={()=>handleDelete(deleteConfirm)} style={{flex:1,padding:"12px",borderRadius:"12px",
                border:"none",background:"linear-gradient(135deg,#ef4444,#dc2626)",
                color:"white",cursor:"pointer",fontSize:"14px",fontWeight:"700",fontFamily:"inherit"}}>
                Remover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div style={{width:"220px",background:"#0b0f1a",borderRight:"1px solid rgba(255,255,255,0.06)",
        padding:"28px 16px",display:"flex",flexDirection:"column",gap:"4px",
        position:"fixed",top:0,left:0,bottom:0,zIndex:100}}>
        <div style={{marginBottom:"28px",paddingLeft:"8px"}}>
          <div style={{display:"flex",alignItems:"center",gap:"8px"}}>
            <div style={{width:"30px",height:"30px",borderRadius:"8px",
              background:"linear-gradient(135deg,#3b82f6,#6366f1)",
              display:"flex",alignItems:"center",justifyContent:"center",fontSize:"14px"}}>⚡</div>
            <div>
              <div style={{fontSize:"15px",fontWeight:"800",letterSpacing:"-0.03em"}}>BetSignal</div>
              <div style={{fontSize:"10px",color:"#3b82f6",letterSpacing:"0.1em",fontFamily:"DM Mono,monospace"}}>ADMIN</div>
            </div>
          </div>
        </div>

        {[
          {id:"games",  icon:"⚽", label:"Jogos"},
          {id:"users",  icon:"👥", label:"Usuários"},
          {id:"history",icon:"📈", label:"Histórico"},
        ].map(item=>(
          <div key={item.id} onClick={()=>setActiveSection(item.id)} style={{
            display:"flex",alignItems:"center",gap:"10px",padding:"10px 12px",
            borderRadius:"10px",cursor:"pointer",transition:"all 0.2s",
            background:activeSection===item.id?"rgba(59,130,246,0.12)":"transparent",
            color:activeSection===item.id?"#3b82f6":"rgba(255,255,255,0.4)",
            fontSize:"14px",fontWeight:activeSection===item.id?"700":"500",
            borderLeft:activeSection===item.id?"2px solid #3b82f6":"2px solid transparent",
          }}>
            <span>{item.icon}</span><span>{item.label}</span>
          </div>
        ))}

        <div style={{marginTop:"auto",borderTop:"1px solid rgba(255,255,255,0.06)",paddingTop:"16px"}}>
          <button onClick={()=>supabase.auth.signOut().then(()=>setAuthed(false))} style={{
            width:"100%",background:"rgba(239,68,68,0.08)",border:"1px solid rgba(239,68,68,0.2)",
            borderRadius:"10px",padding:"10px",color:"#ef4444",cursor:"pointer",
            fontSize:"13px",fontWeight:"700",fontFamily:"inherit",
          }}>🚪 Sair</button>
        </div>
      </div>

      {/* Main */}
      <div style={{marginLeft:"220px",flex:1,padding:"32px",overflowX:"auto"}}>

        {/* Header */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",
          marginBottom:"28px",flexWrap:"wrap",gap:"16px"}}>
          <div>
            <h1 style={{fontSize:"24px",fontWeight:"800",letterSpacing:"-0.04em"}}>
              {activeSection==="games"?"Gerenciar Jogos":activeSection==="users"?"Usuários":"Histórico"}
            </h1>
            <p style={{fontSize:"13px",color:"rgba(255,255,255,0.35)",marginTop:"4px"}}>
              {loading?"Carregando...":"Dados sincronizados com Supabase ✓"}
            </p>
          </div>
          {activeSection==="games" && (
            <button onClick={()=>{setShowForm(!showForm);setEditId(null);setForm(emptyForm);}} style={{
              background:"linear-gradient(135deg,#3b82f6,#6366f1)",border:"none",
              borderRadius:"12px",padding:"12px 22px",color:"white",fontSize:"14px",
              fontWeight:"700",cursor:"pointer",fontFamily:"inherit",
              boxShadow:"0 4px 20px rgba(59,130,246,0.3)",
            }}>{showForm&&!editId?"✕ Cancelar":"＋ Novo Jogo"}</button>
          )}
        </div>

        {/* Stats */}
        <div style={{display:"flex",gap:"12px",marginBottom:"28px",flexWrap:"wrap"}}>
          <StatCard icon="🎮" label="Total Jogos"    value={stats.total}     />
          <StatCard icon="✅" label="Ganharam"        value={stats.won}       color="#10b981"/>
          <StatCard icon="❌" label="Perderam"         value={stats.lost}      color="#ef4444"/>
          <StatCard icon="⏳" label="Pendentes"       value={stats.pending}   color="#f59e0b"/>
          <StatCard icon="🎯" label="Taxa de Acerto"  value={`${stats.rate}%`} color="#3b82f6"/>
          <StatCard icon="👥" label="Usuários"        value={users.length}    color="#a78bfa"/>
        </div>

        {/* ── GAMES SECTION ── */}
        {activeSection==="games" && (
          <>
            {/* Form */}
            {showForm && (
              <div style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(59,130,246,0.25)",
                borderRadius:"20px",padding:"28px",marginBottom:"28px",animation:"slideDown 0.3s ease"}}>
                <h2 style={{fontSize:"17px",fontWeight:"800",marginBottom:"24px",
                  display:"flex",alignItems:"center",gap:"10px"}}>
                  <span style={{width:"32px",height:"32px",background:"rgba(59,130,246,0.15)",
                    border:"1px solid rgba(59,130,246,0.3)",borderRadius:"8px",
                    display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:"16px"}}>
                    {editId?"✏️":"➕"}
                  </span>
                  {editId?"Editar Jogo":"Novo Jogo"}
                </h2>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"16px"}}>
                  <div style={{gridColumn:"1/-1"}}>
                    <label style={{fontSize:"11px",color:"rgba(255,255,255,0.4)",letterSpacing:"0.08em",
                      textTransform:"uppercase",fontWeight:"700",display:"block",marginBottom:"6px"}}>
                      Partida *
                    </label>
                    <input style={inputStyle} placeholder="Ex: Real Madrid vs Barcelona"
                      value={form.match} onChange={e=>setForm(f=>({...f,match:e.target.value}))}/>
                  </div>
                  {[
                    {label:"Liga", key:"league", type:"select", options:LEAGUES},
                    {label:"Tip",  key:"tip",    type:"select", options:TIPS},
                    {label:"Horário *", key:"time",    type:"time"},
                    {label:"Data *",    key:"match_date", type:"date"},
                    {label:"Odd *",     key:"odds",      type:"text", placeholder:"Ex: 1.85"},
                    {label:"Status",    key:"status",    type:"select",
                      options:[["pending","⏳ Pendente"],["won","✅ Ganhou"],["lost","❌ Perdeu"]]},
                  ].map(f=>(
                    <div key={f.key}>
                      <label style={{fontSize:"11px",color:"rgba(255,255,255,0.4)",letterSpacing:"0.08em",
                        textTransform:"uppercase",fontWeight:"700",display:"block",marginBottom:"6px"}}>{f.label}</label>
                      {f.type==="select" ? (
                        <select style={{...inputStyle,cursor:"pointer"}} value={form[f.key]}
                          onChange={e=>setForm(p=>({...p,[f.key]:e.target.value}))}>
                          {f.options.map(o=>Array.isArray(o)
                            ? <option key={o[0]} value={o[0]}>{o[1]}</option>
                            : <option key={o} value={o}>{FLAGS[o]||""} {o}</option>
                          )}
                        </select>
                      ) : (
                        <input style={inputStyle} type={f.type} placeholder={f.placeholder}
                          value={form[f.key]} onChange={e=>setForm(p=>({...p,[f.key]:e.target.value}))}/>
                      )}
                    </div>
                  ))}
                  <div>
                    <label style={{fontSize:"11px",color:"rgba(255,255,255,0.4)",letterSpacing:"0.08em",
                      textTransform:"uppercase",fontWeight:"700",display:"block",marginBottom:"6px"}}>
                      Confiança: {form.confidence}%
                    </label>
                    <div style={{display:"flex",alignItems:"center",gap:"12px"}}>
                      <input type="range" min="50" max="99" value={form.confidence}
                        onChange={e=>setForm(f=>({...f,confidence:Number(e.target.value)}))}
                        style={{flex:1,accentColor:"#3b82f6"}}/>
                      <span style={{fontSize:"14px",fontWeight:"700",fontFamily:"DM Mono,monospace",
                        color:form.confidence>=85?"#10b981":form.confidence>=70?"#f59e0b":"#ef4444",
                        minWidth:"40px",textAlign:"right"}}>{form.confidence}%</span>
                    </div>
                  </div>
                  <div style={{gridColumn:"1/-1"}}>
                    <label style={{fontSize:"11px",color:"rgba(255,255,255,0.4)",letterSpacing:"0.08em",
                      textTransform:"uppercase",fontWeight:"700",display:"block",marginBottom:"6px"}}>Análise</label>
                    <textarea style={{...inputStyle,minHeight:"80px",resize:"vertical",lineHeight:"1.6"}}
                      placeholder="Descreva a análise desta partida..."
                      value={form.analysis} onChange={e=>setForm(f=>({...f,analysis:e.target.value}))}/>
                  </div>
                </div>
                <div style={{display:"flex",gap:"10px",marginTop:"24px",justifyContent:"flex-end"}}>
                  <button onClick={()=>{setShowForm(false);setEditId(null);setForm(emptyForm);}} style={{
                    padding:"12px 24px",borderRadius:"12px",border:"1px solid rgba(255,255,255,0.1)",
                    background:"rgba(255,255,255,0.05)",color:"rgba(255,255,255,0.6)",
                    cursor:"pointer",fontSize:"14px",fontWeight:"700",fontFamily:"inherit"}}>Cancelar</button>
                  <button onClick={handleSubmit} disabled={saving} style={{
                    padding:"12px 28px",borderRadius:"12px",border:"none",
                    background:"linear-gradient(135deg,#3b82f6,#6366f1)",color:"white",
                    cursor:"pointer",fontSize:"14px",fontWeight:"700",fontFamily:"inherit",
                    opacity:saving?0.7:1,boxShadow:"0 4px 16px rgba(59,130,246,0.35)"}}>
                    {saving?"Salvando...":(editId?"💾 Salvar":"➕ Adicionar")}
                  </button>
                </div>
              </div>
            )}

            {/* Filters */}
            <div style={{display:"flex",gap:"12px",marginBottom:"16px",flexWrap:"wrap",alignItems:"center"}}>
              <div style={{position:"relative",flex:1,minWidth:"200px"}}>
                <span style={{position:"absolute",left:"14px",top:"50%",transform:"translateY(-50%)",opacity:0.4}}>🔍</span>
                <input style={{...inputStyle,paddingLeft:"38px"}} placeholder="Buscar partida ou liga..."
                  value={search} onChange={e=>setSearch(e.target.value)}/>
              </div>
              <div style={{display:"flex",gap:"6px",flexWrap:"wrap"}}>
                {[{k:"all",l:"Todos",n:games.length},{k:"pending",l:"Pendentes",n:stats.pending},
                  {k:"won",l:"Ganhou",n:stats.won},{k:"lost",l:"Perdeu",n:stats.lost}].map(f=>(
                  <button key={f.k} onClick={()=>setFilter(f.k)} style={{
                    background:filter===f.k?"rgba(59,130,246,0.15)":"rgba(255,255,255,0.04)",
                    border:filter===f.k?"1px solid rgba(59,130,246,0.4)":"1px solid rgba(255,255,255,0.08)",
                    borderRadius:"10px",padding:"8px 14px",cursor:"pointer",
                    color:filter===f.k?"#3b82f6":"rgba(255,255,255,0.45)",
                    fontSize:"13px",fontWeight:"700",fontFamily:"inherit",
                    display:"flex",alignItems:"center",gap:"6px"}}>
                    {f.l}
                    <span style={{fontSize:"11px",fontFamily:"DM Mono,monospace",
                      background:"rgba(255,255,255,0.08)",borderRadius:"6px",padding:"1px 6px"}}>{f.n}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Table */}
            <div style={{background:"rgba(255,255,255,0.02)",border:"1px solid rgba(255,255,255,0.07)",
              borderRadius:"20px",overflow:"hidden"}}>
              <div style={{display:"grid",gridTemplateColumns:"2fr 1.2fr 1fr 0.7fr 0.8fr 1.2fr 1fr",
                padding:"14px 20px",borderBottom:"1px solid rgba(255,255,255,0.06)",
                background:"rgba(255,255,255,0.02)"}}>
                {["Partida","Liga","Tip","Odd","Confiança","Status","Ações"].map(h=>(
                  <span key={h} style={{fontSize:"11px",color:"rgba(255,255,255,0.35)",
                    fontWeight:"700",letterSpacing:"0.08em",textTransform:"uppercase"}}>{h}</span>
                ))}
              </div>

              {loading && (
                <div style={{padding:"60px",textAlign:"center",color:"rgba(255,255,255,0.3)"}}>
                  <div style={{fontSize:"28px",animation:"spin 1s linear infinite",display:"inline-block"}}>⚡</div>
                </div>
              )}

              {!loading && filtered.length===0 && (
                <div style={{padding:"60px",textAlign:"center",color:"rgba(255,255,255,0.25)"}}>
                  <div style={{fontSize:"40px",marginBottom:"12px"}}>🔍</div>
                  <div style={{fontSize:"15px",fontWeight:"600"}}>Nenhum jogo encontrado</div>
                </div>
              )}

              {!loading && filtered.map((game,i)=>{
                const conf = game.confidence;
                const cc = conf>=85?"#10b981":conf>=70?"#f59e0b":"#ef4444";
                return (
                  <div key={game.id} className="row" style={{
                    display:"grid",gridTemplateColumns:"2fr 1.2fr 1fr 0.7fr 0.8fr 1.2fr 1fr",
                    padding:"16px 20px",alignItems:"center",gap:"8px",
                    borderBottom:i<filtered.length-1?"1px solid rgba(255,255,255,0.04)":"none",
                    transition:"background 0.15s"}}>
                    <div>
                      <div style={{fontSize:"14px",fontWeight:"700",color:"white",marginBottom:"2px",letterSpacing:"-0.02em"}}>
                        {game.match}
                      </div>
                      <div style={{fontSize:"11px",color:"rgba(255,255,255,0.3)",fontFamily:"DM Mono,monospace"}}>
                        {game.time} · {game.match_date}
                      </div>
                    </div>
                    <div style={{fontSize:"12px",color:"rgba(255,255,255,0.5)",display:"flex",alignItems:"center",gap:"5px"}}>
                      <span>{FLAGS[game.league]||"🌍"}</span>
                      <span style={{overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{game.league}</span>
                    </div>
                    <div>
                      <span style={{background:"rgba(99,102,241,0.12)",color:"#818cf8",
                        border:"1px solid rgba(99,102,241,0.25)",borderRadius:"7px",
                        padding:"3px 9px",fontSize:"12px",fontWeight:"600"}}>{game.tip}</span>
                    </div>
                    <div style={{fontSize:"14px",fontWeight:"800",fontFamily:"DM Mono,monospace",color:"#f59e0b"}}>
                      {game.odds}
                    </div>
                    <div style={{display:"flex",alignItems:"center",gap:"6px"}}>
                      <div style={{width:"36px",height:"4px",borderRadius:"2px",
                        background:"rgba(255,255,255,0.08)",overflow:"hidden"}}>
                        <div style={{width:`${conf}%`,height:"100%",background:cc,borderRadius:"2px"}}/>
                      </div>
                      <span style={{fontSize:"12px",fontFamily:"DM Mono,monospace",color:cc,fontWeight:"700"}}>
                        {conf}%
                      </span>
                    </div>
                    <select value={game.status} onChange={e=>handleStatusChange(game.id,e.target.value)} style={{
                      background:statusCfg[game.status].bg,color:statusCfg[game.status].color,
                      border:`1px solid ${statusCfg[game.status].border}`,borderRadius:"8px",
                      padding:"5px 10px",fontSize:"12px",fontWeight:"700",cursor:"pointer",
                      fontFamily:"DM Mono,monospace",outline:"none"}}>
                      <option value="pending">⏳ Pendente</option>
                      <option value="won">✅ Ganhou</option>
                      <option value="lost">❌ Perdeu</option>
                    </select>
                    <div style={{display:"flex",gap:"6px"}}>
                      <button onClick={()=>{setForm({...game});setEditId(game.id);setShowForm(true);window.scrollTo({top:0,behavior:"smooth"});}} style={{
                        background:"rgba(59,130,246,0.1)",border:"1px solid rgba(59,130,246,0.25)",
                        borderRadius:"8px",padding:"7px 10px",cursor:"pointer",fontSize:"13px",transition:"all 0.15s"}}>✏️</button>
                      <button onClick={()=>setDeleteConfirm(game.id)} style={{
                        background:"rgba(239,68,68,0.1)",border:"1px solid rgba(239,68,68,0.25)",
                        borderRadius:"8px",padding:"7px 10px",cursor:"pointer",fontSize:"13px",transition:"all 0.15s"}}>🗑️</button>
                    </div>
                  </div>
                );
              })}
            </div>
            <div style={{marginTop:"14px",fontSize:"12px",color:"rgba(255,255,255,0.25)",fontFamily:"DM Mono,monospace"}}>
              {filtered.length} de {games.length} jogos
            </div>
          </>
        )}

        {/* ── USERS SECTION ── */}
        {activeSection==="users" && (
          <div style={{background:"rgba(255,255,255,0.02)",border:"1px solid rgba(255,255,255,0.07)",
            borderRadius:"20px",overflow:"hidden"}}>
            <div style={{display:"grid",gridTemplateColumns:"2fr 2fr 1fr 1fr",
              padding:"14px 20px",borderBottom:"1px solid rgba(255,255,255,0.06)",
              background:"rgba(255,255,255,0.02)"}}>
              {["Nome","Email","Plano","Cadastro"].map(h=>(
                <span key={h} style={{fontSize:"11px",color:"rgba(255,255,255,0.35)",
                  fontWeight:"700",letterSpacing:"0.08em",textTransform:"uppercase"}}>{h}</span>
              ))}
            </div>
            {users.length===0 && (
              <div style={{padding:"60px",textAlign:"center",color:"rgba(255,255,255,0.25)"}}>
                <div style={{fontSize:"40px",marginBottom:"12px"}}>👥</div>
                <p style={{fontSize:"14px"}}>Nenhum usuário cadastrado ainda</p>
              </div>
            )}
            {users.map((u,i)=>(
              <div key={u.id} className="row" style={{
                display:"grid",gridTemplateColumns:"2fr 2fr 1fr 1fr",
                padding:"16px 20px",alignItems:"center",
                borderBottom:i<users.length-1?"1px solid rgba(255,255,255,0.04)":"none",
                transition:"background 0.15s"}}>
                <div style={{fontSize:"14px",fontWeight:"700",color:"white"}}>
                  {u.name||"—"}
                </div>
                <div style={{fontSize:"13px",color:"rgba(255,255,255,0.5)",fontFamily:"DM Mono,monospace"}}>
                  {u.email}
                </div>
                <div>
                  <span style={{background:u.plan==="premium"?"rgba(0,255,135,0.1)":"rgba(255,255,255,0.06)",
                    color:u.plan==="premium"?"#00ff87":"rgba(255,255,255,0.4)",
                    border:`1px solid ${u.plan==="premium"?"rgba(0,255,135,0.25)":"rgba(255,255,255,0.1)"}`,
                    borderRadius:"7px",padding:"3px 10px",fontSize:"12px",fontWeight:"700"}}>
                    {u.plan==="premium"?"⭐ Premium":"Free"}
                  </span>
                </div>
                <div style={{fontSize:"12px",color:"rgba(255,255,255,0.3)",fontFamily:"DM Mono,monospace"}}>
                  {u.created_at?new Date(u.created_at).toLocaleDateString("pt-BR"):"—"}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── HISTORY SECTION ── */}
        {activeSection==="history" && (
          <div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"12px",marginBottom:"24px"}}>
              {[
                {label:"Ganharam",icon:"✅",value:stats.won,   color:"#10b981",pct:stats.won+stats.lost>0?Math.round(stats.won/(stats.won+stats.lost)*100):0},
                {label:"Perderam",icon:"❌",value:stats.lost,  color:"#ef4444",pct:stats.won+stats.lost>0?Math.round(stats.lost/(stats.won+stats.lost)*100):0},
                {label:"Taxa de Acerto",icon:"🎯",value:`${stats.rate}%`,color:"#3b82f6",pct:stats.rate},
              ].map(c=>(
                <div key={c.label} style={{background:"rgba(255,255,255,0.03)",
                  border:"1px solid rgba(255,255,255,0.08)",borderRadius:"16px",padding:"20px"}}>
                  <div style={{fontSize:"22px",marginBottom:"8px"}}>{c.icon}</div>
                  <div style={{fontSize:"28px",fontWeight:"800",color:c.color,
                    fontFamily:"DM Mono,monospace",letterSpacing:"-0.04em"}}>{c.value}</div>
                  <div style={{fontSize:"11px",color:"rgba(255,255,255,0.4)",marginTop:"4px"}}>{c.label}</div>
                  <div style={{marginTop:"12px",height:"4px",borderRadius:"2px",
                    background:"rgba(255,255,255,0.06)",overflow:"hidden"}}>
                    <div style={{width:`${c.pct}%`,height:"100%",background:c.color,
                      borderRadius:"2px",transition:"width 1s ease"}}/>
                  </div>
                </div>
              ))}
            </div>
            <div style={{background:"rgba(255,255,255,0.02)",border:"1px solid rgba(255,255,255,0.07)",
              borderRadius:"20px",overflow:"hidden"}}>
              <div style={{display:"grid",gridTemplateColumns:"2fr 1fr 0.8fr 1fr",
                padding:"14px 20px",borderBottom:"1px solid rgba(255,255,255,0.06)",
                background:"rgba(255,255,255,0.02)"}}>
                {["Partida","Tip","Odd","Resultado"].map(h=>(
                  <span key={h} style={{fontSize:"11px",color:"rgba(255,255,255,0.35)",
                    fontWeight:"700",letterSpacing:"0.08em",textTransform:"uppercase"}}>{h}</span>
                ))}
              </div>
              {games.filter(g=>g.status!=="pending").map((g,i,arr)=>(
                <div key={g.id} className="row" style={{
                  display:"grid",gridTemplateColumns:"2fr 1fr 0.8fr 1fr",
                  padding:"14px 20px",alignItems:"center",
                  borderBottom:i<arr.length-1?"1px solid rgba(255,255,255,0.04)":"none",
                  transition:"background 0.15s"}}>
                  <div>
                    <div style={{fontSize:"14px",fontWeight:"700",color:"white",marginBottom:"2px"}}>{g.match}</div>
                    <div style={{fontSize:"11px",color:"rgba(255,255,255,0.3)",fontFamily:"DM Mono,monospace"}}>{g.match_date}</div>
                  </div>
                  <div style={{fontSize:"13px",color:"rgba(255,255,255,0.6)"}}>{g.tip}</div>
                  <div style={{fontSize:"14px",fontWeight:"800",fontFamily:"DM Mono,monospace",color:"#f59e0b"}}>{g.odds}</div>
                  <div>
                    <span style={{
                      background:statusCfg[g.status].bg,color:statusCfg[g.status].color,
                      border:`1px solid ${statusCfg[g.status].border}`,
                      borderRadius:"8px",padding:"4px 12px",fontSize:"13px",fontWeight:"700",
                      fontFamily:"DM Mono,monospace"}}>
                      {statusCfg[g.status].icon} {statusCfg[g.status].label}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}