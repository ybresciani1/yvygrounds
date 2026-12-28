// Chapter 3, The Oldest Swap in the World: the Mushroom Woods to the south, the mushroom log, and the new sprout at home.
// It adds to the lists in story.js and story2.js. Each text is [English, Spanish].

Object.assign(TEXT, {
  chapter3: ['Chapter 3: The Oldest Swap in the World', 'Capítulo 3: El trueque más antiguo del mundo'],
  chapter3text: ['Suny has a new seed to grow. But the best helpers in the garden are the ones nobody can see...', 'Suny tiene una semilla nueva que cultivar. Pero los mejores ayudantes del jardín son los que nadie ve...'],
  go3: ['Start chapter 3', 'Empezar el capítulo 3'],
  end3: ['The oldest swap in the world!', '¡El trueque más antiguo del mundo!'],
  end3Text: ['Water for sugar, wood for soil, a pebble for an umbrella. Everybody in the garden has something somebody else needs, even under the ground.', 'Agua por azúcar, madera por tierra, una piedrita por una sombrilla. En el jardín, todos tienen algo que otro necesita, incluso bajo la tierra.'],
  all3: ['EVERY fact, even the ones under the ground! Your crown just grew mushrooms!', '¡TODOS los datos, hasta los que estaban bajo tierra! ¡A tu corona le salieron hongos!'],
});

Object.assign(ITEMS, {
  sugar: ['leaf sugar', 'azúcar de hoja'],
  threads: ['living threads', 'hebras vivas'],
  umbrella: ['paper umbrella', 'sombrilla de papel'],
  yeast: ['packet of yeast', 'sobre de levadura'],
  flour: ['bag of flour', 'bolsa de harina'],
  teacup: ['teacup', 'taza de té'],
  medal: ['gold medal', 'medalla de oro'],
  labels: ['plant labels', 'etiquetas para plantas'],
  oaklog: ['oak log', 'tronco de roble'],
  glowcap: ['glowing mushroom', 'hongo que brilla'],
  pepper: ['pepper shaker', 'pimentero'],
  spores: ['jar of spores', 'frasco de esporas'],
  drum: ['drum', 'tambor'],
});

Object.assign(WHERE, {
  pebble: ['0,2', 'rock', ['Hint: a plain little pebble is under the rock by the Tool Shed. Nobody ever wanted it... until now!', 'Pista: hay una piedrita común debajo de la piedra del Cobertizo. Nadie la quería... ¡hasta ahora!']],
  yeast: ['greenhouse', 'yeast', ['Hint: somebody left a little packet on the greenhouse floor, on Mole Hill.', 'Pista: alguien dejó un sobrecito en el piso del invernadero, en la Loma del Topo.']],
  glowcap: ['glow', 'glowcap', ['Hint: something shines inside the hollow log in Toadstool Glade. Widow isn’t afraid of the dark!', 'Pista: algo brilla dentro del tronco hueco del Claro de los Hongos. ¡Widow no le teme a la oscuridad!'], 'spider'],
  sugar: ['1,1', 'plant', ['Hint: who makes sugar out of sunlight? Ask the new sprout at home.', 'Pista: ¿quién hace azúcar con la luz del sol? Pregúntale al brote nuevo de casa.']],
});

const more3 = (id, swaps, later3) => { PEOPLE[id].swaps.push(...swaps.map((s) => ({ ...s, part: 3 }))); PEOPLE[id].later3 = later3; };
more3('pepita', [{ want: 'yeast', give: ['flour', 'teacup'], lesson: 'yeast',
  ask: ['I’m baking bread, but it came out flat as a leaf! It needs something ALIVE to puff it up. It comes in a little packet.', 'Estoy horneando pan, ¡pero salió plano como una hoja! Necesita algo VIVO que lo infle. Viene en un sobrecito.'],
  thanks: ['It’s bubbling! It’s growing! It’s... pushing me out of the kitchen! Take this flour, quick. And a teacup. I have no room for tea!', '¡Hace burbujas! ¡Está creciendo! ¡Me está... sacando de la cocina! Toma esta harina, rápido. Y una taza. ¡Ya no me cabe el té!'] }],
  ['The bread is bigger than me now. I’ve decided to be proud of it.', 'El pan ya es más grande que yo. Decidí estar orgullosa de él.']);
more3('snail', [{ want: 'medal', give: ['labels'], lesson: 'fast',
  ask: ['The mushroom... WON the race. It popped up... overnight... right at the finish line. I trained... all year. I just want... one shiny thing.', 'El hongo... GANÓ la carrera. Salió... en una noche... justo en la meta. Yo entrené... todo el año. Solo quiero... una cosa brillante.'],
  thanks: ['A medal? For ME? “Best... Effort.” I’m not crying. I’m just... slimy. Take these plant labels. I ordered them for my trophies. I only have... one.', '¿Una medalla? ¿Para MÍ? “Mejor... Esfuerzo”. No lloro. Es que soy... baboso. Toma estas etiquetas. Las pedí para mis trofeos. Solo tengo... uno.'] }],
  ['Next year... I’m racing... a rock.', 'El próximo año... voy a competir... contra una piedra.']);
more3('nico', [{ want: 'labels', give: ['oaklog'], lesson: 'labels',
  ask: ['I planted an acorn! And a bean! And a button! I think. Now something is growing and I don’t know WHO IT IS! I need little name tags!', '¡Sembré una bellota! ¡Y un frijol! ¡Y un botón! Creo. ¡Ahora algo está creciendo y no sé QUIÉN ES! ¡Necesito letreritos con nombres!'],
  thanks: ['“GERALD.” “BEAN.” “BUTTON (maybe).” Now I’ll never forget! Take this oak log. The wind knocked it down. I’ve tripped on it eleven times. Twelve.', '“GERARDO”. “FRIJOL”. “BOTÓN (creo)”. ¡Ya nunca se me va a olvidar! Toma este tronco de roble. Lo tiró el viento. Me tropecé con él once veces. Doce.'] }],
  ['I put a label on myself, too. It says “NICO”. Very useful.', 'También me puse una etiqueta a mí. Dice “NICO”. Muy útil.']);
