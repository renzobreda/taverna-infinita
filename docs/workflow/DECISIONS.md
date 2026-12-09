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

## Fase 04 → 05A
- Fase 04 aprovada funcionalmente, com ressalvas de qualidade visual. Fase 05 dividida: 05A (refinamento visual, aguardando aprovação) e 05B (design system + implementação preservando TODAS as funções da Online, incluindo Diário, Biblioteca, Atlas, Mundo).
- 05A: prototypes/fase05a (retratos e ícones SVG autorais, Fraunces + Inter + IM Fell English, acento por tela, combate com faixa de turnos, ficha com medidores, grimório em livro, inventário com carga) e docs/workflow/FASE_05A.html (antes/depois). Ilustração do salão reaproveitada do produto original.
- Fora de escopo permanente: apps nativos, APK, PWA. Mapa tático hex segue no roadmap. Regras GURPS pendentes seguem "a validar".
- Não verificado: contraste medido das novas paletas, leitor de tela, dispositivo físico, Lighthouse.

## Fase 05B (implementada sobre o produto completo; aguardando homologação)
- Implementação sobre a base funcional completa da Online (não o protótipo): camada css/ti2.css (tokens + componentes), fontes Fraunces/Inter/IM Fell, retrato gerado (shell.js) como fallback sem retrato, atributo data-route para acento por tela, ajustes responsivos (barra superior em 1 linha, tabelas roláveis, alvos de 44 px em ponteiro grosso).
- Paridade: Mestre 1459 controles = original; Jogador 922 = original (27 e 22 telas/abas). Engine, sync, papéis e demais telas idênticos byte a byte. Ver design-system/paridade.html.
- "Mãos livres" não existe no original; era elemento visual do protótipo sem função. Recurso novo = Fase 08, com regras GURPS validadas.
- Ícones autorais do protótipo NÃO integrados (revisão e cobertura pendentes). Retratos gerados são provisórios; upload do usuário preservado.
- Deploy: preview no projeto taverna-infinita-online-v2 (não é produção; main inalterada). Pendente: Supabase isolado, Lighthouse, contraste medido em telas reais, leitor de tela, dispositivo físico, fonte local x Google Fonts.

## Fase 06 (responsividade e ergonomia; aguardando homologação)
- Medido em 12 telas (320–2560 + 2 horizontais) × 2 papéis × todas as rotas, em emulação (não dispositivo físico). Antes → depois: alvos < 24 px de ~24 para 0–6 (0 em 768/1920 etc.); Esc passou a fechar diálogos; 3 campos sem nome e 1 rota sem h1 corrigidos; barra superior de 98–108 px para 55–61 px em 1024/1280.
- Implementado: atalhos inferiores no celular/tablet, diálogos em folha inferior com foco preso, menu lateral recolhível (persistente), "Pular para o conteúdo", áreas seguras, 16 px em campos de toque, ajustes horizontais.
- Paridade: nenhum controle do original removido; 2 controles novos globais + atalhos inferiores no celular. Relatório: design-system/responsividade.html.
- Não implementado: painéis redimensionáveis por arraste; gestos. Pendente: dispositivo físico, teclado virtual real, leitor de tela, zoom 200%, Lighthouse, contraste medido em telas reais; ~320 alvos < 44 px (≥ 24 px) no toque.

## 05C (referência visual do responsável; em andamento)
- Feedback: 05B parecia a versão anterior (repintura). Referência enviada: arte pintada (retratos, cenários, molduras, ícones, dados) + composição de combate com faixa de turnos, herói, ações, dados e mapa hex.
- Decisão do responsável: "arte primeiro e recomposição". Kit de arte: design-system/kit-de-arte.html. Recomposição estrutural sobre o produto completo: combate com faixa de turnos (retratos, PV, turno atual, Próximo turno) e painel de herói à esquerda; demais telas na sequência.
- Não copiar da referência: "Nv." (GURPS não tem níveis), regras como "-2 em testes e defesas" (validar), mapa hex (roadmap/MVP). Arte final depende de assets gerados pelo responsável; integração mantém upload de retrato e retrato gerado como reserva.

## 05D (passada visual forte, sem arte nova)
- Feedback: "não mudou nada esteticamente" após 05C (que só recompôs o combate). 05D: cenário ilustrado do próprio produto por trás de tudo, com matiz por tela; cabeçalho de página como faixa ilustrada; painéis com moldura de latão, cantos e couro; barras de madeira com veio; botões em relevo; medidores com brilho; vinheta.
- Verificado: sem rolagem horizontal (18+13 rotas × 3 tamanhos); paridade de controles mantida (único "diverge" = campo de Ferramentas renomeado por acessibilidade).
- Observação: a URL estável da v2 serve a branch main (baseline sem identidade). A identidade 2.0 está nos previews da branch claude/dev-v2. Promoção para main só com autorização.

