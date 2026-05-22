// BetSignalApp.jsx — App principal dos usuários com Supabase
// Instale: npm install @supabase/supabase-js

import { useState, useEffect } from "react";
import { supabase, getGames, getStats, signIn, signUp, signOut, getSession } from "./supabase";

// ─── helpers ────────────────────────────────────────────────
const FLAGS = {
  "Champions League":"🏆","Premier League":"🏴󠁧󠁢󠁥󠁮󠁧󠁿","La Liga":"🇪🇸",
  "Bundesliga":"🇩🇪","Ligue 1":"🇫🇷","Brasileirão Série A":"🇧🇷",
  "Copa do Brasil":"🇧🇷","Serie A":"🇮🇹","MLS":"🇺🇸","Europa League":"🌍"
};

const statusCfg = {
  pending:{ label:"Pendente", color:"#f59e0b", icon:"⏳" },
  won:    { label:"Ganhou",   color:"#10b981", icon:"✅" },
  lost:   { label:"Perdeu",   color:"#ef4444", icon:"❌" },
};

// ─── sub‑components ─────────────────────────────────────────
function ConfidenceRing({ value, size = 56 }) {
  const r = size/2-5, circ = 2*Math.PI*r, fill = (value/100)*circ;
  const color = value>=85?"#00ff87":value>=70?"#ffd700":"#ff6b6b";
  return (
    <svg width={size} height={size} style={{transform:"rotate(-90deg)"}}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4"/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="4"
        strokeDasharray={`${fill} ${circ}`} strokeLinecap="round"
        style={{filter:`drop-shadow(0 0 5px ${color})`}}/>
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" fill="white"
        fontSize="12" fontWeight="700"
        style={{transform:"rotate(90deg)",transformOrigin:"50% 50%",fontFamily:"monospace"}}>
        {value}%
      </text>
    </svg>
  );
}

function SignalCard({ game, expanded, onClick }) {
  const sc = statusCfg[game.status];
  return (
    <div onClick={onClick} style={{
      background: expanded
        ? "linear-gradient(135deg,rgba(0,255,135,0.07),rgba(0,180,255,0.05))"
        : "rgba(255,255,255,0.03)",
      border: expanded ? "1px solid rgba(0,255,135,0.3)" : "1px solid rgba(255,255,255,0.07)",
      borderRadius:"16px", padding:"18px", cursor:"pointer",
      transition:"all 0.25s", marginBottom:"10px", position:"relative", overflow:"hidden",
    }}>
      {game.status==="pending" && (
        <div style={{position:"absolute",top:0,left:0,right:0,height:"2px",
          background:"linear-gradient(90deg,transparent,#ffd700,transparent)",
          animation:"shimmer 2.5s infinite"}}/>
      )}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",gap:"12px"}}>
        <div style={{flex:1}}>
          <div style={{display:"flex",alignItems:"center",gap:"8px",marginBottom:"6px",flexWrap:"wrap"}}>
            <span style={{fontSize:"13px"}}>{FLAGS[game.league]||"🌍"}</span>
            <span style={{fontSize:"11px",color:"rgba(255,255,255,0.35)",fontFamily:"monospace"}}>{game.league}</span>
            <span style={{
              fontSize:"10px",padding:"2px 8px",borderRadius:"20px",fontFamily:"monospace",
              background:`${sc.color}20`,color:sc.color,border:`1px solid ${sc.color}40`,
            }}>{sc.icon} {sc.label}</span>
          </div>
          <div style={{fontSize:"15px",fontWeight:"700",color:"white",marginBottom:"8px",letterSpacing:"-0.02em"}}>
            {game.match}
          </div>
          <div style={{display:"flex",alignItems:"center",gap:"8px",flexWrap:"wrap"}}>
            <span style={{background:"rgba(0,255,135,0.12)",color:"#00ff87",
              padding:"4px 12px",borderRadius:"8px",fontSize:"13px",fontWeight:"600",
              border:"1px solid rgba(0,255,135,0.2)"}}>{game.tip}</span>
            <span style={{background:"rgba(255,215,0,0.1)",color:"#ffd700",
              padding:"4px 10px",borderRadius:"8px",fontSize:"13px",fontWeight:"700",
              border:"1px solid rgba(255,215,0,0.2)",fontFamily:"monospace"}}>@ {game.odds}</span>
            <span style={{fontSize:"11px",color:"rgba(255,255,255,0.3)",fontFamily:"monospace"}}>
              {game.time} · {game.match_date}
            </span>
          </div>
        </div>
        <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:"3px"}}>
          <ConfidenceRing value={game.confidence}/>
          <span style={{fontSize:"9px",color:"rgba(255,255,255,0.3)",letterSpacing:"0.05em"}}>CONFIANÇA</span>
        </div>
      </div>
      {expanded && game.analysis && (
        <div style={{marginTop:"14px",paddingTop:"14px",borderTop:"1px solid rgba(255,255,255,0.07)",
          animation:"fadeIn 0.2s ease"}}>
          <p style={{fontSize:"13px",color:"rgba(255,255,255,0.6)",lineHeight:"1.7",margin:0}}>
            🤖 <strong style={{color:"rgba(255,255,255,0.8)"}}>Análise IA:</strong> {game.analysis}
          </p>
        </div>
      )}
    </div>
  );
}

