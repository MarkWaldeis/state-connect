# Mechanics inventory

This is an independent recreation. It does not copy official art, audio, logos, or store-listing text. Numeric balance is **not** published. The curves in `src/data/balance.ts` are approximations, not official live constants. A full clear with no overnight idle still sits around a day of active play, because excavators are serial and the nine earnable tickets cannot skip them all. Coin wait collapses once cities are upgraded. That length is in the spirit of players who described roughly a week for both continents, not a copied live-game table. Hour figures below are approximations from `npm run check:world`.

## Sources

Primary:

- Developer post, Azur Games / Yuriy Tsoy, 27 Dec 2022: https://azurgames.com/blog/how-a-pc-strategy-inspired-azur-games-to-develop-state-connect-a-mobile-hypercasual-game-that-generated-more-than-1-mln-revenue-for-several-months-in-a-row/
- Follow-up on the 2025 hybrid update, Masters of Gaming reprint of Tsoy, 12 Nov 2025: https://mastersingaming.com/2025/11/12/from-hypercasual-success-to-hybrid-growth-the-evolution-of-state-connect/
- App Store listing (features, IAP names, review quotes): https://apps.apple.com/us/app/state-connect-traffic-control/id1590353335
- Google Play listing: https://play.google.com/store/apps/details?id=com.TwinCrab.Motorpolia&hl=en
- Gamezebo strategy guide, 28 Jan 2022: https://www.gamezebo.com/walkthroughs/state-connect-strategy-guide-build-your-network-with-these-hints-tips-and-cheats-2/
- ChapterCheats reprint of that guide: https://www.chaptercheats.com/cheat/android/538716/state-connect-traffic-control/hint/158781
- Playplaygames how-to (version 1.24, early 2022): https://playplaygames.com/app/state_connect_traffic_control.html
- Player Q&A (Alaska soft-lock, keys, 100%): https://www.chaptercheats.com/qna/android/538716/state-connect-traffic-control-answers/235994 and https://www.chaptercheats.com/qna/android/538716/state-connect-traffic-control-answers/243453
- Reddit progress thread (cards, car levels, continent completion, road-cost advice, task prompts): https://www.reddit.com/r/MobileGaming/comments/18yu8qw/does_anyone_else_have_stateconnect_if_so_whats/
- Famobi catalog blurb (same drag-to-connect description): https://games.famobi.com/new-games/state-connect?technology=web

Conflicting and **not** followed as rules:

- 1001Games describes passive income per connection and five city levels: https://www.1001games.com/arcade/state-connect — this disagrees with the developer, who said each city has a fixed car count and extra roads do not create more cars.
- A search-engine summary claimed Europe unlocks at level 93. That number is **not** in the fetched pages. A 2025 App Store review says USA, Canada, Mexico, and Europe can all be finished, in about a week for that player.

Public detail is thin on exact prices, chest odds, the merge cost curve past "three level-1 cars make one level-2", and the Europe gate. Those gaps are called out below.

## What the original is

A calm idle road builder. The player swipes from city to city. Cars drive themselves and pay coins when they stop. Cities are upgraded so they spawn more cars and pay more. The early game had three bought stats at the bottom of the screen: car speed, income per stop, and experience. Experience opens neighboring territory. A 2025 update **replaced those three buttons** with a merge garage (three cars of one level become one car of the next). City upgrades were expanded from three levels to six. New regions show an excavator countdown. Players also open chests for passive inventory cards. There is no offline income. There is no lose screen. Ads and IAPs are monetization, not the toy.

## System by system

