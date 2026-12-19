/* How we build — page content. Single source for every explorer frame on this canvas.
   Copy is from the current prototype; confirm every figure against the live specification before launch. */
window.HWB_CONTENT = {
 "tabs": {
  "walls": {
   "dir": [
    "Outside",
    "Inside"
   ],
   "order": "Outside to inside",
   "sum": "212mm of structure and insulation before finishes — 190mm of it is insulation.",
   "label": "Walls",
   "dflt": "frame"
  },
  "roof": {
   "dir": [
    "Top",
    "Ceiling"
   ],
   "order": "Top to bottom",
   "sum": "350mm of insulation under a one-piece rubber roof.",
   "label": "Roof",
   "dflt": "epdm"
  },
  "floor": {
   "dir": [
    "Floor surface",
    "Ground"
   ],
   "order": "Top to bottom",
   "sum": "100mm of insulation and a damp-proof membrane on a concrete base.",
   "label": "Floor",
   "dflt": "block"
  }
 },
 "outside": {
  "render": [
   {
    "id": "render",
    "name": "Render finish",
    "tag": "Outer finish",
    "what": "The hard-wearing outer coat you see from the garden, applied in coats over the mesh and insulation for a smooth, seamless finish.",
    "why": "It is the first line of defence against Irish weather and seals the insulation behind it.",
    "watch": "Ask what the render is applied to. Render on insulation with a reinforcing mesh is far less likely to crack than render applied straight onto board."
   },
   {
    "id": "mesh",
    "name": "Reinforcing mesh",
    "tag": "In the base coat",
    "what": "A fibre mesh bedded into the base coat of render, doing the job steel does in reinforced concrete.",
    "why": "It holds the render together as the building moves with the seasons, so hairline cracks don't open up.",
    "watch": "Ask whether the render is reinforced. Without a mesh, cracking is much more common."
   }
  ],
  "clad": [
   {
    "id": "clad",
    "name": "Composite cladding",
    "tag": "Outer finish",
    "what": "Durable composite boards with a grooved finish, fixed to battens over the insulation.",
    "why": "Composite doesn't need staining or oiling like timber, and it won't rot or splinter.",
    "watch": "Softwood cladding looks great on day one but needs regular treatment to stay that way. Ask what upkeep the cladding needs."
   },
   {
    "id": "batten",
    "name": "Pre-treated wooden battens",
    "tag": "Ventilated gap",
    "what": "Treated timber strips that hold the cladding a short distance off the wall.",
    "why": "The air gap they create lets any water that gets behind the cladding drain away and dry out, instead of sitting against the wall.",
    "watch": "Ask whether there is a ventilated gap behind the cladding. Cladding fixed tight to the wall can trap moisture."
   }
  ]
 },
 "core": [
  {
   "id": "eps",
   "name": "EPS insulation",
   "mm": 100,
   "what": "A continuous layer of rigid insulation wrapped around the outside of the frame.",
   "why": "Because it sits outside the steel, it covers the whole frame. That stops cold spots and condensation where the studs are, and keeps the room warm for less.",
   "watch": "Ask whether any insulation runs outside the frame. Insulation only between the studs leaves the frame itself as a path for heat to escape."
  },
  {
   "id": "mem",
   "name": "Breather membrane",
   "tag": "Weather layer",
   "what": "A thin sheet that is waterproof from the outside but lets water vapour escape from the inside.",
   "why": "Like a good rain jacket, it keeps wind-driven rain off the structure while letting the wall breathe, so the boards and frame stay dry.",
   "watch": "Ask whether there is a breather membrane. Without one, any water that gets past the outer finish reaches the structure."
  },
  {
   "id": "osb1",
   "name": "OSB3 board",
   "mm": 11,
   "what": "A structural board fixed to the outside of the steel frame. OSB3 is the grade made for humid conditions.",
   "why": "It braces the frame, makes the walls rigid and gives the outer layers a solid, flat base.",
   "watch": "Ask what grade of board is used. Lower grades are not designed for damp conditions."
  },
  {
   "id": "frame",
   "name": "Light steel frame",
   "mm": 90,
   "what": "The skeleton of your building: EN1090 light gauge steel studs, engineered and cut off-site.",
   "why": "Steel won't rot, warp, shrink or attract insects, and the frame is backed by our 60-year structural warranty.",
   "watch": "Ask what the frame is made of and how long the structural warranty lasts. Timber frames are sound when kept dry, but they can rot or warp if moisture gets in."
  },
  {
   "id": "wool",
   "name": "Mineral wool insulation",
   "mm": 90,
   "what": "Insulation that fills the space between the steel studs.",
   "why": "It is a second layer of insulation, it soaks up sound so rain and traffic stay outside, and mineral wool is non-combustible.",
   "watch": "Ask whether the space between the studs is completely filled. Gaps and thin insulation mean cold spots."
  },
  {
   "id": "osb2",
   "name": "OSB3 board",
   "mm": 11,
   "what": "A second structural board on the inside face of the frame.",
   "why": "Boarding both sides makes the wall stiffer and gives you something solid to fix shelves, a TV or cabinets to.",
   "watch": "Ask what heavy items can be fixed to. With plasterboard alone, they need special fixings or have to find a stud."
  }
 ],
 "inside": {
  "plaster": [
   {
    "id": "pb",
    "name": "Plasterboard",
    "tag": "Inner finish",
    "what": "The smooth interior wall, ready for paint.",
    "why": "A familiar finish you can decorate any way you like, just like the rest of your home.",
    "watch": "Ask whether the interior is finished and ready to decorate, or only boarded."
   }
  ],
  "panel": [
   {
    "id": "wp",
    "name": "Internal wall panel",
    "tag": "Inner finish",
    "what": "Pre-finished panels fixed to the inside of the wall.",
    "why": "No plastering, no drying time and no painting, so the room is ready to use as soon as it's fitted.",
    "watch": "Ask what the price covers inside. Some quotes cover the shell only and leave the interior to you."
   }
  ]
 },
 "roof": [
  {
   "id": "epdm",
   "name": "EPDM rubber membrane",
   "tag": "Waterproofing",
   "what": "A single, seamless sheet of synthetic rubber covering the whole roof.",
   "why": "It stays flexible through frost and summer sun, and there are no joints for water to find.",
   "watch": "Ask what the roof covering is. Felt roofs have joints and can crack or blister over time."
  },
  {
   "id": "deck",
   "name": "OSB board deck",
   "mm": 18,
   "what": "A thick structural deck that the rubber membrane is bonded to.",
   "why": "It gives the roof a firm, flat surface that carries the load without flexing.",
   "watch": "Ask how thick the roof deck is. A deck that flexes puts stress on the waterproofing."
  },
  {
   "id": "reps",
   "name": "EPS insulation",
   "mm": 50,
   "what": "Rigid insulation laid across the top of the steel frame.",
   "why": "As in the walls, this continuous layer covers the steel so heat can't escape through the joists.",
   "watch": "Ask whether any roof insulation runs over the joists, not only between them."
  },
  {
   "id": "rframe",
   "name": "Light gauge steel frame",
   "tag": "Roof structure",
   "what": "Steel roof joists that carry the roof and span the room.",
   "why": "Strong, straight and rot-proof, so the ceiling stays flat and the roof stays true.",
   "watch": "Ask what the roof joists are made of. Timber joists can twist or sag if they get damp."
  },
  {
   "id": "rock",
   "name": "Rockwool insulation",
   "mm": 300,
   "what": "A deep layer of stone wool filling the roof between the joists.",
   "why": "Heat rises, so the roof is where we put the most insulation. It also deadens the sound of rain.",
   "watch": "Ask exactly how much insulation is in the roof."
  },
  {
   "id": "rosb",
   "name": "OSB board",
   "mm": 11,
   "what": "A board fixed to the underside of the frame.",
   "why": "It stiffens the ceiling and gives a solid fixing for lights and fittings.",
   "watch": "Ask what ceiling lights and fittings will be fixed into."
  },
  {
   "id": "rpb",
   "name": "Plasterboard ceiling",
   "mm": 12,
   "what": "The smooth ceiling inside your room.",
   "why": "A clean finish, ready to paint like any room in your home.",
   "watch": "Ask whether the ceiling is finished and ready to decorate."
  }
 ],
 "floor": [
  {
   "id": "block",
   "name": "Thermal blocks",
   "mm": 150,
   "what": "Insulating blocks around the edge of the floor, where it meets the walls.",
   "why": "The edge of a floor is where heat usually escapes. These blocks close that gap.",
   "watch": "Ask how the edges of the floor are insulated, not only the middle."
  },
  {
   "id": "screed",
   "name": "Screed",
   "mm": 50,
   "what": "A smooth, level layer of sand and cement laid over the insulation.",
   "why": "It gives a flat, solid base for any floor finish, from tiles to wood to carpet.",
   "watch": "Ask what the floor finish sits on. Lightweight floors can feel bouncy or hollow underfoot."
  },
  {
   "id": "feps",
   "name": "EPS insulation",
   "mm": 100,
   "what": "Rigid insulation boards under the screed.",
   "why": "They stop the cold of the ground coming up through the floor, so the room stays warm underfoot.",
   "watch": "Ask how much insulation is under the floor. Some builds have little or none."
  },
  {
   "id": "conc",
   "name": "Concrete slab",
   "tag": "Foundation",
   "what": "A solid concrete base, cast on site, that carries the whole building.",
   "why": "A permanent, level foundation that won't rot or shift.",
   "watch": "Ask what the building sits on. Some garden rooms sit on ground screws or timber bearers instead of a slab."
  },
  {
   "id": "dpm",
   "name": "Damp-proof membrane",
   "tag": "Damp barrier",
   "what": "A heavy-duty sheet laid across the whole floor.",
   "why": "It stops moisture in the ground rising into the room, keeping it dry and free of mould.",
   "watch": "Ask whether there is a damp-proof membrane under the floor."
  },
  {
   "id": "sand",
   "name": "Sand blinding",
   "mm": 50,
   "what": "A layer of fine sand spread over the stone base.",
   "why": "It covers sharp stones and gives the slab a smooth, level bed.",
   "watch": "Ask how the ground is prepared before the base goes in."
  },
  {
   "id": "core",
   "name": "Hardcore",
   "tag": "Clause 804 stone",
   "what": "A compacted layer of crushed stone, graded to the Clause 804 specification used under roads.",
   "why": "It spreads the building's weight evenly over the ground and drains well, so the slab stays stable.",
   "watch": "Ask what goes under the slab, and to what specification."
  },
  {
   "id": "earth",
   "name": "Prepared ground",
   "tag": "Ground",
   "what": "The ground beneath, prepared before the base goes in.",
   "why": "Getting this right first means a level, stable building for decades.",
   "watch": "Ask who prepares the ground and whether it is included in the price."
  }
 ],
 "checklist": [
  [
   "What is the frame made of?",
   "EN1090 light gauge steel, engineered off-site",
   "Steel won't rot, warp or attract insects."
  ],
  [
   "What structural warranty do I get?",
   "60 years on the steel frame",
   "It shows how long the builder expects the structure to last."
  ],
  [
   "How much insulation is in the walls, and does any of it run outside the frame?",
   "190mm, including 100mm wrapped outside the frame",
   "Insulation outside the frame stops cold spots and condensation."
  ],
  [
   "How much insulation is in the roof?",
   "350mm: 300mm Rockwool plus 50mm EPS",
   "Heat rises, so the roof matters most."
  ],
  [
   "What is under the floor?",
   "100mm EPS, a damp-proof membrane and a concrete slab",
   "A warm floor and a dry room."
  ],
  [
   "What is the roof covering?",
   "A one-piece EPDM rubber membrane on an 18mm deck",
   "No joints for water to find."
  ],
  [
   "Is there a breather membrane in the walls?",
   "Yes, behind the external insulation",
   "It keeps rain off the structure while letting the wall breathe."
  ],
  [
   "Is the price finished inside and out?",
   "Yes, turnkey, with your choice of finishes",
   "Some quotes cover the shell only."
  ],
  [
   "How long will the build take?",
   "Roughly 30% faster than traditional methods",
   "Less disruption at home."
  ]
 ],
 "sizes": [
  {
   "id": "compact",
   "name": "The Compact",
   "m": 15,
   "price": "€32,450"
  },
  {
   "id": "studio",
   "name": "The Studio",
   "m": 25,
   "price": "€43,450"
  },
  {
   "id": "living",
   "name": "The Living",
   "m": 32,
   "price": "€75,320"
  },
  {
   "id": "grand",
   "name": "The Grand",
   "m": 45,
   "price": "€91,850"
  }
 ],
 "outsideWord": {
  "render": "a render finish",
  "clad": "composite cladding"
 },
 "insideWord": {
  "plaster": "plasterboard",
  "panel": "internal wall panels"
 },
 "drawings": {
  "walls-clad-plaster": {
   "src": "/_blob/46e79f586aed1bec333667bb54d4e47e",
   "ratio": 0.8997,
   "marks": {
    "pb": [
     94.98,
     29.3
    ],
    "osb2": [
     88.7,
     33.41
    ],
    "wool": [
     78.3,
     39.66
    ],
    "frame": [
     62.3,
     26.94
    ],
    "osb1": [
     72.02,
     43.77
    ],
    "mem": [
     66.64,
     47.41
    ],
    "eps": [
     55.72,
     53.93
    ],
    "batten": [
     48.71,
     58.42
    ],
    "clad": [
     42.02,
     62.74
    ]
   }
  },
  "walls-clad-panel": {
   "src": "/_blob/b07e02ecfff1fbb6c98233bc9d1cfc5a",
   "ratio": 0.9011,
   "marks": {
    "wp": [
     94.67,
     29.42
    ],
    "osb2": [
     88.41,
     33.52
    ],
    "wool": [
     78.05,
     39.76
    ],
    "frame": [
     62.1,
     27.07
    ],
    "osb1": [
     71.79,
     43.86
    ],
    "mem": [
     66.42,
     47.5
    ],
    "eps": [
     55.54,
     54.01
    ],
    "batten": [
     48.55,
     58.49
    ],
    "clad": [
     41.89,
     62.8
    ]
   }
  },
  "walls-render-plaster": {
   "src": "/_blob/0059fd4f53bfeda1d72b8fe2628fc8d6",
   "ratio": 0.8912,
   "marks": {
    "pb": [
     94.88,
     29.6
    ],
    "osb2": [
     88.48,
     33.75
    ],
    "wool": [
     77.87,
     40.07
    ],
    "frame": [
     61.55,
     27.22
    ],
    "osb1": [
     71.46,
     44.22
    ],
    "mem": [
     65.98,
     47.9
    ],
    "eps": [
     54.84,
     54.48
    ],
    "mesh": [
     49.02,
     58.33
    ],
    "render": [
     42.86,
     62.36
    ]
   }
  },
  "walls-render-panel": {
   "src": "/_blob/9d12699f0188ea1795a2f9b5014de8bc",
   "ratio": 0.8926,
   "marks": {
    "wp": [
     94.57,
     29.72
    ],
    "osb2": [
     88.18,
     33.87
    ],
    "wool": [
     77.61,
     40.17
    ],
    "frame": [
     61.34,
     27.34
    ],
    "osb1": [
     71.23,
     44.31
    ],
    "mem": [
     65.76,
     47.99
    ],
    "eps": [
     54.65,
     54.56
    ],
    "mesh": [
     48.85,
     58.41
    ],
    "render": [
     42.72,
     62.42
    ]
   }
  },
  "roof": {
   "src": "/_blob/8f04e3078bd0379ccdb6b57ac85bc5a5",
   "ratio": 1.0003,
   "marks": {
    "rpb": [
     56.44,
     94.45
    ],
    "rosb": [
     56.27,
     87.39
    ],
    "rock": [
     56.11,
     70.57
    ],
    "rframe": [
     12.8,
     45.56
    ],
    "reps": [
     55.95,
     61.19
    ],
    "deck": [
     55.79,
     53.71
    ],
    "epdm": [
     55.63,
     47.48
    ]
   }
  },
  "floor": {
   "src": "/_blob/17ddaf6cd628f44e44cfd109c1edae2f",
   "ratio": 1.7778,
   "marks": {
    "block": [
     11.67,
     58.7
    ],
    "screed": [
     27.19,
     48.33
    ],
    "feps": [
     24.84,
     59.91
    ],
    "conc": [
     12.03,
     74.54
    ],
    "dpm": [
     24.84,
     69.54
    ],
    "sand": [
     27.19,
     71.11
    ],
    "core": [
     29.48,
     74.35
    ],
    "earth": [
     34.95,
     78.7
    ]
   }
  }
 },
 "finishLabels": {
  "outside": {
   "render": "Render",
   "clad": "Cladding"
  },
  "inside": {
   "plaster": "Plasterboard",
   "panel": "Wall panel"
  }
 },
 "highlight": {
  "floor-block": {
   "src": "/_blob/3c146f0b46f15ef4ef41dbe7d5a9e488",
   "ratio": 1.7778
  },
  "floor-conc": {
   "src": "/_blob/8fe23e8771a43a317158260ce2df2b9a",
   "ratio": 1.7778
  },
  "floor-core": {
   "src": "/_blob/356d9d7eddb9b828f1bc929e2ef733df",
   "ratio": 1.7778
  },
  "floor-dpm": {
   "src": "/_blob/6941cf9139cd0f2a3b9199b2869ea674",
   "ratio": 1.7778
  },
  "floor-earth": {
   "src": "/_blob/874dbfacd9fa73ad3f2b10da9db85b54",
   "ratio": 1.7778
  },
  "floor-feps": {
   "src": "/_blob/9b272173c9725d8ddd2537b2638d3fd1",
   "ratio": 1.7778
  },
  "floor-sand": {
   "src": "/_blob/bde4e4bb6ffc8afc5068fcb451a9a23a",
   "ratio": 1.7778
  },
  "floor-screed": {
   "src": "/_blob/5149b2da905b3ceffd0499167a766c73",
   "ratio": 1.7778
  },
  "roof-deck": {
   "src": "/_blob/bdc820c45f8600a4fcd5f25b1a5b021a",
   "ratio": 1
  },
  "roof-epdm": {
   "src": "/_blob/9881fba9279762fa488eb716ed2e18d9",
   "ratio": 1
  },
  "roof-reps": {
   "src": "/_blob/72f3d61565eaf3305e418c010a42b67a",
   "ratio": 1
  },
  "roof-rframe": {
   "src": "/_blob/492c8a9a1760ee79d6bab542dc2d7408",
   "ratio": 1
  },
  "roof-rock": {
   "src": "/_blob/3036e6fbf18182f86e4ea95dc2195f57",
   "ratio": 1
  },
  "roof-rosb": {
   "src": "/_blob/3dc36cb8e9d0692dab26dd321df6a057",
   "ratio": 1
  },
  "roof-rpb": {
   "src": "/_blob/4252122b476fa9c0b86354a51649bb91",
   "ratio": 1
  },
  "walls-batten": {
   "src": "/_blob/5a49bbc2545581deeb24ae944747eb36",
   "ratio": 0.9013
  },
  "walls-clad": {
   "src": "/_blob/ad7abd0a3b2a474cff80c128de04f13e",
   "ratio": 0.9013
  },
  "walls-eps": {
   "src": "/_blob/38750af23047be32e4a794e501182c1a",
   "ratio": 0.9013
  },
  "walls-frame": {
   "src": "/_blob/38f9525d17e3367704a9347886215412",
   "ratio": 0.9013
  },
  "walls-mem": {
   "src": "/_blob/905047f8684cfdbf5ce4073742699ab7",
   "ratio": 0.9013
  },
  "walls-mesh": {
   "src": "/_blob/965fa17779165d59821fe1aaab9ee2a2",
   "ratio": 0.8936
  },
  "walls-osb1": {
   "src": "/_blob/dcfada926a4309eb4461727f8026ca17",
   "ratio": 0.9013
  },
  "walls-osb2": {
   "src": "/_blob/072270311ed4bd856c47df0eb30408ae",
   "ratio": 0.9013
  },
  "walls-pb": {
   "src": "/_blob/465f57f62c25dd18a9b7cf769ca5643a",
   "ratio": 0.9013
  },
  "walls-render": {
   "src": "/_blob/853c11d9f545f428064834ff07b68194",
   "ratio": 0.8936
  },
  "walls-wool": {
   "src": "/_blob/264c017422417e7ef03efe9fdb8216f9",
   "ratio": 0.9013
  },
  "walls-wp": {
   "src": "/_blob/a51986325bac67c2bc8041197258fe53",
   "ratio": 0.9032
  }
 },
 "parts": {
  "floor": {
   "label": "Foundation",
   "title": "The foundation",
   "noun": "Foundation",
   "part": "Part 1 of 3",
   "lead": "From the floor surface down to the ground."
  },
  "walls": {
   "label": "Wall",
   "title": "The walls",
   "noun": "Wall",
   "part": "Part 2 of 3",
   "lead": "From the outside of the wall to the inside."
  },
  "roof": {
   "label": "Roof",
   "title": "The roof",
   "noun": "Roof",
   "part": "Part 3 of 3",
   "lead": "From the top of the roof down to your ceiling."
  }
 }
};
// Drawings with 1A/1B, 2A/2B, 9A/9B markers for the wall finish options (current explorer).
window.HWB_CONTENT.highlightAB = {"walls-clad": "/_blob/e9a69ebd50753737ae7a2d8959c25e97", "walls-render": "/_blob/cbc9c17ba219deb442f854fbf1c067ee", "walls-batten": "/_blob/7d4cb60437dc805a9080d26f71c81ad1", "walls-mesh": "/_blob/2a826ca3490cc71b9e2e87adf348fdba", "walls-pb": "/_blob/9f54dcecf43d055bf929f32037dcbe21", "walls-wp": "/_blob/e1067c4d5f8394567634afbb5aeb2c3c"};
