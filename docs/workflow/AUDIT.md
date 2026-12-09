# AUDIT — Fase 01 (auditoria do produto atual)
Base: commit 1fdbe47 (réplica da Taverna Infinita Online, sem backend). Método: Playwright/Chromium servindo o repo localmente, campanha DEMO fictícia, modo Mestre, 18 rotas, 3 viewports (iPhone 13, tablet 820x1180, desktop 1440x900). Emulação ≠ dispositivo físico.

## Medido
- Carga local ~130–250 ms; 0 erros/avisos de console nas 18 rotas × 3 viewports.
- Rotas Mestre: salao, mesa, combate, aventureiros, habitantes, adversarios, bestiario, atlas, cronicas, diario, contratos, faccoes, forja, grimorio, biblioteca, ferramentas, config, online.
- Overflow horizontal da página no mobile: grimorio, biblioteca (tabela larga sem cartão). Tablet/desktop: nenhum.
- Alvos de toque < 44 px: ~840–860 elementos somados nas 18 rotas (mesa 136, aventureiros 89).
- Sem nome acessível: 2 (rota ferramentas). Rota sem h1: mesa. Imagens sem alt: 0.
- CSS: 9 @media, 1 prefers-reduced-motion. 84 ocorrências de aria-*.
## Não verificado
Modo Jogador, fluxos online/sync (backend removido), lighthouse/LCP/INP, leitores de tela, dispositivo físico, teclado completo, contraste WCAG medido.
## Problemas (severidade)
1. Média — Grimório/Biblioteca vazam horizontalmente no celular (tabelas); outras tabelas já viram cartões.
2. Média — Alvos de toque pequenos em massa (botões de cartão, ±, tags) no mobile.
3. Média — Cabeçalho mobile ocupa ~460 px de 844 antes do conteúdo (busca, comandos, modo em 4 linhas).
4. Baixa — 2 controles sem nome acessível (ferramentas); mesa sem h1.
5. Baixa — Toasts sobrepõem conteúdo no mobile; sem animação/feedback de dano, cura e rolagem além do básico.
6. Observação — Identidade visual (madeira/dourado) coerente, porém densa e repetitiva em cartões; boa base para evoluir.
