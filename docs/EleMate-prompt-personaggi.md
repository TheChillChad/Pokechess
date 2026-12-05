# EleMate – Campagna: prompt per i personaggi (pixel art)

Prompt pronti da incollare in Pixel Lab, SpriteCook, Makko o da dare a Claude Code col plugin. Sono in inglese perché gli strumenti rendono meglio. Le descrizioni vengono dalla scheda «Grafica» del documento di lavoro e da `docs/EleMate-campagna.md`.

## Come usarli

1. **Prompt = BLOCCO STILE + descrizione del personaggio.** Incolla sempre il blocco stile per primo, così tutti i personaggi escono coerenti.
2. Per ogni personaggio genera prima lo **sprite** (48×48, vista dall'alto leggera, 8 direzioni se lo strumento le dà), poi il **ritratto** per i dialoghi.
3. Fissa lo stile con **Giocatore e Pedino**, poi usa il risultato come immagine di riferimento (`style_asset_ids` in SpriteCook, immagine di riferimento in Pixel Lab/Makko) per tutti gli altri.
4. **Salva ogni prompt che funziona** insieme al numero dell'asset: serve per rifare il personaggio uguale.
5. Prima di pubblicare, controllare i termini d'uso degli strumenti usati.

Palette dei tipi (colore dominante dei boss): Fuoco #F08A4B · Acqua #4FA3E8 · Erba #6DBF5B · Elettro #F3D03E · Ghiaccio #9ADCF2 · Psico #C97FE3 · Buio #5E6384 · Folletto #F5A9CB.

## BLOCCO STILE (sprite)

```
pixel art character sprite, 48x48, low top-down view (slight 3/4 from above), retro handheld RPG style like early Pokémon games, clean 1px dark outline, flat shading with 2-3 shades per color, limited palette, readable silhouette, big head and small body proportions (chibi), transparent background, no text, no watermark
```

## BLOCCO STILE (ritratto per dialoghi)

```
pixel art character portrait, bust shot facing slightly to the side, 96x96, same retro handheld RPG style, clean dark outline, flat shading, limited palette, expressive face, plain transparent background, no text, no watermark
```

Per le espressioni aggiungi in fondo: `expression: neutral` / `happy` / `worried` / `surprised` (le 4 espressioni richieste per ogni personaggio; per i boss anche `determined`).

---

## 1. Personaggi principali

### 1. Giocatore – versione maschile
```
young king-in-training, boy, about 16, short messy hair, long gray coat and gray hat, everything in shades of gray (colorless), one small light-gray button on the chest as the only detail, determined friendly look, slim build, no gender-coded accessories
```
Camminata in 4 direzioni (indispensabile per la futura mappa esplorabile). Espressioni: neutra, determinata, sorpresa, contenta.

### 1. Giocatore – versione femminile
```
young king-in-training, girl, about 16, shoulder-length hair under the hat, same long gray coat and gray hat as the boy version, everything in shades of gray (colorless), one small light-gray button on the chest as the only detail, determined friendly look, slim build, same outfit and same proportions as the boy version
```
Nota: stesso cappotto, cappello e bottone della versione maschile; cambiano solo viso e capelli. Il primo tentativo maschile era «troppo da detective»: ringiovanire, meno cappotto lungo, più morbido.

### 2. Pedino
```
small gray chess pawn creature, round head, very big expressive eyes, tiny body, anxious but loyal look, entirely gray (colorless), cute, simple shapes
```
Evoluzioni (sempre grigio): `same gray pawn creature but as a small knight with a little horse head` · `... as a small bishop with a pointed hat` · versioni successive (torre, regina) solo se servono. Espressioni: ansioso, contento, spaventato, orgoglioso.

### 3. Professor Arrocco
```
elderly professor, white lab coat, messy white hair, round glasses pushed up on his forehead (his running gag), small brooch shaped like a chess rook, kind absent-minded look, slightly hunched
```
Espressioni: svampito, gentile, serio, preoccupato.

### 4. Gambetto (rivale)
```
teen rival boy, same age as the player, orange jacket, very long scarf, crooked confident smirk, spiky hair, hands in pockets, cocky posture
```
Compagno **Torretta**: `small gray chess rook creature, round body with battlements on top, two big eyes, loyal look, entirely gray`. Sceglie sempre tipi forti contro il giocatore (colori da aggiungere dopo).

---

## 2. Capipalestra (colore del tipo come tinta dominante)

### 5. Camomilla – Erba #6DBF5B
```
gentle young woman gardener, green apron over a cream dress, straw hat, holds a watering can, calm warm posture, dominant color green
```
Re in scacchiera: variante verde.

### 6. Nonno Flutto – Acqua #4FA3E8
```
serene old fisherman, bright yellow raincoat, long white beard, holds a fishing rod, relaxed smile, blue boots, dominant color blue and yellow
```

### 7. Chef Peperoncino – Fuoco #F08A4B
```
energetic loud chef, tall white chef hat, stained apron, holds a big wooden spoon, mustache, wide laughing mouth, red-orange details, dominant color orange
```

### 8. Ing. Scintilla – Elettro #F3D03E
```
quirky inventor woman, scorched lab coat, big goggles on her forehead, hair standing straight up as if electrified, small sparks around her, yellow details, hyperactive posture
```

### 9. Barone Coltre – Ghiaccio #9ADCF2
```
sleepy noble baron, a blanket worn on the shoulders like a nobleman's cloak, fluffy slippers, holds a teddy-bear shaped pillow, half-closed eyes, light-blue and white colors, yawning
```

### 10. Madama Nebbia – Psico #C97FE3
```
theatrical fortune teller woman, purple veil, crystal ball in hand, many rings on her fingers, dramatic pose, purple and violet colors, mysterious smile
```

### 11. Marchese Ombra – Buio #5E6384
```
elegant thief gentleman, dark cape, scarf, only one glove (on the right hand), stylish hat, half in shadow as if backlit, dark blue-gray colors, ironic smile
```

### 12. Birba – Folletto #F5A9CB
```
mischievous ten-year-old girl, pigtails, small cape covered in stars, a big sack full of odd objects on her back, cheeky grin, pink and yellow colors
```

---

## 3. Team Stallo e segreti

### 13. Grigi (sgherri) – 2 o 3 varianti
```
henchman in a plain gray uniform with a big "=" (equals sign) symbol on the chest, gray cap, neutral stern face
```
Varianti: con cappello, senza cappello, più alto/più basso.

### 14. Patta
```
elegant cold woman, light-gray tailored suit, hair in a tight bun, calm piercing gaze, small "=" pin on the lapel, upright posture
```

### 15. Equo
```
big gentle giant man, oversized gray uniform with "=" symbol, very large hands, kind uncertain face, soft round shape
```

### 16. Grigio n.7
```
clumsy henchman in a gray uniform with the number 7 on the back, a cap that is far too big covering his eyes, friendly goofy look
```

### 17. Lord Stallo (versione grigia)
```
tall calm older man, long gray coat, gray gloves, golden "=" brooch on the chest, tired gentle eyes, composed posture, entirely desaturated colors except the gold pin
```

### 17b. Magnus Remis (dopo il finale)
```
same older man as Lord Stallo but without the coat, soft warm colors returning, relaxed shoulders, the golden brooch held in his hand
```

### 18. Re Primordiale
```
ancient simple colorless king figure, plain old crown, minimal ancient design, a glowing aura that continuously cycles through all rainbow colors, solemn calm look
```
L'alone che cambia colore lo fa il codice: genera il personaggio senza alone o con alone neutro.

---

## 4. Il Re sulla scacchiera

Sono varianti dello sprite `re` già nel gioco (non servono nuovi personaggi): Re del giocatore grigio (l'aura con i colori delle Gemme la fa il codice); un Re per ogni Capopalestra nel suo colore; Re di Lord Stallo grigio con segno = dorato; Re Primordiale prismatico (aura da codice).

## 5. Ordine di lavoro

1. **Giocatore (M/F) e Pedino**: fissano stile e palette.
2. **Professor Arrocco e Gambetto (+ Torretta)**: prologo giocabile.
3. **Camomilla**: prova del livello di dettaglio dei boss.
4. Tutti gli altri, **un atto alla volta**. Poi gli ambienti (vedi scheda «Grafica»).
