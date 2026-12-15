# wlily → Godot 4.7: rig audit and animation import guide

**Native check, 2026-12-11: the original-VRM/shared-library route has now been exercised in Godot 4.7.2 with vampire (`qketuki-1`).** All 46 clips import with 53 tracks each; native pose samples and rendered Idle/Walk/Dance checks were performed. This does not certify every avatar, the baked derivatives, spring physics, or a gameplay controller. [Native check receipt](data/godot-native-check.json).

**2026-12-14 · Troubleshooting:** [The timeline moves, but the character stands still](#the-timeline-moves-but-the-character-stands-still). The steps below reconstruct the 2026-12-11 test.

## The answer

The ten characters are **already rigged and skin-weighted**. They do not need automatic rig generation or a new skeleton. They contain no locomotion/action clips, so animation needs to come from a separate library or a deliberately baked derivative.

The useful distinction is **“rigged” versus “identical, fully validated humanoid targets.”**

- All ten originals pass the binary skin checks: valid joint indices, finite/nonnegative weights, nonzero weight sums and sums within `0.0001` of one. This covers **51,749 skinned primitive-vertex instances** (not a deduplicated vertex count).
- All ten contain the 17 VRM0 torso/head/arm/leg mappings audited here. Mapping indices are valid, mapped nodes are unique, and their nearest-mapped-ancestor relationships are consistent.
- **Godot 4.7’s profile marks LeftShoulder and RightShoulder required. Six characters do not map shoulders:** d5867, DJneko, Dona, fica2.0, lgui and k. Shoulders are optional in the VRM convention, so “VRM humanoid” does not mean “every Godot-required slot is populated.” Godot documents mapping warnings as non-blocking, but poses can differ. Do not invent shoulders or map an upper-arm bone twice to remove a warning. [1][3][9]
- **Dona needs a deliberate review:** its metadata maps `Hips→Armature`, `Spine→hips`, `Chest→spine`, `UpperChest→chest`. `Armature` is a common ancestor but is not in any skin joint list. The hierarchy is internally consistent; names alone do not prove a bad rig. The addon explicitly adds VRM humanoid/secondary nodes to an additional import-time skin, so this observation is **not evidence that the addon cannot import Dona**. Preserve this mapping until deformation and anatomical pivots are inspected. No correction has been made. [5]
- Fingers, toes, facial bones and UpperChest vary. “Missing” in the map means *not mapped as that humanoid role*, not necessarily that there is no relevant mesh or unlabelled bone.
- Every character has one spring-bone group. Multiple skin resources on a model are **not multiple character skeletons**: every skin table in each model uses the same source joint set. For example, Dona and i each have 15 skin tables, but each has one shared source joint graph.

Full counts: [RIG-SUMMARY.md](RIG-SUMMARY.md). Machine-readable audit: [rig-report.json](data/rig-report.json). All ten target maps are in [the combined bone-map file](downloads/bone-maps.json). These JSON maps are **reference data, not native Godot BoneMap resources**.

## The library actually acquired

Use the acquired file, not a similarly named newer download:

[AnimationLibrary_Godot_Standard.glb](downloads/AnimationLibrary_Godot_Standard.glb)

- Official Godot store **Standard-1.0**, download endpoint `44`.
- **46 embedded glTF clips, including `A_TPose`**, verified from the actual GLB JSON.
- Demonstration selection: `Idle_Loop`, `Walk_Loop`, `Jog_Fwd_Loop`, `Sprint_Loop`, `Dance_Loop`.
- The included `License.txt` explicitly says **CC0 1.0 Universal**.
- This is **not** the whole advertised 120+ animation pack, and **not** the current itch v3 edition. The public Quaternius page distinguishes the free Standard subset from larger paid editions. [10]

Exact source map, node indices, all clip names and the GLB SHA-256: [source-library-bone-map.json](downloads/source-library-bone-map.json). These 53 mapped source bones cover all 53 skin joints; only the profile’s Jaw and two Eye roles are absent.

## Recommended route: original `.vrm` + godot-vrm + shared AnimationLibrary

Use this when keeping expressions, VRM metadata, MToon handling and secondary motion matters. A plain glTF import does not interpret all of those VRM semantics.

The inspected addon is V-Sekai/godot-vrm at:

`e15199f980064028bfa4fbee5e70dddb82dd55c3`

Upstream says Godot 4.0 or newer; **the vampire/shared-library route has been exercised with Godot 4.7.2**. Source inspection verifies that its VRM0 path constructs `BoneMap` + `SkeletonProfileHumanoid`, converts VRM0 thumb roles correctly, rotates the VRM0 coordinate convention, normalizes bone axes/binds, creates or retains Root, and exposes a unique `%GeneralSkeleton`. It creates `AnimationPlayer` directly under the imported model root. [4][5][6]

### 1. Import one character first

In your Godot project:

1. Keep original ZIPs and original VRMs untouched. Work on copies in the chosen project.
2. Install the pinned addon’s **both** directories at exactly `addons/vrm` and `addons/Godot-MToon-Shader`. Enable both plugins in **Project Settings → Plugins**. Those folder names are referenced by generated resources; do not rename them. [4]
3. Copy a character’s original `.vrm` into the project. Start with **vampire (`qketuki-1`) or i (`i-1`)**, whose metadata includes both shoulders, before tackling Dona.
4. Inspect the imported scene: expect a unique `GeneralSkeleton`, `AnimationPlayer`, meshes/skins, and secondary-motion support. Confirm the character’s face and all accessories remain visible. For a full-body preview, review the VRM head-hiding setting; the addon has an `IgnoreHeadHiding` mode if first-person mesh processing is unwanted. [4]
5. Save an inherited scene for per-character setup, or instance it under an editable wrapper. **Do not replace the imported root’s VRM script** with the playback demonstration script below.
6. Compare textures, alpha/culling and proportions with the original browser viewer. Preserve extra tail/ear/hair/accessory bones; do not trim the target to only humanoid bones.

**Do not perform a second blind humanoid-remapping pass on the direct VRM route.** The addon has already done its own mapping and rest conversion. The supplied target JSON maps describe original pre-rename glTF node names; applying those original names after the addon renamed them would be wrong. Inspect the resulting normalized skeleton instead. [5][6]

### 2. Import the animation file as an AnimationLibrary, not a character scene

1. Copy `AnimationLibrary_Godot_Standard.glb` and its license into the project.
2. Select the GLB in the FileSystem dock. In the Import dock set **Import As → Animation Library**. Click **Reimport**, and restart **if prompted**. The documentation explicitly says the resulting resource is an `AnimationLibrary`, not a `PackedScene`. [2]
3. Open **Advanced…** (or double-click the GLB). Select its `Skeleton3D`.
4. Under **Retarget → Bone Map**, assign the supplied `Quaternius_Humanoid.bonemap.tres` (all 53 source bones mapped; Jaw and eyes stay empty). Alternatively create **BoneMap** and set its **Profile → SkeletonProfileHumanoid**, then check auto-mapping against the exact source table below and correct it manually where necessary. Auto-mapping guesses from names and is not a substitute for this check. [1]
5. Set **Bone Renamer → Rename Bones** on. Set **Unique Node** on and the skeleton name to **`GeneralSkeleton`**, matching the VRM targets.
6. For this source on **Godot 4.7.2**, set **Remove Tracks → Except Bone Transform OFF**, **Unimportant Positions OFF**, and **Unmapped Bones → None**. The tested combination of enabled removal options produced track-index errors and removed body rotations, leaving only two position tracks. Disabling this pass preserved the expected 53 tracks. This is a version-specific tested workaround, not a universal recommendation to keep every source track. Never apply cleanup indiscriminately to target accessory/expression animation. [12]
7. Use **Rest Fixer → Retarget Method → Overwrite Axis** (Godot 4.7’s label for it) to normalize bone rests, and **Normalize Position Tracks** to normalize motion against Hips height. Use **Apply Node Transform** when needed to bake the source skeleton’s node transform; inspect the preview because the docs warn about other scene objects. **Fix Silhouette** is for an A-pose or mismatched rest silhouette, not an automatic “always enable” switch. `A_TPose` being a clip does not by itself prove the skeleton’s rest pose. [1]
8. Reimport. With this import’s name-suffix processing, Godot exposes `Idle`, `Walk`, `Jog_Fwd`, `Sprint`, and `Dance` rather than the raw `_Loop` names. Confirm the actual names and loop modes in Godot. A green BoneMap in the open dialog is not enough: the `.glb.import` must reference it, and the generated tracks should use `%GeneralSkeleton:Hips`, not `DEF-hips`.

Rest normalization is essential: **matching bone names alone is not enough in Godot 4**, whose transform tracks include bone-rest transforms. [1]

**A shared profile does not manufacture missing bones.** Source-side **Unmapped Bones** removes roles not mapped on the source; it does not know which bones an individual target lacks. The library has shoulders, UpperChest, toes and full fingers, while many targets do not. Tracks to absent target bones may be unresolved and their motion contributions are not automatically guaranteed to transfer to another bone. For clean target-specific playback, inspect/filter a per-target library copy, or use a retarget/baking step that deliberately combines missing parent rotations into the surviving chain. Filtering alone suppresses a track; it does not preserve its motion. This is why the later visual checks, particularly shoulders and Dona, remain necessary.

### Exact Quaternius source map

Column one is the **profile slot**, column two is the actual bone name in the acquired GLB. Confirm the names as exposed by the importer; these are original glTF names, not an assertion that every importer preserves every punctuation character.

| Godot profile | Acquired GLB bone |
|---|---|
| Root | `root` (node 52, a real joint; **not** the `Rig` scene object) |
| Hips | `DEF-hips` |
| Spine | `DEF-spine.001` |
| Chest | `DEF-spine.002` |
| UpperChest | `DEF-spine.003` |
| Neck | `DEF-neck` |
| Head | `DEF-head` |
| LeftShoulder / RightShoulder | `DEF-shoulder.L` / `DEF-shoulder.R` |
| LeftUpperArm / RightUpperArm | `DEF-upper_arm.L` / `DEF-upper_arm.R` |
| LeftLowerArm / RightLowerArm | `DEF-forearm.L` / `DEF-forearm.R` |
| LeftHand / RightHand | `DEF-hand.L` / `DEF-hand.R` |
| LeftUpperLeg / RightUpperLeg | `DEF-thigh.L` / `DEF-thigh.R` |
| LeftLowerLeg / RightLowerLeg | `DEF-shin.L` / `DEF-shin.R` |
| LeftFoot / RightFoot | `DEF-foot.L` / `DEF-foot.R` |
| LeftToes / RightToes | `DEF-toe.L` / `DEF-toe.R` |

For both sides (`.L` = Left, `.R` = Right):

- Thumb **Metacarpal / Proximal / Distal** → `DEF-thumb.01` / `.02` / `.03`, plus side suffix.
- Index **Proximal / Intermediate / Distal** → `DEF-f_index.01` / `.02` / `.03`, plus side suffix.
- Middle → the same segments under `DEF-f_middle`.
- Ring → the same segments under `DEF-f_ring`.
- Little → the same segments under **`DEF-f_pinky`**.

For target VRM0 maps, note the different thumb convention: VRM0 `leftThumbProximal` maps to Godot `LeftThumbMetacarpal`, and VRM0 `leftThumbIntermediate` maps to Godot `LeftThumbProximal` (likewise right). The JSON target maps already implement the pinned addon’s conversion. [5]

### 3. Attach the imported library to the character’s player

1. In the inherited character scene select the imported **AnimationPlayer**.
2. In the animation panel choose **Animation → Manage Animations… → Load Library**.
3. Select the GLB **after it has been imported as Animation Library**. A `.glb` imported as Scene is a `PackedScene` and is rejected here; Godot’s source includes that exact error and tells you to switch import mode or extract animations. [7]
4. The library key initially comes from the filename. Rename that key to **`ual`** for the examples below. Preserve any existing VRM expression library; add this library rather than replacing everything.
5. Alternatively, use the library’s disk/save menu to **Save As** a native AnimationLibrary `.tres` or `.res`, then load that resource. A native file is optional, not a requirement to use the library-imported GLB. Do not select an individual Animation resource where a whole AnimationLibrary is expected.
6. Choose **`ual/Idle`** and play. Then try `ual/Walk`, `ual/Jog_Fwd`, `ual/Sprint`, and `ual/Dance`. Library names are part of playback keys; the bare `Idle` works only when the animation is in the default empty-name library. These are the normalized source-library names; the browser derivatives retain their own raw `_Loop` names. [8]

**Track paths and root scope:** expect normalized bone tracks such as `%GeneralSkeleton:Hips` or `%GeneralSkeleton:LeftUpperArm`. `AnimationPlayer.root_node` is the node from which track node paths resolve. With the addon-created player directly under the imported model, its default `..` is the model root and the correct owner scope for that model’s unique skeleton. If a player is moved outside the model instance, its relative root and the unique-name scope must be checked explicitly. A character remaining motionless despite a playing timeline often means unresolved track paths, not missing skin weights. Never rename `GeneralSkeleton` in only one of source and target. [1][6][8]

### The timeline moves, but the character stands still

Start with the original vampire VRM and the Standard-1.0 animation library. Preview `Walk` in the Animation panel without a controller. Use `ual/Walk` if you chose `ual`, or `AnimationLibrary_Godot_Standard/Walk` if you kept the file’s name. The baked scene GLBs use a different set of names. Leave the character, player placement and autoplay alone while you check the import.

**1. Look at a track, then check what Godot saved.** In our first test the player found `%GeneralSkeleton`, but 52 source bone names failed to bind. If the imported track still says `DEF-hips`, open the animation GLB’s **Advanced → Skeleton3D → Retarget → Bone Map**, assign [the native BoneMap](downloads/Quaternius_Humanoid.bonemap.tres) and reimport. Check the `.glb.import` beside the animation source. A green mapping in the dialog didn’t mean the file referenced it.

For this GLB, look under `[params]` → `_subresources` → `nodes` → `PATH:Rig/Skeleton3D` → `retarget/bone_map`. The supplied resource has a `SkeletonProfileHumanoid` and 53 populated mappings. Its `bonemap = null` line is normal. A missing profile **and** no mappings were the warning signs. After reimport, expect `%GeneralSkeleton:Hips`.

**2. Count the tracks even if the import succeeded.** After we fixed the map, Godot 4.7.2 returned exit code 0 but logged track-index errors. Only Root and Hips position tracks survived. The [4.7.2 track organizer](https://github.com/godotengine/godot/blob/4.7.2-stable/editor/import/3d/post_import_plugin_skeleton_track_organizer.cpp#L66-L143) can queue valid rotations for removal. Use all three settings on the source skeleton under **Remove Tracks**: **Except Bone Transform off, Unimportant Positions off, Unmapped Bones None**. Reimport and inspect `Walk` for arm and leg rotation tracks. The target for this particular pack is 46 clips with 53 tracks each.

**3. Check the player and refresh the preview.** Resolve `%GeneralSkeleton` from the player’s Root Node, then check each bone separately. A player under the model can use `..`; a sibling of a model named `qketuki-1` can use `../qketuki-1`. Both point to the same model. Vampire lacks optional UpperChest, LeftToes and RightToes. Those three missing bones don’t explain frozen arms. Let the editor rescan and reselect `Walk`. If the preview still has the old tracks, reimport the animation GLB once. A fresh engine process reading the corrected files cannot tell you what an already-open editor has in memory.

**4. Compare two poses.** Scrub `Walk` to 20% and 65% of the clip. On vampire, both elbows and knees should change pose. We measured [18 changed bones on Walk](data/godot-native-check.json). If the preview works but the game returns to frame zero before the clip ends, compare the clip name and playhead across state transitions. That’s a separate playback question; this test checked retargeting, not a fix for restarting playback.

#### How we reproduced the repair outside the game

Back up the import settings and close Advanced Import before making changes outside the editor. We copied the VRM, both addons, the animation GLB, its import settings and the map into a minimal project without gameplay autoloads. We tested the original settings first. In the copy we loaded the `.glb.import` with Godot’s `ConfigFile`, loaded the `.tres` as a `BoneMap`, checked its profile and mappings, and assigned the resource itself at the skeleton entry above. Let Godot serialize its own resource reference rather than copying another project’s UID.

These are the values we checked **inside that skeleton entry**, not additional top-level keys to paste into `[params]`:

```text
retarget/bone_renamer/rename_bones = true
retarget/bone_renamer/unique_node/make_unique = true
retarget/bone_renamer/unique_node/skeleton_name = GeneralSkeleton
retarget/remove_tracks/except_bone_transform = false
retarget/remove_tracks/unimportant_positions = false
retarget/remove_tracks/unmapped_bones = 0
retarget/rest_fixer/retarget_method = 1  (Overwrite Axis)
retarget/rest_fixer/normalize_position_tracks = true
retarget/rest_fixer/fix_silhouette/enable = false
```

We saved, reimported with `godot --headless --editor --path <test-project> --import` and checked the log and the generated library. For each clip we reset the skeleton, started playback in manual mode, then called `seek(time, true)` and `advance(0.0)` at 20% and 65% of its duration. We compared bone positions and rotations. Before measuring angles, we checked that `min(length(q1 - q2), length(q1 + q2))` exceeded `0.00001`: `q` and `-q` describe the same rotation. We repeated the check with the installed assets and inspected native Idle, Walk and Dance stills. Use your own reimport to rebuild the library; don’t copy another project’s `.godot` cache.

### Optional tiny playback demonstration (NOT executed in Godot)

To try this example, attach the script to a **new wrapper Node3D**, not the imported VRM root. Assign `model` to the imported VRM instance. Assign `library` to the GLB already imported as AnimationLibrary, or to its saved `.tres`/`.res`. These exported assignments are deliberate setup points, not invented project paths.

```gdscript
extends Node3D

@export var model: Node3D
@export var library: AnimationLibrary
@export var clip: StringName = &"Idle"

func _ready() -> void:
    if model == null or library == null:
        push_error("Assign the VRM instance and imported AnimationLibrary.")
        return
    var player := model.get_node_or_null("AnimationPlayer") as AnimationPlayer
    var skeleton := model.get_node_or_null("%GeneralSkeleton") as Skeleton3D
    if player == null or skeleton == null:
        push_error("Check the imported VRM player and unique skeleton.")
        return
    player.root_node = NodePath("..") # Player is a direct child of model.
    if not player.has_animation_library(&"ual"):
        if player.add_animation_library(&"ual", library) != OK:
            push_error("Could not add the animation library.")
            return
    var key := StringName("ual/" + String(clip))
    if not player.has_animation(key):
        push_error("Missing clip: " + String(key))
        print(player.get_animation_list())
        return
    player.play(key)
```

The node names are backed by the pinned addon’s implementation. The APIs and library-qualified playback key are backed by Godot’s class docs. **This is not a claim that the script has been parsed, run, or rendered in Godot.** [6][8]

## Alternative: native `.glb` scene path

### Plain copy of an original VRM

A VRM0 file is a GLB container with a VRM extension. A **copy** with a `.glb` extension can use Godot’s standard glTF importer without the VRM0 addon path. Keep the original unchanged; renaming is not conversion and does not magically create animations.

On this path the standard glTF mesh, skin, morph targets, textures and supported glTF materials remain usable, but you lose automatic interpretation of VRM humanoid metadata, expression presets, spring physics, first-person flags and VRM-specific material semantics. Use the matching `bone-maps/<model-id>.json` to create the target BoneMap manually. Then normalize target bone names/rests and unique `GeneralSkeleton` like the animation source. Leave target accessory bones intact.

The original files use `KHR_materials_unlit`. Preserve their textured/unshaded appearance, alpha, culling and vertex colors rather than substituting a lit gray material. The VRM addon explicitly handles that extension and subsequently handles VRM materials, including MToon; direct VRM and a plain unlit fallback can therefore differ visually. Compare rather than promising pixel-identical results. [5]

### Per-character derivative with five already baked clips

The motion workbench supplies ten derived GLBs, each with the five clips already targeted to its own bones. Import a derivative as **Scene**, not Animation Library, for a simple self-contained preview. Play the clips from that imported scene’s AnimationPlayer. Do not add another retarget pass merely because the file contains humanoid bones: the tracks have already been baked for that target.

That is a convenience alternative, not proof of native Godot import compatibility, nor a replacement for the VRM features above. Browser playback or successful GLB parsing does not verify Godot rendering, material behavior, springs or playback. The published retarget manifest records the ten derivatives and fifty browser-tested model/clip combinations. None has been imported into Godot in this session. Costume intersections, especially heq’s sharp hip folds and k’s gloves, remain visible; fingers retain their original local poses.

## Native result and remaining Godot checks

On 2026-12-11, Godot 4.7.2 loaded the installed original vampire VRM and the corrected shared library: 46 clips, 53 tracks per clip, zero unresolved node paths. Forty-two clips changed bone poses between the sampled times; `A_TPose` and the three pistol-aim clips held their poses at those samples. The model lacks optional UpperChest and both Toes mappings, so those three tracks do not bind. Native Idle/Walk/Dance captures showed changing limbs without obvious main-body detachment or extreme stretching. These are pose/binding checks and still captures, not a full controller, loop-polish or spring-physics acceptance test.

A sibling `AnimationPlayer` was also checked with its root pointing at the model instance: `%GeneralSkeleton` resolves there. The player does not have to be moved merely because it is outside the imported subtree.

Remaining checks for a production roster:

1. Start with vampire or i, one scene, one copy of the library, no character controller.
2. Confirm the import has textures/alpha/accessories and no import/script errors.
3. Inspect mapped bones, rest pose, common `GeneralSkeleton` name and resolvable track paths.
4. Exercise all five clips; inspect wrists, elbows, knees, feet, head and clothing through a full loop. Check loop boundaries, body height and stride. Root-motion extraction/controller movement is separate work; simply playing a clip does not implement a moving character controller.
5. Repeat for all ten. Count ten actual rendered checks, not one successful import extrapolated to ten.
6. Review six shoulder-less targets for lost shoulder contribution; review optional toes/fingers and mismatched UpperChest independently. Review Dona without silently altering its source map.
7. On the direct VRM path, separately test expression blends and spring/accessory motion. A generic humanoid library will not author tail/ear/hair actions; secondary simulation is a different system.
8. Keep the acceptance result labelled **Godot-tested** only after real engine output and rendered evidence exist.

**Do not use `.vrma` as a supposed shortcut here:** at the pinned revision, `VRMC_vrm_animation.gd` is a four-line stub ending in `pass`, its registration is commented out, and the README lists humanoid AnimationLibrary import/export via VRMA as future work. [4][11]

## Evidence and reproducibility

The [rig report](data/rig-report.json), [target/source maps](downloads/bone-maps.json), [retarget manifest](data/retarget-manifest.json), and [animation-source receipt](data/animation-source.json) keep measured findings separate from the engine checks still to do. Raw source captures and reproducible auditing/baking scripts are retained on SPL. The browser bake was produced outside Godot; the later native check is separately recorded in [godot-native-check.json](data/godot-native-check.json).

[12] [Godot 4.7.2 skeleton track organizer source](https://github.com/godotengine/godot/blob/4.7.2-stable/editor/import/3d/post_import_plugin_skeleton_track_organizer.cpp#L83-L143): the inspected fall-through and duplicate removals match the observed track loss.

### Primary references

[1] [Godot 4.7 stable: Retargeting 3D Skeletons](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/retargeting_3d_skeletons.html) — BoneMap, cleanup, unique skeleton, rest/position normalization, mapping warnings.

[2] [Godot 4.7 stable: Import configuration → Using animation libraries](https://docs.godotengine.org/en/stable/tutorials/assets_pipeline/importing_3d_scenes/import_configuration.html#using-animation-libraries) — AnimationLibrary versus PackedScene; Reimport/restart when prompted.

[3] [Godot 4.7 source: SkeletonProfileHumanoid](https://github.com/godotengine/godot/blob/4.7-stable/scene/resources/skeleton_profile.cpp#L476-L857), particularly [LeftShoulder required](https://github.com/godotengine/godot/blob/4.7-stable/scene/resources/skeleton_profile.cpp#L559-L564), and [profile class reference](https://docs.godotengine.org/en/stable/classes/class_skeletonprofilehumanoid.html).

[4] [godot-vrm pinned README](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/README.md) and [actual VRM importer](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/import_vrm.gd#L14-L50).

[5] [VRM0 mapping and import implementation](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/vrm_extension.gd#L893-L971); [thumb mapping](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/vrm_constants.gd#L62-L69); [unlit processing](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/vrm_extension.gd#L62-L69) followed by [VRM material conversion](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/vrm_extension.gd#L264-L295).

[6] [Retarget implementation: Root, GeneralSkeleton, rest axes, skin binds, motion scale](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/vrm_utils.gd#L159-L353), and [actual AnimationPlayer name/location](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/vrm_extension.gd#L947-L960).

[7] Godot 4.7 editor source: [Manage Animations menu](https://github.com/godotengine/godot/blob/4.7-stable/editor/animation/animation_player_editor_plugin.cpp#L2142), [Load Library and PackedScene rejection](https://github.com/godotengine/godot/blob/4.7-stable/editor/animation/animation_library_editor.cpp#L359-L414), [Load Library button](https://github.com/godotengine/godot/blob/4.7-stable/editor/animation/animation_library_editor.cpp#L993-L995).

[8] [AnimationPlayer](https://docs.godotengine.org/en/stable/classes/class_animationplayer.html), [AnimationMixer.root_node](https://docs.godotengine.org/en/stable/classes/class_animationmixer.html#class-animationmixer-property-root-node), [AnimationMixer.add_animation_library](https://docs.godotengine.org/en/stable/classes/class_animationmixer.html#class-animationmixer-method-add-animation-library), [BoneMap](https://docs.godotengine.org/en/stable/classes/class_bonemap.html).

[9] [VRM humanoid overview](https://vrm.dev/en/univrm/humanoid/humanoid_overview/) — core chains, optional shoulders/fingers/toes, humanoid selection independent of skin joints.

[10] [Quaternius official pack page](https://quaternius.com/packs/universalanimationlibrary.html); [acquired official Standard download](https://store.godotengine.org/asset/quaternius/universal-animation-library/download/44/); [included CC0 licence](downloads/Quaternius-LICENSE.txt) and [source receipt](data/animation-source.json).

[11] [Pinned VRMA stub](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/1.0/VRMC_vrm_animation.gd) and [commented registration](https://github.com/V-Sekai/godot-vrm/blob/e15199f980064028bfa4fbee5e70dddb82dd55c3/addons/vrm/plugin.gd#L202-L210).
