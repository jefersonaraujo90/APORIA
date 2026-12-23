FANTASY WEAPONS: FREE SAMPLE
============================

6 hand-picked fantasy weapons, each in TWO versions:

  HD          The original high-detail model with full-resolution textures (2K-4K PBR).
              Best for renders, cinematics, key art, close-up shots and baking.
              Delivered as GLB (opens in Blender, Godot, three.js; Unity via glTFast,
              Unreal via the glTF importer).
  GameReady   An optimized version (11,999-19,999 triangles) with clean new UVs and 2048 px PBR
              textures baked from the HD model. Ready for real-time games.

Six weapons taken from Fantasy Weapons Vol. 1 and Vol. 2, one of each kind. Try the quality before you buy.

Contents: 1 axe, 1 bow, 1 dagger, 1 shield, 1 staff, 1 sword.

FOLDERS
  HD/GLB                                      High-detail versions (GLB, textures embedded)
  GameReady/GLB, GameReady/FBX, GameReady/Textures   Optimized versions
  Previews/                                   Transparent PNG render of every weapon (usable as inventory icons)
  weapons_list.csv                            Size, triangle count and textures of every weapon

READY TO USE
  - Real-world scale in meters. The tip points up (+Y in glTF and FBX).
  - The pivot is on the hand grip, so you can attach the weapon to a hand bone with no offset.
    Shields are pivoted at their center, with the front facing +Z (glTF and FBX).
  - PBR metal/roughness. GameReady textures: _BaseColor, _MetallicRoughness (G = roughness,
    B = metallic), _Normal (OpenGL / +Y; in Unreal tick "Flip Green Channel") and _Emissive when the weapon glows.
  - GLB files carry everything connected. FBX files embed base color and normal maps; connect
    the _MetallicRoughness map by hand in Unity or Unreal if you want metal and roughness.

QUICK START
  Godot 4:  drag a .glb into the project and make it a child of a BoneAttachment3D on the hand bone.
  Unity:    drag the .fbx (or the .glb with glTFast) into Assets and assign the textures if needed.
  Unreal:   import the .fbx with "Import Textures" and "Import Materials" checked.
  Blender:  File > Import > glTF 2.0.

WEAPONS
  Skullcrusher War Axe         Axe         0.58 x 0.19 x 1.10 m
  Verdant Arc                  Bow         0.22 x 0.08 x 1.30 m
  Shadowfang Dagger            Dagger      0.09 x 0.04 x 0.50 m
  Ebon Skull Aegis             Shield      0.42 x 0.25 x 0.75 m
  Amethyst Thornstaff          Staff       0.21 x 0.16 x 1.60 m
  Pirate Cutlass               Sword       0.20 x 0.11 x 0.95 m

LICENSE
  See LICENSE.txt. In short: use them in unlimited personal and commercial projects. Do not
  resell or redistribute the files as assets.
