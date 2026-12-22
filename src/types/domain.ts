/**
 * Modelo de domínio do Memora.
 *
 * Decisão central do editor: toda página tem um SISTEMA DE COORDENADAS LÓGICO fixo
 * (PAGE_WIDTH x PAGE_HEIGHT). Cada elemento guarda x/y/width/height/rotation nessas
 * unidades. A tela, o leitor, as miniaturas e a exportação apenas aplicam uma escala
 * uniforme — assim a composição é idêntica em qualquer dispositivo ou tamanho.
 */

export const PAGE_WIDTH = 360;
export const PAGE_HEIGHT = 520;
export const PAGE_ASPECT = PAGE_WIDTH / PAGE_HEIGHT;

export type Role = 'owner' | 'editor' | 'viewer';
export type Visibility = 'private' | 'shared' | 'link';

export type CoverMaterial = 'leather' | 'cloth' | 'paper';
export type CoverFrame = 'none' | 'simple' | 'double' | 'corners';
export type TitlePosition = 'top' | 'center' | 'bottom';
export type PageNumbering = 'none' | 'arabic' | 'roman' | 'ornate';
export type PaperKind = 'cream' | 'white' | 'kraft' | 'grid' | 'lines' | 'dots';
export type ThemeId =
  | 'vintage'
  | 'romantic'
  | 'minimal'
  | 'nature'
  | 'travel'
  | 'retro'
  | 'scrapbook'
  | 'midnight'
  | 'blush';

export interface BookTheme {
  id: ThemeId;
  coverColor: string;
  coverTextColor: string;
  accentColor: string;
  material: CoverMaterial;
  /** Moldura gravada na capa. Ausente em livros antigos (padrão derivado da capa). */
  frame?: CoverFrame;
  /** Posição vertical do título na capa. Ausente em livros antigos (padrão: topo). */
  titlePosition?: TitlePosition;
  paper: PaperKind;
  paperColor: string;
  headingFont: string;
  bodyFont: string;
  numbering: PageNumbering;
}

export interface CloudImage {
  url: string;
  publicId: string;
  width?: number;
  height?: number;
}

