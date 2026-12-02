/**
 * Acceptance board layouts copied verbatim from the tileset author's own preview pages
 * (`context/referencias/spitre/tileset/<env>/<env>_board.html`). Heights, terrain frames and
 * prop placements are theirs, so the atlas demo reproduces the supplied composition instead of
 * inventing one. Presentation only: nothing here defines collision, cover or sight rules.
 */
export interface AtlasBoardSpec {
  readonly heights: readonly (readonly number[])[];
  readonly frames: readonly (readonly string[])[];
  readonly props: readonly (readonly [string, number, number])[];
}

export const ATLAS_BOARDS: Readonly<Record<string, AtlasBoardSpec>> = {
  cave: {
    heights: [[0, 0, 0, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]],
    frames: [["stone_01", "mud_02", "stone_03", "stone_04", "stone_01", "stone_02"], ["stone_02", "mud_03", "stone_04", "stone_01", "stone_02", "stone_03"], ["stone_03", "mud_01", "stone_01", "stone_02", "stone_03", "stone_04"], ["water_01", "mud_02", "stone_02", "stone_03", "stone_04", "stone_01"], ["water_02", "mud_03", "stone_03", "stone_04", "stone_01", "stone_02"], ["water_03", "mud_01", "stone_04", "stone_01", "stone_02", "stone_03"]],
    props: [["stalagmite_01", 0, 0], ["rock_pillar_01", 5, 0], ["boulder_medium_01", 3, 0], ["stalagmite_02", 5, 2], ["brazier_lit_01", 2, 2], ["cage_01", 0, 2], ["crate_01", 2, 3], ["moss_patch_01", 3, 4], ["campfire_01", 4, 4], ["bones_01", 0, 5], ["mushroom_patch_01", 3, 5], ["goblin_banner_01", 2, 0], ["rock_small_01", 5, 4], ["chest_01", 4, 2]],
  },
  dungeon: {
    heights: [[0, 0, 0, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]],
    frames: [["flagstone_01", "cracked_02", "flagstone_03", "flagstone_04", "flagstone_01", "flagstone_02"], ["flagstone_02", "cracked_03", "flagstone_04", "flagstone_01", "flagstone_02", "flagstone_03"], ["flagstone_03", "cracked_01", "flagstone_01", "flagstone_02", "flagstone_03", "flagstone_04"], ["wood_01", "cracked_02", "flagstone_02", "flagstone_03", "flagstone_04", "flagstone_01"], ["wood_02", "cracked_03", "flagstone_03", "flagstone_04", "flagstone_01", "flagstone_02"], ["wood_03", "cracked_01", "flagstone_04", "flagstone_01", "flagstone_02", "flagstone_03"]],
    props: [["pillar_01", 0, 0], ["stone_arch_01", 5, 0], ["wall_torch_01", 3, 0], ["broken_pillar_01", 5, 2], ["brazier_01", 2, 2], ["barrel_01", 0, 2], ["crate_01", 2, 3], ["torn_rug_01", 3, 4], ["table_01", 4, 4], ["bones_01", 0, 5], ["stone_scatter_01", 3, 5], ["castle_banner_01", 2, 0], ["rubble_01", 5, 4], ["throne_01", 4, 2]],
  },
  mine: {
    heights: [[0, 0, 0, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]],
    frames: [["stone_01", "stone_02", "stone_03", "stone_04", "crystal_floor_01", "gold_floor_01"], ["stone_02", "stone_03", "stone_04", "stone_01", "stone_02", "crystal_floor_01"], ["stone_03", "stone_04", "wood_01", "wood_01", "wood_01", "wood_01"], ["water_01", "mud_02", "stone_02", "stone_03", "stone_04", "stone_01"], ["water_01", "mud_02", "stone_03", "stone_04", "stone_01", "stone_02"], ["water_01", "mud_02", "stone_04", "stone_01", "stone_02", "stone_03"]],
    props: [["mine_support_01", 2, 0], ["magic_forge_01", 5, 0], ["crystal_large_01", 5, 1], ["forge_01", 3, 0], ["rail_ne_01", 2, 2], ["rail_ne_01", 3, 2], ["crystal_cart_01", 4, 2], ["rail_ne_01", 5, 2], ["gold_ore_01", 0, 1], ["lantern_post_01", 1, 1], ["tent_01", 0, 2], ["crate_01", 4, 4], ["stalagmites_01", 0, 5], ["rune_column_01", 5, 3]],
  },
  ruins: {
    heights: [[0, 0, 0, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]],
    frames: [["grass_01", "dirt_02", "road_03", "road_01", "road_02", "road_03"], ["grass_02", "dirt_03", "road_01", "road_02", "road_03", "road_01"], ["grass_03", "dirt_01", "road_02", "road_03", "dirt_01", "grass_04"], ["grass_04", "dirt_02", "road_03", "road_01", "dirt_02", "grass_01"], ["grass_01", "dirt_03", "road_01", "road_02", "dirt_03", "grass_02"], ["grass_02", "dirt_01", "road_02", "road_03", "dirt_01", "grass_03"]],
    props: [["ruined_cottage_01", 4, 0], ["ivy_arch_01", 3, 1], ["broken_wall_left_01", 4, 2], ["dead_tree_01", 0, 1], ["tree_01", 0, 3], ["rubble_01", 4, 4], ["thorn_bush_01", 5, 3], ["mushrooms_01", 1, 2], ["broken_cart_01", 0, 5]],
  },
  village: {
    heights: [[0, 0, 0, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 1, 1, 2, 2], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0]],
    frames: [["grass_01", "dirt_02", "road_03", "road_01", "wood_02", "wood_03"], ["grass_02", "dirt_03", "road_01", "road_02", "wood_03", "wood_01"], ["grass_03", "dirt_01", "road_02", "road_03", "dirt_01", "grass_04"], ["grass_04", "dirt_02", "road_03", "road_01", "dirt_02", "grass_01"], ["grass_01", "dirt_03", "road_01", "road_02", "dirt_03", "grass_02"], ["grass_02", "dirt_01", "road_02", "road_03", "dirt_01", "grass_03"]],
    props: [["cottage_timber_01", 0, 0], ["tavern_01", 5, 0], ["market_stall_01", 4, 2], ["well_01", 1, 2], ["tree_01", 0, 3], ["fence_01", 0, 5], ["lantern_post_01", 3, 2], ["crate_01", 5, 3], ["vegetable_plot_01", 5, 5], ["flower_bush_01", 1, 5], ["notice_board_01", 4, 4]],
  },
};
