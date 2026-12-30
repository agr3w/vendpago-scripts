# Suíte de Automação VendPago (Userscripts Tampermonkey)

Portal oficial de instalação, validação de versões e atualização automática dos userscripts da equipe VendPago.

👉 **Acesse o Portal Interativo:** [https://agr3w.github.io/vendpago-scripts/](https://agr3w.github.io/vendpago-scripts/)

---

## Scripts incluídos

| # | Script | Versão | Atalho | Instalação direta |
|---|---|---|---|---|
| 1 | **Guardião de Sessão** *(Instale primeiro)* | `v1.1` | `Alt+S` | [Instalar](https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-guardiao-sessao.user.js) |
| 2 | **Central de Automação em Lote (PayBlu)** | `v10.4` | `Alt+M` | [Instalar](https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-lote.user.js) |
| 3 | **Central VendTEF** | `v1.5` | `Alt+V` | [Instalar](https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-vendtef.user.js) |
| 4 | **Central MicroMarket** | `v1.3` | Botão `🛒` | [Instalar](https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-central-micromarket.user.js) |
| 5 | **Cadastro de PayBlu em Lote** | `v2.3` | `Alt+P` | [Instalar](https://raw.githubusercontent.com/agr3w/vendpago-scripts/main/scripts/vendpago-cadastro-payblu.user.js) |

---

## Como publicar uma atualização para toda a equipe

1. Edite o arquivo correspondente em `scripts/`.
2. Incremente o `@version` no cabeçalho do script (e a constante de versão interna + o registro `__VP_INSTALLED__`).
3. Atualize a versão correspondente em `manifest.json` (e o campo `updatedAt`).
4. Faça `git add .`, `git commit -m "Atualiza ..."`, `git push`.

O Tampermonkey de toda a equipe atualiza automaticamente e o **Guardião de Sessão** avisa no ERP caso haja novidade ou script novo no Portal.
