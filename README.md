# Velvet Roast — Virtual Cafe & Jazz Bar

An HTML + Three.js virtual hangout cafe styled like a cozy Starbucks-meets-old-brown-bar with slow-paced jazz, shady booths, an NPC bartender, a movie/screen-share screen, and stickman avatars with live circular webcam heads.

## Features (First Draft)
- **Two-Floor Cafe Layout**
  - **Massive Entrance Booth** seating **10 people** right at the entrance.
  - **Narrow central hallway** dividing the cafe into two cozy wings.
  - **8 shady ground-floor booths** + **4 first-floor mezzanine booths**, each with procedural vintage framed pictures.
  - **Stairway** leading up to the first-floor loft overlooking the bar and screen.
- **NPC Bartender (Arthur)** on the right side of the cafe serving coffee (Double Espresso, Caramel Latte, Midnight Mocha, Emerald Matcha), beer (Amber Lager, Midnight Stout, Golden Haze IPA), and classics (Old Fashioned, Jazz Night Toddy).
- **Movie / Screen-Sharing Screen** mounted right next to the bartender — share your browser tab/screen (`getDisplayMedia`), play a direct MP4/WebM URL, or enjoy the built-in noir reel.
- **Stickman Avatars with Circular Live Video Heads** — grant camera & mic permission and your live circular video feed sticks onto your stickman's head with a speaking indicator ring. Deny/disable camera to use a cozy initials avatar instead.
- **Slow-Paced Jazz Audio** — procedurally synthesized in Web Audio API (~68 BPM chords, walking bass, brushed percussion, plus glass clink & sip sounds).
- **Vintage Indie Motion Feel** — defaults to a stylized 100ms stepped motion feel (`Motion: Vintage (100ms)`) with a live toggle to switch to smooth 60fps.
- **Zero-Backend Multiplayer** — powered by PeerJS WebRTC. Click **Invite Friend** to copy a shareable `#room=XXXX` link so friends join your exact room with live video/mic, chat, and synced positions.

## Controls
- **WASD / Arrow Keys**: Walk around (and up the stairs)
- **Drag Mouse**: Look around
- **Click any booth chair / bar stool**: Sit down
- **E** (or click Arthur / **Order Drink**): Open bar menu
- **Space** (or **Sip**): Take a sip of your coffee or beer

## Running Locally
Because ES modules require HTTP, serve the folder with any static server:
```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080`.
