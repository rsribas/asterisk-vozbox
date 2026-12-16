# Administracao PABX 


## Linhas de Comando
- /etc/init.d/asterisk restart

## Facilidades — Folha de Ponto (*91 / *92)

Operadoras discam no ramal:
- `*91` — entrada (login) → `POST /api/facilidade` com `code=1`
- `*92` — saída (logout) → `POST /api/facilidade` com `code=2`

Arquivos de exemplo no repositório:
- `integrations/asterisk/extensions-facilidade.conf.snippet`
- `integrations/asterisk/facilidade.agi`

Deploy no Asterisk:
1. Copiar `facilidade.agi` para `/var/lib/asterisk/agi-bin/` e `chmod +x`
2. Incluir o snippet no dialplan e `asterisk -rx "dialplan reload"`
3. Ajustar `VOZBOX_API_BASE` (padrão `http://127.0.0.1:3000/api`) se a API estiver em outro host

A listagem e o PDF ficam na tela **Gestão → Folha de Ponto**.