more3('crow', [{ want: 'glowcap', give: ['pepper'],
  ask: ['My museum closes at sunset because nobody can SEE it. I need a treasure that shines in the dark. All by itself. No batteries.', 'Mi museo cierra al atardecer porque no se VE nada. Necesito un tesoro que brille en la oscuridad. Solito. Sin pilas.'],
  thanks: ['OOOOH. The museum is open all night! I haven’t slept since you walked in! Take this pepper shaker. It’s shiny, but it makes me sneeze.', '¡UUUUH! ¡El museo abre toda la noche! ¡No he dormido desde que entraste! Toma este pimentero. Brilla, pero me hace estornudar.'] }],
  ['Night tours are two worms. Three with a flashlight.', 'La visita de noche cuesta dos lombrices. Tres con linterna.']);
PEOPLE.fresita.later3 = ['There’s a tiny hole in the Mushroom Woods, and I heard a telephone ring inside. I fit in there, you know.', 'Hay un hoyito en el Bosque de los Hongos, y oí sonar un teléfono adentro. Yo sí quepo ahí, ¿sabes?'];
PEOPLE.toad.later3 = ['I trimmed the south hedge, past the pumpkins. There are mushrooms back there as big as houses. I saluted one.', 'Podé el seto del sur, más allá de las calabazas. Hay hongos grandes como casas. Saludé a uno.'];
PEOPLE.worm.later3 = ['Me and the mushrooms are in the same business: making soil. They do wood, I do peels. We have matching jackets.', 'Los hongos y yo trabajamos en lo mismo: hacer tierra. Ellos, la madera; yo, las cáscaras. Tenemos chaquetas iguales.'];
PEOPLE.lola.later3 = ['Mushrooms have spots too, you know. They copied me.', 'Los hongos también tienen puntos. Me copiaron.'];
PEOPLE.bee.later3 = ['Bzz! I sniffed a mushroom. No nectar! No pollen! What do they DO all day?', '¡Bzz! Olí un hongo. ¡Ni néctar! ¡Ni polen! ¿Qué HACEN todo el día?'];
PEOPLE.spider.later3 = ['There’s a hollow log in Toadstool Glade. It’s very dark inside. I love it. Shall we go in?', 'Hay un tronco hueco en el Claro de los Hongos. Está muy oscuro. Me encanta. ¿Entramos?'];
PEOPLE.monty.later3 = ['There are white threads all over my tunnels. I tried to knit with them. They said, “Excuse me, I’m on the phone.”', 'Hay hebras blancas por todos mis túneles. Quise tejer con ellas. Me dijeron: “Disculpe, estoy en una llamada”.'];

