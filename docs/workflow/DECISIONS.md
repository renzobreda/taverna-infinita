# DECISIONS
Estado em 09/12/2026. Só decisões e pendências; evidências nos relatórios FASE_02.html e FASE_03.html.

## Infra
- Origem: projeto Vercel `taverna-infinita-online` (nunca o `taverna-infinita` normal). Base do código: commit 8cc05e5 (main), verificado como baseline idêntico à produção (41 arquivos).
- v2: projeto `taverna-infinita-online-v2`, ligado a renzobreda/taverna-infinita; produção = main; desenvolvimento = claude/dev-v2.
- main contém o baseline + config.js sem backend (isolamento temporário, não perda de funcionalidade; sync.js/view.js idênticos à Online).
- A tag v0-prod-baseline e a branch dev só existem localmente; NÃO são backup remoto (push recusado).
- Supabase de teste: adiado até a integração funcional (decisão do responsável). Sem credenciais de produção na v2.

## Fase 02 (aprovada com ressalvas)
- Stack nativa: CSS, Web Animations, View Transitions com detecção, dialog, Pointer Events, Canvas, WebAudio opcional. Sem React; novas dependências exigem justificativa e aprovação.
- Mapa tático hex: MVP no roadmap (tokens, deslocamento, zoom/pan, alcance, áreas), não implementar agora; validar regras GURPS antes.

## Fase 03 (direção visual aprovada pelo responsável: prancha 3)
- Síntese A (atmosfera) + C (clareza) com B (papel e tinta) só em grimório/diário/crônicas. Direção aprovada; resultado final ainda depende de protótipos (Fase 04).
- Em aberto: Mestre e Jogador diferirem também por cor de acento (padrão proposto: mesmo âmbar, diferença por tarefa e navegação).
- Fase 04 ainda NÃO iniciada; aguarda autorização explícita.

## Pendências (não concluídas)
Regras GURPS (críticos, alcance, condições) a validar; Lighthouse/Core Web Vitals; contraste medido em telas reais; leitor de tela; dispositivo físico; sincronização e backend isolado; correção dos itens 1–6 da AUDIT.md nas fases 05–09; fonte hospedada x local; Skills do Hub não acessíveis nesta sessão.

## Fase 04 (protótipo entregue, aguardando aprovação)
- Protótipo isolado em prototypes/fase04 (HTML/CSS/JS vanilla, sem dependências, sem backend, dados fictícios, estado em localStorage). Não toca o produto nem a produção.
- Telas: entrada, campanhas (criar/excluir), mesa do mestre (grupo, cena, propostas), combate (turnos, dano/cura, condições, PV de adversário oculto ao jogador), ficha, grimório (lançar debita PF), inventário (mover por menu, carga), rolagem 3d6.
- Pendente/não verificado: regras GURPS (críticos, encumbrance, condições) marcadas "a validar"; arrastar-e-soltar não implementado (alternativa por menu primeiro); teste em dispositivo físico, leitor de tela, Lighthouse; Diário/Biblioteca/Atlas/Mundo fora do protótipo; verificação no visualizador real do artifact.
