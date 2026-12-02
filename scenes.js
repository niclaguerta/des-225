/*
  SCENES — each scene is a name (shown as the title at the top of the screen, and used in the
  gallery and photo file names) and a list of figures.
    icon:  a name from icons.js
    flip:  mirror the icon left/right
    h:     height (optional; default 210). Figures in one scene share the same floor.
    floor: where the floor is, in the icon's own units (its y in the original SVG). Use it to stand
           a figure on the bottom edge and let the rest go off screen.
    top:   the same for the top edge: anything above it goes off screen.
  By default, figures in a group are packed side by side, as close as they fit.

  sound: a file name in assets/sounds (without .mp3), played once when the scene starts. A list plays
    back to back; an item can be { name, at, from } to start it "at" seconds into the scene, skipping
    the first "from" seconds of the file.

  asDrawn: true keeps the figures exactly where the artwork placed them (spacing, heights and all),
  scaled together. Then floor / top go on the scene itself, in the artwork's units. A figure can
  also have its own floor; it's moved up or down so that line lands on the scene's floor.

  spacing (with asDrawn): below 1 slides the figures closer together so the group can be bigger.
    0.85 = hands and arms just touch; 0.75 and lower starts merging bodies together.

  bleed (0 to about 0.1) lets the outer ends of a wide group run off the left and right edges, like
    the horses' legs run off the bottom; that makes the whole scene bigger.

  stretch (with asDrawn): above 1 draws the figures that much taller without making them wider,
    e.g. 1.12 = 12% taller. For a wide group that can't get any bigger without running off the sides.

  fullWidth: true lets a wide, short scene use the whole screen width instead of keeping clear of
  the timer's column. Only use it when the figures stay well below the timer.
*/

const SCENES = [
  // Ordered so the number of people changes from scene to scene (1, 2, 3, 1, 4, 2, 3, 1, 3, 4, 3, 8);
  // the group of 8 designers closes each cycle
  // Solo scenes (Creative, Nurturing, Busy): one figure with its props, standing at full height
  // Very Creative
  { name: "Creative Problem-Solving", sound: "paint-strokes", boost: 3, asDrawn: true, floor: 797, figures: [{ icon: "painter" }] },
  // Floor across the widest part of the riders' feet (y = 597; the toe tips reach 612), so the feet
  // sit flat on the bottom edge. Like the old horse pose, the horses' legs go off screen.
  // Very Yeehaw
  { name: "Taking the Reins", sound: "yeehaw", asDrawn: true, fullWidth: true, floor: 597, spacing: 0.7, bleed: 0.06, figures: [
      { icon: "hatWaveRider" },
      { icon: "lassoRider" },
  ]},
  // Floor a few units above the soles' rounded bottoms (837), so every foot meets the edge flat
  // A trio: the pointing dancer was taken out, and the drinker slides over (dx) to close the gap
  // Very Responsible Adults
  { name: "Relationship Building and Networking", sound: "dubstep", asDrawn: true, fullWidth: true, floor: 833, spacing: 0.9, figures: [
      { icon: "bottleDrinker", dx: 350 },
      { icon: "handsUp" },
      { icon: "cupToast" },
  ]},
  // Very Nurturing
  { name: "Fostering Growth and Development", sound: "pouring-water", asDrawn: true, floor: 679, figures: [{ icon: "plantWaterer" }] },
  // Very Serious Athletes
  { name: "Goal-Oriented Performance", sound: "exertion-grunts", asDrawn: true, fullWidth: true, floor: 795, spacing: 0.8, figures: [
      { icon: "barbellLift" },
      { icon: "sideLunge" },
      { icon: "vSit" },
      { icon: "kneelingSideBend" },
  ]},
  // Like the cowboys: the floor runs across the widest part of the knights' feet in the stirrups
  // (y = 610; the toes reach 621), and the horses' legs go off screen
  // Very Chivalrous
  { name: "Interpersonal Conflict Resolution", sound: ["attack-grunt", { name: "sword-slice", at: 0.55, from: 0.2 }], asDrawn: true, fullWidth: true, floor: 610, spacing: 0.8, bleed: 0.15, figures: [
      { icon: "knightLeft" },
      { icon: "knightRight" },
  ]},
  // Each figure's floor sits just above its rounded soles, so every foot meets the edge flat
  // Very Outdoorsy
  { name: "Adaptability in Dynamic Environments", sound: ["bird-chirp", "water-splash"], asDrawn: true, fullWidth: true, floor: 813, spacing: 0.85, figures: [
      { icon: "golfer", floor: 812 },
      { icon: "hiker", floor: 814 },
      { icon: "angler", floor: 813 },
  ]},
  // Very Busy
  { name: "Administrative Proficiency", sound: "typing", asDrawn: true, floor: 679, figures: [{ icon: "deskWorker" }] },
  // Skier: rotated in icons.js so the skis lie level on the floor. The wheelchair's floor runs just
  // above the round bottoms of the big wheel and the small front wheel, so both meet the edge.
  // Very Sporty
  { name: "Commitment to Excellence", sound: "whistle", asDrawn: true, fullWidth: true, floor: 805, spacing: 0.89, figures: [
      { icon: "skier", floor: 802 },
      { icon: "boxer", floor: 805 },
      { icon: "wheelchairBaller", floor: 812 },
  ]},
  // The ghost's wavy hem is cut a little higher so it meets the floor across its width
  // Very Spooky
  { name: "Risk Assessment and Mitigation", sound: "wolf-howl", volume: 0.75, asDrawn: true, fullWidth: true, floor: 763, figures: [
      { icon: "witch", floor: 763 },
      { icon: "ghost", floor: 758 },
      { icon: "vampire", floor: 763 },
      { icon: "zombie", floor: 761 },
  ]},
  // Very Productive
  { name: "Resource and Time Management", sound: "vacuum", asDrawn: true, fullWidth: true, floor: 724, spacing: 0.95, figures: [
      { icon: "dishwasher", floor: 724 },
      { icon: "vacuumer", floor: 725 },
      { icon: "groceryCarrier", floor: 723 },
  ]},
  // One shape: the 8 designers touch in the artwork, so spacing can't squeeze them further.
  // bleed lets the two outer designers run partly off the sides so the group can be bigger.
  // Very Serious Designers
  { name: "Distinguished Design Professionals", sound: "yay", asDrawn: true, fullWidth: true, floor: 822, bleed: 0.08, stretch: 1.12, figures: [
      { icon: "designersGroup" },
  ]},
];
