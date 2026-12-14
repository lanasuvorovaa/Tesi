/**
 * Componenti di Offhand, rifatti in React Native dal design system in Design/.
 * Le schermate usano solo questi componenti e i valori di tema.ts.
 */
import React from 'react';
import {Pressable, StyleProp, StyleSheet, Text, TextInput, View, ViewStyle} from 'react-native';
import {Calendar, Check, CircleCheck, FileText, LucideIcon, Plus, Search} from 'lucide-react-native';
import {carattere, colori, FONT_LOGO, raggio, Ruolo, ruolo, spazio, testo} from './tema';

export const ICONA = {tratto: 1.75, barra: 22, normale: 20};

/** Area toccabile con lo stato «premuto» del design: opacità 0.85 e scala 0.98. */
function Premibile(props: {
  onPress?: () => void;
  onLongPress?: () => void;
  disabilitato?: boolean;
  etichetta?: string;
  style: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={props.etichetta}
      accessibilityState={{disabled: !!props.disabilitato}}
      disabled={props.disabilitato}
      onPress={props.onPress}
      onLongPress={props.onLongPress}
      style={({pressed}) => [props.style, pressed && s.premuto]}>
      {props.children}
    </Pressable>
  );
}

export type VariantePulsante = 'primary' | 'secondary' | 'outline' | 'testo';

/** Pulsante a pillola. Un solo «primary» per schermata. */
export function Pulsante(props: {
  titolo: string;
  onPress: () => void;
  variante?: VariantePulsante;
  piccolo?: boolean;
  disabilitato?: boolean;
  icona?: LucideIcon;
  style?: StyleProp<ViewStyle>;
}) {
  const v = props.variante ?? 'primary';
  const colore = props.disabilitato ? colori.inkMuted : v === 'primary' ? colori.onInk : colori.ink;
  const Icona = props.icona;
  return (
    <Premibile
      onPress={props.onPress}
      disabilitato={props.disabilitato}
      style={[
        s.pulsante,
        props.piccolo && s.pulsantePiccolo,
        s[v],
        props.disabilitato && v !== 'testo' && s.disabilitato,
        props.style,
      ]}>
      {Icona && <Icona size={18} color={colore} strokeWidth={ICONA.tratto} />}
      <Text style={[testo.label, props.piccolo && s.labelPiccola, {color: colore}]} numberOfLines={1}>
        {props.titolo}
      </Text>
    </Premibile>
  );
}

/** Pulsante tondo con icona. «assistant» è il microfono lilla. */
export function PulsanteTondo(props: {icona: LucideIcon; etichetta: string; onPress: () => void; assistant?: boolean}) {
  const Icona = props.icona;
  return (
    <Premibile onPress={props.onPress} etichetta={props.etichetta} style={[s.tondo, props.assistant && s.tondoAssistant]}>
      <Icona size={ICONA.normale} color={colori.ink} strokeWidth={ICONA.tratto} />
    </Premibile>
  );
}

/** Etichetta a pillola, non toccabile. */
export function Pill(props: {testo: string; ruolo?: Ruolo; bordo?: boolean; puntino?: string}) {
  const fondo = props.ruolo ? ruolo[props.ruolo].soft : props.bordo ? colori.surface : colori.surfaceMuted;
  return (
    <View style={[s.pill, {backgroundColor: fondo}, props.bordo && s.pillBordo]}>
      {props.puntino && <View style={[s.puntino, {backgroundColor: props.puntino}]} />}
      <Text style={testo.micro}>{props.testo}</Text>
    </View>
  );
}