Object.assign(PEOPLE, {
  gramps: {
    name: ['Grandpa Shiitake', 'Don Shiitake'],
    hello: ['Eh? Who’s there? A SEED! In my day we didn’t have seeds. We still don’t. I’m Grandpa Shiitake. My family has grown on logs for a thousand years!', '¿Eh? ¿Quién anda ahí? ¡Una SEMILLA! En mis tiempos no teníamos semillas. Y seguimos sin tener. Soy Don Shiitake. ¡Mi familia crece en troncos desde hace mil años!'],
    swaps: [],
    after: ['Growing mushrooms is easy. Step one: wait. Step two: keep waiting. Let’s go see what my log needs.', 'Cultivar hongos es fácil. Paso uno: esperar. Paso dos: seguir esperando. Vamos a ver qué necesita mi tronco.'],
    later3: ['Look at them all! My log is full of grandchildren! Picking one is like picking an apple: the rest keeps growing.', '¡Míralos! ¡Mi tronco está lleno de nietos! Cortar uno es como cortar una manzana: lo demás sigue creciendo.'],
  },
  amanda: {
    name: ['Amanda the Toadstool', 'Amanda la Matamoscas'],
    hello: ['Yes, it’s really me. Amanda. The toadstool from ALL the storybooks. I’m gorgeous, I’m famous, and I’m very, very poisonous. Hello!', 'Sí, soy yo. Amanda. El hongo de TODOS los cuentos. Soy hermosa, soy famosa y soy muy, muy venenosa. ¡Hola!'],
    swaps: [{ want: 'flour', give: ['drum'], lesson: 'safe',
      ask: ['The rain washed off my white dots! Without them I look like a harmless snack. That’s DANGEROUS! I need something white and powdery.', '¡La lluvia me borró los puntos blancos! Sin ellos parezco un bocadillo inofensivo. ¡Es PELIGROSO! Necesito algo blanco en polvo.'],
      thanks: ['Dots! Beautiful warning dots! LOOK, but never, ever lick. Take my drum. I was in a band: The Toxic Toadstools. We never had lunch together.', '¡Puntos! ¡Hermosos puntos de advertencia! MÍRAME, pero nunca me lamas. Toma mi tambor. Tuve una banda: Los Hongos Tóxicos. Nunca comíamos juntos.'] }],
    after: ['Autographs, yes. Nibbles, no.', 'Autógrafos, sí. Mordiditas, no.'],
  },
  gus: {
    name: ['Gus the Puffball', 'Gus el Bejín'],
    hello: ['Ah... ahh... AHHH... no. False alarm. Hi, I’m Gus. I’ve had one sneeze stuck in here since Tuesday.', 'Ah... ahh... AHHH... no. Falsa alarma. Hola, soy Gus. Tengo un estornudo atorado desde el martes.'],
    swaps: [{ want: 'pepper', give: ['spores'], lesson: 'puffball',
      ask: ['I’m packed with spores, and I can’t let them out! I need a really good SNEEZE. What makes you sneeze?', '¡Estoy lleno de esporas y no puedo soltarlas! Necesito un buen ESTORNUDO. ¿A ti qué te hace estornudar?'],
      thanks: ['Ah... ahh... AH-CHOOOOOO!!! *A big brown cloud puffs out the top.* Whew! That was about a trillion of my children. Here, I saved you a jar.', 'Ah... ahh... ¡¡¡ACHÚUUUUU!!! *Una gran nube café sale por arriba.* ¡Uf! Eso fue como un billón de mis hijos. Ten, te guardé un frasco.'] }],
    after: ['Bless me.', 'Salud para mí.'],
  },
  doug: {
    name: ['Doug the Slug', 'Babas la Babosa'],
    hello: ['Oh... hey. I’m Doug. I’m like Shelly, but... without the house. It’s fine. I’m fine. It rains on me a lot.', 'Ah... hola. Soy Babas. Soy como Caracola, pero... sin la casa. No pasa nada. Estoy bien. Me llueve mucho encima.'],
    swaps: [{ want: 'teacup', give: ['medal'], lesson: 'slugs',
      ask: ['I’ve always wanted a shell. Nothing fancy. Something round, with a nice pattern... and maybe a handle?', 'Siempre he querido una concha. Nada elegante. Algo redondo, con un bonito dibujo... ¿y quizás un asa?'],
      thanks: ['A two-story home with a HANDLE! Shelly is going to faint. Slowly. Take my medal. It says “Best Effort”. I got it for almost crossing a path.', '¡Una casa de dos pisos con ASA! Caracola se va a desmayar. Despacito. Toma mi medalla. Dice “Mejor Esfuerzo”. Me la dieron por casi cruzar un camino.'] }],
    after: ['Sorry, I can’t come out. I’m decorating.', 'Perdón, no puedo salir. Estoy decorando.'],
  },
  lou: {
    name: ['Lou and Allie Lichen', 'Lalo y Alga Liquen'],
    hello: ['“Hi! I’m Lou, I’m a fungus!” “And I’m Allie, I’m an alga!” “We’re a lichen!” “We share EVERYTHING.” “Even this sentence!”', '“¡Hola! Yo soy Lalo, ¡soy un hongo!” “Y yo soy Alga, ¡soy un alga!” “¡Somos un liquen!” “Compartimos TODO.” “¡Hasta esta frase!”'],
    swaps: [{ want: 'pebble', give: ['umbrella'], lesson: 'lichen',
      ask: ['“We need a home!” “Something plain.” “And hard.” “And boring.” “And ORDINARY.” “It’s our dream!”', '“¡Necesitamos una casa!” “Algo sencillo.” “Y duro.” “Y aburrido.” “Y COMÚN.” “¡Es nuestro sueño!”'],
      thanks: ['“Is that...?” “It IS! A PEBBLE!” “It’s so ordinary!” “It’s PERFECT!” “We’ll never move again.” “Take our beach umbrella. We won’t need it!”', '“¿Es una...?” “¡SÍ! ¡Una PIEDRITA!” “¡Qué común!” “¡Es PERFECTA!” “Nunca nos vamos a mudar.” “Toma nuestra sombrilla de playa. ¡Ya no la necesitamos!”'] }],
    after: ['“We grew!” “A whole hair’s width!” “This year!” “Slow down, Lou!”', '“¡Crecimos!” “¡Lo que mide un pelo!” “¡Este año!” “¡Más despacio, Lalo!”'],
  },
  hilda: {
    name: ['Hilda the Thread', 'Hilda la Hebra'],
    hello: ['Root Exchange, please hold. Root Exchange, please hold. Oh! A visitor! I’m Hilda. I connect everybody down here: oaks, beans, strawberries...', 'Central de Raíces, un momento. Central de Raíces, un momento. ¡Oh! ¡Una visita! Soy Hilda. Aquí abajo conecto a todos: robles, frijoles, fresas...'],
    swaps: [{ want: 'sugar', give: ['threads'], lesson: 'partners',
      ask: ['A lonely sprout with short roots? I can bring it water from far, far away! But I can’t make my own food. I work for SUGAR.', '¿Un brote solito con raíces cortas? ¡Puedo llevarle agua desde muy, muy lejos! Pero yo no sé hacer mi comida. Trabajo por AZÚCAR.'],
      thanks: ['Mmm, fresh from the leaf! It’s a deal. It’s the oldest swap in the world, you know: water for sugar. Tuck these threads in by its roots.', '¡Mmm, recién salida de la hoja! Trato hecho. Es el trueque más antiguo del mundo: agua por azúcar. Pon estas hebras junto a sus raíces.'] }],
    after: ['Hello, Bean? I have Oak on line two. It’s about the water.', '¿Bueno, Frijol? Tengo al Roble en la línea dos. Es por lo del agua.'],
  },
});

