# Example: turning references into targets

Read this when: you have collected references and are about to write your observations (SKILL.md section 2).

This is the observation file the agent wrote for The Golden Line before building, unedited apart from this header. It is
the most important file behind that build. Every line names what the photo shows, in numbers where it can (hex colours
sampled from the photo, brightness ratios, proportions), and which reference it came from. The numbers in brackets are
the reference file numbers from that project. Some of those photos are in `assets/gallery/refs/`; the rest are credited
in `assets/gallery/refs/CREDITS.md` and in the project's own repo.

Write yours the same way: per shot and per system, in plain words with numbers, with what to avoid, and with a note when
a photo only helps with shape and not colour. Do not reuse these targets for a different brief.

---

The numbers in brackets are file numbers in this folder.

**About the colours.** Each hex is sampled from a region of the JPEG, usually its median. "Bright" means the mean of the brightest 10% of that region. These are final screen colours after sunlight, haze, exposure and camera processing. Compare them with finished rendered frames. Do not paste them in as material base colours. White balance differs between photos, so match the relationships (warm against cool, light against dark) before the exact values.

## Light and sky

1. **Sun direction.** The sun is low and comes from the side or from in front of the camera. Side light models every bump on a hill [01, 03]. Back light gives glowing edges and haze [02, 06, 07, 09]. Avoid flat light from behind the camera. Keep one sun direction for every shadow, highlight and haze glow in a frame.

2. **Lit and shaded land.** Sunlit slopes are ochre-gold: bright patches `#d8aa64`, overall `#6b5936` [01]. Shaded slopes are olive-brown `#4e4433` to `#3a342b` [01], or plum-brown `#2e2529` [03]. Shadows keep their colour and texture and are not neutral grey. In 01 the bright lit patches are about 2.5 times as bright on screen as the nearby shade. Light and shade fall in large irregular patches that follow the ridges and gullies.

3. **Long shadows.** Thin bare trees throw long, narrow, soft-edged stripes right across a meadow, away from the sun [06]. Lit grass between the stripes is yellow-gold `#9f781a`, bright `#bb9538`. The stripes drop to a darker olive-brown, so the ground reads as striped, not evenly lit.

4. **Golden-hour sky.** Around the sun the sky clips to warm white (`#fffdf0` to `#fffffd`) over a very wide soft area, with no hard-edged disc [06, 07]. It passes through cream-white `#edefed` and reaches pale blue `#97bfdb` only high up and far from the sun [06]. Golden hour is cream and pale gold, not a strong orange sky. With broken cloud, the blue gaps are soft `#aacded` and the cumulus is white with grey-blue undersides [01].

5. **Sunset sky.** From the bottom up: a peach-orange band `#f4b174` (bright `#ffc887`) low on the horizon, then pale cream-green `#d8dcce`, then soft grey-blue `#b5c1c4` [02]. The strong orange stays in the lower part of the sky. Near objects against it fall to near-black `#060906`.

## Haze and distance

6. **Layers toward the sun.** Each ridge is its own flatter, paler step [06]: near mountain dark warm brown `#594230`, middle mountain lifted grey-brown `#696256`, farthest mountain pale cream `#e7dbc5`, horizon almost white `#fffffd`. With distance, contrast and detail fade and the colour moves to the sky colour behind it. Valley floors and gaps between ridges are the haziest.

7. **Haze depends on view angle.** The same forested ridge glows gold `#cea348` near the sun and stays dark olive `#232218` well away from it [07]. Dust near the sun is bright gold `#fed173`. At the end of a tree-lined cutting the haze is warm cream `#fef3cc` [09]. One constant fog colour will look fake.

8. **Distance away from the sun.** Far land turns blue, not grey [10]: far hill `#5a7690`, far valley floor `#426585`, against near sunlit straw `#a09455` (bright `#f5e0a1`). Broad cloud shadows `#384754` alternate with lit ridges `#cabb9b` and separate the depth layers. This is a cooler afternoon photo, so use the structure and warm it for golden hour.

## Ground and plants

9. **Wheat, tip to root.** Lit ears are gold `#d6a84d` to `#bb8932`, the middle of the crop is brown-gold `#7a591c`, and the stem bases are almost black olive `#1a1506` [07]. Near the camera, single drooping ears and whiskers catch bright rims. At middle distance the field becomes a smoother gold sheet `#b08433` with fine grain. The green crop beyond it is clearly different, `#343405` to `#606612`.

10. **Several vegetation colours.** Rough meadow is ochre-olive `#58440d` with straw-gold tips `#8f6d17` over dark bases `#3e2f05` [01]. Broadleaf crowns are `#47480f` with lit sides `#7d8130` and deep gaps `#111101` [01]. Pines are much darker and cooler blue-green `#14222c`, with ragged pointed outlines [03]. Add a few yellow birches (`#8e7f0b`, bright `#c5b737`) and rust-brown bracken [03]. Trees clump at different heights, with bare ground between the clumps.

