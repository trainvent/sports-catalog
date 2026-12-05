# Push-up animation trial

Push-up pages have a 3D / Muscles view switch in the existing right preview.
The default 3D view uses a local OpenGym3D GLB. The muscle view retains the
existing sex preference and catalogue-backed highlights. The 3D asset is male
only and its caption says so; changing the muscle-map preference does not
pretend to change that asset.

The movement is a reference animation. Selecting Plate adds a procedural plate
to the back; Push-up handles adds fixed grips and adapts both arms and hands to
them. Other equipment, hand spacing, support height, laterality, resistance and
tempo settings do not yet change the movement. Its visible caption states that
coverage. It does not validate configurations. Source vertex
colours are disabled so upstream muscle painting cannot be confused with our
catalogue facts.

`PushUpAnimation.astro` renders the controls; `animation-preview.ts` switches
views and dynamically imports `push-up-scene.ts`. Three.js and the 5.7 MiB GLB
are loaded only on pages that instantiate this preview. Rendering pauses while
the preview or document is hidden or the canvas is offscreen. Reduced motion
starts paused. WebGL/loading failure leaves the muscle view accessible. Static
HTML without JavaScript keeps the original muscle map.

The scene plays both exported animation tracks, samples bounds over a full rep
for camera framing, and offers orbit/zoom, play/pause, seeking and reset view.
There is no remote runtime asset dependency or Blender requirement.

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
It fits a grip target to each curled hand at the reference pose. A two-segment
arm solver preserves upper/lower arm lengths and follows the original elbow
bend direction while keeping wrists on those targets. Wrist orientation is held
relative to the supports and finger curls are applied after source animation.
Before each animation update or seek, previous corrections are restored, so
the corrections do not accumulate. Removing handles restores the reference pose.
The torso and feet retain their source trajectories. Contact tests sample a full
rep under the renderer's model rotation and check grip contact, fixed supports,
segment lengths, unaffected torso/feet and removal. This is a visual adaptation,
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
