/* What to look for each month, and one-line facts. Used by the members field book (book/) and by the strip on the front page.
   Edit the one in ranfurlie-greens/fieldbook/_build, not the copy in ranfurlie-today/book: build.py makes that copy and adds the species names.
   Rules: up to four a month, one short line each. Never a species whose spot is kept private and never a snake.
   build.py adds: sp and col (names and colours), bloom (which months each plant usually flowers, from "f" in species.js) and call (who recorded each call, from calls.json). */
window.RF={
 month:{
  1:[["commonbrown","On the wing right through summer."],["jewelspider","A summer spider. Look for webs strung between the shrubs."],["blueskimmer","Try a warm, still day beside the water."],["bursaria","Its summer flowers bring in butterflies and native wasps."]],
  2:[["fieldcricket","Singing on warm nights from now into autumn."],["kangaroograss","Turning rusty red by now."],["bluebandedbee","Hovers at flowers on warm days."],["lorikeet","Look up wherever a gum is in flower."]],
  3:[["commonbrown","The females come out of hiding in early autumn to lay eggs in the grass."],["orbweaver","Look for big golden webs on damp mornings."],["fieldcricket","Still singing on warm nights."],["banksia","Coming into flower. It carries on into winter."]],
  4:[["banksia","In flower now, when not much else is."],["honeyeater","Look for it working the banksias."],["orbweaver","Look for big golden webs on damp mornings."],["treefrog","Listen for it after rain."]],
  5:[["banksia","Still in flower."],["honeyeater","Look for it working the banksias."],["blackcockatoo","Listen for the wailing call through the cooler months."],["froglet","Crick, crick, crick from the wet grass."]],
  6:[["echidna","Breeding season starts. You might see a few following each other in a line."],["blackcockatoo","Listen for the wailing call through the cooler months."],["froglet","Crick, crick, crick from the wet grass."],["treefrog","Listen for it after rain."]],
  7:[["echidna","Breeding season. You might see a few following each other in a line."],["lapwing","Starts nesting on open ground about now. Give it room."],["blackcockatoo","Listen for the wailing call through the cooler months."],["froglet","Crick, crick, crick from the wet grass."]],
  8:[["magpie","Nesting from now to October. A few will swoop near the nest."],["marshfrog","Peak calling time. It sounds like a tennis ball being hit."],["banjofrog","Starts calling about now, mostly at night after rain."],["lapwing","Nesting on open ground. Give it room."]],
  9:[["magpie","Nesting until October. A few will swoop near the nest."],["paintedlady","Moves south in spring, some years in huge numbers."],["banjofrog","Listen for a single bonk after rain."],["echidna","The last month of the breeding season."]],
  10:[["greengrocer","Climbs out of the ground on warm nights in spring."],["paintedlady","Moves south in spring, some years in huge numbers."],["lapwing","Still nesting on open ground. Give it room."],["marshfrog","Sounds like a tennis ball being hit."]],
  11:[["turtle","Nesting about now, often after rain. Watch for one crossing a fairway."],["greengrocer","You'll hear it well before you see it."],["commonbrown","The first big numbers of the season turn up."],["hawker","Patrols over the ponds on warm days."]],
  12:[["christmasbeetle","Turns up around Christmas and eats gum leaves."],["greengrocer","You'll hear it well before you see it."],["lorikeet","Follows the flowering gums."],["turtle","Still nesting time. Often on the move after rain."]]
 },
 /* k = the picture that goes with it, if there is one */
 facts:[
  {k:"redgum",t:"Eight of our river red gums are on the City of Casey's Significant Tree Register."},
  {k:"wombat",t:"A wombat's pouch faces backwards so it doesn't fill with dirt, and its droppings are cube-shaped."},
  {k:"fairywren",t:"There are 8,378 public records of superb fairywrens within 5 km since 2000. Nothing else in the book has more."},
  {k:"eel",t:"Short-finned eels grow up in ponds and creeks, then swim thousands of kilometres to the Coral Sea to breed."},
  {k:"redgum",t:"At the 2024 count there were 1,713 trees on the course, and 322 of them were river red gums."},
  {k:"grebe",t:"The grebe is a tiny diver that carries its striped chicks on its back."},
  {k:"blueant",t:"The blue ant isn't an ant. It's a wingless wasp that hunts mole crickets, which tunnel through turf."},
  {k:"sheoak",t:"The 2024 tree count found 316 drooping she-oaks. Their \"needles\" are really branchlets."},
  {k:"frogmouth",t:"The tawny frogmouth isn't an owl. It sits out the day pretending to be a broken branch."},
  {k:"mannagum",t:"There were 178 manna gums at the 2024 count. It's a koala food tree that sheds its bark in long ribbons."},
  {k:"swallow",t:"Welcome swallows skim the fairways for insects and build mud nests under eaves and bridges."},
  {k:"echidna",t:"The echidna is a mammal that lays eggs."},
  {k:"redgum",t:"About two in every three trees on the course belong to this district."},
  {k:"scorpion",t:"Wood scorpions glow green under a UV torch."},
  {k:"crestedpigeon",t:"A crested pigeon's wings whistle on take-off, which warns the rest of the flock."},
  {k:"marshfrog",t:"The striped marsh frog's call is a single tock, like a tennis ball being hit."},
  {k:"grasstriggerplant",t:"Touch the middle of a trigger-plant flower and a tiny arm flicks over to dab pollen on whatever's there."},
  {k:"commonheath",t:"Victoria's floral emblem, the pink common heath, is one of the plants that's gone in at the 4th."},
  {k:"bluepincushion",t:"There's only one species of blue pincushion in the world, and it only grows in Australia. It's in the ground at the 4th."},
  {k:"chocolatelily",t:"Chocolate lilies smell like chocolate on a warm day. Ours are at the 4th."}
 ],
 /* the regulars: birds most people will pass on a round. Six a day get asked about on the Book page */
 ev:["magpie","kookaburra","galah","fairywren","lapwing","wagtail","woodduck","raven","swamphen","wattlebird","lorikeet","miner"],
 /* months each call is offered in "Calling now". Melbourne Water lists all four frogs as calling at any time of year; the banjo frog is left out of the cold months, when it's quieter. Not listed = all year */
 calling:{banjofrog:[8,9,10,11,12,1,2,3,4],greengrocer:[11,12]}
};
/* one player for the whole page. Nothing loads until someone taps, and a second tap stops it */
{let a=null,on=null;const off=()=>{if(on){on.classList.remove("go");on.setAttribute("aria-pressed","false");on.style.removeProperty("--p")}on=null};
 RF.stop=()=>{if(a)a.pause();off()};
 RF.play=(b,src)=>{if(on===b)return RF.stop();RF.stop();if(!a){a=new Audio();a.onended=off;a.ontimeupdate=()=>{if(on&&a.duration)on.style.setProperty("--p",(a.currentTime/a.duration*100).toFixed(1)+"%")}}
  on=b;b.classList.add("go");b.setAttribute("aria-pressed","true");a.src=src;a.play().catch(e=>{if(on!==b||e.name==="AbortError")return;off();const s=b.querySelector("span");if(s){const t=s.textContent;s.textContent="Didn’t load. Try again.";setTimeout(()=>s.textContent=t,3000)}})}}