## 05E (promoção para main + recomposição de telas) — autorizada pelo responsável
- Promoção: main fast-forward 1fdbe47→6911bb4 (identidade 05D); deploy de produção da v2 dpl_8Et4… READY. Online original e taverna-infinita normal intactos.
- Recomposição sobre o produto completo: cartões de personagem com medidores em arco e placas de atributos (também no herói do combate e na Mesa); cabeçalho de ficha como herói; Grimório em livro (índice + página, mesmos dados e mesma ação Lançar); faixas ilustradas por tela.
- Paridade: nenhum controle do original removido (único "diverge": campo de Ferramentas renomeado). Sem rolagem horizontal em 18+13 rotas × 3 tamanhos.
- Pendente: arte pintada (kit), Arsenal e Forja/Salão/Diário/Biblioteca/Atlas apenas reestilizados, contraste medido, dispositivo físico.

## 05F (Salão e Arsenal e Forja recompostos; main atualizada com autorização)
- Salão: coluna principal (grupo com medidores em arco + contratos) e coluna lateral (sessões, tempo ficcional, alertas). Arsenal e Forja: carteiras com cofre da tesouraria e bolsas com retrato; resumo de entradas e saídas no histórico; inventários por personagem com medidor de carga, ícone por categoria e peso; lojas e forja só com o visual novo.
- Verificado: sem rolagem horizontal (18+13 rotas × 3 tamanhos); paridade de controles por rota/aba de ficha mantida (único "diverge": campo de Ferramentas renomeado); abas Inventários, Lojas e Forja abrem sem erro. Limite: a paridade automática lista controles da aba padrão de cada rota; as abas internas da Forja (Lojas, Refino) mantêm o código original e foram só abertas, não comparadas controle a controle.

## Pacote visual preliminar (ASSETS.zip) — integração parcial
- O pacote é de recortes de um painel de conceito (retratos ~110×138, fundos ~370×136, ícones ~46 px, sem transparência), não arte final. Integrados só os 8 retratos (recorte de 6 px nas bordas) em assets/art/portraits, como padrão APENAS para personagens da demonstração (nomes "(DEMO)" e Lobo Cinzento); upload do usuário continua tendo prioridade e demais personagens usam o busto gerado.
- Não integrados (resolução baixa ou sem transparência): fundos, painéis, texturas (não verificadas como seamless), ícones raster, dados, selos, tiles, objetos, molduras SVG. Referências de layout (references/) não publicadas no site.

## 05G (Diário, Biblioteca e Atlas recompostos)
- Diário: cartões de sessão com número em destaque e estado (em andamento com brilho). Atlas: mapas raiz como blocos com ícone, selos e submapas. Biblioteca: tabela com cabeçalho fixo, linhas alternadas e regra em fonte narrativa (mesmos dados e filtros).
- Verificado: sem rolagem horizontal (18+13 rotas × 3 tamanhos); controles iguais ao original (único "diverge": campo de Ferramentas renomeado). Não testado: telas internas do Diário (editor de sessão) e do mapa individual, que mantêm o código original.

## 05H (Crônicas, Contratos, Facções, Habitantes, Adversários, Bestiário)
- Só apresentação (CSS por rota, sem mudar lógica): acento por categoria (habitantes dourado, adversários brasa, bestiário verde, facções roxo, contratos pergaminho), cartões com borda de categoria e retrato maior, contratos como papéis do quadro, crônicas com texto em fonte narrativa.
- Verificado: sem rolagem horizontal; controles iguais ao original (único "diverge": campo de Ferramentas renomeado).

## Fase 07 (interatividade e movimento; aguardando homologação)
- Implementado: rolagem de 3d6 com dados que rolam e pousam e total/resultado que aparecem ao fim (resultado já sorteado antes; nada altera regra); feedback de dano/cura com número flutuante e pulso no cartão; entrada de tela com fade; faixa de turnos com transição. Todos desligados por "reduzir animações" (preferência do app) ou prefers-reduced-motion; fallback mostra o resultado direto.
- Testado (Chromium): PV −1 com flutuante e rolagem nos dois modos (com e sem movimento), sem erros; sem rolagem horizontal; paridade de controles mantida.
- Não implementado nesta passada: arrastar-e-soltar, gestos, som novo (já existe sons de dados opcionais), View Transitions, mapa tático. Pendente: teste em dispositivo físico, desempenho medido, leitor de tela anunciando dano/cura.
