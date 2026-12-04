import { useEffect, useState } from "react";
import { onAuthStateChanged, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, type User } from "firebase/auth";
import { auth } from "./firebase";
import { api } from "./api";
import { Bot, BrainCircuit, ChevronDown, CircleHelp, Clock3, FileText, FolderKanban, LogOut, Menu, MessageSquare, Plus, Send, Settings2, ShieldCheck, Sparkles, Users, X } from "lucide-react";

type Mode = "collaborative" | "debate" | "delegation";
type Provider = "openai" | "gemini" | "claude";
type Project = { id: string; name: string; description?: string };
type Conversation = { id: string; title: string; mode?: Mode };
type Agent = { provider: Provider; role: string; response: string; status: string; error?: string; durationMs: number; usage?: {inputTokens?:number;outputTokens?:number} };
type RunResult = { conversationId: string; runId: string; agents: Agent[]; rounds: {round:number;critiques:Agent[]}[]; finalAnswer: string; finalStatus: string };
const names: Record<Provider,string> = {openai:"ChatGPT",gemini:"Gemini",claude:"Claude"};
const descriptions: Record<Provider,string> = {openai:"Chủ tọa & tổng hợp",gemini:"Nghiên cứu & phương án",claude:"Phản biện & rủi ro"};
const modeNames: Record<Mode,string> = {collaborative:"Cộng tác",debate:"Tranh luận",delegation:"Phân công"};
const empty = "Chưa có kết quả. Hãy gửi một yêu cầu để triệu tập hội đồng.";

