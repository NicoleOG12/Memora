import { create } from 'zustand';
import { updateMyProfile } from '@/features/auth/authService';

export type TourScreen = 'library' | 'form' | 'reader' | 'editor';

export interface TourStep {
  id: string;
  screen: TourScreen;
  /** Id do `TourTarget` a destacar. Sem alvo, o cartão aparece centralizado. */
  target?: string;
  title: string;
  body: string;
  /** Ação real do usuário que avança o passo. Sem evento, o cartão mostra o botão "Continuar". */
  event?: string;
  /** Deixa o toque passar pelo destaque mesmo sem um evento esperado (passos de "experimente"). */
  touch?: boolean;
  /** Fixa o cartão no rodapé (útil quando o destaque ocupa quase a tela toda). */
  pin?: 'bottom';
  /** Rótulo do botão quando o passo avança com "Continuar". */
  cta?: string;
}

export const tourSteps: TourStep[] = [
  {
    id: 'intro', screen: 'library',
    title: 'Vamos criar seu primeiro livro',
    body: 'Em poucos toques você cria um livro de verdade, escreve numa página e vê como tudo funciona. Ele fica guardado na sua estante.',
    cta: 'Vamos lá',
  },
  {
    id: 'library-fab', screen: 'library', target: 'library.fab', event: 'open-form',
    title: 'Comece por aqui',
    body: 'Este botão cria um livro novo. Toque nele.',
  },
  {
    id: 'form-title', screen: 'form', target: 'form.title', touch: true,
    title: 'Dê um nome ao livro',
    body: 'Já sugerimos um nome. Pode trocar por outro, como “Viagem a Lisboa” ou “Nossa família”.',
  },
  {
    id: 'form-tab-model', screen: 'form', target: 'form.tabs', event: 'tab-model',
    title: 'Escolha o visual',
    body: 'As abas deixam você mexer em capa, papel e letras. Toque em “Modelo”.',
  },
  {
    id: 'form-model', screen: 'form', target: 'form.presets', event: 'pick-model',
    title: 'Cada modelo já vem pronto',
    body: 'Cores e fontes combinando. Toque num modelo e veja a capa mudar lá em cima.',
  },
  {
    id: 'form-create', screen: 'form', target: 'form.create', event: 'created',
    title: 'Hora de criar',
    body: 'Tudo certo? Toque em “Criar livro”. Dá para mudar tudo isso depois.',
  },
  {
    id: 'reader-intro', screen: 'reader',
    title: 'Pronto, seu livro existe',
    body: 'É assim que ele aparece quando você o abre. Agora vamos folheá-lo e escrever na primeira página.',
    cta: 'Continuar',
  },
  {
    id: 'reader-open', screen: 'reader', target: 'reader.next', event: 'turned',
    title: 'Abra o livro',
    body: 'Toque na seta para virar a página. No dia a dia, também dá para deslizar o dedo ou tocar nas bordas.',
  },
  {
    id: 'reader-edit', screen: 'reader', target: 'reader.edit', event: 'edit',
    title: 'Escreva na página',
    body: 'Toque em “Editar” para abrir a página no editor.',
  },
  {
    id: 'editor-text', screen: 'editor', target: 'editor.text', event: 'tool-text',
    title: 'Adicione um texto',
    body: 'A barra de baixo tem tudo para decorar a página: textos, fotos, áudios e desenhos. Toque em “Texto”.',
  },
  {
    id: 'editor-text-pick', screen: 'editor', target: 'editor.panel', event: 'added',
    title: 'Escolha um estilo',
    body: 'Toque num estilo para colocá-lo na página. Depois, toque duas vezes no texto para escrever.',
  },
  {
    id: 'editor-sticker', screen: 'editor', target: 'editor.sticker', event: 'tool-sticker',
    title: 'Agora, um toque de carinho',
    body: 'Adesivos, fitas e papéis deixam a página com a sua cara. Toque em “Adesivos”.',
  },
  {
    id: 'editor-sticker-pick', screen: 'editor', target: 'editor.panel', event: 'added',
    title: 'Escolha um adesivo',
    body: 'Toque em qualquer um para colocá-lo na página.',
  },
  {
    id: 'editor-canvas', screen: 'editor', target: 'editor.canvas', pin: 'bottom', touch: true,
    title: 'Mexa à vontade',
    body: 'Arraste os itens para mover. Com dois dedos, você aumenta e gira. Experimente aqui.',
  },
  {
    id: 'editor-save', screen: 'editor', target: 'editor.header',
    title: 'Tudo é salvo sozinho',
    body: 'Você não precisa salvar nada. Errou? Os botões de desfazer e refazer ficam aqui em cima.',
  },
  {
    id: 'editor-back', screen: 'editor', target: 'editor.back', event: 'closed-editor',
    title: 'Voltar para o livro',
    body: 'Terminou a página? Toque na seta para ver como ficou no livro.',
  },
  {
    id: 'reader-more', screen: 'reader', target: 'reader.more',
    title: 'Mais coisas para fazer',
    body: 'Aqui ficam o índice, as miniaturas, a organização das páginas, o compartilhamento com outras pessoas e a exportação em PDF.',
  },
  {
    id: 'done', screen: 'reader',
    title: 'Seu livro está pronto',
    body: 'Criamos o primeiro livro com você e ele já está na sua estante. Para rever este passo a passo, abra seu perfil e toque em “Ver o tutorial de novo”.',
    cta: 'Ir para minha estante',
  },
];

interface TourState {
  active: boolean;
  index: number;
  replay: boolean;
  start: (replay?: boolean) => void;
  next: () => void;
  goTo: (id: string) => void;
  /** Avisa que o usuário fez uma ação; avança se for a que o passo atual espera. */
  event: (name: string) => void;
  /** Avisa que uma tela voltou ao foco (o usuário pode ter saído do caminho do tour). */
  focused: (screen: TourScreen) => void;
  finish: () => void;
}

export const useTour = create<TourState>((set, get) => ({
  active: false,
  index: 0,
  replay: false,
  start: (replay = false) => set({ active: true, index: 0, replay }),
  next: () => {
    const { index } = get();
    if (index >= tourSteps.length - 1) get().finish();
    else set({ index: index + 1 });
  },
  goTo: (id) => {
    const i = tourSteps.findIndex((s) => s.id === id);
    if (i >= 0) set({ index: i });
  },
  event: (name) => {
    const { active, index } = get();
    if (active && tourSteps[index].event === name) get().next();
  },
  focused: (screen) => {
    const { active, index } = get();
    if (!active) return;
    const step = tourSteps[index];
    // Fechou o formulário ou o editor sem seguir o passo: volta ao último ponto seguro.
    if (screen === 'library' && step.screen === 'form') get().goTo('library-fab');
    if (screen === 'reader' && step.screen === 'editor') get().goTo('reader-more');
    // Saiu do livro (já criado) antes do fim: encerra o tour em vez de deixá-lo preso numa tela que não está aberta.
    if (screen === 'library' && (step.screen === 'reader' || step.screen === 'editor')) get().finish();
  },
  finish: () => {
    const { replay } = get();
    set({ active: false, index: 0 });
    if (!replay) updateMyProfile({ onboarded: true }).catch(() => undefined);
  },
}));

export const tourEvent = (name: string) => useTour.getState().event(name);
