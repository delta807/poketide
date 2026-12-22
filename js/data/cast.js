/* Original creatures drawn for this fork (cast/README.md). Written by cast/tools/pack.mjs.
   Load after sprites-meta.js. Sprites work at once through G.Sprites; nothing spawns or joins the gacha until G.addCast() runs. */
Object.assign(G.SPRITE_META, {
  9001: {"s":1,"a":{"Idle":{"w":72,"h":56,"n":6,"r":8,"d":[16,9,9,16,9,9],"ax":35.5,"ay":46.5},"Walk":{"w":72,"h":64,"n":8,"r":8,"d":[4,4,4,4,4,4,4,4],"ax":35.5,"ay":46.5},"Attack":{"w":96,"h":80,"n":9,"r":8,"d":[4,3,5,2,2,5,3,3,4],"ax":47.5,"ay":56.5},"Shoot":{"w":72,"h":64,"n":8,"r":8,"d":[6,5,3,3,3,3,4,6],"ax":35.5,"ay":48.5},"Charge":{"w":72,"h":64,"n":6,"r":8,"d":[4,4,4,4,4,4],"ax":35.5,"ay":46.5},"Hurt":{"w":64,"h":56,"n":2,"r":8,"d":[2,8],"ax":31.5,"ay":42.5},"Faint":{"w":72,"h":64,"n":4,"r":8,"d":[8,10,6,14],"ax":35.5,"ay":43.5}}},
  9002: {"s":1,"a":{"Idle":{"w":72,"h":64,"n":6,"r":8,"d":[10,8,8,10,8,8],"ax":35.5,"ay":51.5},"Walk":{"w":72,"h":64,"n":8,"r":8,"d":[4,4,4,4,4,4,4,4],"ax":35.5,"ay":50.5},"Attack":{"w":88,"h":72,"n":9,"r":8,"d":[3,5,2,3,2,2,4,3,4],"ax":43.5,"ay":52.5},"Shoot":{"w":88,"h":72,"n":8,"r":8,"d":[5,8,2,3,4,4,4,5],"ax":43.5,"ay":52.5},"Charge":{"w":64,"h":64,"n":6,"r":8,"d":[3,3,3,3,3,3],"ax":31.5,"ay":50.5},"Hurt":{"w":72,"h":64,"n":2,"r":8,"d":[2,8],"ax":35.5,"ay":49.5},"Faint":{"w":80,"h":72,"n":4,"r":8,"d":[8,8,6,16],"ax":39.5,"ay":53.5}}},
  9101: {"s":2,"a":{"Idle":{"w":136,"h":120,"n":8,"r":8,"d":[12,12,12,12,12,12,12,12],"ax":67.5,"ay":106.5},"Walk":{"w":136,"h":128,"n":8,"r":8,"d":[7,7,7,7,7,7,7,7],"ax":67.5,"ay":107.5},"Attack":{"w":136,"h":136,"n":10,"r":8,"d":[6,8,8,2,2,14,4,4,5,6],"ax":67.5,"ay":106.5},"Shoot":{"w":152,"h":144,"n":8,"r":8,"d":[6,6,8,8,8,8,6,6],"ax":75.5,"ay":130.5},"Charge":{"w":120,"h":112,"n":6,"r":8,"d":[6,6,6,6,6,6],"ax":59.5,"ay":97.5},"Hurt":{"w":136,"h":144,"n":2,"r":8,"d":[3,10],"ax":67.5,"ay":130.5},"Faint":{"w":144,"h":128,"n":4,"r":8,"d":[10,12,10,24],"ax":71.5,"ay":96.5}}}
});
G.CAST = [
  {"dex":9001,"name":"Coalwether","types":["fire"],"hp":108,"spd":96,"atk":1.1,"rarity":2,"bst":400,"starter":false,"gen":10},
  {"dex":9002,"name":"Walloprawn","types":["water","fighting"],"hp":92,"spd":108,"atk":1.16,"rarity":2,"bst":400,"starter":false,"gen":10},
  {"dex":9101,"name":"Perigaunt","types":["water","flying"],"hp":130,"spd":100,"atk":1.35,"rarity":5,"bst":660,"starter":false,"gen":10,"leg":true}
];
/* Makes the cast ordinary species. Call it before pokedex.js data is first read, or from a mode of your own. */
G.addCast = () => { for (const c of G.CAST) if (!G.DEX_BY[c.dex]) { G.DEX.push(c); G.DEX_BY[c.dex] = c; } };
