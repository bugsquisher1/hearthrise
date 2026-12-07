// src/render/fight-framing.js — THE FIGHT A HUNT CAMERA FRAMES (Tyler 2026-12-06: the camera frames the action).
// One number shared by the hunt view (which units count as the fight) and the world camera (world/core/camera.js
// fightLook leans toward them). It lives here, below both, so hunt-view never imports world (tests/layering.mjs).

/** Every standing monster and party member within this many tiles of the viewed hero is the fight. */
export const FIGHT_RADIUS_TILES = 7;
