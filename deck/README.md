# VibePilot on the Steam Deck

[Polski](#po-polsku)

The game in a window of its own: one file (an AppImage, about 110 MB) that Steam starts like any other game. Version 0.1 does two things:

- **Play** opens the published game, full screen. A new version of the game is there at the next start; the app itself need not be downloaded again. After the first start with internet a copy stays on the Deck, and the game works without a network.
- **Test the controls** shows side by side what Steam gives to games and what the Deck's own controller sends: gyro, trackpads, back buttons.

The game does not use the gyro, trackpads and back buttons yet: that comes after the test on a real Deck. **So far the app has run only on a computer without a graphics card and without a real controller.**

## Install

1. Hold the power button → **Switch to Desktop**.
2. Download `VibePilot-Deck-0.1.0.AppImage` and move it to a folder where it can stay, for example `Home/Applications`.
3. Right-click it → **Properties → Permissions** → tick **Is executable** (the wording depends on the version).
4. Right-click it → **Add to Steam**. (Or in Steam: Games → Add a Non-Steam Game → Browse.)
5. Go back to Game Mode. It is in the Library under **Non-Steam**.
6. Before the first start: the controller icon on its page → choose the **Gamepad** template (or Gamepad with Mouse Trackpad).

In the app: d-pad and A, or a tap on the screen. In the game hold **View and Menu** for 2 seconds to go back to the app.

## When it does not start

- Properties → Launch options: `LD_PRELOAD= %command%` (starts it without Steam's overlay).
- In Desktop Mode, in Konsole: `./VibePilot-Deck-0.1.0.AppImage`. What it prints says why.
- "No gamepad yet": start it from Steam, not from the desktop, and check the template.

## Po polsku

Gra we własnym oknie: jeden plik (AppImage, około 110 MB), który Steam uruchamia jak każdą inną grę. **Graj** otwiera opublikowaną grę na pełnym ekranie, zawsze najnowszą; po pierwszym uruchomieniu z internetem działa też bez sieci. **Test kontrolek** pokazuje obok siebie to, co Steam daje grom, i to, co wysyła sam kontroler Decka: żyroskop, trackpady i tylne przyciski. Gra jeszcze ich nie używa.

1. Przytrzymaj przycisk zasilania → **Przełącz na pulpit** (Switch to Desktop).
2. Pobierz `VibePilot-Deck-0.1.0.AppImage` i przenieś go do folderu, w którym może zostać, na przykład `Applications` w katalogu domowym.
3. Prawy przycisk na pliku → **Właściwości → Uprawnienia** → zaznacz, że plik jest wykonywalny.
4. Prawy przycisk na pliku → **Add to Steam**. (Albo w Steamie: Gry → Dodaj grę spoza Steam → Przeglądaj).
5. Wróć do trybu gry. Aplikacja jest w Bibliotece, w zakładce **Spoza Steam**.
6. Przed pierwszym uruchomieniem: ikona kontrolera na stronie gry → szablon **Gamepad**.

Gdy się nie uruchamia: Właściwości → Opcje uruchamiania → `LD_PRELOAD= %command%`, a jeśli to nie pomoże, uruchom plik w Konsoli na pulpicie i przeczytaj, co wypisał.

## Working on it

```sh
cd deck
npm install && npx install-electron
npm start                 # VIBEPILOT_WINDOWED=1 for a window, VIBEPILOT_URL=http://localhost:8000/ for the game from this folder
npm run test:reports      # the reader of the controller (Node only)
npm test                  # and the app in a window; without a screen: xvfb-run -a -s "-screen 0 1280x800x24" npm test
npm run build             # dist/VibePilot-Deck-<version>.AppImage, on Linux
```

| File | What it does |
|---|---|
| `main.mjs` | The window, what each page may do, saving the report |
| `preload.cjs` | The calls the app's own page gets; in the game only the way back |
| `hidraw.mjs` | The controller read through the system, when WebHID does not work |
| `after-pack.mjs` | Makes the built app use X11 |
| `app/deckReport.js` | The layout of the controller's reports |
| `app/app.js`, `panel.js`, `words.js` | The start page and the controls test |

The dependencies here belong to the app alone: the game still has no build step.