// Growing mushrooms on Grandpa Shiitake's log: like the plant's stages in story.js, but mushrooms want different things!
const LOG = [
  { need: 'oaklog', lesson: 'fungi',
    clue: ['Here’s my log stand. Notice anything missing? THE LOG! We mushrooms don’t eat sunshine, like you leafy types. We eat WOOD. Oak is delicious.', 'Este es el soporte de mi tronco. ¿Notas que falta algo? ¡EL TRONCO! Los hongos no comemos luz de sol, como ustedes los de hojas. Comemos MADERA. El roble es delicioso.'],
    yes: ['{me} heaves the log onto the stand. Grandpa sniffs it. “Mmm. Crunchy, with a hint of squirrel. Perfect.”', '{me} sube el tronco al soporte. Don Shiitake lo huele. “Mmm. Crujiente, con un toque de ardilla. Perfecto.”'] },
  { need: 'spores', lesson: 'spores',
    clue: ['Now we plant it! Not with SEEDS, no no. With something a thousand times smaller. Finer than dust. Know anybody who’s bursting with it?', '¡Ahora hay que sembrarlo! No con SEMILLAS, no, no. Con algo mil veces más chico. Más fino que el polvo. ¿Conoces a alguien que esté a punto de reventar?'],
    yes: ['{me} pokes little holes in the log and taps in the spores. “There,” says Grandpa. “Goodnight, kids! All nine million of you!”', '{me} hace hoyitos en el tronco y pone las esporas. “Listo”, dice Don Shiitake. “¡Buenas noches, niños! ¡A los nueve millones!”'] },
  { need: 'umbrella', lesson: 'shade',
    clue: ['Ow, ow, ow! The sun moved, and it’s shining right on my log! You plants LOVE that. We mushrooms turn into crackers. Get me some shade!', '¡Ay, ay, ay! El sol se movió ¡y le da directo a mi tronco! A las plantas les ENCANTA. Los hongos nos volvemos galletas. ¡Consígueme sombra!'],
    yes: ['{me} opens the umbrella. Aaaah. Grandpa puts his feet up. “All we need now is a tiny glass of rain.”', '{me} abre la sombrilla. Aaaah. Don Shiitake se recuesta. “Solo falta un vasito de lluvia.”'] },
  { need: 'canfull', lesson: 'damp',
    clue: ['Knock on that log. Hear that? Dry as toast! Nobody ever saw a mushroom party in a desert. What we need is a nice, rainy day.', 'Toca el tronco. ¿Oíste? ¡Seco como pan tostado! Nadie ha visto una fiesta de hongos en el desierto. Lo que hace falta es un buen día de lluvia.'],
    yes: ['{me} pours until the log is dark and dripping. Little white dots peek out. “They’re awake!” whispers Grandpa. “...No. They rolled over.”', '{me} echa agua hasta que el tronco queda oscuro y goteando. Se asoman puntitos blancos. “¡Despertaron!”, susurra Don Shiitake. “...No. Se dieron la vuelta.”'] },
  { need: 'drum', lesson: 'thump',
    clue: ['They’ve got wood, shade and water, and they’re still SNORING. In the old days a thunderstorm would wake us up. We need a great big BOOM!', 'Tienen madera, sombra y agua, y siguen RONCANDO. Antes nos despertaban los truenos de la tormenta. ¡Hace falta un gran BUUUM!'],
    yes: ['BOOM! BOOM! BADA-BOOM! The log shakes, and then... pop. Pop pop. POP POP POP POP! Mushrooms everywhere!', '¡BUM! ¡BUM! ¡PATAPUM! El tronco tiembla, y entonces... pop. Pop pop. ¡POP POP POP POP! ¡Hongos por todas partes!'] },
];
const LOG_SAYS = {
  wrong: ['On my LOG? In front of the children? No, no. Listen to the clue again.', '¿En mi TRONCO? ¿Delante de los niños? No, no. Escucha la pista otra vez.'],
  wet: ['Not yet! Water without wood is just a puddle. One thing at a time.', '¡Todavía no! Agua sin madera es solo un charco. Una cosa a la vez.'],
  wetnow: ['It’s wet enough. They don’t need another bath. They need an ALARM CLOCK.', 'Ya está bien mojado. No necesitan otro baño. Necesitan un DESPERTADOR.'],
  done: ['A full harvest! These ones are safe to eat, because a farmer grew them and knows just who they are. The wild ones? Eyes only!', '¡Cosecha completa! Estos sí se pueden comer, porque los cultivó un granjero que sabe exactamente cuáles son. ¿Los silvestres? ¡Solo con los ojos!'],
  next: ['Now go see how that little sprout of yours is doing. Then we’ll have a PARTY.', 'Ahora ve a ver cómo está ese brotecito tuyo. Y luego, ¡FIESTA!'],
};

// The new sprout at home.
const SPROUT = {
  hello: ['Hi! I’m new! I have sun, I have water, I have lovely soil. I’m even making sugar! But my roots are so short that I can’t reach a proper drink.', '¡Hola! ¡Soy nuevo! Tengo sol, tengo agua, tengo una tierra preciosa. ¡Hasta hago azúcar! Pero mis raíces son tan cortas que no alcanzo a beber bien.'],
  give: ['I’ve got extra sugar. Would anybody down there like to SWAP? Here, take some. Ask around the Mushroom Woods, south of the pumpkins!', 'Me sobra azúcar. ¿Habrá alguien allá abajo que quiera un TRUEQUE? Toma un poco. ¡Pregunta en el Bosque de los Hongos, al sur de las calabazas!'],
  clue: ['I’m still tiny! My roots need help to reach the water. Somebody long and thin, who loves sugar...', '¡Sigo siendo chiquito! Mis raíces necesitan ayuda para llegar al agua. Alguien largo y delgado, que ame el azúcar...'],
  yes: ['{me} makes one small hole and tucks in the threads. A white thread touches a root... “Hello?” “HELLO!” WHOOOOSH! It grows and grows and grows!', '{me} hace un hoyito y mete las hebras. Una hebra blanca toca una raíz... “¿Bueno?” “¡BUENO!” ¡FIUUUUU! ¡Crece y crece y crece!'],
  wait: ['I’m saving my flower for something special. Is anybody planning a party? How’s that mushroom log?', 'Estoy guardando mi flor para algo especial. ¿Alguien va a hacer una fiesta? ¿Cómo va el tronco de los hongos?'],
  bloom: ['The new flower hums along with the drum. Way down below, somebody is humming too.', 'La nueva flor tararea al ritmo del tambor. Allá abajo, alguien tararea también.'],
};

