export const SEV_COLOR = {
  HIGH:   { bg: '#ff2d2d18', border: '#ff2d2d', text: '#ff6b6b', glow: '#ff2d2d66' },
  MEDIUM: { bg: '#ff8c0018', border: '#ff8c00', text: '#ffb347', glow: '#ff8c0066' },
  LOW:    { bg: '#f5a62318', border: '#f5a623', text: '#ffd166', glow: '#f5a62366' },
  CLEAR:  { bg: '#00e5a018', border: '#00e5a0', text: '#00e5a0', glow: '#00e5a066' },
}

export const GLOBAL_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Rajdhani:wght@400;600;700&display=swap');
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  ::-webkit-scrollbar { width: 4px; }
  ::-webkit-scrollbar-track { background: #0a1520; }
  ::-webkit-scrollbar-thumb { background: #0bbfca55; border-radius: 2px; }
  body { background: #070d16; color: #c8dce8; }
  .mono { font-family: 'Share Tech Mono', monospace !important; }
  .raj  { font-family: 'Rajdhani', sans-serif !important; }

  @keyframes blink    { 0%,100%{opacity:1} 50%{opacity:.2} }
  @keyframes fadeUp   { from{transform:translateY(16px);opacity:0} to{transform:translateY(0);opacity:1} }
  @keyframes slideDown{ from{transform:translateY(-100%);opacity:0} to{transform:translateY(0);opacity:1} }
  @keyframes scanline { 0%{transform:translateY(-100%)} 100%{transform:translateY(200%)} }
  @keyframes rotate   { to{transform:rotate(360deg)} }
  @keyframes pulseRed { 0%{box-shadow:0 0 0 0 #ff2d2d88} 70%{box-shadow:0 0 0 28px #ff2d2d00} 100%{box-shadow:0 0 0 0 #ff2d2d00} }
  @keyframes pulsePin { 0%{box-shadow:0 0 4px 2px currentColor} 70%{box-shadow:0 0 12px 8px transparent} 100%{box-shadow:0 0 4px 2px currentColor} }
  @keyframes shimmer  { 0%{opacity:.6} 50%{opacity:1} 100%{opacity:.6} }

  .scan-overlay { pointer-events:none; position:absolute; inset:0; overflow:hidden; }
  .scan-overlay::after {
    content:''; position:absolute; left:0; right:0; height:2px;
    background:linear-gradient(90deg,transparent,#0bbfcaaa,transparent);
    animation:scanline 3s linear infinite;
  }
  .corner { position:absolute; width:18px; height:18px; }
  .corner.tl { top:10px;left:10px;border-top:2px solid #0bbfca;border-left:2px solid #0bbfca; }
  .corner.tr { top:10px;right:10px;border-top:2px solid #0bbfca;border-right:2px solid #0bbfca; }
  .corner.bl { bottom:10px;left:10px;border-bottom:2px solid #0bbfca;border-left:2px solid #0bbfca; }
  .corner.br { bottom:10px;right:10px;border-bottom:2px solid #0bbfca;border-right:2px solid #0bbfca; }

  .incident-card { animation:fadeUp .3s ease forwards; transition:transform .15s; }
  .incident-card:hover { transform:translateX(3px); }
  .alert-banner { animation:slideDown .3s ease; }

  .btn {
    cursor:pointer; border:none;
    font-family:'Share Tech Mono',monospace;
    font-size:12px; letter-spacing:1px; padding:9px 18px;
    transition:all .18s; text-transform:uppercase; border-radius:3px;
  }
  .btn:hover  { filter:brightness(1.25); transform:translateY(-1px); }
  .btn:active { transform:translateY(0); filter:brightness(.9); }
  .btn:disabled { opacity:.35; cursor:not-allowed; transform:none; filter:none; }
`
