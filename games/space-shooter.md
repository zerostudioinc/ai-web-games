## Space Shooter
Version: 1.2

### Instruction
Create a browser-based 2D game using Vite, TypeScript, and Phaser 3. The name of the game is Space Shooter. This is a replica of the famous space invader with additional functionality and gameplay.

Requirements:
- This is a replica of famous space invader with a twist.
- Landscape support. The different orientation will change the layout of the alien and defensive wall, playing in potrait mode will be more difficult due to the limited width the spacecraft can move, once the game starts in either potrait or landscpace, it cannot be changed.
- Bluetooth controller or keyboard directional (up/down/left/right or WASD) or touch directional pad.
- This is a single player game, the player can use any controller mode.
- About the aliens:
  - there will be a total of 50 alien ships
  - the placement of the alien ships will differ when playing in potrait or landscape mode.
- The player:
  - always starts in the middle of the area.
  - has 5 lives when starting the game. This might differ based on the difficuly mode being played.
  - starts with a single shot laser when they start a new life.
- The game:
  - The aliens will be raining down lasers in straight line. There are two types of aliens, a basic alient and a special alien.
  - The player can use the defensive wall as cover. The defensive wall can only take a certain amount of hit before it is destroy, it should slowly decay as it is being shot at.
  - The player shooting the defensive wall will also destory the wall, the decay will be half the speed of the alien shot.
  - One shot will destroy the basic alien, there will be special aliens that requires two shots and they are place randomly in the formation, they must be spread around. When an alien is destroy a power-up is dropped. The power-up is drop by random aliens, each level has 10 power-ups drop. The power-up should not drop on top of a defensive wall. The player spacecraft must be in position to consume the power-ups (this might differ based on difficulty mode).
  - The player power-ups should not carry over to the next level, it will reset on a new level.
  - The player spacecraft will also be destroy when hit by the alien shot, a life will be lose.
  - There are ten levels in the game, each level increment will make the alien shots rain down quicker with level 10 being the most challenging. Calculate the ideal shot speed rate for all the levels for normal difficulty.
- The type of power-up drops.
  - 3-Split Laser, a power where after a laser is shot, and when it goes pass the defesive wall line, the laser is split to three lasers to be able to shoot down three aliens. Drop Rate: Common
  - Slow Down, a power that slows down the alien movement by 50% for 5 seconds. Drop Rate: Common
  - Double Laser, a power that makes the player spacecraft laser double the power to enable it to destroy the special alien in one shot, the laser should be longer in look when the player gets this power. Drop Rate: Common
  - Freeze, a power that freezes the aliens in place, the alien will all turn to ice for 5 seconds. Drop Rate: Rare
  - Fortify, a power that repairs all the defensive wall back to the original state. Drop Rate: Very Rare
  - Guided Rocket, a power that changes the player spacecraft shot to a guided rocket that will always hit the alien target, a single shot of it will destroy basic or special alien, the power-up grants the player 3 rockets. Drop Rate: Very Rare
- Scoring:
  - The player is time on how long it takes to destroy all aliens, the quicker they shoot them down, the higher the score.
  - Figure out a way to calculate the score to give the player a score after each level, and the final score will be the sum of all score from each level.
  - There will be a high-score chart store for the top 5 scores for each difficulty mode.
- Dificulty Mode: Player have a difficulty selection with the choice of:
  - Easy
    - The player has 10 lives.
    - The alien shot speed is 50% speed of the normal rate.
    - The rate of power-ups drop is higher by 50% of the normal rate. All power-up drop will automatically go to the player spacecraft regardless of where they are position.
    - The defensive wall can take more hits, it can take up to 15 hits before being destroy. The player shooting the defesive wall will not destroy it.
    - Only 20% of the aliens are special aliens.
  - Normal
    - The player has 5 lives.
    - The alien shot speed and power-ups drops is at a normal rate. The player spacecraft must be in position to consume the power-up drops.
    - The defensive wall can take up to 10 hits before being destroyed.
    - 30% of the aliens are special aliens
  - Hard
    - The player has 3 lives.
    - The alien shot speed is 10% faster than the normal rate.
    - The rate of power-ups drop is the same as normal. The player spacecraft must be in position to consume the power-up drops.
    - The defensive wall can take up to 10 hits before being destroyed.
    - 30% of the aliens are special aliens
- Add an unlimited life mode for all difficulty levels. Add a toggle which is by default turned off on the difficult mode selection to enable unlimited life mode. When enabled, there should be no life count. The high score table should tracked that the score is from unlimited life with an asterisk next to the high score.
- Score, high score in localStorage, pause screen.
  - Keep a top 5 high score for each difficulty mode.
  - Show the top high score for each difficulty mode in the main menu.
  - Add a high score button on the top left of the screen to display the high scores for each difficulty mode.
- Game menu should have a return to home page button on the top right corner. The size of both high score and home button should be the same size.
- Clean modular structure: src/scenes, src/entities, src/systems, src/assets.
- Include npm scripts for dev, build, test, and preview.

Style:
- Overall make the game look nice, the menu should look pretty.
- Generate a nice spacecraft figure with movement animation.
- Generate a nice alien figure with basic and special alien to differentiate them clearly (the special alien will show sign of decay after being shot once before the second shot destroys it)
- The game background for each level will be the planets in our solar system displaying in the order from farthest to closest to the Sun:
  - start from pluto as the first level all the way to the sun, including pluto and the sun there should be 10 levels. The sun will be the final level.
- Each power-up should have different icons representing the power to enable the player to easily recognise each of the power-ups.