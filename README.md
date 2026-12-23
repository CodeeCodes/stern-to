# Stern To

A yacht docking game. Park a 50 metre yacht in berth 12 with two engines, a bow thruster, an anchor and two lines, without hitting anything. Play it at https://codeecodes.github.io/stern-to/

There are five levels in Monaco, Fort Lauderdale and Cape Town, and a daily challenge that is the same for everyone.

- `physics.js` how the yacht moves. Change the numbers in `handling` to change how it feels.
- `mooring.js` the anchor, its chain and the lines. Change `gear` to change how they behave.
- `levels.js` wind, current, berth size, the harbours and the daily challenge
- `draw.js` everything you see, `sound.js` everything you hear, `game.js` controls and scoring

Open `index.html` through any web server. Run the tests with `npm test`. They include a simple robot captain that has to dock on every level and on 30 daily challenges.
