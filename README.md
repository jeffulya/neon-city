# Unstill

A fast swinging beat-em-up for phone and computer. Swing and pull yourself between towers, ride rails, fight on the ground and in mid-air, fire weapon powers, and pick upgrades between stages. There is a full run of sixteen stages, plus Explore, Swarm, Endless and Practice modes.

**Play:** https://jeffulya.github.io/neon-city/

## Install on a phone

- iPhone: open the link in Safari, tap Share, then Add to Home Screen.
- Android: open the link in Chrome, tap the menu, then Install app or Add to Home screen.

After the first launch it also works without internet.

## What is here

- The files at the top level are the finished game that the link serves.
- `source/` is the readable code. To rebuild after a change, from this folder:
  `npx esbuild source/js/main.js --bundle --minify --format=esm --target=safari15 --outfile=game.js`
  Then change the version name on line 2 of `sw.js`, so phones pick up the update. Styles for the installed game are in `game.css`.

Built with [three.js](https://threejs.org) (MIT). Lettering is Barlow Condensed (SIL Open Font License).
