# Compact rig audit

All 10 original VRM models are skinned, weighted humanoids; zero embedded glTF clips. 51,749 skinned primitive-vertex instances passed actual JOINTS_0/WEIGHTS_0 byte checks. Original ZIP and member hashes match the collection receipts. No engine import/playback was run.

| Character (ID) | Skin tables | Shared joint count | Humanoid entries | Godot-required slots missing |
|---|---:|---:|---:|---|
| d5867 (`0000ik-1`) | 5 | 50 | 47 | LeftShoulder, RightShoulder |
| akumA (`akuma-1`) | 1 | 75 | 29 | None |
| DJneko (`djkst-1`) | 4 | 119 | 23 | LeftShoulder, RightShoulder |
| ドーナツ3dモデル (`dona-1`) | 15 | 87 | 30 | LeftShoulder, RightShoulder |
| fica2.0 (`fica2.0-1`) | 2 | 58 | 47 | LeftShoulder, RightShoulder |
| i (`i-1`) | 15 | 54 | 45 | None |
| lgui (`ivuy-1`) | 2 | 33 | 23 | LeftShoulder, RightShoulder |
| k (`k-1`) | 6 | 62 | 17 | LeftShoulder, RightShoulder |
| heq (`kugt-1`) | 5 | 34 | 23 | None |
| vampire (`qketuki-1`) | 3 | 65 | 49 | None |

Every skin table in a given model uses the same joint set; all are rooted in one shared source graph per model. These counts are NOT counts of separate character skeletons.

All ten contain the 17 VRM0 core mappings used in this audit (torso/head plus arm/leg chains). Godot 4.7 SkeletonProfileHumanoid separately marks shoulders required; six models omit both shoulder mappings. A warning is not necessarily a fatal import error. Do not claim all ten have a complete Godot profile.

Dona: Hips→Armature, Spine→hips, Chest→spine, UpperChest→chest. Armature is not in any skin joint list, although it is the common ancestor. The mapped hierarchy is structurally consistent. This is not proof of an error or permission to “fix” it. Review its anatomical pivots and deformation first.

All have one spring-bone group. Optional toes, fingers, face bones and UpperChest vary; see each complete JSON map. No positive vertex weight on a mapped control/ancestor is not itself an invalid rig.

Library: 46 clips in acquired Standard-1.0 GLB, including A_TPose. Chosen demo: Idle_Loop, Walk_Loop, Jog_Fwd_Loop, Sprint_Loop, Dance_Loop. CC0 file verified. Its 53 actual skin joints all map to SkeletonProfileHumanoid; only Jaw, LeftEye and RightEye are absent.

See GODOT-GUIDE.md, data/rig-report.json, downloads/source-library-bone-map.json and downloads/bone-maps.json.