const FACTS3 = {
  chop: ['When a healthy plant is finished, cut it up and leave it on the soil. It turns into food for the next one.', 'Cuando una planta sana termina su vida, córtala y déjala sobre la tierra. Se convierte en alimento para la siguiente.'],
  fungi: ['Mushrooms aren’t plants! They’re fungi. They can’t make food from sunlight, so they eat things like wood and dead leaves.', '¡Los hongos no son plantas! No pueden hacer alimento con la luz del sol, así que comen cosas como madera y hojas muertas.'],
  spores: ['Mushrooms don’t make seeds. They make spores, finer than dust. One mushroom can drop billions!', 'Los hongos no hacen semillas. Hacen esporas, más finas que el polvo. ¡Un solo hongo puede soltar miles de millones!'],
  shade: ['Mushrooms have thin skin and dry out fast, so most of them like shady, damp places.', 'Los hongos tienen la piel delgada y se secan rápido. Por eso a casi todos les gustan los lugares húmedos y con sombra.'],
  damp: ['Mushrooms are mostly water. That’s why so many of them pop up after it rains.', 'Los hongos son casi pura agua. Por eso salen tantos después de la lluvia.'],
  thump: ['To wake up their mushrooms, some farmers soak the logs in cold water, or even bang on them!', 'Para despertar a los hongos, algunos granjeros remojan los troncos en agua fría, ¡o hasta los golpean!'],
  partners: ['Most plants have fungi living on their roots. The threads bring water and minerals, and the plant pays them in sugar. They’ve been swapping for over 400 million years!', 'Casi todas las plantas tienen hongos en las raíces. Las hebras les traen agua y minerales, y la planta les paga con azúcar. ¡Llevan más de 400 millones de años haciendo ese trueque!'],
  nodig: ['Dig only as much as you need. Digging breaks the threads that help the roots.', 'Cava solo lo necesario. Al cavar se rompen las hebras que ayudan a las raíces.'],
  lichen: ['A lichen is a fungus and an alga living together. The fungus is the house, and the alga cooks with sunlight.', 'Un liquen es un hongo y un alga que viven juntos. El hongo es la casa, y el alga cocina con la luz del sol.'],
  yeast: ['Yeast is a fungus too, but so small you need a microscope. It eats sugar and makes gas bubbles, and that’s what puffs up bread.', 'La levadura también es un hongo, pero tan pequeño que solo se ve con microscopio. Come azúcar y hace burbujas de gas, y así se infla el pan.'],
  safe: ['NEVER eat a wild mushroom. Poisonous ones can look just like safe ones, even to grown-ups. Only eat mushrooms from a store or a farm, and wash your hands if you touch a wild one.', 'NUNCA comas un hongo silvestre. Los venenosos pueden ser iguales a los buenos, y hasta los adultos se confunden. Come solo hongos de la tienda o de una granja, y lávate las manos si tocas uno silvestre.'],
  slugs: ['Slugs love to eat mushrooms, and they can carry the spores to new places.', 'A las babosas les encanta comer hongos, y pueden llevar las esporas a otros lugares.'],
  fast: ['A mushroom gets all its parts ready while it’s tiny. Then it fills up with water and can pop up overnight.', 'Un hongo prepara todas sus partes cuando es diminuto. Luego se llena de agua y puede salir en una sola noche.'],
  labels: ['Gardeners put labels in the soil to remember what they planted, where, and when.', 'Quienes cuidan un jardín ponen etiquetas en la tierra para recordar qué sembraron, dónde y cuándo.'],
  puffball: ['A ripe puffball is full of spores. When a raindrop or a paw bumps it, they puff out like smoke.', 'Un bejín maduro está lleno de esporas. Cuando lo golpea una gota de lluvia o una pata, salen como humo.'],
  gills: ['Look under a mushroom’s cap and you may see thin folds called gills. That’s where it makes its spores.', 'Debajo del sombrero de muchos hongos hay pliegues delgados llamados láminas. Ahí hacen sus esporas.'],
  ring: ['Some fungi grow outward in every direction under the grass, so their mushrooms come up in a circle: a fairy ring.', 'Algunos hongos crecen bajo el pasto en todas direcciones. Por eso sus sombreros salen en círculo: un anillo de hadas.'],
  shelf: ['Some fungi grow on trees like little shelves. They’re as tough as wood, and some live for many years.', 'Algunos hongos crecen en los árboles como repisas. Son duros como la madera, y algunos viven muchos años.'],
  leafmold: ['Pile up fallen leaves, keep them damp and wait a year or two. Fungi turn them into leaf mold, which holds water like a sponge.', 'Amontona hojas caídas, mantenlas húmedas y espera uno o dos años. Los hongos las convierten en mantillo, que guarda el agua como una esponja.'],
  beans: ['Beans and peas feed the soil. Tiny bacteria in bumps on their roots catch plant food from the air. It’s called nitrogen.', 'Los frijoles y los chícharos alimentan la tierra. En bolitas de sus raíces viven bacterias que atrapan del aire un alimento para plantas: el nitrógeno.'],
  iceberg: ['The mushroom you see is like an apple on a tree. The rest of the fungus is a web of threads under the ground, called mycelium.', 'El hongo que ves es como una manzana en un árbol. El resto es una red de hebras bajo la tierra que se llama micelio.'],
  glow: ['Some mushrooms really do glow in the dark! The light may attract insects that spread their spores.', '¡Algunos hongos de verdad brillan en la oscuridad! Quizás su luz atrae insectos que reparten sus esporas.'],
  beetle: ['Ground beetles hide under stones by day and hunt slugs at night. They’re a gardener’s friends.', 'Los escarabajos de tierra se esconden bajo las piedras de día y cazan babosas de noche. Son amigos del jardín.'],
};
Object.assign(LESSONS, FACTS3);
Object.assign(TEACHES, { gills: 'gills', shelf: 'shelf', leafpile: 'leafmold', beantent: 'beans', exchange: 'iceberg', glowpatch: 'glow', ring_suny: 'ring', flatstone_pepita: 'beetle' });
Object.assign(HINTS, {
  chop: ['1,1', 'plant', ['What happens to a flower when it’s finished?', '¿Qué pasa con una flor cuando termina su vida?']],
  fungi: ['1,3', 'log', ['What do mushrooms eat? Grandpa Shiitake’s log stand is missing something.', '¿Qué comen los hongos? Al soporte de Don Shiitake le falta algo.']],
  spores: ['1,3', 'log', ['How do you plant a mushroom without a seed?', '¿Cómo se siembra un hongo sin semilla?']],
  shade: ['1,3', 'log', ['Plants love the sun. Do mushrooms?', 'A las plantas les encanta el sol. ¿Y a los hongos?']],
  damp: ['1,3', 'log', ['When do mushrooms like to come out?', '¿Cuándo les gusta salir a los hongos?']],
  thump: ['1,3', 'log', ['How do you wake up a sleepy mushroom log?', '¿Cómo se despierta un tronco de hongos dormilón?']],
  partners: ['exchange', 'hilda', ['Somebody under the Mushroom Woods is always on the phone.', 'Alguien bajo el Bosque de los Hongos siempre está al teléfono.']],
  nodig: ['1,1', 'plant', ['Give the new sprout some threads, very gently.', 'Dale unas hebras al brote nuevo, con mucho cuidado.']],
  lichen: ['3,3', 'lou', ['Two friends in the Stone Garden share everything, even their sentences.', 'Dos amigos del Jardín de Piedras comparten todo, hasta las frases.']],
  yeast: ['1,2', 'pepita', ['Why is Pepita’s bread so flat?', '¿Por qué el pan de Pepita está tan plano?']],
  safe: ['2,3', 'amanda', ['The most famous toadstool in the world has a warning for you.', 'El hongo más famoso del mundo te quiere advertir algo.']],
  slugs: ['0,3', 'doug', ['Shelly has a cousin on Leafy Lane, with no roof.', 'Caracola tiene un pariente sin techo en el Callejón de las Hojas.']],
  fast: ['0,2', 'snail', ['Who won the big race, Shelly or the mushroom?', '¿Quién ganó la gran carrera, Caracola o el hongo?']],
  labels: ['3,0', 'nico', ['Nico planted something. But what?', 'Nico sembró algo. Pero ¿qué?']],
  puffball: ['0,3', 'gus', ['Somebody on Leafy Lane needs to sneeze.', 'Alguien en el Callejón de las Hojas necesita estornudar.']],
  gills: ['2,3', 'gills', ['Stand under the giant mushroom in Toadstool Glade and look up.', 'Ponte debajo del hongo gigante del Claro de los Hongos y mira hacia arriba.']],
  ring: ['0,3', 'ring', ['Hop into the circle on Leafy Lane. Only the best hopper won’t squash anybody!', 'Entra al círculo del Callejón de las Hojas. ¡Solo quien mejor salta no aplasta a nadie!']],
  shelf: ['2,3', 'shelf', ['A tree in Toadstool Glade has shelves, but no books.', 'Un árbol del Claro de los Hongos tiene repisas, pero no libros.']],
  leafmold: ['0,3', 'leafpile', ['What’s at the bottom of the big leaf pile?', '¿Qué hay en el fondo del gran montón de hojas?']],
  beans: ['3,3', 'beantent', ['A leafy tent in the Stone Garden is feeding the soil in secret.', 'Una tienda de hojas en el Jardín de Piedras alimenta la tierra en secreto.']],
  iceberg: ['exchange', 'exchange', ['How big is a mushroom, really? Look underground, where only a tiny friend fits.', '¿Qué tan grande es un hongo en realidad? Mira bajo tierra, donde solo cabe alguien chiquita.']],
  glow: ['glow', 'glowpatch', ['It’s dark inside the hollow log. Or is it?', 'Está oscuro dentro del tronco hueco. ¿O no?']],
  beetle: ['3,3', 'flatstone', ['Somebody strong could peek under the flat stone in the Stone Garden.', 'Alguien fuerte podría mirar debajo de la piedra plana del Jardín de Piedras.']],
});

