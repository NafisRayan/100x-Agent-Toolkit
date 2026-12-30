# Gallery: two briefs, two worlds, one process

Read this when: starting a world (after the brief, before the declare block), when the user gives you references,
or when you need to know what "done" looks like.

`assets/gallery/` holds frames from two worlds built with this skill and shipped in public, and `assets/gallery/range/` fourteen AI-generated direction frames (section 5). Both worlds were made by an agent
from a single written brief, both download no images, models or sound files, and both went through rounds of critique
against their references. Under each one: the brief that made it, the declare block the agent wrote,
the references it collected, and what the check caught.

They show two things:

- **The quality bar.** A world that reads as a real place at a real time of day in the first two seconds.
- **The range.** A photographic train ride at REALISM 9 and a handmade paper town at REALISM 4 share no palette, no
  ground and no technique. What stays the same is the process: one direction, real references, one system at a time,
  a check after each.

They are not a menu. Never move a gallery world's colours, layout or pieces into a different brief. Your direction,
palette and pieces come from your own brief and your own references.

## 1. From a brief to a world

1. **Read the brief** for the place, the time of day and weather, the one shot people should remember, the scale, the
   mood words, and anything that must or must not appear.
2. **Write the declare block** (SKILL.md section 0) and pick a direction from `art-directions.md`. A brief can need a
   custom direction built from two or three numbered ones; name them, as the train did.
3. **Collect references** that match each camera or system you will build, not just the general mood. Write down what
   each one is for.
4. **Turn the references into targets** in plain words, then build one system at a time and check each against them.

## 2. The Golden Line: `golden-line-*.jpg`

