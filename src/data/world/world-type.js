// ════════════════════════════════════════════════════════════════════════
// src/data/world/world-type.js — THE WORLD'S OWN TYPE: the letters the World draws on its art (visual program #5, type).
//
// Tyler's visual program (2026-12-06) item 5, "interface readability and typography": the game must read as handcrafted and be
// known from a screenshot without its logo. Every mark the World draws is pixel art on one grid (ART_DIRECTION §2) except its
// words: names, damage, heals and XP were a smooth web face laid over the sprites, the one thing on the canvas not made of the
// World's pixels. These faces are drawn ON the art grid, one glyph pixel to one art pixel, so a name over a hero is the same
// stuff as the hero: whole pixels, the same density at every zoom, a one-art-px dark ring as every sprite has (§4).
// Windows keep Cinzel and Alegreya Sans (§10): a pixel face only stays crisp at whole multiples of its grid, which a canvas
// can promise and a window's text cannot (the 2026-10-15 A/B: Pixelify Sans at the 14.5 px floor doubled its stems).
//
// Drawn for Hearthrise, not taken from a font (2026-12-10, lane/visual-type): no licence to carry, nothing bought.
//
// THE FACES (the art px; one glyph pixel = one art px, drawn by src/render/world-type.js):
//   plate  names, titles, signposts, the words a float says (an ability, a loot line, "Level 6"). Proportional, 1 px stems:
//          caps and ascenders 7 rows, lowercase 5 (rows 2 to 6), descenders 2 more, so every line stands on one baseline
//   bold   a blow's, a heal's or XP's number and the bleed badge's ×n: 2 px stems on the same 7 row cap, so a number reads at a
//          glance over a moving fight
//   big    a heavy blow's number (hunt-vfx.js HIT_WEIGHT): the bold figures 10 rows tall, about 1.4 times, never a scaled bold
// A glyph is its rows from the face's top row down, '#' ink and '.' clear, every row the glyph's width; rows it leaves off at
// the foot are clear. A face's `space` is a word space's clear columns; `track` the clear columns between two glyphs. The
// ring (`outline`) is drawn around the whole line, so the clear column between two letters reads as the ring's dark.
// A face carries the letters the World's words use and no more (a glyph needs a word that shows it, as an item needs a use):
// hero names are [A-Za-z0-9 _'’.-] (2026-10-11-name-moderation.sql), titles [A-Za-z' -], and the monster, item, ability, hunt,
// deed and sign rows add ',', ':', '!', '(', ')' and '×'; townsfolk lines add '?' and the marked letters of Portuguese and Polish; the ellipsis ends a name too long for the hero preview. A data row
// that brings a new letter turns tests/world-type.mjs WT-COVER red until it is drawn here. A character a face lacks is never
// guessed at: src/render/world-type.js typeCovers says so and the caller draws that text in its old face.
// tests/world-type.mjs holds the shapes (widths, rows, every word the World can show covered); --sheet renders every glyph.
// PURE ESM. Data only.
// ════════════════════════════════════════════════════════════════════════

const face = (o) => Object.freeze(Object.assign(o, { glyphs: Object.freeze(o.glyphs) }));