Object.assign(DOORS, { hole3: 'exchange', glowdoor: 'glow' });
Object.assign(LOOK, {
  hole3: ['A teeny tiny hole. *Ring ring!* “Root Exchange, please hold.” {me} can’t fit even one ear in there. Who’s REALLY little?', 'Un hoyito chiquitito. *¡Ring, ring!* “Central de Raíces, un momento.” A {me} no le cabe ni una oreja. ¿Quién es MUY chiquita?'],
  grampshouse: ['Grandpa Shiitake’s house. A sign on the door says “PLEASE WIPE YOUR FEET. If you have feet. I don’t. Good for you.”', 'La casa de Don Shiitake. En la puerta dice: “LÍMPIESE LOS PIES. Si tiene pies. Yo no. Qué suerte la suya.”'],
  starhouse: ['Amanda’s dressing room, with a gold star on the door. Inside, somebody is practicing how to look surprised.', 'El camerino de Amanda, con una estrella dorada en la puerta. Adentro, alguien practica su cara de sorpresa.'],
  glowdoor: ['It’s VERY dark in there. {me} remembers something important to do outside. Who isn’t scared of the dark?', 'Ahí adentro está MUY oscuro. {me} recuerda que tiene algo importante que hacer afuera. ¿Quién no le teme a la oscuridad?'],
  yeast: ['A little packet! It says “YEAST. Alive! Feed me sugar.” It wiggles. Probably.', '¡Un sobrecito! Dice “LEVADURA. ¡Viva! Dame azúcar”. Se mueve. Creo.'],
  glowcap: ['A mushroom that shines like a night light. “Take me somewhere fancy,” it says. “I’m wasted in here.”', 'Un hongo que brilla como lamparita de noche. “Llévame a un lugar elegante”, dice. “Aquí nadie me aprecia.”'],
  glowpatch: ['It’s not dark at all! Green mushrooms glow everywhere. A moth floats by. “Best nightclub in the woods,” says the moth.', '¡No está nada oscuro! Hay hongos verdes brillando por todas partes. Pasa una polilla. “La mejor discoteca del bosque”, dice la polilla.'],
  exchange: ['A switchboard! White threads go off in every direction, much farther than any mushroom. A little sign says “You’ve been standing on us all day.”', '¡Un tablero telefónico! Las hebras blancas van hacia todos lados, mucho más lejos que cualquier hongo. Un letrerito dice: “Llevas todo el día parándote en nosotras”.'],
  gills: ['{me} looks up. The underside is folded like a paper fan. Something finer than dust drifts down. “Did you just SNEEZE on me?” “No,” says the mushroom.', '{me} mira hacia arriba. Por debajo está doblado como un abanico de papel. Cae algo más fino que el polvo. “¿Me ESTORNUDASTE encima?” “No”, dice el hongo.'],
  shelf: ['Orange shelves are growing right out of the tree. {me} looks for a book. There’s only an ant, reading a leaf.', 'Del árbol salen repisas anaranjadas. {me} busca un libro. Solo hay una hormiga leyendo una hoja.'],
  leafpile: ['A mountain of leaves! CRUNCH, CRUNCH... squish? At the bottom they’re soft, dark and full of white threads. It smells wonderful, like rain.', '¡Una montaña de hojas! CRUNCH, CRUNCH... ¿plof? Las del fondo están blandas y oscuras, llenas de hebras blancas. Huele delicioso, a lluvia.'],
  ring: ['A perfect circle of mushrooms, shoulder to shoulder. {me} can’t step in without squashing somebody. Somebody with springy legs could HOP in!', 'Un círculo perfecto de hongos, hombro con hombro. {me} no puede entrar sin aplastar a alguien. ¡Alguien con patas de resorte podría SALTAR!'],
  ring_suny: ['BOING! Suny lands right in the middle. “Welcome to the circle,” say the mushrooms. “It’s your turn to dance.” Suny dances. It’s the rule.', '¡BOING! Suny cae justo en medio. “Bienvenido al círculo”, dicen los hongos. “Te toca bailar.” Suny baila. Es la regla.'],
  beantent: ['A tent made of beans! “We feed the soil,” whisper the beans. “We don’t like to brag.” “We LOVE to brag,” says one bean.', '¡Una tienda hecha de frijoles! “Alimentamos la tierra”, susurran. “No nos gusta presumir.” “Nos ENCANTA presumir”, dice un frijol.'],
  flatstone: ['A big flat stone. Something is snoring underneath. {me} can’t lift it. This needs muscles!', 'Una gran piedra plana. Algo ronca debajo. {me} no puede levantarla. ¡Se necesitan músculos!'],
  flatstone_pepita: ['HEAVE! A shiny purple beetle blinks up at Pepita. “I work NIGHTS,” it says. “Tell Doug I said hello.” Pepita puts the stone back very, very gently.', '¡ARRIBA! Un escarabajo morado y brillante mira a Pepita. “Trabajo de NOCHE”, dice. “Salúdame a Babas.” Pepita baja la piedra con mucho, mucho cuidado.'],
});

