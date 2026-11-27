"""Leitura da base, Kaplan–Meier e regras de acompanhamento."""
import csv
import io
import json
import math
from bisect import bisect_right
from collections import Counter, defaultdict
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data" / "atletas_simulados.csv"
COLUNAS = ("ID_Atleta", "Tipo_Lesao", "Tempo_Dias_T", "Evento_Retorno_E")
STATUS = {"em_acompanhamento", "saiu_da_base", "desconhecido"}


def ler(texto, nome):
    if nome.lower().endswith(".json"):
        brutos = json.loads(texto)
    elif nome.lower().endswith(".csv"):
        formato = csv.Sniffer().sniff(texto.splitlines()[0], delimiters=",;\t")
        brutos = list(csv.DictReader(io.StringIO(texto), dialect=formato, strict=True))
    else:
        raise ValueError("Selecione um arquivo CSV ou JSON.")
    if not isinstance(brutos, list) or not brutos:
        raise ValueError("A base deve conter uma lista de registros.")
    linhas = [validar(bruto, i) for i, bruto in enumerate(brutos, 1)]
    if len({r["id"] for r in linhas}) != len(linhas):
        raise ValueError("A base contém IDs de atleta duplicados.")
    return linhas


def validar(bruto, indice=None):
    prefixo = f"Registro {indice}. " if indice else ""
    if not isinstance(bruto, dict) or any(c not in bruto for c in COLUNAS):
        raise ValueError(prefixo + "Colunas obrigatórias: " + ", ".join(COLUNAS))
    atleta, tipo, tempo, evento = (bruto[c] for c in COLUNAS)
    if atleta is None or not str(atleta).strip() or not isinstance(tipo, str) or not tipo.strip():
        raise ValueError(prefixo + "Preencha o ID e o tipo de lesão.")
    try:
        dias = float(tempo)
        voltou = float(evento)
        if not math.isfinite(dias) or dias <= 0 or voltou not in (0, 1):
            raise ValueError
    except (ValueError, TypeError, OverflowError):
        raise ValueError(prefixo + "Informe dias positivos e evento 0 ou 1.") from None
    status = bruto.get("Situacao_Censura") or "desconhecido"
    if not isinstance(status, str) or status not in STATUS:
        raise ValueError(prefixo + "Valor inválido em Situacao_Censura.")
    return {"id": str(atleta).strip(), "tipo": tipo.strip(), "dias": dias,
            "evento": int(voltou), "situacao": "retorno" if voltou else status}


def intervalo(s, greenwood):
    if s in (0, 1):
        return [s, s]
    g = math.log(-math.log(s))
    margem = 1.95996398454 * math.sqrt(greenwood) / abs(math.log(s))
    return [math.exp(-math.exp(g + margem)), math.exp(-math.exp(g - margem))]


def curva(linhas, tipo):
    eventos = Counter(r["dias"] for r in linhas if r["evento"])
    tempos = Counter(r["dias"] for r in linhas)
    risco = len(linhas)
    s = 1.0
    greenwood = 0.0
    pontos = [{"dia": 0, "s": s, "lo": s, "hi": s, "risco": risco, "retornos": 0, "censuras": 0}]
    mediana = None
    for dia in sorted(tempos):
        d = eventos[dia]
        s *= (risco - d) / risco
        if 0 < d < risco:
            greenwood += d / (risco * (risco - d))
        lo, hi = intervalo(s, greenwood)
        pontos.append({"dia": dia, "s": s, "lo": lo, "hi": hi, "risco": risco,
                       "retornos": d, "censuras": tempos[dia] - d})
        if mediana is None and s <= 0.5 + 1e-14:
            mediana = dia
        risco -= tempos[dia]
    return {"tipo": tipo, "n": len(linhas), "mediana": mediana, "pontos": pontos}


def ponto_em(grupo, dia):
    pontos = grupo["pontos"]
    return pontos[bisect_right([p["dia"] for p in pontos], dia) - 1]


def painel(linhas, fonte):
    tipos = defaultdict(list)
    for linha in linhas:
        tipos[linha["tipo"]].append(linha)
    grupos = {tipo: curva(membros, tipo) for tipo, membros in sorted(tipos.items())}
    alertas = []
    for linha in linhas:
        if linha["situacao"] != "em_acompanhamento":
            continue
        grupo = grupos[linha["tipo"]]
        mediana = grupo["mediana"]
        if mediana is None or linha["dias"] <= mediana:
            continue
        s = ponto_em(grupo, linha["dias"])["s"]
        alertas.append({**linha, "mediana": mediana, "excesso": linha["dias"] - mediana, "s": s})
    eventos = sum(r["evento"] for r in linhas)
    return {"fonte": fonte, "n": len(linhas), "eventos": eventos, "censuras": len(linhas) - eventos,
            "situacoes": dict(Counter(r["situacao"] for r in linhas if not r["evento"])),
            "curvas": list(grupos.values()), "alertas": sorted(alertas, key=lambda r: -r["excesso"])}

