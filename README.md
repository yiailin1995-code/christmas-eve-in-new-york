# Christmas Eve in New York

[简体中文](README.zh.md) · **[Open the live site](https://new-york-christmas-eve.vercel.app)** (multiplayer) · [GitHub Pages version](https://yiailin1995-code.github.io/christmas-eve-in-new-york/) (single player)

![The Rockefeller Center Christmas tree at night, rebuilt in 3D](assets/preview-en.jpg)

A 3D walk around the Rockefeller Center Christmas tree that runs in the browser, on phones and computers. Dress up, stroll through the plaza in the snow, watch the tree lighting and fireworks, pose with friends and save a postcard.

- **No build step and nothing to install.** Plain ES modules, with three.js and supabase-js included.
- **Models made by code.** People, clothes, buildings and the tree are generated. Photos are used only for the main entrance and the shop windows.
- **Music and sound.** Public domain carols are played live with Web Audio.
- **Multiplayer is optional.** It is off until you connect your own Supabase project.
- **English and Simplified Chinese.**

## Run it

```bash
git clone https://github.com/yiailin1995-code/christmas-eve-in-new-york.git
cd christmas-eve-in-new-york
python3 -m http.server 5199 --bind 127.0.0.1
```

Open http://localhost:5199. Add `?lang=en` or `?lang=zh` to choose a language, and `?q=low`, `?q=mid` or `?q=high` to choose the quality.

## Turn on multiplayer

1. Create a [Supabase](https://supabase.com) project and run [supabase/schema.sql](supabase/schema.sql) once in its SQL editor.
2. Put the project URL and the **publishable** key in [src/config.js](src/config.js). Never put a secret key there, because every visitor can read this file.
3. Reload. The number of people online appears once you enter the plaza.

A plaza holds 16 people and a new one opens when it is full. Names, outfits and positions go to others in the same plaza and are not stored in the database.

## Put it online

Upload the folder to any static host, at the root of a domain or in a subfolder. GitHub Pages works as is: in your fork, open Settings → Pages and deploy from the `main` branch.

Page addresses for search engines and link previews point to the live site above. To use your own, change `origin` in `tools/site.mjs`, then run:

```bash
node tools/site.mjs
node tools/check-site.mjs
```

## Find your way around

| Path | What is in it |
| --- | --- |
| `src/main.js` | Quality levels, camera, input, photo output and the main loop |
| `src/tree.js`, `src/ceremony.js`, `src/fireworks.js` | The tree, its lighting and the fireworks |
| `src/plaza.js`, `src/rink.js`, `src/city.js`, `src/tower.js`, `src/saks.js` | The plaza, ice rink and buildings |
| `src/avatar.js`, `src/cloth.js`, `src/hair.js` | People, clothes and hair |
| `src/photo.js`, `src/freecam.js`, `src/views.js` | Photo spots, free camera and viewpoints |
| `src/net.js`, `src/others.js` | Multiplayer |
| `src/music.js`, `src/bang.js`, `src/shutter.js` | Music and sounds |
| `tools/` | Model and page generators. `node tools/bake.mjs` rebuilds `assets/figures.bin` in about two minutes |

Notes on the real places behind each part of the scene are in [docs/scene-notes.zh.md](docs/scene-notes.zh.md) (Chinese).

## License

The code is under the [MIT License](LICENSE). Photos, sounds and libraries keep their own licenses, listed in [THIRD_PARTY.md](THIRD_PARTY.md). The entrance photo by Tony Hisgett is CC BY 2.0, so keep `credits.html` and its credit when you publish a copy.

This is an unofficial fan project, not affiliated with Rockefeller Center, Saks Fifth Avenue or any other organization shown in the scene.