export interface Book {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  theme: BookTheme;
  coverImage?: CloudImage | null;
  pageCount: number;
  visibility: Visibility;
  /** uid -> papel. Usado nas regras do Firestore. */
  members: Record<string, Role>;
  memberIds: string[];
  isShared: boolean;
  favoriteBy: string[];
  archived: boolean;
  shareToken?: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface PageMeta {
  id: string;
  /** Chave de ordenação (não precisa ser contígua; inserções usam a média dos vizinhos). */
  index: number;
  /** Data do registro (ISO yyyy-mm-dd) para a linha do tempo. */
  date?: string | null;
  title?: string;
  bookmarked?: boolean;
  important?: boolean;
  /** Se definido, esta página inicia um capítulo (o índice é derivado daqui). */
  chapterTitle?: string | null;
  /** Cápsula do tempo: conteúdo só visível a partir desta data (ms). */
  unlockAt?: number | null;
  /** true quando o conteúdo está guardado em `sealed/{pageId}` (protegido por data nas regras). */
  sealed?: boolean;
  createdBy?: string;
  background: PageBackground;
  version: number;
  updatedAt: number;
  updatedBy: string;
  /** Texto agregado dos elementos, para busca simples. */
  searchText?: string;
  contentTypes?: ElementType[];
  thumbnail?: string | null;
}

export interface PageBackground {
  kind: 'theme' | 'color' | 'image' | 'texture';
  color?: string;
  paper?: PaperKind;
  image?: CloudImage | null;
  /** Opacidade do overlay de textura/imagem 0..1 */
  opacity?: number;
}

export type ElementType =
  | 'text'
  | 'image'
  | 'sticker'
  | 'tape'
  | 'shape'
  | 'drawing'
  | 'audio'
  | 'video';

export interface BaseElement {
  id: string;
  type: ElementType;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Graus. */
  rotation: number;
  /** Ordem de empilhamento: maior = na frente. */
  z: number;
  locked?: boolean;
  opacity?: number;
  authorId?: string;
  createdAt?: number;
  updatedAt?: number;
}

export type TextAlign = 'left' | 'center' | 'right';

export interface TextElement extends BaseElement {
  type: 'text';
  text: string;
  fontKey: string;
  fontSize: number;
  color: string;
  align: TextAlign;
  lineHeight?: number;
  background?: string | null;
  /** Quando true, a altura acompanha o conteúdo. */
  autoHeight?: boolean;
}

export type FrameKind = 'none' | 'polaroid' | 'white' | 'tape' | 'round' | 'film';

export interface ImageElement extends BaseElement {
  type: 'image';
  image: CloudImage;
  frame: FrameKind;
  caption?: string;
  /** Recorte aplicado: fração (0..1) de cada lado, em coordenadas da imagem. */
  crop?: { x: number; y: number; w: number; h: number } | null;
  borderColor?: string;
}

export interface StickerElement extends BaseElement {
  type: 'sticker';
  /** Identificador estável do pacote + item (ex.: "classic/flower-1"). */
  stickerId: string;
  source: 'local' | 'remote';
  /** URL (remote) ou ausente quando local. */
  uri?: string;
  /** Texto/emoji exibido quando o adesivo é local. */
  glyph?: string;
  tint?: string | null;
}

export interface TapeElement extends BaseElement {
  type: 'tape';
  color: string;
  pattern: 'solid' | 'stripes' | 'dots' | 'check';
}

export interface ShapeElement extends BaseElement {
  type: 'shape';
  shape: 'rect' | 'ellipse' | 'torn' | 'stamp';
  fill: string;
  stroke?: string | null;
  strokeWidth?: number;
  label?: string;
}

export interface DrawingPath {
  d: string;
  color: string;
  width: number;
  /** Opacidade do traço (padrão 1). */
  opacity?: number;
  /** Ponta do traço (padrão 'round'). */
  cap?: 'round' | 'butt';
  /** strokeDasharray, para pincéis pontilhados. */
  dash?: string;
}

export interface DrawingElement extends BaseElement {
  type: 'drawing';
  /** Dimensões originais do desenho (viewBox); width/height podem mudar ao redimensionar. */
  vw: number;
  vh: number;
  /** Caminhos SVG nas coordenadas do viewBox (0..vw, 0..vh). */
  paths: DrawingPath[];
}

export interface AudioElement extends BaseElement {
  type: 'audio';
  url: string;
  publicId?: string;
  durationMs?: number;
  label?: string;
}

export interface VideoElement extends BaseElement {
  type: 'video';
  url: string;
  publicId?: string;
  posterUrl?: string;
  durationMs?: number;
}

export type PageElement =
  | TextElement
  | ImageElement
  | StickerElement
  | TapeElement
  | ShapeElement
  | DrawingElement
  | AudioElement
  | VideoElement;

export interface PageContent {
  elements: PageElement[];
}

export interface Page extends PageMeta {
  elements: PageElement[];
}

export interface Member {
  uid: string;
  role: Role;
  displayName: string;
  photoURL?: string | null;
  email?: string;
  joinedAt: number;
}

export interface ChangeLogEntry {
  id: string;
  pageId?: string;
  authorId: string;
  authorName: string;
  action: 'page_created' | 'page_updated' | 'page_deleted' | 'book_updated' | 'member_added';
  summary: string;
  createdAt: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string | null;
  bio?: string;
  /** `false` logo após o cadastro (mostra o tutorial). Contas antigas não têm o campo e não veem o tutorial. */
  onboarded?: boolean;
  searchEmail: string;
  settings: UserSettings;
  createdAt: number;
}

export interface UserSettings {
  notifications: boolean;
  discoverableByEmail: boolean;
  defaultVisibility: Visibility;
}
