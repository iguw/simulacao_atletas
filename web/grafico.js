const CORES = {"Muscular":"#15704f","Fratura":"#a65713","Ligamento cruzado":"#6549a4","Entorse de tornozelo":"#245eab","Tendinite":"#a23463"};
const cor = (tipo, i = 0) => Object.hasOwn(CORES, tipo) ? CORES[tipo] : Object.values(CORES)[i % 5];

function desenharCurvas(alvo, grupos, {ic = true, censuras = true, passo, destaque, maximo} = {}) {
  if (!grupos.length) {
    alvo.textContent = "Selecione ao menos um tipo de lesão.";
    return;
  }
  const escala = Math.max(...grupos.map(g => g.pontos.at(-1).dia));
  const unidade = Math.pow(10, Math.floor(Math.log10(escala)));
  passo ??= Math.max(1, Math.ceil(escala / 7 / (unidade / 5)) * (unidade / 5));
  const max = maximo ?? Math.ceil(escala / passo) * passo;
  const x = t => 70 + t / max * 595;
  const y = s => 265 - 230 * s;
  const fmt = v => v.toLocaleString("pt-BR", {maximumFractionDigits: 3});
  const horizontal = [0,.25,.5,.75,1].map(s =>
    `<line x1="70" x2="665" y1="${y(s)}" y2="${y(s)}" stroke="${s === .5 ? "#65794a" : "#dbe5dc"}" ${s === .5 ? 'stroke-dasharray="6 4"' : ''}/><text x="60" y="${y(s)+5}" text-anchor="end">${s*100}%</text>`
  ).join("");
  let vertical = "";
  for (let i = 0; i <= Math.floor(max / passo + 1e-9); i++) {
    const t = i * passo;
    vertical += `<text x="${x(t)}" y="290" text-anchor="middle">${fmt(t)}</text>`;
  }
  const coords = (pontos, chave) => pontos.flatMap((p,i) => [
    ...(i ? [[x(p.dia),y(pontos[i-1][chave])]] : []),[x(p.dia),y(p[chave])]
  ]);
  const curves = grupos.map((g,i) => {
    const c = g.cor ?? cor(g.tipo,i);
    const p = g.pontos;
    const faixa = [...coords(p,"hi"), ...coords(p,"lo").reverse()];
    const marcas = p.filter(v => v.censuras).map(v => `<path d="M${x(v.dia)-4},${y(v.s)}h8m-4,-4v8" stroke="${c}" stroke-width="1.7"><title>Dia ${fmt(v.dia)} · ${v.censuras} censura(s)</title></path>`).join("");
    return `${ic ? `<polygon points="${faixa.join(" ")}" fill="${c}" opacity=".14"/>` : ""}
      <polyline fill="none" stroke="${c}" stroke-width="3.5" points="${coords(p,"s").join(" ")}"/>${censuras ? marcas : ""}`;
  }).join("");
  const ponto = destaque ? `<line x1="${x(destaque.dia)}" x2="${x(destaque.dia)}" y1="${y(destaque.s)}" y2="265" stroke="#17634b" stroke-dasharray="4 4"/><circle cx="${x(destaque.dia)}" cy="${y(destaque.s)}" r="6" fill="#17634b" stroke="white" stroke-width="2"/>` : "";
  alvo.innerHTML = `<svg viewBox="0 0 692 323" role="img" aria-label="Curva em degraus da proporção que segue afastada por dia">
    <text x="70" y="20">Ainda afastados</text>${horizontal}${vertical}${curves}${ponto}<text x="368" y="318" text-anchor="middle">Dias de afastamento</text>
  </svg>`;
}