An endless steam train ride through countryside, from golden hour to dusk, with five cinematic cameras.
[Ride it](https://starknightt.github.io/golden-line/) · [code](https://github.com/StarKnightt/golden-line) ·
[the full brief, unedited](https://github.com/StarKnightt/golden-line/blob/master/PROMPT.md)

> build an endless cinematic train ride in the browser. everything made in code: train, terrain, trees, water, sky,
> sound. no image files, no 3d model files. the feeling: a beautiful old passenger train crossing the countryside at
> golden hour, like the opening shot of a movie. warm low sun, long shadows, haze in the valleys, light flickering
> through trees.

- **Declare.**
  - HERO SHOT: backlit locomotive, glowing steam plume, long shadows across wheat, hill layers fading into warm haze.
  - DIRECTION: custom "golden-hour rail" built from #9 Mountain valley and #3 layered valley mist, moving to #15
    lakeside evening and then blue hour.
  - DIALS: REALISM 9 · DENSITY 8 · LIFE 7.
- **References.** Ten freely licensed photos, one or more per camera: a drone-height side view of a steam train on a
  curved viaduct, a low trackside shot with backlit steam at sunset, a wide viaduct with the train small in the valley,
  a vintage carriage interior with sun patches on the seats, a train leaving a stone tunnel portal, valley haze layers
  from a train, wheat tips in gold haze, lit coach windows at dusk. Each one names what it is for ("shadows on the
  shaded hillside", "steam with peach-gold edges and a brown-grey core").
- **Frames.**
  - `golden-line-drone.jpg`: the hero shot. One low sun behind the plume, long shadows across the wheat, near grass,
    a train in the middle and hills fading into haze: near, middle, far.
  - `golden-line-window-seat.jpg`: the interior camera. Warm sun patches on the seats agree with the sun outside.
  - `golden-line-viaduct.jpg`: scale contrast. The train is small against the bridge and the valley; aerial
    perspective fades every layer toward the sun.
  - `golden-line-dusk.jpg`: the same world at blue hour. Lamps on, shadows lifted to blue, no pure black.
- **The check.** The first critic round found 11 major issues and the second 6. After that the loop was stopped and
  the build went to its final film, rendered frame by frame from the running build.

## 3. Paper Snow: `paper-snow-*.jpg`

A cozy browser game in a small American town made of paper, the morning after the first snow: roll a snowman, and the
town wakes up at sunrise. [Play it](https://starknightt.github.io/paper-snow/) ·
[code](https://github.com/StarKnightt/paper-snow) ·
[the full brief, unedited](https://github.com/StarKnightt/paper-snow/blob/main/PROMPT.md)

> build a cozy browser game called Paper Snow. ZERO downloaded assets: every model, texture and sound is generated in
> code. the feeling: the morning after the first snow in a small american town, made entirely of paper. like a
> handmade papercraft diorama come to life. soft blue-pink winter morning light, warm yellow lit windows, chimney
> smoke made of curled paper.

- **Declare.**
  - HERO SHOT: the kid in the red scarf and the dog beside the finished snowman, porch houses with lit windows behind,
    the paper sun over the hill, long blue shadows, paper flakes in the air.
  - DIRECTION: #11 Snowy village morning, paper edition (it also weighed #10 Quiet roadside at dawn and #3 Misty pine
    valley at sunrise).
  - DIALS: REALISM 4 · DENSITY 6 · LIFE 7.
- **References.** 25 freely licensed photos in five groups: paper dioramas, paper cut-outs, folded paper houses, paper
  grain in raking light, and snowy small-town streets in morning light. The targets taken from them included "cut
  edges are a paler line, never a dark outline" and "a fold is a clear tone step between two flat planes".
- **Frames.**
  - `paper-snow-sunrise.jpg`: the hero shot at the end of the game. One low sun, long blue shadows on the snow,
    warm windows against a cool ground.
  - `paper-snow-town.jpg`: the wide shot. Near pond, middle snowman, far houses and pines.
  - `paper-snow-close.jpg`: the close shot. Cut edges, folds and lit windows hold up near the camera.
- **The check.** Five critic rounds, a fresh critic each time: 7 major issues, then 4, 1, 1 and 0. Round 1 found that
  it read as low-poly 3D with a white wireframe, that the lit windows did not glow, and that "the dawn has no dawn".
  Round 2 found the paper grain looked like scratched ice and the sunrise was washed out. The last round: "No major
  issues... the final held frame is excellent."

## 4. Reference → result

The step that changed these builds most was the references. Here are real photos next to the frames they shaped. The
photos are in `assets/gallery/refs/` with their credits and licences in `refs/CREDITS.md`. For the train, the full list of
targets the agent wrote from its references, with sampled colours and proportions, is in `observations-example.md`.

| Reference photo | Built frame | What the agent took from it |
|---|---|---|
| ![](../assets/gallery/refs/golden-line-ref-drone-side.jpg) | ![](../assets/gallery/golden-line-drone.jpg) | Side light from a low sun, ochre lit slopes against olive-brown shade, a plume over half the frame wide and two to three times as thick as the train is tall. |
| ![](../assets/gallery/refs/golden-line-ref-viaduct.jpg) | ![](../assets/gallery/golden-line-viaduct.jpg) | The viaduct sweeping through the frame in a long curve, the train small against it, weathered masonry, dark pines with yellow birches. |
| ![](../assets/gallery/refs/golden-line-ref-carriage.jpg) | ![](../assets/gallery/golden-line-window-seat.jpg) | Slanted window-shaped sun patches on crimson seats, glossy mahogany, a cream ceiling with a warm bounce, windows far brighter than the room. |
| ![](../assets/gallery/refs/golden-line-ref-dusk.jpg) | ![](../assets/gallery/golden-line-dusk.jpg) | A sky that is still blue and lights every unlit surface blue, modest warm windows, the brightest point the headlamps, warm spill on the rails. |
| ![](../assets/gallery/refs/paper-snow-ref-porch-house.jpg) | ![](../assets/gallery/paper-snow-close.jpg) | Porch house proportions, a picket fence, snow sitting on every ledge. |
| ![](../assets/gallery/refs/paper-snow-ref-low-sun.jpg) | ![](../assets/gallery/paper-snow-sunrise.jpg) | A low winter sun on the pines and long blue shadows across the snow. |

The frame never copies the photo. It takes the light, the colour relationships and the proportions, and builds its own
world with them.

## 5. Range: other places in the same look

`assets/gallery/range/` holds fourteen more frames: **AI-generated direction frames, not builds.** No agent built these
worlds. They were made with an image model from the prompts below to show places this process can aim at beyond the
two builds above. Use them the way you use a reference: for light, colour and composition, never as a promise of what one
run will produce.

| Frame | The prompt it came from |
|---|---|
| ![](../assets/gallery/range/pine-lake-sunrise.jpg) | A misty pine lake at sunrise from ground level at the shoreline: low warm sun behind thin mist, reeds and wet stones close to the camera, a wooden dock in the middle distance, pine hills fading into pale haze. |
| ![](../assets/gallery/range/neon-street-rain.jpg) | A narrow city street after rain at night, eye level: neon in pink and teal reflected in puddles, steam from a grate close to the camera, a tram line and balconies fading into blue haze. |
| ![](../assets/gallery/range/alpine-village-blue-hour.jpg) | A small alpine village in snow at blue hour on a snowy lane: warm lit windows, a steaming chimney, a fence with snow caps close to the camera, pine slopes and a ridge fading into blue dusk. |
| ![](../assets/gallery/range/canyon-road-golden-hour.jpg) | A desert canyon road at golden hour from a low drone height: red sandstone with deep warm shadows, a two-lane road curving away, scrub and rocks close to the camera, far mesas in warm haze. |
| ![](../assets/gallery/range/tropical-cove.jpg) | A tropical cove at late morning from the beach: clear turquoise shallows over sand and dark reef, palm trunks and their shadows close to the camera, a green headland fading into bright haze. |
| ![](../assets/gallery/range/autumn-forest-path.jpg) | An autumn forest path in the morning at ground level: low sun rays through orange and gold beech leaves, fallen leaves and a mossy log close to the camera, the path curving into blue-grey mist. |
| ![](../assets/gallery/range/japanese-street-blue-hour.jpg) | An old Japanese street at blue hour after light rain, eye level: dark weathered townhouses with lattice fronts, a warm paper lantern and long reflections on damp stone, a potted maple and a wooden bucket close to the camera, the street bending away to a pagoda in blue haze. |
| ![](../assets/gallery/range/mediterranean-cliff-town.jpg) | A Mediterranean cliffside town in late morning sun from a stone terrace: limewashed walls in cream, faded pink and ochre, bougainvillea and a chipped blue railing close to the camera, steps winding down, small boats on clear water, the next headland fading into sea haze. |
| ![](../assets/gallery/range/jungle-trail-morning.jpg) | A jungle trail in the morning at ground level: soft sun shafts through a high canopy, a muddy path with a puddle, wet broad leaves with insect holes close to the camera, a mossy fallen trunk, a thin waterfall in the middle distance, trees fading into green-gold mist. |
| ![](../assets/gallery/range/summer-festival-dusk.jpg) | A summer festival lane at a shrine at dusk before the crowd arrives: strings of paper lanterns of uneven brightness, a worn wooden counter, wind chimes and grill steam close to the camera, a red torii gate in the middle distance, cedars against a violet-orange sky. |
| ![](../assets/gallery/range/savanna-golden-grass.jpg) | Savanna in golden grass in late afternoon from inside the grass: backlit seed heads close to the camera, a dry track, a wide acacia and small giraffes in the middle distance, low hills fading into warm haze. |
| ![](../assets/gallery/range/black-sand-beach.jpg) | A volcanic black-sand beach on an overcast morning: wet sand like a mirror with a thin lace of foam and round pebbles close to the camera, a wall of basalt columns, sea stacks in the middle distance, cliffs fading into grey-blue mist. |
| ![](../assets/gallery/range/wildflower-meadow-noon.jpg) | A wildflower meadow at spring noon, low among the flowers: poppies, daisies and buttercups with a bee close to the camera, a trodden path, an old fence and a lone oak in the middle distance, cloud shadows on hills fading into blue air. |
| ![](../assets/gallery/range/rainy-avenue-afternoon.jpg) | A tree-lined city avenue in afternoon rain from under a cafe awning: drops falling from the edge and a wet table close to the camera, flat grey daylight, soft headlights and spray, plane trees and old stone facades fading into pale rain. |

Every one of them keeps the rules in section 6: one light source, a named time of day, something close to the camera, and
far layers fading into haze.

## 6. What both have in common

- One sun, and every shadow, glow and fog tint agrees with it.
- A real time of day you can name from one frame.
- Near, middle and far in every hero frame.
- Shadows and darks that carry the sky's colour, never grey or black.
- References chosen per shot, not per mood, each with a written purpose.
- A check after every system, with fresh eyes, until the major list is empty.
