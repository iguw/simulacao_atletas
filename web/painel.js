const $ = id => document.getElementById(id);
const pct = n => new Intl.NumberFormat("pt-BR",{style:"percent",maximumFractionDigits:1}).format(n);
const num = n => n.toLocaleString("pt-BR",{maximumFractionDigits:2});
const passos = [...document.querySelectorAll("section.step")];
const botoes = [...document.querySelectorAll("[data-step]")];
const nomes = ["base","curvas","probabilidade","alertas"];
let etapa = 0;
let dados;
let selecionadas = new Set();
let adicionado = "";
let ocupado = false;

function navegar(i) {
  etapa = Math.min(passos.length - 1, Math.max(0, i));
  history.replaceState(null, "", "#" + nomes[etapa]);
  passos.forEach((s,j) => s.hidden = j !== etapa);
  botoes.forEach((b,j) => j === etapa ? b.setAttribute("aria-current","step") : b.removeAttribute("aria-current"));
  $("anterior").disabled = etapa === 0;
  $("proximo").disabled = etapa === 3;
  $("live").textContent = passos[etapa].querySelector("h2").textContent;
}

async function api(url, corpo) {
  const resp = await fetch("/api/" + url, corpo === undefined ? {} : {
    method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(corpo)
  });
  const obj = await resp.json();
  if (!resp.ok) throw new Error(obj.erro ?? "Falha ao carregar os dados.");
  return obj;
}

function feedback(id, texto, erro = false) {
  $(id).textContent = texto;
  $(id).classList.toggle("error", erro);
}

async function alterar(id, botao, tarefa, sucesso) {
  if (ocupado) return;
  ocupado = true;
  botao.disabled = true;
  try {
    const novos = await tarefa();
    mostrar(novos);
    feedback(id, sucesso);
  } catch (erro) {
    feedback(id, erro.message, true);
  } finally {
    ocupado = botao.disabled = false;
  }
}

function mostrar(novos) {
  const mudouBase = !dados || dados.fonte !== novos.fonte;
  dados = novos;
  const {n,eventos,censuras,situacoes,curvas,fonte} = dados;
  $("total").textContent = num(n);
  $("eventos").textContent = num(eventos);
  $("censuras").textContent = num(censuras);
  $("fonte").textContent = fonte;
  $("situacoes").textContent = censuras ?
    `${situacoes.em_acompanhamento ?? 0} ainda afastados · ${situacoes.saiu_da_base ?? 0} saíram da base · ${situacoes.desconhecido ?? 0} com situação desconhecida` :
    "Todos os retornos foram observados.";
  const tipos = curvas.map(g => g.tipo);
  const anteriores = new Set([...selecionadas].filter(t => tipos.includes(t)));
  selecionadas = !mudouBase && anteriores.size ? anteriores : new Set(
    ["Muscular","Ligamento cruzado"].every(t => tipos.includes(t)) ? ["Muscular","Ligamento cruzado"] : tipos.slice(0,2)
  );
  const anterior = $("tipo").value;
  $("tipo").replaceChildren(...tipos.map(t => new Option(t)));
  $("tipos").replaceChildren(...tipos.map(t => new Option(t)));
  $("tipo").value = tipos.includes(anterior) ? anterior : tipos.includes("Fratura") ? "Fratura" : tipos[0];
  $("fratura").hidden = !tipos.includes("Fratura");
  $("comparar").hidden = !["Muscular","Ligamento cruzado"].every(t => tipos.includes(t));
  legenda();
  ajustarDia(Number($("dia-number").value));
  alertas();
}

function legenda() {
  $("legenda").replaceChildren(...dados.curvas.map((g,i) => {
    const rotulo = document.createElement("label");
    const caixa = document.createElement("input");
    caixa.type = "checkbox";
    caixa.checked = selecionadas.has(g.tipo);
    caixa.addEventListener("change", () => {
      if (caixa.checked) selecionadas.add(g.tipo);
      else selecionadas.delete(g.tipo);
      grafico();
    });
    const marca = document.createElement("i");
    marca.style.background = cor(g.tipo,i);
    rotulo.append(caixa, marca, `${g.tipo} · n=${g.n} · ${g.mediana === null ? "mediana não atingida" : num(g.mediana) + " d"}`);
    return rotulo;
  }));
  grafico();
}

function grafico() {
  const grupos = dados.curvas.map((g,i) => ({...g, cor: cor(g.tipo,i)})).filter(g => selecionadas.has(g.tipo));
  desenharCurvas($("curva"),grupos,{ic:$("intervalo").checked,censuras:$("marcas").checked});
}

