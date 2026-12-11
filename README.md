# City Surviv (India Surviv) — 2D Indian Cities Battle Royale

An instant-play, 60 FPS HTML5 Canvas 2D *Surviv.io*-inspired battle royale across **6 iconic Indian cities**, featuring non-climbable 2D illustrated landmarks, drivable regional vehicles, authentic fists-only starts, gear progression, and desktop + mobile touch controls.

## Playable City Maps
- **Hyderabad** — Charminar, Hussain Sagar & Buddha Island, HITEC City (Cyber Towers & IKEA), Durgam Cheruvu Cable Bridge, Golconda Fort, Uppal Stadium, Begumpet & RGIA Runways, *Hyderabad Metro*, *Deccan Heatwave*
- **Bengaluru** — Vidhana Soudha, Chinnaswamy Stadium, Lalbagh Glass House, Indiranagar, Koramangala, Whitefield ITPL, Electronic City, HAL Runway, *Namma Metro*, *Silk Board Storm*
- **Chennai** — Bay of Bengal coastline, Marina Beach Lighthouse, Chennai Central, Kapaleeshwarar Gopuram (Mylapore), Chepauk, T. Nagar, Tidel Park (OMR), *Chennai Metro*, *Bay of Bengal Cyclone*
- **Mumbai** — Arabian Sea peninsula, Gateway of India & Taj Palace, Bandra-Worli Sea Link, Marine Drive, Wankhede, CSMT, BKC, Juhu Beach, **Kaali-Peeli Taxis**, *Mumbai Local*, *Arabian Sea Monsoon*
- **Goa** — Arabian Sea beaches, Fort Aguada, Baga & Calangute Beach Shacks, Chapora Fort, Panjim Fontainhas, Old Goa Basilica, Atal Setu & Zuari bridges, Palolem Cove, *Konkan Coastal Squall*
- **Kolkata** — Hooghly River, Victoria Memorial, Howrah Bridge, Eden Gardens, Park Street, Salt Lake Sec V, Eco Park, Dum Dum Runway, **Yellow Ambassador Taxis**, *Kolkata Metro*, *Hooghly Nor'wester*

## Core Mechanics
- **Fists-Only Start:** All 48 combatants (you + 47 AI bots) start unarmed with `0` meds, `0` armor, and a `1x` scope. Bots actively hunt crates, punch them open, gear up, and use real line-of-sight cover checks.
- **Equipment & Tactical Loop:** Lvl 1–3 Helmets, Vests & Backpacks, `1x/2x/4x/8x` scopes, 8 weapons, Slot 4 bouncing **Mirchi Frag Grenades**, 4-segment **Chai Adrenaline** bar, shrinking crates, and scarce high-commitment healing (**Osmania Biscuit / Irani Chai / Dum Biryani**).
- **Live City Stats (`> 10` Filter):** Tracks active city populations via `/api/heartbeat` and displays only cities with more than 10 active players in the top-right stats card.
- **Performance:** Pure Canvas 2D with lazy `512×512` LRU terrain chunk caching (`~14–24` chunks in RAM), spatial hash grid culling, and floating dual thumbsticks + `Res: Eco/HD` toggle for phones.

## Quick Start

```bash
npm start
```

Open **http://localhost:8088** in your browser (or your LAN IP on mobile).

### Controls
- **Desktop:** `WASD` Move · `Mouse` Aim / Punch / Shoot · `1–4` Primary / Secondary / Fists / Frag · `F` Drive Vehicle / Swap Gun · `H` Honk Horn · `R` Reload · `5/6/8` Biscuit / Chai / Biryani · `Q` Cycle Scope · `M` Full City Map
- **Mobile:** Floating left move stick, right aim/auto-fire stick, tap minimap for full map, and dedicated action buttons.
