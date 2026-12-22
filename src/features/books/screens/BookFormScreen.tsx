import { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ImagePlus, Trash2 } from 'lucide-react-native';
import { Banner, Button, Chip, Field, PaperBackground, Screen, ScreenHeader, Section, Text, dialog, toast } from '@/components/ui';
import { bookPalettes, colors, fonts, radius } from '@/theme';
import { PageView } from '@/features/pages/render/PageView';
import { BookCover } from '../components/BookCover';
import { getPreset, fontPairs, paperOptions, themePresets } from '../themes';
import { createBook, subscribeBook, updateBook } from '../bookService';
import { pickAndUploadImage } from '@/features/media/pickers';
import { useAuthStore } from '@/features/auth/authService';
import { TourOverlay, TourTarget, tourEvent, useTour, useTourRef } from '@/features/onboarding/tour';
import type {
  Book, BookTheme, CloudImage, CoverFrame, CoverMaterial, PageElement, PageNumbering, PaperKind, TitlePosition, Visibility,
} from '@/types/domain';

const schema = z.object({
  title: z.string().trim().min(1, 'Dê um nome ao livro').max(60, 'Máximo de 60 caracteres'),
  description: z.string().trim().max(300, 'Máximo de 300 caracteres'),
});
type Form = z.infer<typeof schema>;

type Tab = 'details' | 'model' | 'cover' | 'pages';
const tabs: { key: Tab; label: string }[] = [
  { key: 'details', label: 'Detalhes' },
  { key: 'model', label: 'Modelo' },
  { key: 'cover', label: 'Capa' },
  { key: 'pages', label: 'Páginas' },
];

type Option<T extends string> = { key: T; label: string };

const materials: Option<CoverMaterial>[] = [
  { key: 'leather', label: 'Couro' }, { key: 'cloth', label: 'Tecido' }, { key: 'paper', label: 'Papel' },
];
const frames: Option<CoverFrame>[] = [
  { key: 'none', label: 'Sem moldura' }, { key: 'simple', label: 'Simples' }, { key: 'double', label: 'Dupla' }, { key: 'corners', label: 'Cantos' },
];
const positions: Option<TitlePosition>[] = [
  { key: 'top', label: 'Topo' }, { key: 'center', label: 'Centro' }, { key: 'bottom', label: 'Base' },
];
const numberings: Option<PageNumbering>[] = [
  { key: 'arabic', label: '1, 2, 3' }, { key: 'roman', label: 'I, II, III' }, { key: 'ornate', label: '— 1 —' }, { key: 'none', label: 'Nenhuma' },
];
const visibilities: { key: Visibility; label: string; hint: string }[] = [
  { key: 'private', label: 'Só eu', hint: 'Só você vê o livro. Dá para convidar pessoas depois.' },
  { key: 'shared', label: 'Com convidados', hint: 'Pensado para fazer o livro junto com outras pessoas.' },
];

const sampleText: PageElement = {
  id: 'sample', type: 'text', x: 34, y: 150, width: 292, height: 200, rotation: 0, z: 1,
  text: 'Hoje foi um dia especial. Quero guardar cada detalhe.', fontKey: 'serif', fontSize: 26, color: '#3A2F25', align: 'left', lineHeight: 1.4,
};

/** Opções curtas em linha; quebra para a próxima linha em vez de rolar na horizontal. */
function Chips<T extends string>({ options, value, onChange }: { options: Option<T>[]; value: T; onChange: (v: T) => void }) {
  return (
    <View style={styles.wrap}>
      {options.map((o) => (
        <Chip key={o.key} label={o.label} on={value === o.key} onPress={() => onChange(o.key)} />
      ))}
    </View>
  );
}

/** Seletor de cor: círculo com anel quando selecionado. */
function Colors({ value, onChange, list }: { value: string; onChange: (c: string) => void; list: readonly string[] }) {
  return (
    <View style={styles.wrap}>
      {list.map((c) => {
        const on = value.toLowerCase() === c.toLowerCase();
        return (
          <Pressable key={c} onPress={() => onChange(c)} accessibilityRole="button" accessibilityLabel={`Cor ${c}`} accessibilityState={{ selected: on }} style={[styles.ring, on && styles.ringOn]}>
            <View style={[styles.swatch, { backgroundColor: c }]} />
          </Pressable>
        );
      })}
    </View>
  );
}