/** Blocco colorato. Il colore dice che cos'è: senza ruolo è una scheda bianca. */
export function Blocco(props: {
  ruolo?: Ruolo;
  grande?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const stile = [
    s.blocco,
    props.ruolo && {backgroundColor: ruolo[props.ruolo].fondo},
    props.grande && s.bloccoGrande,
    props.style,
  ];
  if (props.onPress) {
    return (
      <Premibile onPress={props.onPress} style={stile}>
        {props.children}
      </Premibile>
    );
  }
  return <View style={stile}>{props.children}</View>;
}

/** Schedina dentro un blocco (Quando, Ora). */
export function Mini(props: {valore: string; etichetta: string}) {
  return (
    <View style={s.mini}>
      <Text style={[testo.blockTitle, s.miniValore]} numberOfLines={1}>
        {props.valore}
      </Text>
      <Text style={testo.caption}>{props.etichetta}</Text>
    </View>
  );
}

/** Il testo della nota, in scrittura. */
export function CampoNota(props: {valore: string; onChange: (t: string) => void; segnaposto?: string; autoFocus?: boolean}) {
  return (
    <TextInput
      multiline
      autoFocus={props.autoFocus}
      value={props.valore}
      onChangeText={props.onChange}
      placeholder={props.segnaposto}
      placeholderTextColor={colori.inkMuted}
      cursorColor={colori.ink}
      selectionColor={colori.assistantSoft}
      style={s.campoNota}
      textAlignVertical="top"
    />
  );
}

/** Campo a pillola per cercare o fare una domanda. */
export function CampoDomanda(props: {valore: string; onChange: (t: string) => void; onInvio?: () => void; segnaposto: string}) {
  return (
    <TextInput
      value={props.valore}
      onChangeText={props.onChange}
      onSubmitEditing={props.onInvio}
      returnKeyType="search"
      placeholder={props.segnaposto}
      placeholderTextColor={colori.inkMuted}
      cursorColor={colori.ink}
      selectionColor={colori.assistantSoft}
      style={s.campoDomanda}
    />
  );
}

/** Fumetto della domanda fatta, allineato a destra. */
export function Fumetto(props: {testo: string}) {
  return (
    <View style={s.fumetto}>
      <Text style={[testo.body, carattere(500), {color: colori.onInk}]}>{props.testo}</Text>
    </View>
  );
}

/** Riga di un'attività: la casella segna come fatta, la riga apre la nota. */
export function RigaAttivita(props: {
  titolo: string;
  meta: string;
  fatta?: boolean;
  scaduta?: boolean;
  onCasella: () => void;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Premibile onPress={props.onPress} onLongPress={props.onLongPress} style={s.riga}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{checked: !!props.fatta}}
        accessibilityLabel={props.fatta ? 'Segna come da fare' : 'Segna come fatta'}
        hitSlop={10}
        onPress={props.onCasella}
        style={[s.casella, props.fatta && s.casellaFatta]}>
        {props.fatta && <Check size={14} color={colori.onInk} strokeWidth={2.5} />}
      </Pressable>
      <View style={s.rigaCorpo}>
        <Text style={[s.rigaTitolo, props.fatta && s.barrato]} numberOfLines={2}>
          {props.titolo}
        </Text>
        <Text style={[testo.micro, s.meta, props.scaduta && {color: colori.danger}]} numberOfLines={1}>
          {props.meta}
        </Text>
      </View>
    </Premibile>
  );
}

/** Riga di un evento. Quello creato dall'app è un blocco «event» con «dalla tua nota». */
export function RigaEvento(props: {
  ora: string;
  titolo: string;
  meta: string;
  dallaNota?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  return (
    <Premibile onPress={props.onPress} onLongPress={props.onLongPress} style={[s.riga, props.dallaNota && {backgroundColor: colori.event}]}>
      {props.ora ? <Text style={s.ora}>{props.ora}</Text> : null}
      <View style={s.rigaCorpo}>
        <Text style={s.rigaTitolo} numberOfLines={2}>
          {props.titolo}
        </Text>
        <Text style={[testo.micro, props.dallaNota ? null : s.meta]} numberOfLines={1}>
          {props.meta}
        </Text>
      </View>
      {props.dallaNota && <Pill testo="dalla tua nota" ruolo="event" />}
    </Premibile>
  );
}

/** Interruttore: il cambio vale subito, senza Salva. */
export function Interruttore(props: {valore: boolean; onChange: (v: boolean) => void; etichetta: string}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={props.etichetta}
      accessibilityState={{checked: props.valore}}
      onPress={() => props.onChange(!props.valore)}
      style={[s.switch, props.valore && s.switchOn]}>
      <View style={[s.switchPallino, props.valore && s.switchPallinoOn]} />
    </Pressable>
  );
}