SCENES.spring = [
  ['suny', ['Good morning! ...Flower? Oh. There’s nobody up there. The big flower is all finished.', '¡Buenos días! ...¿Flor? Ay. Ya no hay nadie allá arriba. La gran flor terminó su vida.']],
  ['worm', ['Don’t be sad, kid! She left you a present. Cut up those old stems and lay them on the soil. In a while she’ll be LUNCH. For the next flower!', '¡No estés triste, chico! Te dejó un regalo. Corta esos tallos viejos y ponlos sobre la tierra. En un tiempo serán el ALMUERZO. ¡De la próxima flor!'], 'chop'],
  ['suny', ['The next flower! I saved a seed, in the jar on my shelf! In you go, not too deep. A little water... and... LOOK! A sprout!', '¡La próxima flor! ¡Guardé una semilla en el frasco de mi estante! Adentro, no muy hondo. Un poquito de agua... y... ¡MIRA! ¡Un brote!']],
  ['worm', ['Hmm. It’s awfully small. Good soil, good sun, good water... It’s missing its CREW. You know. The folks downstairs.', 'Mmm. Está muy chiquito. Buena tierra, buen sol, buena agua... Le falta su EQUIPO. Ya sabes. Los de abajo.']],
  ['suny', ['Downstairs? There’s a DOWNSTAIRS? Let’s ask the sprout what it needs!', '¿Los de abajo? ¿Hay un ABAJO? ¡Vamos a preguntarle al brote qué necesita!']],
];
SCENES.feast = [
  ['gramps', ['Is this thing on? Eh? WELCOME, everybody, to the first Mushroom Moon Party! I brought a hundred grandchildren!', '¿Esto está prendido? ¿Eh? ¡BIENVENIDOS todos a la primera Fiesta de la Luna de los Hongos! ¡Traje cien nietos!']],
  ['plant', ['Ta-DAAA! I saved it for you! I’m not the biggest flower ever. But I’m very well CONNECTED.', '¡Ta-RÁAAN! ¡La guardé para ustedes! No soy la flor más grande del mundo. Pero estoy muy bien CONECTADA.']],
  ['hilda', ['Root Exchange is closed tonight! First day off in 400 million years. Is that cake?', '¡La Central de Raíces cierra esta noche! Mi primer día libre en 400 millones de años. ¿Eso es pastel?']],
  ['amanda', ['Eat Grandpa’s mushrooms, darlings. They’re from a farm. Not me. NEVER me. But you may take my picture.', 'Coman los hongos de Don Shiitake, queridos. Son de granja. A mí no. A mí NUNCA. Pero pueden tomarme una foto.']],
  ['pepita', ['I brought bread! It wouldn’t fit through the door, so I brought the door too.', '¡Traje pan! No cabía por la puerta, así que también traje la puerta.']],
  ['snail', ['I’m having... a dance-off... with my cousin. We started... yesterday.', 'Mi pariente y yo... tenemos un duelo de baile. Empezamos... ayer.']],
  ['suny', ['I thought a garden was just the part you can see. But there’s a whole other garden under it, and everybody’s sharing. Thank you, downstairs!', 'Yo creía que un jardín era solo lo que se ve. Pero debajo hay otro jardín entero, y todos comparten. ¡Gracias, los de abajo!']],
];

