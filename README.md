# Stickman Soccer

Arcade 7v7 stickman soccer that runs in the browser. No install and no build step.

## Modes

- **Friendly**: one 2-minute match
- **Cup**: quarterfinal, semifinal, final
- **Penalties**: a shootout against the computer or a friend
- **1v1**: play a friend online or on one keyboard
- **Career**: run a club across two divisions

## 1v1

Pick **1v1**, choose a match or a penalty shootout, then **Create game**, and send the link or code to a friend. It works between any two phones or computers. Two people can also share one keyboard: player 1 uses WASD, C, E, F, G, R, T, V and Left Shift, player 2 uses the arrow keys, L, K, O, I, U, J, comma and full stop.

Online games connect the two browsers directly with [PeerJS](https://peerjs.com) when the networks allow it. Otherwise the match runs through a free public message relay (HiveMQ, or EMQX as a backup), with a little more delay. Only game data is sent: teams, moves and the match state.

In a shootout, neither player can see where the other is aiming. The keeper dives the way they are aiming at the moment the ball is kicked.

## Career mode

Take over one of 12 teams or create your own club. Each season is 10 league matches, which you can play or simulate.

- Pick your seven and one of four formations. Player ratings change how they run, pass, shoot, tackle and save.
- Buy and sell players, choose a training focus and upgrade your facilities.
- The top two in Division 2 go up, and the bottom two in Division 1 go down.
- Progress saves in your browser on your device.

## Controls

On a phone or tablet, use the on-screen joystick and buttons: drag further to sprint, and hold Shoot for power. With a keyboard:

| Keys | Attacking | Defending |
| --- | --- | --- |
| WASD / arrows | Move and aim | Move |
| M / Space | Pass | Switch player |
| J / F | Shoot (hold for power) | Tackle |
| U / R | Finesse shot | |
| Y / T | Power shot | |
| L / K | Chip or cross | Slide tackle |
| I | Through ball | Press |
| E / Q | Skill move | Switch player |
| Shift / O / P | Sprint | Sprint |
| Esc / H | Pause / sound | Pause / sound |

### Match atmosphere

- The crowd reacts to play: it claps, sings, does the wave and jumps when its team scores.
- Scorers run to the corner and celebrate. Against the computer, press any action button to skip it.
- Each match gets a clear night, rain, snow or a sunset. Weather is only for looks.
- A commentator uses a voice already on your device. Turn it off from the pause menu, or press H to mute everything.
- Slow devices switch to a still crowd by themselves.

### Finesse and power shots

Hold the button and release it in the green zone, like a normal shot.

- **Finesse** is slower but accurate. It starts wide, then curls around defenders into the corner.
- **Power** is the fastest shot, and the keeper cannot hold it, so a save leaves a loose ball. It is less accurate, takes longer to charge and slows you down while charging.

Both also work on free kicks. The computer uses them too.

### Skill moves

Press Skill with the ball. The direction you hold picks the move:

- Towards goal: flick the ball over a defender
- Up or down: sidestep
- Back: spin turn
- No direction: stepover

A standing tackle into a skill move misses. A slide tackle can still stop any move except the flick. Each move uses some stamina.

### Fouls and free kicks

A slide tackle from beside or behind that reaches the player before the ball is a foul.

- Near goal, the defenders build a wall. Press up or down to move the target, then hold and release Shoot to curl the ball in. A soft shot hits the wall, and too much power goes over.
- Further out, restart with a pass, cross or shot.
- A foul in the box is a penalty.

## Files

- `index.html`: menus and match engine
- `career.js`, `career.css`: career mode
- `versus.js`, `versus.css`: 1v1 menus and online play
- `life.js`: crowd, officials, celebrations, weather, crowd noise and commentator
- `touch.css`: touch controls and phone layouts
- `art.png`: title artwork