/**
 * Il logotipo «offhand»: «off» dentro una pillola con il pallino a sinistra (un interruttore
 * spento) seguito da «hand». «fondo» è il colore dietro il logo: pallino e «ff» lo prendono.
 */
export function Logo(props: {grandezza: number; bianco?: boolean; fondo?: string}) {
  const g = Math.max(20, props.grandezza);
  const inchiostro = props.bianco ? colori.onInk : colori.ink;
  const buco = props.bianco ? colori.ink : props.fondo ?? colori.bg;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel="offhand" style={[s.logo, {gap: 0.065 * g}]}>
      <View
        style={[
          s.logoOff,
          {height: g, gap: 0.1 * g, paddingLeft: 0.12 * g, paddingRight: 0.22 * g, backgroundColor: inchiostro},
        ]}>
        <View style={{width: 0.76 * g, height: 0.76 * g, borderRadius: g, backgroundColor: buco}} />
        <Text style={[s.logoTesto, {fontSize: 0.853 * g, lineHeight: g, letterSpacing: -0.06 * 0.853 * g, color: buco}]}>
          ff
        </Text>
      </View>
      <Text style={[s.logoTesto, {fontSize: g, lineHeight: g, letterSpacing: -0.06 * g, color: inchiostro}]}>hand</Text>
    </View>
  );
}

export type Voce = 'note' | 'calendario' | 'attivita' | 'chiedi';
const VOCI: Array<{voce: Voce; icona: LucideIcon; etichetta: string}> = [
  {voce: 'note', icona: FileText, etichetta: 'Note'},
  {voce: 'calendario', icona: Calendar, etichetta: 'Calendario'},
  {voce: 'attivita', icona: CircleCheck, etichetta: 'Attività'},
  {voce: 'chiedi', icona: Search, etichetta: 'Chiedi'},
];

/** Barra in basso: voci fisse e il «+» per una nuova nota. */
export function BarraInBasso(props: {attiva: Voce; onCambia: (v: Voce) => void; onNuova: () => void}) {
  return (
    <View style={s.barra}>
      {VOCI.map(({voce, icona: Icona, etichetta}) => {
        const on = voce === props.attiva;
        return (
          <Pressable
            key={voce}
            accessibilityRole="tab"
            accessibilityLabel={etichetta}
            accessibilityState={{selected: on}}
            onPress={() => props.onCambia(voce)}
            style={[s.voce, on && s.voceOn]}>
            <Icona size={ICONA.barra} color={on ? colori.ink : colori.onInk} strokeWidth={ICONA.tratto} />
          </Pressable>
        );
      })}
      <Premibile onPress={props.onNuova} etichetta="Nuova nota" style={s.piu}>
        <Plus size={ICONA.barra} color={colori.ink} strokeWidth={ICONA.tratto} />
      </Premibile>
    </View>
  );
}