function ajustarDia(dia) {
  const g = dados?.curvas.find(x => x.tipo === $("tipo").value);
  if (!g) return;
  const maximo = g.pontos.at(-1).dia;
  const max = Math.ceil(maximo);
  $("dia").max = $("dia-number").max = max;
  dia = Math.max(0, Math.min(max, Math.round(dia)));
  $("dia").value = $("dia-number").value = dia;
  $("mediana").textContent = g.mediana === null ? "A curva não atingiu 50% durante a observação." :
    `Mediana estimada de retorno: ${num(g.mediana)} dias · ${g.n} atletas no grupo`;
  if (dia > maximo) {
    $("chance").textContent = "–";
    $("leitura").textContent = "Dia fora do período observado para este grupo.";
    $("ic").textContent = "";
    return;
  }
  const ponto = g.pontos.findLast(p => p.dia <= dia);
  const risco = g.pontos.find(p => p.dia >= dia)?.risco ?? 0;
  $("chance").textContent = pct(1 - ponto.s);
  $("leitura").textContent = `Estimativa de retorno até o dia ${dia} no grupo ${g.tipo.toLocaleLowerCase("pt-BR")}.`;
  $("ic").textContent = `IC 95%: ${pct(1-ponto.hi)} a ${pct(1-ponto.lo)} · ${risco} em risco no início do dia`;
}

function alertas() {
  $("lista").replaceChildren();
  const linhas = [...dados.alertas].sort((a,b) => Number(b.id === adicionado) - Number(a.id === adicionado));
  for (const a of linhas) {
    const tr = $("lista").insertRow();
    tr.classList.toggle("novo", a.id === adicionado);
    [a.id,a.tipo,num(a.dias)+" d",num(a.mediana)+" d","+"+num(a.excesso)+" d",
      a.s < .1 ? "Revisão prioritária" : "Revisar acompanhamento"].forEach(v => tr.insertCell().textContent = v);
  }
  if (!linhas.length) {
    const cell = $("lista").insertRow().insertCell();
    cell.colSpan = 6;
    cell.textContent = "Nenhum afastamento confirmado acima da mediana.";
  }
}

botoes.forEach((b,i) => b.onclick = () => navegar(i));
$("anterior").onclick = () => navegar(etapa-1);
$("proximo").onclick = () => navegar(etapa+1);
$("comparar").onclick = () => {selecionadas = new Set(["Muscular","Ligamento cruzado"]); legenda();};
$("marcas").onchange = $("intervalo").onchange = () => dados && grafico();
$("tipo").onchange = () => ajustarDia(Number($("dia-number").value));
$("dia").oninput = () => ajustarDia(Number($("dia").value));
$("dia-number").onchange = () => ajustarDia(Number($("dia-number").value));
$("fratura").onclick = () => {$("tipo").value = "Fratura"; ajustarDia(120);};
$("upload").onclick = () => {
  const f = $("arquivo").files[0];
  if (!f) return feedback("msg-base","Selecione um arquivo CSV ou JSON.",true);
  if (f.size > 4_000_000) return feedback("msg-base","Selecione um arquivo de até 4 MB.",true);
  alterar("msg-base",$("upload"),async () => {
    const res = await api("upload",{nome:f.name,texto:await f.text()});
    adicionado = "";
    return res;
  },"Arquivo carregado. Curvas e alertas atualizados.");
};
$("reset").onclick = () => alterar("msg-base",$("reset"),async () => {
  const res = await api("usar-exemplo",{});
  adicionado = "";
  $("arquivo").value = "";
  feedback("msg-cadastro","");
  return res;
},"Base simulada restaurada.");
$("preencher").onclick = () => {
  $("id").value = "A301";
  $("lesao").value = "Muscular";
  $("tempo").value = 45;
  $("estado").value = "em_acompanhamento";
};
$("cadastro").onsubmit = e => {
  e.preventDefault();
  const id = $("id").value.trim();
  const estado = $("estado").value;
  alterar("msg-cadastro",$("adicionar"),async () => {
    const res = await api("atleta",{ID_Atleta:id,Tipo_Lesao:$("lesao").value,Tempo_Dias_T:$("tempo").value,
      Evento_Retorno_E:estado === "retorno" ? 1 : 0,Situacao_Censura:estado === "retorno" ? "" : estado});
    adicionado = id;
    $("cadastro").reset();
    return res;
  },`Atleta ${id} adicionado. Curvas e alertas atualizados.`);
};
navegar(Math.max(0,nomes.indexOf(location.hash.slice(1))));
api("painel").then(mostrar).catch(e => {
  navegar(0);
  feedback("msg-base", "Falha de conexão. Inicie o painel com Python e recarregue a página. " + e.message, true);
});

