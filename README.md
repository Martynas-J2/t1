# Chronicles of Constantinople

Naršyklinio 3D MMORPG prototipas Silkroad Online dvasia: **Next.js 16**, **React 19**,
**React Three Fiber** (three.js), **Tailwind CSS 4**, **Zustand** ir **Socket.IO**.

Serveris (`server/index.mjs`) yra autoritetingas – jis skaičiuoja judėjimą, kovą,
monstrų AI, patirtį, auksą ir pirkimus. Klientas tik atvaizduoja būseną ir siunčia komandas.

## Paleidimas

Reikia dviejų terminalų:

```bash
npm install

# 1 terminalas – žaidimo serveris (port 3001)
npm run server

# 2 terminalas – Next.js klientas (port 3000)
npm run dev
```

Atidaryk [http://localhost:3000](http://localhost:3000), įvesk vardą, pasirink klasę
ir spausk „Įžengti į pasaulį“. Norėdamas pamatyti kitą žaidėją – atidaryk antrą naršyklės langą.

## Valdymas

| Veiksmas | Klavišas / pelė |
| --- | --- |
| Eiti | Kairysis pelės klavišas ant žemės |
| Pažymėti monstrą | Kairysis pelės klavišas ant monstro |
| Pulti (automatinė ataka) | Dukart spustelėk monstrą, `1` arba `Space` |
| Galingas smūgis (15 MP, ×1.8 žalos, 4 s) | `2` |
| Gydomasis eliksyras (2 s) | `3` |
| Inventorius / Veikėjas | `I` / `C` (`Esc` uždaro) |
| Pokalbis | `Enter` |
| Kamera | Dešinysis pelės klavišas – sukti, ratukas – priartinti |
| Parduotuvė | Prieik prie prekybininko ir spustelėk jį; `Esc` uždaro |

## Žaidimo ypatybės

- **Saugus miestas** su siena, vartais ir namais – monstrai čia nesiveržia, o gyvybės atsistato daug greičiau.
- **Automatinė ataka:** pasirinkus taikinį veikėjas pats prieina ir kartoja smūgius (1 s cooldown), su kritiniais smūgiais.
- **Grobis:** nugalėjus monstrą gauni auksą, XP ir kartais eliksyrą.
- Žuvęs žaidėjas po 5 sekundžių atgyja miesto aikštėje; už miesto ribų HP/MP atsistato po 5 s be kovos.
- **Sąsaja:** veikėjo ir taikinio rėmai, minimapa, 8 slotų hotbar'as su cooldown'ais, XP juosta, pokalbis su skirtukais, inventorius ir veikėjo langai.

## Konfigūracija

Nukopijuok `.env.example` į `.env.local` ir pakeisk reikšmes, jei reikia:

| Kintamasis | Numatyta | Paskirtis |
| --- | --- | --- |
| `NEXT_PUBLIC_GAME_SERVER_URL` | `http://localhost:3001` | Serverio adresas, kurį mato naršyklė |
| `GAME_SERVER_PORT` | `3001` | Serverio prievadas |
| `CORS_ORIGIN` | `http://localhost:3000,http://127.0.0.1:3000` | Leidžiami klientų adresai (per kablelį) |

## Struktūra

```
server/index.mjs          Socket.IO žaidimo serveris (kova, AI, cooldown'ai, grobis, parduotuvė)
src/app/                  Next.js puslapis, layout, globalus CSS (įskaitant HUD stilių)
src/components/           3D pasaulis, žaidėjo / monstrų / NPC modeliai, užrašai, parduotuvės langas
src/components/world/     Reljefas, dangus, miestas, augmenija (instancing), „blob“ šešėliai
src/components/hud/       Silkroad stiliaus sąsaja
src/lib/game-store.ts     Zustand būsena ir bendri tipai
src/lib/terrain.ts        Reljefo aukščio funkcija, miesto spindulys
src/lib/textures.ts       Procedūrinės tekstūros (žemė, grindinys, siena, stogas, dangus)
src/lib/world-config.ts   Klientui reikalingos pasaulio konstantos
```

Serverio konstantos (`TOWN_RADIUS`, parduotuvės padėtis, monstrų taškai) dubliuojamos
`src/lib/terrain.ts` ir `src/lib/world-config.ts` – keisdamas viename, pakeisk ir kitame.

## Komandos

```bash
npm run lint        # ESLint
npm run typecheck   # TypeScript
npm run build       # produkcinis Next.js build
```

## Užrašai ir mobų pasirinkimas
- Vardai, gyvybių juostos ir žalos skaičiai piešiami vienu 2D sluoksniu virš scenos (`src/components/nameplate-layer.tsx`), todėl tekstas visada ryškus.
- Mobą galima pasirinkti spustelėjus ant kūno, šalia jo arba ant jo užrašo (`src/lib/entity-registry.ts`). Dukart spustelėjus pradedama ataka.
- Kai mobas pradeda pulti žaidėją, serveris išsiunčia `combat:aggro` ir klientas jį automatiškai pažymi.
- F3 rodo FPS ir draw call'ų skydelį.

## Mobų elgsena (server/index.mjs, `MONSTER_STATS`)
Kiekvienas tipas turi savo agresijos nuotolį, greitį, smūgio nuotolį, atakos greitį ir žalą. Pastebėjęs žaidėją mobas ~0,65 s sustoja ir žiūri, tada puola.