11. **Light through trees, and rails.** Leaves near the sun turn into a see-through orange-gold fringe, `#b2803e` to `#d9a559`, under a warm veil that lifts the dark parts [09]. Away from the glare, foliage is dark `#293414` to `#3d4420`, with only its sun-facing clumps lit (`#575b26` to `#9b9f68`) [05, 09]. Polished rail tops are thin, continuous bright lines (`#f1e9d7` [09], `#e5cea3` [05]) against grey ballast `#424241`.

## Train, bridge and tunnel

12. **Backlit steam.** Thin edges and wisps glow as bright as the sky or brighter, in peach-gold `#f6c9a3` to `#f9bf85` [02]. The thick core is darker than the sky, brown-grey `#685145`, with some cooler grey patches. The shape is lumpy billows on several scales. It starts narrow and dense at the chimney, then widens, tears and thins as it drifts back.

13. **Side-lit steam.** It is nearly white on the sun side (`#dadbdc`, bright `#f0f0ec`) with warm grey undersides `#b8b2a8` [01]. With a cooler white balance the lit side is blue-white, `#abb2d2` to `#d5ddf6` [03]. It has solid cauliflower volume with soft ragged edges, not flat round puffs. In 01 the plume is over half the frame wide and about 2 to 3 times as thick as the train is tall.

14. **Paint and metal.** Black locomotive paint reads near-black (`#070d06` to `#1c1a1f`), with crisp glossy streaks along the boiler and fine edges that reflect sky or sun (about `#87838b`) [01, 03]. In silhouette only a cool sheen remains on top of the boiler, `#2a3635` to `#4f595a` [02]. The red buffer beam is a small, strong accent. Coaches are deep crimson, `#923844` in light and `#5f091a` in shade, with thin lining, rows of separate windows, and dark roofs that flare almost white where light grazes them [03]. No photo here shows brass closely enough to sample it.

15. **Viaduct scale and framing.** Close wide shot [03]: the viaduct sweeps through the frame in a long curve, the drop from deck to ground looks about 8 to 10 times the visible coach height, one arch bay is a little shorter than one coach, and the parapet hides the lower part of the train. Huge-valley shot [10]: the train is only about 8% of frame width and under 2% of frame height, while about two dozen arches cover about 60% of the width, with layers of empty land in front and behind. The masonry is weathered grey (`#747068` lit, `#3b383a` inside the arches) with pale vertical water streaks and dark mossy tops [03]. In warm back light it turns brown `#614c3b` [06]. The bridge in 03 is concrete: use its shape, and give our stone bridge real block courses.

16. **Tunnel.** The mouth is a very dark blue-black `#10161d`, not pure black [05]. It is framed by cut stone blocks, warm tan where lit (bright `#b1968c`) and blue-grey in shade `#586d84`, with ivy and overhanging trees on top and at the sides. A clipped-white steam jet at the chimney turns into see-through blue-grey haze `#c3cfde` that hangs across the arch. Small warm headlamps show against the dark. This photo does not show blinding exit light. For that moment, borrow the wide white sun bloom, flare and lifted shadows from 06.

## Interior and dusk

17. **Carriage light.** Sun lands on the seats as slanted, window-shaped patches [04]. The patch is orange-salmon `#fca082` (hottest `#fcf9dc`), about twice as bright on screen as the same crimson fabric in shade, `#b33856`. Glossy mahogany is `#441715` with red-brown highlights `#6f302b`, the end wall is `#39201c`, and the floor is near-black `#1b181e`. The cream ceiling picks up a pink-red bounce, `#cbaca1`. Windows are almost white (`#f6f6f6`), far brighter than the room. Woven seat pattern, thick window frames and rounded edges give the scale. The view outside this window is a wall, so take only the interior from this photo, and warm the light for golden hour.

18. **Dusk lamps against the sky.** The sky is still clearly blue and lights every unlit surface blue, while the locomotive body sinks to navy-black `#080b17` [08]. Coach windows are a modest warm pale yellow, `#9a9a53` to `#acac70`: a little brighter than the sky on screen, but not blown out. Each pane and frame bar stays visible, and some windows are dimmer. A thin warm strip under the roof edge is brighter (`#d7c48f`). Headlamps are brightest, with near-white cores `#f8f8f4` and tight amber halos (`#8d5e21` to `#ad7518`). Warm light spills onto the front of the engine, nearby ballast and rails. The phone camera has over-saturated the sky (`#0084d8`), so use a deeper, softer blue.
