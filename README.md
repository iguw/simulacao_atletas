# Retorno aos Treinos

Painel de Estatística Aplicada para estimar o tempo de retorno aos treinos
após lesões no futebol. A base de exemplo contém 300 jogadores simulados.
O painel compara lesões com curvas de Kaplan–Meier, estima a chance de retorno
até o dia escolhido e sinaliza afastamentos acima da mediana do grupo.

## Como executar no Windows

É necessário ter **Python 3.10 ou superior**. O projeto usa a biblioteca
padrão do Python e funciona sem instalar pacotes.

1. No GitHub, clique em **Code → Download ZIP** e extraia todo o conteúdo.
2. Abra a pasta que contém **app.py** e **INICIAR_PAINEL.cmd**.
3. Dê dois cliques em **INICIAR_PAINEL.cmd** e aguarde o navegador abrir.
4. Mantenha o terminal aberto enquanto usa o painel. Para encerrar,
   pressione **Ctrl+C** no terminal.

### Pelo terminal do VS Code

Abra a pasta que contém **app.py** no VS Code. Em **Terminal → Novo Terminal**,
execute:

```powershell
python app.py
```

Aguarde a mensagem `Painel: http://127.0.0.1:8000`. Se precisar,
digite esse endereço no navegador ou recarregue a aba que já estava aberta.
O endereço só responde enquanto o servidor estiver rodando. Se a porta
8000 estiver ocupada, use `python app.py --porta 8001` e abra o endereço
que aparecer no terminal.