export function BookFormScreen() {
  const { bookId } = useLocalSearchParams<{ bookId?: string }>();
  const uid = useAuthStore((s) => s.user?.uid);
  const editing = !!bookId;

  const [tab, setTab] = useState<Tab>('details');
  const [theme, setTheme] = useState<BookTheme>(themePresets[0].theme);
  const [cover, setCover] = useState<CloudImage | null>(null);
  const [visibility, setVisibility] = useState<Visibility>('private');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loaded, setLoaded] = useState(!editing);
  const [touched, setTouched] = useState(false);
  const [coverError, setCoverError] = useState('');

  // No tour guiado o nome já vem sugerido, para o usuário só seguir o passo a passo.
  const { control, handleSubmit, reset, formState } = useForm<Form>({
    resolver: zodResolver(schema),
    defaultValues: { title: !bookId && useTour.getState().active ? 'Meu primeiro livro' : '', description: '' },
  });
  const tabsRef = useTourRef('form.tabs');
  const createRef = useTourRef('form.create');
  const dirty = touched || formState.isDirty;
  const title = useWatch({ control, name: 'title' });
  const description = useWatch({ control, name: 'description' });

  useEffect(() => {
    if (!bookId) return;
    let first = true;
    return subscribeBook(bookId, (b: Book | null) => {
      if (!b || !first) return;
      first = false;
      reset({ title: b.title, description: b.description });
      setTheme(b.theme); setCover(b.coverImage ?? null); setVisibility(b.visibility === 'link' ? 'shared' : b.visibility);
      setLoaded(true);
    });
  }, [bookId, reset]);

  const patchTheme = (p: Partial<BookTheme>) => { setTouched(true); setTheme((t) => ({ ...t, ...p })); };
  const pickPreset = (t: BookTheme) => { setTouched(true); setTheme(t); tourEvent('pick-model'); };
  const pickTab = (t: Tab) => { setTab(t); if (t === 'model') tourEvent('tab-model'); };
  const pickVisibility = (v: Visibility) => { setTouched(true); setVisibility(v); };

  const close = async () => {
    if (!dirty || saving) { router.back(); return; }
    const discard = await dialog.confirm({
      title: 'Sair sem salvar?',
      message: 'As mudanças que você fez neste livro serão perdidas.',
      tone: 'danger',
      confirmLabel: 'Descartar mudanças',
      cancelLabel: 'Continuar editando',
    });
    if (discard) router.back();
  };

  const sample = useMemo<PageElement[]>(() => [{ ...sampleText, fontKey: theme.bodyFont } as PageElement], [theme.bodyFont]);
  const pairKey = fontPairs.find((p) => p.heading === theme.headingFont && p.body === theme.bodyFont)?.key;

  const chooseCover = async () => {
    try {
      setUploading(true);
      setCoverError('');
      const img = await pickAndUploadImage('library', bookId ?? `new-${uid}`);
      if (img) { setTouched(true); setCover({ url: img.url, publicId: img.publicId, width: img.width, height: img.height }); }
    } catch (e) {
      setCoverError(e instanceof Error ? e.message : 'Não foi possível enviar a imagem. Tente de novo.');
    } finally {
      setUploading(false);
    }
  };

  const submit = handleSubmit(
    async (v) => {
      setSaving(true);
      try {
        if (bookId) {
          await updateBook(bookId, { title: v.title, description: v.description, theme, coverImage: cover, visibility });
          toast.success('Livro atualizado');
          router.back();
        } else {
          const id = await createBook({ title: v.title, description: v.description, theme, coverImage: cover, visibility });
          const touring = useTour.getState().active;
          if (!touring) toast.success('Livro criado! Agora é só começar a preencher.');
          router.replace({ pathname: '/(app)/reader/[bookId]', params: { bookId: id } });
          tourEvent('created');
        }
      } catch (e) {
        void dialog.alert({
          title: 'Não foi possível salvar',
          message: e instanceof Error ? e.message : 'Verifique sua conexão e tente de novo.',
          tone: 'danger',
          confirmLabel: 'Tentar de novo',
        });
      } finally {
        setSaving(false);
      }
    },
    () => setTab('details'),
  );

  return (
    <PaperBackground>
      <Screen>
        <ScreenHeader title={editing ? 'Editar livro' : 'Novo livro'} subtitle="Veja o resultado em tempo real aqui embaixo" closeIcon onBack={close} />

        {/* Prévia fixa: tudo que você muda aparece aqui na hora. */}
        <View style={styles.preview}>
          <View style={styles.previewItem}>
            <BookCover title={title} subtitle={description} theme={theme} image={cover} width={104} />
            <Text variant="caption">Capa</Text>
          </View>
          <View style={styles.previewItem}>
            <View style={styles.pageShadow}>
              <PageView theme={theme} background={{ kind: 'theme' }} elements={sample} width={104} gutter="none" />
            </View>
            <Text variant="caption">Página</Text>
          </View>
        </View>

        <View ref={tabsRef} collapsable={false} style={styles.tabs} accessibilityRole="tablist">
          {tabs.map((t) => (
            <Pressable
              key={t.key}
              onPress={() => pickTab(t.key)}
              style={[styles.tab, tab === t.key && styles.tabOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t.key }}
            >
              <Text style={{ fontFamily: fonts.sansMedium, fontSize: 15, color: tab === t.key ? colors.primary : colors.muted }}>{t.label}</Text>
            </Pressable>
          ))}
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            {tab === 'details' ? (
              <>
                <TourTarget id="form.title">
                  <Field control={control} name="title" label="Nome do livro" placeholder="Ex.: Viagem a Lisboa" maxLength={60} hint={`${title.length}/60 · aparece na capa`} />
                </TourTarget>
                <Field control={control} name="description" label="Descrição (opcional)" placeholder="Sobre o que é este livro?" multiline maxLength={300} hint={`${description.length}/300`} style={{ minHeight: 70, textAlignVertical: 'top' }} />
                <Section title="Quem pode ver" description={visibilities.find((v) => v.key === visibility)?.hint}>
                  <Chips options={visibilities} value={visibility} onChange={pickVisibility} />
                </Section>
              </>
            ) : null}

            {tab === 'model' ? (
              <>
                <Section title="Escolha um modelo" description="Cada modelo já vem com cores e fontes combinando. Você ajusta o resto nas outras abas.">
                  <TourTarget id="form.presets" style={styles.presetGrid}>
                    {themePresets.map((p) => {
                      const on = theme.id === p.id;
                      return (
                        <Pressable key={p.id} onPress={() => pickPreset(p.theme)} style={[styles.preset, on && styles.presetOn]} accessibilityRole="button" accessibilityLabel={`Modelo ${p.name}`} accessibilityState={{ selected: on }}>
                          <BookCover title={p.name} theme={p.theme} width={70} />
                          <Text variant="caption" style={{ color: on ? colors.darkBrown : colors.muted, fontFamily: on ? fonts.sansMedium : fonts.sans }}>{p.name}</Text>
                        </Pressable>
                      );
                    })}
                  </TourTarget>
                  <Text variant="caption">{getPreset(theme.id).tagline}</Text>
                </Section>
                <Section title="Letras" description="Combinação de fonte para títulos e textos.">
                  <View style={styles.wrap}>
                    {fontPairs.map((p) => {
                      const on = pairKey === p.key;
                      return (
                        <Pressable key={p.key} onPress={() => patchTheme({ headingFont: p.heading, bodyFont: p.body })} style={[styles.fontCard, on && styles.fontCardOn]} accessibilityRole="button" accessibilityLabel={`Fonte ${p.label}`} accessibilityState={{ selected: on }}>
                          <Text style={{ fontFamily: (fonts as Record<string, string>)[p.heading], fontSize: 24, lineHeight: 30, color: on ? colors.onPrimary : colors.darkBrown }}>Aa</Text>
                          <Text style={{ fontFamily: fonts.sansMedium, fontSize: 13, color: on ? colors.onPrimary : colors.brown }}>{p.label}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </Section>
              </>
            ) : null}

            {tab === 'cover' ? (
              <>
                <Section title="Foto na capa (opcional)" description="Uma foto especial aparece na frente do livro.">
                  <View style={styles.row}>
                    <View style={{ flex: 1 }}>
                      <Button title={cover ? 'Trocar foto' : 'Escolher foto'} kind="secondary" icon={ImagePlus} small loading={uploading} onPress={chooseCover} />
                    </View>
                    {cover ? (
                      <View style={{ flex: 1 }}>
                        <Button title="Remover" kind="danger" icon={Trash2} small onPress={() => { setTouched(true); setCover(null); }} />
                      </View>
                    ) : null}
                  </View>
                  {coverError ? <Banner kind="error" message={coverError} /> : null}
                </Section>
                <Section title="Material" description="O acabamento da capa.">
                  <Chips options={materials} value={theme.material} onChange={(material) => patchTheme({ material })} />
                </Section>
                <Section title="Cor da capa">
                  <Colors list={bookPalettes.cover} value={theme.coverColor} onChange={(coverColor) => patchTheme({ coverColor })} />
                </Section>
                <Section title="Cor do título">
                  <Colors list={bookPalettes.title} value={theme.coverTextColor} onChange={(coverTextColor) => patchTheme({ coverTextColor })} />
                </Section>
                <Section title="Cor dos detalhes" description="Usada na moldura, nos cantos e no traço sob o título.">
                  <Colors list={bookPalettes.accent} value={theme.accentColor} onChange={(accentColor) => patchTheme({ accentColor })} />
                </Section>
                <Section title="Moldura">
                  <Chips options={frames} value={theme.frame ?? 'double'} onChange={(frame) => patchTheme({ frame })} />
                </Section>
                <Section title="Posição do título">
                  <Chips options={positions} value={theme.titlePosition ?? 'top'} onChange={(titlePosition) => patchTheme({ titlePosition })} />
                </Section>
              </>
            ) : null}

            {tab === 'pages' ? (
              <>
                <Section title="Tipo de papel" description="O desenho do fundo de cada página.">
                  <Chips options={paperOptions} value={theme.paper} onChange={(paper: PaperKind) => patchTheme({ paper })} />
                </Section>
                <Section title="Cor do papel">
                  <Colors list={bookPalettes.paper} value={theme.paperColor} onChange={(paperColor) => patchTheme({ paperColor })} />
                </Section>
                <Section title="Numeração das páginas">
                  <Chips options={numberings} value={theme.numbering} onChange={(numbering) => patchTheme({ numbering })} />
                </Section>
              </>
            ) : null}
          </ScrollView>

          <View ref={createRef} collapsable={false} style={styles.footer}>
            <Button title={editing ? 'Salvar alterações' : 'Criar livro'} onPress={() => { void submit(); }} loading={saving} disabled={!loaded} />
          </View>
        </KeyboardAvoidingView>
      </Screen>
      <TourOverlay screen="form" />
    </PaperBackground>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 12, paddingTop: 4 },
  preview: { flexDirection: 'row', justifyContent: 'center', alignItems: 'flex-end', gap: 28, paddingTop: 6, paddingBottom: 12 },
  previewItem: { alignItems: 'center', gap: 6 },
  pageShadow: { shadowColor: colors.shadow, shadowOpacity: 0.16, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 3 },
  tabs: { flexDirection: 'row', paddingHorizontal: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 46, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -1 },
  tabOn: { borderBottomColor: colors.primary },
  scroll: { padding: 20, paddingBottom: 24 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ring: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  ringOn: { borderColor: colors.primary, borderWidth: 1.5 },
  swatch: { width: 30, height: 30, borderRadius: 15, borderWidth: 1, borderColor: 'rgba(0,0,0,0.15)' },
  presetGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'space-between' },
  preset: { width: '30%', alignItems: 'center', gap: 6, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: 'transparent' },
  presetOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  fontCard: { width: '31%', alignItems: 'center', gap: 2, paddingVertical: 12, borderRadius: radius.md, backgroundColor: colors.paper, borderWidth: 1, borderColor: colors.sand },
  fontCardOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  footer: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 12, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: 'rgba(248,243,238,0.94)' },
});