/** Schede a segmenti: solo nelle schermate di sviluppo. */
export function Segmenti<T extends string>(props: {opzioni: Array<{valore: T; titolo: string}>; valore: T; onChange: (v: T) => void}) {
  return (
    <View style={s.segmenti}>
      {props.opzioni.map(o => {
        const on = o.valore === props.valore;
        return (
          <Pressable
            key={o.valore}
            accessibilityRole="tab"
            accessibilityState={{selected: on}}
            onPress={() => props.onChange(o.valore)}
            style={[s.segmento, on && s.segmentoOn]}>
            <Text style={[testo.micro, carattere(600), {color: on ? colori.onInk : colori.ink}]}>{o.titolo}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  premuto: {opacity: 0.85, transform: [{scale: 0.98}]},
  pulsante: {
    height: 54,
    paddingHorizontal: 24,
    borderRadius: raggio.full,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spazio.s8,
  },
  pulsantePiccolo: {height: spazio.s44, paddingHorizontal: 18},
  labelPiccola: {fontSize: 14, lineHeight: 20},
  primary: {backgroundColor: colori.ink},
  secondary: {backgroundColor: colori.surface},
  outline: {borderWidth: 1.5, borderStyle: 'dashed', borderColor: colori.lineStrong},
  testo: {paddingHorizontal: spazio.s12},
  disabilitato: {backgroundColor: colori.surfaceMuted, borderWidth: 0},
  tondo: {
    width: spazio.s44,
    height: spazio.s44,
    borderRadius: raggio.full,
    backgroundColor: colori.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tondoAssistant: {width: 56, height: 56, backgroundColor: colori.assistant},
  pill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 26,
    paddingHorizontal: 10,
    borderRadius: raggio.full,
  },
  pillBordo: {borderWidth: 1, borderColor: colori.line},
  puntino: {width: 8, height: 8, borderRadius: 4},
  blocco: {gap: 10, padding: spazio.s16, borderRadius: raggio.lg, backgroundColor: colori.surface},
  bloccoGrande: {padding: spazio.s20, borderRadius: raggio.xl},
  mini: {flex: 1, gap: 2, padding: 14, borderRadius: raggio.md, backgroundColor: colori.surface},
  miniValore: {lineHeight: 24},
  campoNota: {...testo.note, minHeight: 160, padding: 0},
  campoDomanda: {
    ...testo.body,
    fontSize: 15,
    height: 56,
    paddingHorizontal: 20,
    borderRadius: raggio.full,
    backgroundColor: colori.surface,
  },
  fumetto: {
    alignSelf: 'flex-end',
    maxWidth: '85%',
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 22,
    borderBottomRightRadius: 6,
    backgroundColor: colori.ink,
  },
  riga: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spazio.s12,
    paddingVertical: 14,
    paddingHorizontal: spazio.s16,
    borderRadius: 22,
    backgroundColor: colori.surface,
    minHeight: spazio.s44,
  },
  rigaCorpo: {flex: 1, minWidth: 0},
  rigaTitolo: {...carattere(600), fontSize: 15, lineHeight: 20, color: colori.ink},
  meta: {...carattere(400), color: colori.inkMuted},
  barrato: {textDecorationLine: 'line-through', color: colori.inkMuted},
  casella: {
    width: 24,
    height: 24,
    borderRadius: raggio.full,
    borderWidth: 1.5,
    borderColor: colori.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  casellaFatta: {backgroundColor: colori.ink},
  ora: {...carattere(600), width: 54, fontSize: 15, lineHeight: 20, color: colori.ink},
  switch: {width: 50, height: 30, borderRadius: raggio.full, backgroundColor: colori.lineStrong, padding: 3},
  switchOn: {backgroundColor: colori.ink},
  switchPallino: {width: 24, height: 24, borderRadius: 12, backgroundColor: colori.surface},
  switchPallinoOn: {transform: [{translateX: 20}]},
  logo: {flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start'},
  logoOff: {flexDirection: 'row', alignItems: 'center', borderRadius: raggio.full},
  logoTesto: {fontFamily: FONT_LOGO, includeFontPadding: false},
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 64,
    paddingHorizontal: 2,
    borderRadius: raggio.full,
    backgroundColor: colori.ink,
  },
  voce: {flex: 1, height: 60, alignItems: 'center', justifyContent: 'center'},
  voceOn: {
    flex: 0,
    width: 60,
    borderRadius: raggio.full,
    backgroundColor: colori.surface,
    borderWidth: 2,
    borderColor: colori.ink,
  },
  piu: {
    width: 52,
    height: 52,
    marginRight: 4,
    borderRadius: raggio.full,
    backgroundColor: colori.assistant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmenti: {flexDirection: 'row', gap: 6, flexWrap: 'wrap'},
  segmento: {
    height: 32,
    paddingHorizontal: 14,
    borderRadius: raggio.full,
    borderWidth: 1,
    borderColor: colori.line,
    justifyContent: 'center',
  },
  segmentoOn: {backgroundColor: colori.ink, borderColor: colori.ink},
});