// ─── Auth Screen ────────────────────────────────────────────
function AuthScreen({ onAuth }) {
  const [mode, setMode] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const inp = {
    background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.12)",
    borderRadius:"12px",padding:"13px 16px",color:"white",fontSize:"15px",
    outline:"none",width:"100%",fontFamily:"inherit",
  };

  const handle = async () => {
    setLoading(true); setError("");
    try {
      if (mode==="login") {
        await signIn(email, password);
      } else {
        await signUp(email, password, name);
      }
      onAuth();
    } catch(e) {
      setError(e.message||"Erro ao autenticar.");
    } finally { setLoading(false); }
  };

  return (
    <div style={{minHeight:"100vh",background:"#080c12",display:"flex",alignItems:"center",
      justifyContent:"center",padding:"24px",fontFamily:"'Syne',sans-serif"}}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;700;800&display=swap');`}</style>
      <div style={{width:"100%",maxWidth:"380px"}}>
        <div style={{textAlign:"center",marginBottom:"36px"}}>
          <div style={{fontSize:"40px",marginBottom:"12px"}}>⚡</div>
          <h1 style={{fontSize:"28px",fontWeight:"800",letterSpacing:"-0.04em",marginBottom:"6px"}}>
            BetSignal<span style={{color:"#00ff87"}}>Pro</span>
          </h1>
          <p style={{fontSize:"13px",color:"rgba(255,255,255,0.35)"}}>
            {mode==="login"?"Entre na sua conta":"Crie sua conta gratuita"}
          </p>
        </div>
        <div style={{background:"rgba(255,255,255,0.03)",border:"1px solid rgba(255,255,255,0.08)",
          borderRadius:"20px",padding:"28px",display:"flex",flexDirection:"column",gap:"14px"}}>
          {mode==="register" && (
            <input style={inp} placeholder="Seu nome" value={name} onChange={e=>setName(e.target.value)}/>
          )}
          <input style={inp} type="email" placeholder="Email" value={email} onChange={e=>setEmail(e.target.value)}/>
          <input style={inp} type="password" placeholder="Senha" value={password} onChange={e=>setPassword(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&handle()}/>
          {error && <p style={{fontSize:"13px",color:"#ef4444",textAlign:"center"}}>{error}</p>}
          <button onClick={handle} disabled={loading} style={{
            background:"linear-gradient(135deg,#00ff87,#00d4aa)",border:"none",
            borderRadius:"12px",padding:"14px",color:"#080c12",fontSize:"15px",
            fontWeight:"800",cursor:"pointer",fontFamily:"inherit",
            opacity:loading?0.7:1,marginTop:"4px",
          }}>
            {loading?"Carregando...":(mode==="login"?"Entrar":"Criar conta")}
          </button>
          <p style={{textAlign:"center",fontSize:"13px",color:"rgba(255,255,255,0.35)",margin:0}}>
            {mode==="login"?"Não tem conta? ":"Já tem conta? "}
            <span onClick={()=>{setMode(mode==="login"?"register":"login");setError("");}}
              style={{color:"#00ff87",cursor:"pointer",fontWeight:"700"}}>
              {mode==="login"?"Cadastre-se":"Entrar"}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Main App ────────────────────────────────────────────────
export default function BetSignalApp() {
  const [session, setSession] = useState(null);
  const [checking, setChecking] = useState(true);
  const [games, setGames] = useState([]);
  const [stats, setStats] = useState({ total:0, won:0, lost:0, pending:0, rate:0 });
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(null);
  const [tab, setTab] = useState("hoje");
  const [activeNav, setActiveNav] = useState("sinais");

  // Check session
  useEffect(() => {
    getSession().then(s => { setSession(s); setChecking(false); });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => subscription.unsubscribe();
  }, []);

  // Load data
  useEffect(() => {
    if (!session) return;
    const load = async () => {
      setLoading(true);
      try {
        const [g, s] = await Promise.all([getGames(), getStats()]);
        setGames(g); setStats(s);
      } catch(e) { console.error(e); }
      finally { setLoading(false); }
    };
    load();

    // realtime updates
    const channel = supabase
      .channel('games-changes')
      .on('postgres_changes', { event:'*', schema:'public', table:'games' }, load)
      .subscribe();
    return () => supabase.removeChannel(channel);
  }, [session]);

  if (checking) return (
    <div style={{minHeight:"100vh",background:"#080c12",display:"flex",alignItems:"center",
      justifyContent:"center",color:"white",fontSize:"24px"}}>⚡</div>
  );

  if (!session) return <AuthScreen onAuth={() => {}} />;

  const today = new Date().toISOString().split("T")[0];
  const displayed = tab==="hoje"
    ? games.filter(g => g.match_date === today)
    : games.filter(g => g.match_date !== today).slice(0, 10);

  const statCards = [
    { icon:"🎯", label:"Taxa de Acerto", value:`${stats.rate}%`, color:"#00ff87" },
    { icon:"⚡", label:"Sinais Hoje",    value:`${games.filter(g=>g.match_date===today).length}`,   color:"#ffd700" },
    { icon:"✅", label:"Ganharam",       value:`${stats.won}`,   color:"#10b981" },
    { icon:"🔥", label:"Pendentes",      value:`${stats.pending}`, color:"#f59e0b" },
  ];

  return (
    <div style={{minHeight:"100vh",background:"#080c12",fontFamily:"'Syne',sans-serif",color:"white"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;600;700;800&display=swap');
        * { box-sizing:border-box; margin:0; padding:0; }
        @keyframes shimmer { 0%{opacity:0;transform:translateX(-100%)} 50%{opacity:1} 100%{opacity:0;transform:translateX(100%)} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(-6px)} to{opacity:1;transform:translateY(0)} }
        @keyframes spin { to{transform:rotate(360deg)} }
        ::-webkit-scrollbar{width:4px} ::-webkit-scrollbar-thumb{background:rgba(255,255,255,0.1);border-radius:2px}
      `}</style>

      <div style={{maxWidth:"480px",margin:"0 auto",paddingBottom:"90px"}}>
        {/* Header */}
        <div style={{padding:"24px 20px 16px",borderBottom:"1px solid rgba(255,255,255,0.06)",
          background:"rgba(8,12,18,0.95)",backdropFilter:"blur(20px)",
          position:"sticky",top:0,zIndex:10}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
            <div>
              <div style={{display:"flex",alignItems:"center",gap:"8px"}}>
                <div style={{width:"32px",height:"32px",borderRadius:"10px",
                  background:"linear-gradient(135deg,#00ff87,#00b4ff)",
                  display:"flex",alignItems:"center",justifyContent:"center",fontSize:"16px"}}>⚡</div>
                <span style={{fontSize:"20px",fontWeight:"800",letterSpacing:"-0.04em"}}>
                  BetSignal<span style={{color:"#00ff87"}}>Pro</span>
                </span>
              </div>
              <p style={{fontSize:"11px",color:"rgba(255,255,255,0.3)",marginTop:"3px",letterSpacing:"0.05em"}}>
                {session.user.email}
              </p>
            </div>
            <button onClick={signOut} style={{
              background:"rgba(255,255,255,0.05)",border:"1px solid rgba(255,255,255,0.1)",
              borderRadius:"10px",padding:"8px 14px",cursor:"pointer",color:"rgba(255,255,255,0.5)",
              fontSize:"12px",fontWeight:"700",fontFamily:"inherit",
            }}>Sair</button>
          </div>
        </div>

        {/* Stats */}
        <div style={{padding:"16px 20px",display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:"8px"}}>
          {statCards.map(s=>(
            <div key={s.label} style={{background:"rgba(255,255,255,0.03)",
              border:"1px solid rgba(255,255,255,0.07)",borderRadius:"12px",padding:"12px 8px",textAlign:"center"}}>
              <div style={{fontSize:"18px",marginBottom:"4px"}}>{s.icon}</div>
              <div style={{fontSize:"16px",fontWeight:"800",color:s.color,fontFamily:"monospace",letterSpacing:"-0.03em"}}>{s.value}</div>
              <div style={{fontSize:"9px",color:"rgba(255,255,255,0.3)",marginTop:"2px",letterSpacing:"0.04em"}}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div style={{padding:"0 20px 16px",display:"flex",gap:"8px"}}>
          {[{id:"hoje",label:"⚡ Hoje"},{id:"anteriores",label:"📅 Anteriores"}].map(t=>(
            <button key={t.id} onClick={()=>setTab(t.id)} style={{
              background:tab===t.id?"rgba(0,255,135,0.1)":"rgba(255,255,255,0.04)",
              border:tab===t.id?"1px solid rgba(0,255,135,0.3)":"1px solid rgba(255,255,255,0.08)",
              borderRadius:"12px",padding:"8px 16px",cursor:"pointer",
              color:tab===t.id?"#00ff87":"rgba(255,255,255,0.5)",
              fontSize:"13px",fontWeight:"700",fontFamily:"inherit",transition:"all 0.2s",
            }}>{t.label}</button>
          ))}
        </div>

        {/* Signals */}
        <div style={{padding:"0 20px"}}>
          {loading ? (
            <div style={{textAlign:"center",padding:"60px",color:"rgba(255,255,255,0.3)"}}>
              <div style={{fontSize:"28px",animation:"spin 1s linear infinite",display:"inline-block",marginBottom:"12px"}}>⚡</div>
              <p style={{fontSize:"14px"}}>Carregando sinais...</p>
            </div>
          ) : displayed.length === 0 ? (
            <div style={{textAlign:"center",padding:"60px",color:"rgba(255,255,255,0.25)"}}>
              <div style={{fontSize:"40px",marginBottom:"12px"}}>📭</div>
              <p style={{fontSize:"14px",fontWeight:"600"}}>Nenhum sinal disponível</p>
              <p style={{fontSize:"12px",marginTop:"6px"}}>Novos sinais serão publicados em breve</p>
            </div>
          ) : displayed.map(g=>(
            <SignalCard key={g.id} game={g}
              expanded={expanded===g.id}
              onClick={()=>setExpanded(expanded===g.id?null:g.id)}/>
          ))}
        </div>
      </div>

      {/* Bottom Nav */}
      <div style={{position:"fixed",bottom:0,left:"50%",transform:"translateX(-50%)",
        width:"100%",maxWidth:"480px",
        background:"rgba(8,12,18,0.97)",backdropFilter:"blur(20px)",
        borderTop:"1px solid rgba(255,255,255,0.07)",
        padding:"12px 20px 20px",display:"flex",justifyContent:"space-around"}}>
        {[{icon:"⚡",label:"Sinais"},{icon:"📊",label:"Análise"},
          {icon:"📈",label:"Histórico"},{icon:"💰",label:"Banca"}].map(item=>(
          <button key={item.label} onClick={()=>setActiveNav(item.label.toLowerCase())} style={{
            background:"none",border:"none",cursor:"pointer",
            display:"flex",flexDirection:"column",alignItems:"center",gap:"4px",
            color:activeNav===item.label.toLowerCase()?"#00ff87":"rgba(255,255,255,0.3)",
          }}>
            <span style={{fontSize:"20px"}}>{item.icon}</span>
            <span style={{fontSize:"10px",fontWeight:"600",letterSpacing:"0.04em"}}>{item.label}</span>
            {activeNav===item.label.toLowerCase()&&(
              <div style={{width:"4px",height:"4px",borderRadius:"50%",background:"#00ff87"}}/>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
