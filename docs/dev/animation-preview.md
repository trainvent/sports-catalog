# Push-up animation trial

Push-up pages have a 3D / Muscles view switch in the existing right preview.
The default 3D view uses a local OpenGym3D GLB. The muscle view retains the
existing sex preference and catalogue-backed highlights. The 3D asset is male
only and its caption says so; changing the muscle-map preference does not
pretend to change that asset.

The movement is a reference animation. Selecting Plate adds a procedural plate
to the back. Push-up handles adds a fixed grip for each supporting hand.
Other equipment, hand spacing, support height and resistance settings do not
yet change the movement. The preview does not validate configurations. Source vertex
colours are disabled so upstream muscle painting cannot be confused with our
catalogue facts.

`PushUpAnimation.astro` renders the controls; `animation-preview.ts` switches
views and dynamically imports `push-up-scene.ts`. Three.js and the 5.7 MiB GLB
are loaded only on pages that instantiate this preview. Rendering pauses while
the preview or document is hidden or the canvas is offscreen. Reduced motion
starts paused. WebGL/loading failure leaves the muscle view accessible. Static
HTML without JavaScript keeps the original muscle map.

The scene samples bounds over a full rep
for camera framing, and offers orbit/zoom, play/pause, seeking and reset view.
There is no remote runtime asset dependency or Blender requirement.

The existing unilateral preset drives `push-up-one-arm.ts`. The left hand
supports the body closer to the centre, the feet spread and the torso rolls
toward the supporting arm. The right hand follows the lower back and moves
clear of the optional plate. These adjustments are applied to the standard
clip and restored before each sample. The site hides hand spacing while only
one hand is in use. The original catalogue selection IDs remain unchanged.

The clip starts at the top and reaches its lowest chest position halfway
through. The eccentric field sets the lowering time and the concentric field
sets the press time. Playback and seeking share a normalized clip position,
so changing either duration preserves the current pose. Empty or invalid
values fall back to the standard time for that phase. The test checks the
turning point against the local GLB.

`push-up-props.ts` builds the plate with a centre hole. It attaches to the pinned
rig's `spine03` bone, with an offset measured from the skinned back over a full
repetition. The same renderer handles the prop during playback and seeking.
`exercise-tuner.ts` emits `configurationchange` with the resolved selections;
the preview updates the props for choices, presets and browser history, including
when settings change before loading finishes. The source GLB is unchanged.

The geometry test samples the actual asset at intermediate animation phases to
check body clearance, placement above the torso, motion and visibility. Browser
checks cover selection, removal, seeking, URL reload and view switching.

`push-up-handles.ts` builds two handles in the source model's coordinate frame.
The grasp is calibrated to the pinned model and the 32 mm grip. It mirrors
the wrist offset and individual finger poses across the hands, with the
thumb opposite the fingers. A two-segment
arm solver preserves upper/lower arm lengths and follows the original elbow
bend direction while keeping wrists on those targets. Wrist orientation is held
relative to the supports and finger curls are applied after source animation.
Before each animation update or seek, previous corrections are restored, so
the corrections do not accumulate. Removing handles switches back to flat hands
fitted to the floor. Contact tests sample a full rep under the renderer's model
rotation and check grip contact, fixed supports, segment lengths and removal.
They project the skinned hand triangles along the grip axis to detect cylinder
penetration and check that all five digits and the palm come within 1 mm.
Changing the rig or handle diameter requires rechecking the pose. There is
no runtime collision solver for other objects.

`push-up-contact.ts` places the floor using the skinned foot surfaces, rather
than the lowest vertex anywhere on the body. The latter was a fingertip in this
clip and left the feet about 11 cm above the grid. The toe joints are directed
forward along the floor, correcting the source clip's downward-pointed toes.
Candidate contact vertices are collected across the rep so per-frame grounding
only evaluates a small set. A rigid body tilt around the toe contact accounts
for hand-support height; vertical correction removes the source's small drift.
The arm solver then fits hands to the same floor or handles. Corrections are
restored before playback and seeking so they cannot accumulate. The source
leg shape and limb lengths are retained, with a different toe/contact pose.
Regression tests check both foot surfaces against the rendered floor, horizontal
toes, flat-hand or handle contact and skin clearance throughout the rep,
including switches between support modes. This is a visual adaptation,
not evidence that arbitrary exercise configurations are physically valid.

The exact downloaded asset hash, source snapshot, license evidence and license
notices are in `site/public/models/push-up/NOTICE.txt`. OpenGym3D's published
manifest marks this push-up as CC0 and its QA report passes. MakeHuman and
Mesh2Motion independently document CC0 for their model and motion assets. This
trial uses no paid pack or Mixamo files. Three.js is bundled through npm; its
MIT notice is included alongside the asset notices in the generated distribution.

Before expanding this trial, visually review the motion and test whether a
small set of hand/foot contact adjustments can support our configurations.
Do not treat a reference clip as evidence for newly composed configurations.