/* Four new screens south of the garden, a room underground and one inside a log. later3 are the hedges that only open in
   chapter 3, and paths3 the paths that lead to them. */
Object.assign(MAP, {
  '0,3': { name: ['Leafy Lane', 'El Callejón de las Hojas'], part: 3, exits: 'E', forest: true, ground: 'leaves', path: 'dirt', paths: [[384, 122, 210, 122, 176, 128]],
    props: [['fir', 38, 82], ['fir', 60, 66], ['fir', 340, 92], ['fir', 310, 78], ['fir', 206, 80], ['shroomgold', 352, 194], ['fern', 184, 62], ['fern', 320, 190], ['shroomlets', 206, 196], ['shroomlets', 40, 128], ['mossrock', 262, 64], ['bush', 164, 58], ['grass', 230, 84], ['grass', 250, 160], ['mushroom', 296, 158]],
    look: [['leafpile', 'leafpile', 104, 116], ['ring', 'ring', 98, 194]], people: [['gus', 250, 104], ['doug', 262, 184]] },
  '1,3': { name: ['The Mushroom Woods', 'El Bosque de los Hongos'], part: 3, exits: 'NEW', forest: true, ground: 'woods', path: 'dirt', paths: [[192, 0, 192, 122], [0, 122, 384, 122]],
    props: [['fir', 36, 88], ['fir', 62, 74], ['fir', 150, 74], ['fir', 346, 90], ['fir', 318, 76], ['fir', 286, 90], ['shroomred', 250, 84], ['shroomblue', 44, 192], ['shroomgold', 128, 192], ['fern', 144, 96], ['fern', 232, 62], ['fern', 352, 160], ['shroomlets', 160, 186], ['mossrock', 340, 196], ['grass', 150, 146], ['violet', 60, 146], ['violet', 226, 150]],
    look: [['grampshouse', 'housebrown', 104, 104], ['hole3', 'hole', 86, 184]], log: [246, 192], people: [['gramps', 306, 182]] },
  '2,3': { name: ['Toadstool Glade', 'El Claro de los Hongos'], part: 3, exits: 'EW', forest: true, ground: 'moss', path: 'dirt', paths: [[0, 122, 384, 122]],
    props: [['fir', 164, 78], ['fir', 34, 80], ['fir', 278, 80], ['shroomgold', 180, 96], ['shroomred', 340, 192], ['fern', 272, 98], ['fern', 172, 192], ['fern', 294, 188], ['shroomlets', 312, 176], ['shroomlets', 204, 180], ['mossrock', 40, 164], ['violet', 270, 156], ['violet', 60, 108], ['grass', 150, 150], ['grass', 356, 150]],
    look: [['starhouse', 'housestar', 228, 102], ['gills', 'giantshroom', 96, 112], ['shelf', 'shelftree', 322, 108], ['glowdoor', 'hollowlog', 100, 194]], people: [['amanda', 238, 168]] },
  '3,3': { name: ['The Stone Garden', 'El Jardín de Piedras'], part: 3, exits: 'NW', forest: true, ground: 'woods', path: 'stone', paths: [[0, 122, 192, 122, 192, 0], [192, 122, 262, 126]], soil: [[256, 40, 104, 62]],
    props: [['fir', 34, 170], ['fir', 352, 178], ['mossrock', 50, 70], ['rock', 84, 62], ['mossrock', 126, 76], ['rock', 46, 98], ['mossrock', 316, 194], ['rock', 286, 198], ['fern', 100, 92], ['shroomblue', 156, 80], ['rowwhite', 60, 194], ['rowblue', 124, 194], ['bluebell', 226, 62], ['daisy', 232, 84], ['grass', 150, 150], ['grass', 230, 190], ['lettucebed', 326, 58]],
    look: [['beantent', 'beantent', 290, 104], ['flatstone', 'flatstone', 236, 172]], people: [['lou', 110, 160]] },
  exchange: { name: ['The Root Exchange', 'La Central de Raíces'], part: 3, exits: 'S', room: 'earth', only: 'fresita', out: ['1,3', 86, 195], paths: [], props: [['pebble', 50, 176], ['pebble', 336, 188], ['rug', 220, 184]],
    look: [['exchange', 'exchange', 118, 78], ['roots2', 'roots', 300, 74]], people: [['hilda', 220, 148]] },
  glow: { name: ['Inside the hollow log', 'Dentro del tronco hueco'], part: 3, exits: 'S', room: 'cave', only: 'spider', out: ['2,3', 80, 204], paths: [], props: [['glowlet', 46, 118], ['glowlet', 340, 110], ['glowlet', 252, 88], ['glowlet', 60, 194], ['glowlet', 330, 196], ['mossrock', 300, 100]], lights: [[46, 104, 30], [340, 96, 30], [252, 74, 30], [60, 180, 30], [330, 182, 30], [130, 92, 62], [288, 154, 34]],
    look: [['glowpatch', 'glowpatch', 130, 124]], people: [], find: [['glowcap', 288, 164]] },
});
MAP['1,2'].later3 = 'S'; MAP['1,2'].paths3 = [[192, 122, 192, 216]];
MAP['3,2'].later3 = 'S'; MAP['3,2'].paths3 = [[192, 126, 192, 216]];
MAP.greenhouse.find = [['yeast', 180, 172, 3]];