| Original system | Evidence | This build | Where |
| --- | --- | --- | --- |
| Swipe / drag from point to point to build a road | Azur 2022, store pages, Famobi | Implemented, mouse and touch | `src/game/app.ts` pointer handlers |
| Cars drive themselves along roads | Azur 2022 | Implemented | `src/game/sim.ts` |
| Coins when a car stops at a city | Gamezebo "income"; Azur "profit they bring for delivery" | Implemented. Pay is the destination city's profit | `cityProfit` in `src/game/economy.ts` |
| City upgrades increase car count and profit | Azur 2022; 2025 article says levels grew from 3 to 6 | Implemented, levels 0–6. Cars per city: 1, 2, 3, 4, 6, 8, 9. A public note of 9 cars on 3 cities, later tripled, is read as 3 per city early and 9 per city at level 6 | `vehicleCount`, `upgradeCost` |
| Three bottom upgrades: speed, income, XP | Azur 2022, Gamezebo. **Replaced** by merge in the 2025 article | Not sold as three buttons. Tempo, Lohn and Erfahrung are shown and all three rise with car tier, plus cards | HUD and garage in `src/ui/markup.ts` |
| Car merge, 3 of one level → next level | 2025 article. Players mention car levels around 28–29 | Visible board. One purchase adds one level-1 car at the current price. Three of a tier become one of the next, shown on the board. Price rises after that merge. Max buys only as many level-1 cars as the current price allows | `src/game/garage.ts`, `buyCars`, `mergeTier` |
| Experience opens neighboring territory | Gamezebo; Q&A "XP bar then expand" | Player level from delivery XP, scaled by car tier. Neighbors of tier 0–2 need level 1. Deeper regions need levels in the 20s, then about 40 to 76. Those thresholds are approximations | `xpNeed`, `requiredLevelForTier` |
| Keys from connecting a state's cities; some areas cost more keys | Playplaygames; Q&A; Lavender's answer | A region pays `COMPLETION_KEYS` (2) only when every intra-region pair has a road. A road into another region does not finish it. Near the start, the base price is 1; from the second ring out it is 2. Alaska, Hawaii, Yukon, the Northwest Territories and Iceland are 3. Nunavut is 4. Nothing costs 10–15. Ireland is free when Europe unlocks. Start keys are 5. Opening several regions before their meshes are finished adds a surcharge, capped at 6. `simulateKeyClear` must finish a careful route. On the current map that route's lowest key count is 2 and it ends at 6, without spending quest keys. A careless burst after eight finished regions stalls after three more openings (1 key left, next base price 3). Finishing those open meshes pays the keys back | `refreshCompletions`, `baseKeyCost`, `keyPrice` |
| Alaska as an early trap / soft-lock (next areas cost 10–15 keys) | Q&A threads from early 2022 | Not reproduced. That was a stuck state players called a bug. Alaska is still the upper-left, costlier region, but it connects onward | `src/data/world.ts` |
| Start area | One reinstall report: Washington | North America starts with Washington open | `START_NA` |
| Road price rises as you open states; open big states first | Reddit player advice | The multiplier is locked to the order in which **that** region opened, per continent. The first six openings double (1, 2, 4, 8, 16, 32). After that the multiplier climbs with the square of how many regions are already open on that continent. Later bills are higher, and coin wait for them collapses once cities are upgraded. A literal 2^n across ninety regions is not used. Opening Delaware does not change a Texas that was opened earlier. Roads only exist inside a region or between neighbor regions. Ordinary cross-region roads longer than `MAX_CROSS_DIST` (155) are rejected. Nunavut–Québec, Finland–Norway, and the Northwest Territories–Saskatchewan (Hay River–Prince Albert, cap 180), plus a few other long real borders, have a higher per-border cap because their towns sit far apart; Seattle–Miami is still rejected. Chihuahua–Sinaloa and Zacatecas–Guanajuato are neighbors, so Delicias–Los Mochis and Zacatecas–León can be built. Hawaii–California and Iceland–Britain stay ferry links. Alaska is not linked to Washington | `regionRoadMult`, `linkReason`, `LONG_BORDER_DIST` |
| Unlimited roads; a tested cap of 3 roads per city was rejected | Azur 2022 | Unlimited. Extra roads do not spawn extra cars | `sim.ts` |
| More roads do not multiply the car count | Azur 2022 | Matches. Cars belong to cities. Topology only changes routes and trip time | `sim.ts` |
| Road removal was added, then metrics fell | 2025 article ("we added it") | Abriss under Mehr. While it is on, a tap deletes the road. While it is off, a road tap does not delete. No refund. Keys are not revoked | `removeRoad`, `abriss` |
| Road upgrade | Asked for in 2022; the 2025 article does not say it shipped | Missing | — |
| Excavator countdown before a new region can be built; skip with an ad | 2025 article; players mention waits around 20 minutes | One excavator at a time, on either continent. Tier 1 is 3 minutes (Oregon). The timer then steps through 5, 7, 9, 12, 15, 18 minutes and sits at 20 from tier 8 up. Skip spends a ticket, not an ad. The starter pack gives one ticket. Quests give at most eight more, and only from "win a key" jobs after level 6, not from every city upgrade. Both continents keep counting | `digMinutes`, `startDig`, `skipDig`, `MAX_QUEST_TICKETS` |
| Inventory cards / chests / rarities | 2025 article; Reddit names nine cards; odds question unanswered (https://www.chaptercheats.com/qna/android/538716/state-connect-traffic-control-answers/266718) | Nine named cards. Odds and card values are **stand-ins**, labeled as such in the help: small chest 70/22/7/1, big chest 40/35/18/7. Rank-up costs `rank` duplicates. Effects are interpretations of the names | `src/data/cards.ts` |
| Rewarded "watch a video" for a quick upgrade or a pile of coins | Gamezebo; App Store reviews; 2025 "big gold reward ad" | No videos. A Bonus button grants coins on an 80s cooldown. Return after 2 minutes offers a ×3 crate of recent income, not ×3 of the whole balance and not offline accrual | `claimBonus`, `claimWelcome` |
| Return and "triple your coins" | Play Store review paraphrase in search snippets | Partial, see above | `WELCOME_GAP_MS` |
| No offline earnings | Playplaygames; App Store review ("you only accumulate money when the app is open") | Implemented. Hidden tabs and pause do not earn | `visibilitychange` in `app.ts` |
| Interstitial ads, often every new state and later on a short timer | Azur 2022; reviews (about every 45–90s) | Missing on purpose. Not part of the toy | — |
| No-ads IAP, crystal packs, Skip-It packs, $0.99 starter | App Store IAP list; 2025 article | No real-money store. Crystals and tickets are earned. One free starter claim replaces the $0.99 pack | `claimStarter` |
| Reset to play again | Azur 2022 | "Lauf zurücksetzen" clears the map, coins, level, garage, quests, income/sec smoothing, and the run's goals. Crystals that those goals paid are removed (not below zero). The card-collection goal stays with the cards, under "Sammlung", so an empty map does not show "Erste Straße" as done. "Alles löschen" wipes the browser save | `resetRun`, `resetAll` |
| Continents: USA, Canada, Alaska called out, Mexico, then Europe. Europe as a second map after a failed continent-select test | Azur 2022; 2025 review; 100% Q&A including Iceland | Outlines are simplified Natural Earth shapes projected offline into `src/data/geo.ts` (public domain, not hot-linked). Hawaii is an inset west of the mainland. Iceland keeps its place northwest of Ireland. Europe opens only when level is at least 45 **and** 70 North American regions are open. Both numbers are approximations. Digs, cars, and income on the other continent keep going when the camera switches | `src/data/geo.ts`, `checkEurope`, `stepSim` |
| 100% means every connection, not maxed upgrades | Q&A answer on the 93% North America report | Percent is intra-region city pairs that have a road, including still-locked regions. Upgrades and merge level do not count | `meshProgress` |
| "Dozens of levels", "more than a hundred cities" | Store pages | 133 regions, 394 cities, 288 NA pairs + 120 EU pairs | `npm run check:world` |
| Task prompts such as "gain 1 key" or "upgrade two cities" | Reddit. Daily quests were only planned in the 2022 post | Three Aufträge, only from types that can still be finished. Targets for roads and city upgrades are capped at what is still legal right now (a region has at most five cities). "Gewinne 1 Schlüssel" pays 1 key only while fewer than six quest keys have been earned. "Werte zwei Städte voll aus" tracks cities reaching level 6 and is not offered if fewer than two cities can still get there. "Binde neue Städte an" is not offered once every open city already has a road | `src/game/quests.ts` |
| Bright flat houses, trucks, pale grass, quiet locked land | Azur 2022 art notes | Original canvas drawing in that spirit. Not official assets | `src/game/render.ts` |
| Simple controls, phone first | Store pages | Pointer events, 48px targets, pinch zoom, no hover-only actions. German UI | `src/style.css`, `src/ui/markup.ts` |
| Tutorial | Not documented as a formal mode; the game is "very easy to control" | First-session steps, skippable | tutorial in `app.ts` |
| Pause, sound, restart | Needed to play; sound toggle is a normal setting, not a cited feature | Implemented | HUD and settings |
| Color-coded roads (red cars only to red houses) | 2025 article: "we might introduce" | Missing. Not described as shipped | — |
| Isometric city builder | 2025 article: tested, "didn't deliver much value" | Missing | — |
| Weather / seasons | 2022 article: wanted later | Missing | — |
| In-game cargo-market events | 2022 article: wanted later | Missing | — |
| Stars / fail state | Not found | Not invented. Running out of money is a wait, with a German explanation | upgrade/build failure toasts |
| Achievements as a product feature | Not found | A goal list of things the sources already treat as completion: first road, region, car levels, 25/50/100% maps, all cards | `src/game/milestones.ts` |

## What makes a long session

- 133 regions and 394 cities. Full clear means 408 intra-region roads.
- Excavators are serial. Tier 1 is 3:00. From tier 8 the wait is 20:00. Skipping Washington (already open) and Ireland (free with Europe), the sum is about **26.7 hours**. `npm run check:world` replays a full clear with each city's level, car count, and stop profit. Approximations, not a recording of a human session:
  - No upgrades, every dig skipped: about **12.83 hours**, all coin wait.
  - Every city upgraded once, when that step pays for itself within about 10 minutes, every dig skipped: about **4.18 hours** of coin wait.
  - Every city to level 6 on the same 10-minute rule, every dig skipped: about **0.11 hours** of coin wait.
  - The playable path spends all 9 earnable tickets (1 starter + 8 quest tickets) on the longest digs, upgrades every city to level 6, and takes the garage tier when it pays back within about 10 minutes. About **23.76 hours**: about **23.73 hours** dig wait and about **0.02 hours** coin wait. The check keeps this path at or above 10 hours.
- Coin wait collapses once cities are upgraded. Cars keep earning during the excavators that remain, so the ticket path adds almost no coin wait on top of those timers. Nine tickets cannot skip the whole queue. Scaling that dig wait by 0.7, a rough stand-in for a free rank-5 excavator card, is still about **16.6 hours**. The price still punishes opening a small region early, because that region's own multiplier is locked in.
- Europe waits for level 45 and 70 open North American regions. The last regions also wait on high levels (tier 9 needs level 76).
- There is no offline progress. Ads and IAP are not in this build. Session length comes from the excavator queue the nine tickets cannot clear.
- The drawn car cap is 4000, above 9 cars on every city (394 × 9 = 3546). Cars past that cap are not created and are not paid. Cars on the continent you are not looking at **are** simulated and paid; switching the camera does not stop the other map. A hidden tab or pause does not earn. The toll card is a separate per-road bonus, not a hidden convoy.

## Map

Shapes come from Natural Earth 10m admin-1 (United States, Canada, Mexico) and 50m admin-0 (Europe), simplified offline by `scripts/build-geo.mjs` into `src/data/geo.ts`. Cities use Natural Earth populated places, with a short manual list where a town was missing or the German name did not match. Hawaii is scaled and moved into the Pacific inset so the chain stays readable. Honolulu and Kailua sit on that inset. Sitka, whose town sits off the simplified mainland, gets a small island ring on the Alaska shape. Other cities are pulled back inside their own outline; on a tiny state the local spacing shrinks instead of shoving the town into a neighbor. `check:world` allows at most 1.25 world units of coastline slop and rejects towns sitting in another region or out at sea. It also rejects a neighbor border with no buildable road (ferries cover Hawaii and Iceland; Nunavut–Québec, Finland–Norway, and the Northwest Territories–Saskatchewan use a longer highway cap). A name anchor (`region.x/y`) must lie inside its own outline. The bounding-box center is moved onto the deepest part of the largest landmass when it falls in a neighbor or the sea; only a sliver narrower than 8 units may stay within 1.25 of the coast. Continent framing keeps the original circle center (`frameX/frameY`). Two outlines that share a contiguous run within 1.25 units for at least 30 units must be neighbors. That catches Chihuahua–Sinaloa and the Northwest Territories–Saskatchewan. Ontario–Ohio, Illinois–Michigan, Minnesota–Michigan, and British Columbia–Montana stay under 30 and are not linked. Zacatecas–Guanajuato only meet for a few units, below that cutoff, and are linked anyway so the short land touch can carry a road. Gómez Palacio and Lerdo are placed apart inside Durango so a coarse pointer can separate them. Delaware, Rhode Island, and DC must still frame on a 390×844 screen so coarse city hits do not overlap. At continent zoom, closed specks that share a fingertip open a German list instead of the nearest center. Washington's start view frames Seattle, Tacoma, and Olympia far enough apart that their labels are drawn.

## Honest gaps

- No ads, no real IAP, no forced interstitial breaks.
- Chest odds, the merge price curve, Europe's exact unlock, and every coin formula are unpublished stand-ins.
- Road doubling is literal only for the first six openings on a continent. After that the multiplier follows a square term. The ninetieth region is not a strict 2^n. With cities at level 6, skipping every dig leaves about 0.11 hours of coin wait.
- Completion pays 2 keys. Most later regions cost 2, a handful of remote ones cost 3 or 4, and an unfinished-mesh surcharge stops at 6. That is not the Alaska 10–15 key trap. Quest keys are capped at 6 for the whole run. The careful solver's minimum on this map is 2 keys left at the tightest purchase, and it finishes with 6. A careless opening spree can still hit 0 affordability; finishing the open meshes is the way back.
- Road upgrade, color-coded routes, weather, and the isometric city layer are not in this build.
- "Triple coins" on return is a crate, not a tripling of the bank.
- Reset keeps cards and the collection milestone. The 2022 reset was a full restart; how the 2025 card layer interacts with reset is not documented.
- Tiny regions (DC especially) stay geographically small. Zoom-to-region frames them; at continent zoom they are specks, which is the real outline rather than an enlarged blob. A tap that covers more than one closed speck opens a list.
