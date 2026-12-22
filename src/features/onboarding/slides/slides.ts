import {
  BookHeart, BookOpen, Bookmark, Camera, ClockFading, Download, Hand, Heart, Image as ImageIcon, Library, Lock, Mic, Palette, PenLine, Plus,
  Route, Search, Share2, Sparkles, Sticker, Type, Users, Film, Star, ListTree, Layers, type LucideIcon,
} from 'lucide-react-native';
import type { ThemeId } from '@/types/domain';

export interface TutorialPoint {
  icon: LucideIcon;
  title: string;
  text: string;
}

export interface TutorialStep {
  key: string;
  /** Ícone grande no centro da ilustração. */
  icon: LucideIcon;
  /** Ícones menores que "flutuam" em volta (até 4). */
  badges: LucideIcon[];
  /** Quando presente, mostra capas de livro (modelos) em vez do ícone central. */
  covers?: { id: ThemeId; title: string }[];
  title: string;
  lead: string;
  points: TutorialPoint[];
}

/** Roteiro completo do tutorial de boas-vindas, na ordem em que aparece. */
export const tutorialSteps: TutorialStep[] = [
  {
    key: 'welcome',
    icon: BookHeart,
    badges: [Heart, Camera, Mic, Sparkles],
    covers: [{ id: 'romantic', title: 'Nosso livro' }],
    title: 'Bem-vindo ao Memora',
    lead: 'Aqui você transforma momentos especiais em livros de memórias, do seu jeito, com fotos, textos, sons e desenhos.',
    points: [
      { icon: BookOpen, title: 'Livros de verdade', text: 'Cada livro tem capa, páginas que viram e até lombada.' },
      { icon: Palette, title: 'Tudo personalizável', text: 'Cores, papéis, letras, adesivos e muito mais.' },
      { icon: Users, title: 'Feito a dois (ou a vários)', text: 'Convide pessoas para montar o livro junto com você.' },
    ],
  },
  {
    key: 'library',
    icon: Library,
    badges: [Heart, Search, Star, Users],
    title: 'Sua estante',
    lead: 'É a tela inicial. Todos os seus livros ficam numa estante, prontos para abrir.',
    points: [
      { icon: Hand, title: 'Toque para abrir', text: 'Toque numa capa para ler. Os três pontinhos abaixo do livro abrem mais opções.' },
      { icon: Heart, title: 'Favoritos no topo', text: 'Favorite um livro para ele aparecer sempre primeiro.' },
      { icon: Search, title: 'Busca e filtros', text: 'Procure pelo título ou filtre por favoritos, compartilhados e arquivados.' },
    ],
  },
  {
    key: 'create',
    icon: Plus,
    badges: [Palette, Type, ImageIcon, Sparkles],
    covers: [
      { id: 'vintage', title: 'Vintage' },
      { id: 'romantic', title: 'Romântico' },
      { id: 'nature', title: 'Natureza' },
    ],
    title: 'Crie seu primeiro livro',
    lead: 'Toque em “Novo livro” e veja o resultado ao vivo enquanto escolhe cada detalhe.',
    points: [
      { icon: Sparkles, title: 'Modelos prontos', text: 'Vintage, Romântico, Natureza, Viagens e outros, já com cores e letras combinando.' },
      { icon: Palette, title: 'Capa do seu jeito', text: 'Material, cores, moldura, posição do título e até uma foto na capa.' },
      { icon: BookOpen, title: 'Páginas', text: 'Escolha o papel (liso, pautado, quadriculado…) e a numeração.' },
    ],
  },
  {
    key: 'read',
    icon: BookOpen,
    badges: [Bookmark, Hand, Star, ListTree],
    title: 'Ler e virar as páginas',
    lead: 'Ao abrir um livro, você o folheia como um de papel.',
    points: [
      { icon: Hand, title: 'Deslize ou toque nas bordas', text: 'Passe o dedo para o lado ou toque nas bordas do livro para virar a página.' },
      { icon: Plus, title: 'Nova página', text: 'Use o botão “Nova página” na barra de baixo para continuar o livro.' },
      { icon: PenLine, title: 'Editar', text: 'Toque numa página para selecioná-la e depois em “Editar” para mexer nela.' },
    ],
  },
  {
    key: 'editor',
    icon: PenLine,
    badges: [Type, Camera, Mic, Sticker],
    title: 'Montando uma página',
    lead: 'O editor é uma mesa de trabalho: coloque o que quiser na página e arraste para o lugar certo.',
    points: [
      { icon: Type, title: 'Texto', text: 'Vários estilos de letra. Toque duas vezes no texto para escrever.' },
      { icon: ImageIcon, title: 'Fotos e vídeos', text: 'Da galeria, da câmera ou de um banco de fotos gratuitas.' },
      { icon: Mic, title: 'Áudio', text: 'Grave sua voz ou envie um áudio. Vira um botão de play na página.' },
      { icon: Sticker, title: 'Adesivos e colagem', text: 'Adesivos, fitas washi, papéis rasgados e carimbos.' },
      { icon: PenLine, title: 'Desenho livre', text: 'Rabisque direto na página com pincéis e cores.' },
    ],
  },
  {
    key: 'gestures',
    icon: Hand,
    badges: [Layers, Camera, Type, Film],
    title: 'Gestos e salvamento',
    lead: 'Mexer nos itens é natural, e você nunca precisa se preocupar em salvar.',
    points: [
      { icon: Hand, title: 'Toque, arraste e use dois dedos', text: 'Toque para selecionar, arraste para mover e, com dois dedos, aumente ou gire.' },
      { icon: Layers, title: 'Copiar, duplicar e camadas', text: 'Na barra de ações do item: copiar, duplicar, trazer para frente ou para trás e travar.' },
      { icon: Sparkles, title: 'Salvamento automático', text: 'Tudo é salvo sozinho. Errou? Use desfazer e refazer lá em cima.' },
    ],
  },
  {
    key: 'organize',
    icon: Route,
    badges: [ListTree, Bookmark, Star, Search],
    title: 'Organize seu livro',
    lead: 'Quando o livro cresce, o menu “Mais” (os três pontinhos no leitor) ajuda a se achar.',
    points: [
      { icon: ListTree, title: 'Capítulos e índice', text: 'Dê um título de capítulo a uma página e ele entra no índice do livro.' },
      { icon: Route, title: 'Linha do tempo', text: 'Veja as páginas por data da lembrança e busque por palavra, mês ou dia.' },
      { icon: Bookmark, title: 'Marcadores e estrelas', text: 'Marque páginas para voltar depois e destaque os momentos importantes.' },
    ],
  },
  {
    key: 'capsule',
    icon: ClockFading,
    badges: [Lock, Heart, Sparkles, Star],
    title: 'Cápsula do tempo',
    lead: 'Guarde uma página para o futuro. Ela fica lacrada e ninguém vê o conteúdo até a data que você escolher.',
    points: [
      { icon: Lock, title: 'Lacre uma página', text: 'Em “Detalhes da página”, escolha quando ela poderá ser aberta: 1 semana, 1 ano, 5 anos…' },
      { icon: ClockFading, title: 'Contagem regressiva', text: 'Enquanto estiver lacrada, a página mostra quanto falta para abrir.' },
      { icon: Sparkles, title: 'Aviso quando abrir', text: 'Com as notificações ligadas, você é avisado quando a cápsula puder ser aberta.' },
    ],
  },
  {
    key: 'share',
    icon: Share2,
    badges: [Users, Heart, Download, Lock],
    title: 'Compartilhe e exporte',
    lead: 'Memórias ficam melhores quando são divididas. Você decide quem vê e quem pode editar.',
    points: [
      { icon: Users, title: 'Convide por e-mail', text: 'Como “Pode editar” ou “Só leitura”. A pessoa precisa ter conta no Memora.' },
      { icon: Share2, title: 'Link de leitura', text: 'Gere um link para quem ainda não tem conta ler o livro.' },
      { icon: Download, title: 'Exportar', text: 'Salve páginas como imagem na galeria ou monte um PDF do livro inteiro.' },
    ],
  },
  {
    key: 'done',
    icon: Heart,
    badges: [BookHeart, Sparkles, Camera, Star],
    covers: [{ id: 'blush', title: 'Meu primeiro livro' }],
    title: 'Tudo pronto!',
    lead: 'Já dá para começar. Se quiser rever este guia, ele fica no seu perfil, em “Ver o tutorial de novo”.',
    points: [
      { icon: Plus, title: 'Comece com um livro', text: 'Escolha um modelo, dê um nome e comece a guardar o que importa.' },
      { icon: Sparkles, title: 'Sem pressa', text: 'Você pode editar, trocar a capa e reorganizar tudo quando quiser.' },
    ],
  },
];
