# SKYSTRIKE asset credits

Third-party sources: none. Models, textures and visual effects are generated procedurally in Blender from the project scripts.

The 15 effects in `assets/audio/` (two cannon takes, missile launch, explosion, flares, afterburner, roll, shield break, hull impact, vent, rearm, electrical discharge, phase shift, plasma flyby and servo switch) were generated with OpenAI Sound for Skystrike. Each clip was trimmed, faded and mixed down to 24 kHz mono PCM for in-game playback.

The soundtrack in `assets/music/` was made for Skystrike and finished in ChatGPT: `combat` with OpenAI Sound, the other five tracks with Gemini. `scripts/audio/pack_music.py` turned the masters into the game's MP3s and raised `patrol` by one semitone to fit `combat`.