export default function App() {
  const [user,setUser] = useState<User|null>(null);
  const [authLoading,setAuthLoading] = useState(true);
  const [email,setEmail] = useState(""); const [password,setPassword] = useState(""); const [register,setRegister] = useState(false);
  const [busy,setBusy] = useState(false); const [error,setError] = useState("");
  const [prompt,setPrompt] = useState(""); const [mode,setMode] = useState<Mode>("collaborative");
  const [selected,setSelected] = useState<Provider[]>(["openai","gemini","claude"]);
  const [projects,setProjects] = useState<Project[]>([]); const [projectId,setProjectId] = useState("");
  const [conversations,setConversations] = useState<Conversation[]>([]); const [conversationId,setConversationId] = useState("");
  const [result,setResult] = useState<RunResult|null>(null);
  const [memory,setMemory] = useState<any[]>([]); const [showMemory,setShowMemory] = useState(false);
  const [memoryTitle,setMemoryTitle] = useState(""); const [memoryContent,setMemoryContent] = useState("");
  const [newProject,setNewProject] = useState(""); const [showProject,setShowProject] = useState(false);
  const [mobileNav,setMobileNav] = useState(false);

  useEffect(()=>onAuthStateChanged(auth,u=>{setUser(u);setAuthLoading(false);}),[]);
  async function refresh() {
    const [p,c] = await Promise.all([api<Project[]>("/projects"),api<Conversation[]>("/conversations")]);
    setProjects(p); setConversations(c);
  }
  useEffect(()=>{if(user) refresh().catch(e=>setError(e.message));},[user]);
  async function authSubmit(e:React.FormEvent) {
    e.preventDefault();setError("");
    try { if(register) await createUserWithEmailAndPassword(auth,email,password); else await signInWithEmailAndPassword(auth,email,password); }
    catch(e){setError(e instanceof Error?e.message:"Không thể xác thực.");}
  }
  async function createProject() {
    if(!newProject.trim()) return;
    try { const p=await api<Project>("/projects",{method:"POST",body:JSON.stringify({name:newProject})});setProjects(v=>[p,...v]);setProjectId(p.id);setNewProject("");setShowProject(false); }
    catch(e){setError((e as Error).message);}
  }
  async function loadMemory(id:string) {
    if(!id){setMemory([]);return;}
    try {setMemory(await api<any[]>(`/projects/${id}/memory`));}catch(e){setError((e as Error).message);}
  }
  async function addMemory(e:React.FormEvent) {
    e.preventDefault();if(!projectId)return;
    try {const m=await api<any>(`/projects/${projectId}/memory`,{method:"POST",body:JSON.stringify({title:memoryTitle,content:memoryContent,source:"user",verified:false})});setMemory(v=>[m,...v]);setMemoryTitle("");setMemoryContent("");}
    catch(e){setError((e as Error).message);}
  }
  async function deleteMemory(id:string) {
    try {await api(`/projects/${projectId}/memory/${id}`,{method:"DELETE"});setMemory(v=>v.filter(m=>m.id!==id));}
    catch(e){setError((e as Error).message);}
  }
  async function run() {
    if(!prompt.trim()||!selected.length)return;
    setBusy(true);setError("");setResult(null);
    try {
      const r=await api<RunResult>("/council/run",{method:"POST",body:JSON.stringify({prompt,mode,providers:selected,projectId:projectId||undefined,conversationId:conversationId||undefined,rounds:2})});
      setResult(r);setConversationId(r.conversationId);setPrompt("");await refresh();
    } catch(e){setError((e as Error).message);} finally{setBusy(false);}
  }
  if(authLoading)return <div className="loading">Đang tải AI Council…</div>;
  if(!user)return <main className="auth-page"><div className="auth-card"><div className="brand-mark"><BrainCircuit/></div><div className="eyebrow">MULTI-AGENT INTELLIGENCE</div><h1>AI Council</h1><p>Một câu hỏi. Ba trí tuệ. Một kết quả cộng tác.</p><form onSubmit={authSubmit}><label>Email</label><input type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="you@example.com"/><label>Mật khẩu</label><input type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} placeholder="Ít nhất 6 ký tự"/><button className="primary full">{register?"Tạo tài khoản":"Đăng nhập"}</button></form>{error&&<div className="error">{error}</div>}<button className="link" onClick={()=>setRegister(!register)}>{register?"Đã có tài khoản? Đăng nhập":"Chưa có tài khoản? Đăng ký"}</button><small>Đăng nhập được xác thực bằng Firebase Authentication.</small></div></main>;

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav?"open":""}`}>
      <div className="side-top"><div className="brand"><div className="brand-mark small"><BrainCircuit/></div><span>AI <b>COUNCIL</b></span></div><button className="icon-btn mobile-close" onClick={()=>setMobileNav(false)}><X/></button></div>
      <button className="new-chat" onClick={()=>{setConversationId("");setResult(null);setPrompt("");setMobileNav(false);}}><Plus size={17}/> Cuộc họp mới</button>
      <div className="side-label">WORKSPACE</div>
      <button className="nav-item" onClick={()=>setShowProject(true)}><FolderKanban/> Dự án <Plus className="push" size={15}/></button>
      <div className="project-list">{projects.map(p=><button key={p.id} className={`project-item ${projectId===p.id?"active":""}`} onClick={()=>{setProjectId(p.id);loadMemory(p.id);}}>{p.name}</button>)}</div>
      <div className="side-label history-label">LỊCH SỬ HỘI ĐỒNG</div>
      <div className="history-list">{conversations.map(c=><button key={c.id} className={`history-item ${conversationId===c.id?"active":""}`} onClick={async()=>{setConversationId(c.id);setResult(null);setMobileNav(false);}}><MessageSquare size={15}/><span>{c.title}</span></button>)}</div>
      <div className="side-bottom"><div className="user-chip"><div className="avatar">{(user.email||"U")[0].toUpperCase()}</div><div className="user-meta"><b>{user.email}</b><small>Workspace cá nhân</small></div><button className="icon-btn" onClick={()=>signOut(auth)} title="Đăng xuất"><LogOut size={16}/></button></div></div>
    </aside>
    <main className="main">
      <header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileNav(true)}><Menu/></button><div><span className="eyebrow">COUNCIL WORKSPACE</span><h2>Phòng hội đồng</h2></div><div className="top-actions"><span className="secure"><ShieldCheck size={15}/> API keys secured</span><button className="icon-btn" title="Bộ nhớ dự án" onClick={()=>{setShowMemory(!showMemory);loadMemory(projectId);}}><Settings2/></button></div></header>
      <div className="content">
        <section className="welcome"><div className="welcome-icon"><Sparkles/></div><div><div className="eyebrow">MULTI-AGENT COLLABORATION</div><h1>Hội đồng của bạn đã sẵn sàng.</h1><p>Đặt vấn đề. Chọn cách làm việc. Để ba mô hình cùng phân tích và phản biện.</p></div></section>
        <section className="agents-grid">{(["openai","gemini","claude"] as Provider[]).map(p=><button key={p} className={`agent-card ${selected.includes(p)?"chosen":""}`} onClick={()=>setSelected(v=>v.includes(p)?v.filter(x=>x!==p):[...v,p])}><div className={`agent-icon ${p}`}><Bot/></div><div className="agent-info"><b>{names[p]}</b><small>{descriptions[p]}</small></div><span className={`check ${selected.includes(p)?"on":""}`}>{selected.includes(p)?"✓":"+"}</span></button>)}</section>
        <section className="control-row"><div className="mode-control"><span className="control-label">CHẾ ĐỘ HỘI ĐỒNG</span><div className="mode-tabs">{(["collaborative","debate","delegation"] as Mode[]).map(m=><button key={m} className={mode===m?"active":""} onClick={()=>setMode(m)}>{modeNames[m]}</button>)}</div></div><div className="project-select"><span className="control-label">BỘ NHỚ DỰ ÁN</span><select value={projectId} onChange={e=>{setProjectId(e.target.value);loadMemory(e.target.value);}}><option value="">Không gắn dự án</option>{projects.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></div></section>
        <section className="composer"><div className="composer-head"><span><Sparkles size={15}/> YÊU CẦU CỦA BẠN</span><span>{prompt.length}/12000</span></div><textarea value={prompt} maxLength={12000} onChange={e=>setPrompt(e.target.value)} placeholder="Mô tả vấn đề, mục tiêu hoặc dự án bạn muốn hội đồng cùng giải quyết…"/><div className="composer-foot"><span><ShieldCheck size={14}/> Nội dung được gửi tới các nhà cung cấp đã chọn</span><button className="primary" onClick={run} disabled={busy||!prompt.trim()||!selected.length}>{busy?<><span className="spinner"/> Đang hội ý…</>:<>Triệu tập hội đồng <Send size={16}/></>}</button></div></section>
        {error&&<div className="error">{error}</div>}
        {busy&&<div className="working"><div className="pulse"/> Các AI đang phân tích. Thời gian phụ thuộc độ dài yêu cầu và tốc độ API.</div>}
        {result&&<section className="results"><div className="result-heading"><div><div className="eyebrow">COUNCIL REPORT</div><h2>Kết quả hội đồng</h2></div><span className="status">{result.finalStatus==="success"?"Đã tổng hợp":"Kết quả một phần"}</span></div><div className="final-card"><div className="final-title"><Sparkles/> KẾT LUẬN CUỐI CÙNG <span>ChatGPT · Chủ tọa</span></div><article>{result.finalAnswer||"Không tạo được báo cáo tổng hợp."}</article></div><div className="section-title">Ý KIẾN CÁC THÀNH VIÊN</div><div className="result-grid">{result.agents.filter(a=>a.provider!=="openai"||a.role.includes("Chairperson")).map((a,i)=><div className="response-card" key={`${a.provider}-${i}`}><div className="response-head"><b>{names[a.provider]||a.provider}</b><span className={a.status==="success"?"ok":"bad"}>{a.status==="success"?"Hoàn tất":"Lỗi"}</span></div><small>{a.role} · {a.durationMs} ms</small><article>{a.status==="success"?a.response:a.error}</article></div>)}</div>{result.rounds.length>0&&<><div className="section-title">DIỄN BIẾN TRANH LUẬN</div>{result.rounds.map(r=><div className="round-card" key={r.round}><b>Vòng {r.round}</b><div className="round-list">{r.critiques.map(a=><div key={a.provider}><strong>{names[a.provider]}</strong><p>{a.response||a.error}</p></div>)}</div></div>)}</>}</section>}
        {!result&&!busy&&<div className="empty-state"><div className="empty-graphic"><Users/></div><b>{empty}</b><span>Chọn ít nhất một AI và nhập yêu cầu để bắt đầu.</span></div>}
        <footer>AI COUNCIL <span>·</span> Built for thoughtful collaboration</footer>
      </div>
    </main>
    {showProject&&<div className="modal-backdrop" onClick={()=>setShowProject(false)}><div className="modal" onClick={e=>e.stopPropagation()}><div className="modal-head"><h3>Tạo dự án</h3><button className="icon-btn" onClick={()=>setShowProject(false)}><X/></button></div><p>Dự án giữ bộ nhớ và quyết định dùng chung giữa các phiên hội đồng.</p><input value={newProject} onChange={e=>setNewProject(e.target.value)} placeholder="Tên dự án"/><button className="primary full" onClick={createProject}>Tạo dự án</button></div></div>}
    {showMemory&&<div className="drawer-backdrop" onClick={()=>setShowMemory(false)}><aside className="memory-drawer" onClick={e=>e.stopPropagation()}><div className="modal-head"><div><div className="eyebrow">SHARED PROJECT MEMORY</div><h3>Bộ nhớ dự án</h3></div><button className="icon-btn" onClick={()=>setShowMemory(false)}><X/></button></div>{!projectId?<p>Chọn hoặc tạo dự án để quản lý bộ nhớ chung.</p>:<><p className="muted">Các ghi chú này sẽ được cung cấp làm ngữ cảnh cho cả ba AI ở lần chạy tiếp theo. Ghi chú mới mặc định chưa xác minh.</p><form onSubmit={addMemory} className="memory-form"><input required value={memoryTitle} onChange={e=>setMemoryTitle(e.target.value)} placeholder="Tiêu đề ghi nhớ"/><textarea required value={memoryContent} onChange={e=>setMemoryContent(e.target.value)} placeholder="Nội dung, quyết định hoặc bối cảnh dự án…"/><button className="primary full">Lưu vào bộ nhớ</button></form><div className="memory-list">{memory.map(m=><div className="memory-item" key={m.id}><div><b>{m.title}</b><span>{m.verified?"Đã xác minh":"Chưa xác minh"} · {m.source}</span></div><p>{m.content}</p><button className="link danger" onClick={()=>deleteMemory(m.id)}>Xóa ghi nhớ</button></div>)}</div></>}</aside></div>}
  </div>;
}