export const WORLD_TYPE = Object.freeze({
  /* the ring around every line, art px (the sprites' one dark outline, ART_DIRECTION §4) */
  outline: 1,
  faces: Object.freeze({
    plate: face({
      rows: 9, cap: 7, track: 1, space: 2,
      glyphs: {
        A: '.###. #...# #...# ##### #...# #...# #...#',
        B: '####. #...# #...# ####. #...# #...# ####.',
        C: '.###. #...# #.... #.... #.... #...# .###.',
        D: '####. #...# #...# #...# #...# #...# ####.',
        E: '##### #.... #.... ####. #.... #.... #####',
        F: '##### #.... #.... ####. #.... #.... #....',
        G: '.###. #...# #.... #..## #...# #...# .###.',
        H: '#...# #...# #...# ##### #...# #...# #...#',
        I: '### .#. .#. .#. .#. .#. ###',
        J: '.### ...# ...# ...# ...# #..# .##.',
        K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
        L: '#... #... #... #... #... #... ####',
        M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
        N: '#...# #...# ##..# #.#.# #..## #...# #...#',
        O: '.###. #...# #...# #...# #...# #...# .###.',
        P: '####. #...# #...# ####. #.... #.... #....',
        Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
        R: '####. #...# #...# ####. #.#.. #..#. #...#',
        S: '.###. #...# #.... .###. ....# #...# .###.',
        T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
        U: '#...# #...# #...# #...# #...# #...# .###.',
        V: '#...# #...# #...# #...# .#.#. .#.#. ..#..',
        W: '#...# #...# #...# #.#.# #.#.# ##.## #...#',
        X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
        Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
        Z: '##### ....# ...#. ..#.. .#... #.... #####',
        a: '.... .... .##. ...# .### #..# .###',
        b: '#... #... ###. #..# #..# #..# ###.',
        c: '... ... .## #.. #.. #.. .##',
        d: '...# ...# .### #..# #..# #..# .###',
        e: '.... .... .##. #..# #### #... .###',
        f: '.## #.. ### #.. #.. #.. #..',
        g: '.... .... .### #..# #..# #..# .### ...# ###.',
        h: '#... #... ###. #..# #..# #..# #..#',
        i: '# . # # # # #',
        j: '.# .. .# .# .# .# .# .# #.',
        k: '#... #... #..# #.#. ##.. #.#. #..#',
        l: '# # # # # # #',
        m: '..... ..... ####. #.#.# #.#.# #.#.# #.#.#',
        n: '.... .... ###. #..# #..# #..# #..#',
        o: '.... .... .##. #..# #..# #..# .##.',
        p: '.... .... ###. #..# #..# #..# ###. #... #...',
        q: '.... .... .### #..# #..# #..# .### ...# ...#',
        r: '.... .... #.## ##.. #... #... #...',
        s: '.... .... .### #... .##. ...# ###.',
        t: '... .#. ### .#. .#. .#. ..#',
        u: '.... .... #..# #..# #..# #..# .###',
        v: '..... ..... #...# #...# .#.#. .#.#. ..#..',
        w: '..... ..... #...# #...# #.#.# #.#.# .#.#.',
        x: '.... .... #..# #..# .##. #..# #..#',
        y: '.... .... #..# #..# #..# #..# .### ...# .##.',
        z: '.... .... #### ...# .##. #... ####',
        0: '.##. #..# #..# #..# #..# #..# .##.',
        1: '.#. ##. .#. .#. .#. .#. ###',
        2: '.##. #..# ...# ..#. .#.. #... ####',
        3: '###. ...# ...# .##. ...# ...# ###.',
        4: '#..# #..# #..# #### ...# ...# ...#',
        5: '#### #... #... ###. ...# ...# ###.',
        6: '.##. #... #... ###. #..# #..# .##.',
        7: '#### ...# ...# ..#. .#.. .#.. .#..',
        8: '.##. #..# #..# .##. #..# #..# .##.',
        9: '.##. #..# #..# .### ...# ...# .##.',
        '.': '. . . . . . #',
        ',': '.. .. .. .. .. .. .# #.',
        ':': '. . . # . . #',
        '!': '# # # # # . #',
        '?': '.###. #...# ....# ...#. ..#.. ..... ..#..',
        /* the letters a townsperson's lines bring in Portuguese and Polish (src/data/text people.say_*), each its plain letter with its mark on the top rows */
        á: '..#. .#.. .##. ...# .### #..# .###',
        ã: '.#.# #.#. .##. ...# .### #..# .###',
        ç: '... ... .## #.. #.. #.. .## .#. #..',
        ó: '..#. .#.. .##. #..# #..# #..# .##.',
        ą: '.... .... .##. ...# .### #..# .### ..#. ..##',
        ę: '.... .... .##. #..# #### #... .### ..#. ..##',
        ł: '.#. .#. .## .#. ##. .#. .#.',
        ń: '..#. .#.. ###. #..# #..# #..# #..#',
        ś: '..#. .#.. .### #... .##. ...# ###.',
        ź: '..#. .#.. #### ...# .##. #... ####',
        ż: '.#.. .... #### ...# .##. #... ####',
        "'": '# #',
        '’': '.# #.',
        '-': '... ... ... ... ###',
        '×': '... ... ... #.# .#. #.#',
        '(': '.# #. #. #. #. #. .#',
        ')': '#. .# .# .# .# .# #.',
        _: '.... .... .... .... .... .... .... ####',
        '…': '..... ..... ..... ..... ..... ..... #.#.#',
      },
    }),
    bold: face({
      rows: 7, cap: 7, track: 1, space: 3,
      glyphs: {
        0: '.####. ##..## ##..## ##..## ##..## ##..## .####.',
        1: '.##. ###. .##. .##. .##. .##. ####',
        2: '.####. ##..## ....## ...##. ..##.. .##... ######',
        3: '#####. ....## ....## ..###. ....## ....## #####.',
        4: '##..## ##..## ##..## ###### ....## ....## ....##',
        5: '###### ##.... #####. ....## ....## ##..## .####.',
        6: '.####. ##.... ##.... #####. ##..## ##..## .####.',
        7: '###### ....## ...##. ..##.. ..##.. ..##.. ..##..',
        8: '.####. ##..## ##..## .####. ##..## ##..## .####.',
        9: '.####. ##..## ##..## .##### ....## ....## .####.',
        '+': '...... ..##.. ..##.. ###### ###### ..##.. ..##..',
        X: '##..## ##..## .####. ..##.. .####. ##..## ##..##',
        P: '#####. ##..## ##..## #####. ##.... ##.... ##....',
        '×': '...... ...... ##..## .####. ..##.. .####. ##..##',
      },
    }),
    big: face({
      rows: 10, cap: 10, track: 1, space: 3,
      glyphs: {
        0: '.#####. ##...## ##...## ##...## ##...## ##...## ##...## ##...## ##...## .#####.',
        1: '.##. ###. .##. .##. .##. .##. .##. .##. .##. ####',
        2: '.#####. ##...## .....## .....## ....##. ...##.. ..##... .##.... ##..... #######',
        3: '######. .....## .....## .....## ..####. .....## .....## .....## .....## ######.',
        4: '##...## ##...## ##...## ##...## ####### .....## .....## .....## .....## .....##',
        5: '####### ##..... ##..... ######. .....## .....## .....## .....## ##...## .#####.',
        6: '.#####. ##..... ##..... ##..... ######. ##...## ##...## ##...## ##...## .#####.',
        7: '####### .....## .....## ....##. ...##.. ..##... ..##... ..##... ..##... ..##...',
        8: '.#####. ##...## ##...## ##...## .#####. ##...## ##...## ##...## ##...## .#####.',
        9: '.#####. ##...## ##...## ##...## ##...## .###### .....## .....## .....## .#####.',
      },
    }),
  }),
});
