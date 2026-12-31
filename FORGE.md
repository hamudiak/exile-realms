# Exile Realms • Flight and rendering update

This is a source update for hamudiak/exile-realms at commit
10835c8384eddd7beb2bbd25457647da55557a7b. It includes the earlier prop grid and adaptive resolution changes. The original project supplies the rest of the game.

## Install and verify

1. Start from a clean branch of the project. If you have local edits to the same files, merge them first.
2. Extract this archive into the folder containing package.json. Keep the src, public, art and tests paths intact.
3. Run the following with Node 24. The production build still works with the project's existing workflow.

```sh
npm ci
node tests/performance.mjs
node tests/forge.mjs
npm run build
npm run preview
```

Open the printed local URL with `?perf=1` appended. Choose guest play, select a class and move through the meadow. For a riding check, equip an owned dragon and press H or tap Ride. Try quick direction reversals, both dragon skills and repeated landing and mounting. Visit a crowded area and zoom out, then compare the same route at different presets. Test on a physical device after several minutes of warming up.

Every 30 frames the overlay shows mean FPS, the 95th percentile frame time, the last frame's WebGL draw calls and the adaptive 3D resolution scale. The frame budget at 60 FPS is 16.67 ms. A high p95 can reveal stutter even if the average looks good. Draw calls exclude the separate canvas and DOM layers. The percentage is relative to the preset and display caps. Remove the query parameter to hide the overlay.

## Blender and in-game models

Open art/Realms.blend with Blender 4.3.2 or later. Press Space in the timeline to play the flight cycle. Leave camera view with Numpad 0 and use Home to frame the full library. The studio camera and render visibility are set up for the three mounts. Enable the other collections for rendering to inspect the heroes, skeleton and wilderness assets. Hero and skeleton actions are organized as NLA tracks. The mounts use parented joints and the game drives their wing springs, turn banking, jaw and tail procedurally.

The game loads the exported GLBs under public/models/forge. The generator rebuilds both the Blender scene and the runtime files. Save manual edits elsewhere first.

```sh
blender -b -t 4 --python-exit-code 1 -P art/build.py
```

The game uses vertex colors, joined rigid parts and an instanced wilderness set. The 81 spell icons share one WebP atlas. The six mounted abilities reuse corresponding elemental art. The four surface textures share another atlas. Existing fallback art stays available for missing assets. Other enemy families, boss models, summons and interactive landmarks remain from the project.

## Performance tradeoffs

The renderer caps dynamic effect lights, disables gameplay MSAA and removes HUD backdrop blur. Under pressure it lowers resolution, then reduces fog, bloom, terrain movement, projected shadows and decorative cliff geometry. It restores quality gradually. This can soften edges. Combat ranges, cooldowns, collisions and damage are unchanged. Actual performance varies with the GPU, display, browser, scene density and device temperature.
