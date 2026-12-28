// Chapter 2, The Great Seed Trip: the seeds who want to travel, the new places to the east, and what everybody wants now.
// It adds to the lists in story.js. Each text is [English, Spanish].

Object.assign(ITEMS, {
  marble: ['glass marble', 'canica de vidrio'],
  feather: ['black feather', 'pluma negra'],
  acorn: ['lost acorn', 'bellota perdida'],
  shell: ['walnut shell', 'cáscara de nuez'],
  skate: ['roller skate', 'patín de ruedas'],
  whistle: ['whistle', 'silbato'],
  fan: ['paper fan', 'abanico de papel'],
  thimble: ['silver thimble', 'dedal plateado'],
  yarn: ['fluffy yarn', 'estambre esponjoso'],
  mitten: ['woolly mitten', 'mitón de lana'],
  glasses: ['tiny glasses', 'lentes chiquitos'],
  bell: ['dinner bell', 'campana de la cena'],
});

Object.assign(WHERE, {
  marble: ['house', 'chest', ['Hint: look in the treasure chest inside Suny’s flowerpot.', 'Pista: mira en el cofre dentro de la maceta de Suny.']],
  acorn: ['1,2', 'giant', ['Hint: it’s under the giant pumpkin in the Pumpkin Patch. Pepita is strong enough to roll it.', 'Pista: está debajo de la calabaza gigante del Huerto de Calabazas. Pepita tiene fuerza para rodarla.'], 'pepita'],
  glasses: ['den', 'glasses', ['Hint: they’re down the dark hole on Mole Hill. Fresita is little enough to fit.', 'Pista: están en el hoyo oscuro de la Loma del Topo. Fresita sí cabe.'], 'fresita'],
});

// The five travelers, in the order they're listed in the notebook; where each one lands, and what it grows into.
const TRIPS = {
  skipper: { land: '2,1', at: [178, 128], how: ['by water', 'por agua'], clue: ['Skipper sailed off to where a captain lives.', 'Capi navegó hasta donde vive un capitán.'] },
  pop: { land: '2,2', at: [168, 152], how: ['with a POP', 'con un ¡PUM!'], clue: ['Pop flew over a hedge and landed where it’s buzzing.', 'Pum voló sobre un seto y cayó donde se oyen zumbidos.'] },
  merry: { land: '1,0', at: [290, 152], how: ['inside a bird', 'dentro de un pájaro'], clue: ['Cora flew home after her snack. Look near a scarecrow!', 'Cora voló a casa después de comer. ¡Busca cerca de un espantapájaros!'] },
  burt: { land: '0,1', at: [300, 152], how: ['stuck on fur', 'pegado al pelo'], clue: ['Burt let go where everybody wears their seeds on the outside.', 'Pinchitos se soltó donde todos llevan las semillas por fuera.'] },
  fluff: { land: '0,2', at: [156, 192], how: ['on the wind', 'con el viento'], clue: ['Fluff floated far southwest, past a red roof and clean laundry.', 'Pelusa flotó hacia el suroeste, más allá de un techo rojo y ropa limpia.'] },
};

const more = (id, swaps, later) => { PEOPLE[id].swaps.push(...swaps.map((s) => ({ ...s, part: 2 }))); PEOPLE[id].later = later; };
more('crow', [{ want: 'marble', give: ['feather'],
  ask: ['My museum needs a new star. Something round. Something glass. I heard a certain seed keeps one in his treasure chest at home...', 'Mi museo necesita una nueva estrella. Algo redondo. De vidrio. Me contaron que cierta semilla guarda una en el cofre de su casa...'],
  thanks: ['A tiny frozen storm! I’ll charge two worms for admission. No offense to Wiggles. Take one of my feathers. It’s very ticklish.', '¡Una tormenta chiquita congelada! Cobraré dos lombrices por entrar. Sin ofender a Meneítos. Toma una pluma mía. Hace muchas cosquillas.'] }],
  ['Visiting hours are over. Unless I hear a dinner bell.', 'Se acabó el horario de visitas. A menos que oiga una campana de cena.']);
more('snail', [{ want: 'skate', give: ['whistle'],
  ask: ['I am in training... for a race. Against... a mushroom. I need something... with WHEELS.', 'Estoy entrenando... para una carrera. Contra... un hongo. Necesito algo... con RUEDAS.'],
  thanks: ['A skate! WHEEEEEE... eeee... eee. Did you see that? I moved a whole inch! Take my old whistle. I was the referee.', '¡Un patín! ¡YUJUUUU... uuu... uu! ¿Viste? ¡Avancé dos centímetros! Toma mi viejo silbato. Yo era el árbitro.'] }],
  ['The mushroom is still ahead. But I can feel it... getting tired.', 'El hongo todavía va ganando. Pero siento que... ya se cansa.']);
more('bee', [{ want: 'whistle', give: ['fan'], lesson: 'cool',
  ask: ['Bzz! Too many bees, all flying at once! Bonk, bonk, bonk! I need something LOUD to direct traffic!', '¡Bzz! ¡Demasiadas abejas volando a la vez! ¡Pum, pam, pum! ¡Necesito algo RUIDOSO para dirigir el tránsito!'],
  thanks: ['TWEEEET! You, left! You, right! You, stop eating! Thank you! Here, take my fan. We cool the hive with our wings anyway.', '¡PIIIII! ¡Tú, a la izquierda! ¡Tú, a la derecha! ¡Tú, deja de comer! ¡Gracias! Toma mi abanico. De todos modos enfriamos la colmena con las alas.'] }],
  ['Tweet! No parking on the tulips!', '¡Piii! ¡Prohibido estacionarse en los tulipanes!']);
more('spider', [{ want: 'thimble', give: ['yarn'],
  ask: ['My feet are toasty now. But my head is cold. A little silver hat would be lovely. Do they make those?', 'Mis patas ya están calientitas. Pero tengo frío en la cabeza. Un sombrerito plateado sería ideal. ¿Existen?'],
  thanks: ['It fits perfectly! Do I look like a knight? I feel like a knight. I spun you some fluffy yarn, with extra fluff.', '¡Me queda perfecto! ¿Parezco un caballero? Me siento como un caballero. Te hilé estambre esponjoso, extra esponjoso.'] }],
  ['Dame Widow, at your service.', 'Dama Widow, a tus órdenes.']);
PEOPLE.fresita.later = ['I’m small, but I hear everything. Nico the squirrel lost something in the pumpkins. And somebody lost glasses down a hole!', 'Soy chiquita, pero lo oigo todo. Nico la ardilla perdió algo entre las calabazas. ¡Y alguien perdió unos lentes en un hoyo!'];
PEOPLE.pepita.later = ['My giant baby cousin is done growing. She’s ready to roll! Well, if somebody strong gives her a push.', 'Mi primita gigante ya terminó de crecer. ¡Está lista para rodar! Bueno, si alguien fuerte la empuja.'];
PEOPLE.toad.later = ['I trimmed the east hedge with my own two hands. It took me all night. There’s a whole creek over there!', 'Podé el seto del este con mis propias manos. Me tomó toda la noche. ¡Hay un arroyo entero por allá!'];
PEOPLE.worm.later = ['Berries never listen to me. I told Merry, “Stay here and become compost!” But no. “I want to TRAVEL.”', 'Las moras nunca me hacen caso. Le dije a Mora: “¡Quédate aquí y hazte composta!” Pero no. “Quiero VIAJAR.”'];
PEOPLE.lola.later = ['I ate forty aphids and slept for a day. Best picnic ever.', 'Me comí cuarenta pulgones y dormí un día entero. El mejor pícnic del mundo.'];

Object.assign(PEOPLE, {
  nico: {
    name: ['Nico the Squirrel', 'Nico la Ardilla'],
    hello: ['Oh! Hi! Bye! No, wait, hi! I’m Nico! I buried three hundred acorns and I remember where ALL of them are! ...Almost all. ...Two. I remember two.', '¡Oh! ¡Hola! ¡Adiós! No, espera, ¡hola! ¡Soy Nico! ¡Enterré trescientas bellotas y recuerdo dónde están TODAS! ...Casi todas. ...Dos. Recuerdo dos.'],
    swaps: [{ want: 'acorn', give: ['shell'], lesson: 'forget',
      ask: ['My FAVORITE acorn is gone! I hid it under something big and orange, next to a checkered blanket. Then the orange thing got BIGGER.', '¡Perdí mi bellota FAVORITA! La escondí debajo de algo grande y anaranjado, junto a una manta de cuadros. Y luego lo anaranjado CRECIÓ.'],
      thanks: ['GERALD! You’re back! I’ll bury you somewhere safe and never forget! ...What were we talking about? Here, have a walnut shell. It floats!', '¡GERARDO! ¡Volviste! ¡Te voy a enterrar en un lugar seguro y nunca lo olvidaré! ...¿De qué hablábamos? Ten, una cáscara de nuez. ¡Flota!'] }],
    after: ['Have you seen my acorn? No? Me neither. Which acorn?', '¿Has visto mi bellota? ¿No? Yo tampoco. ¿Cuál bellota?'],
  },
  monty: {
    name: ['Monty the Mole', 'Monti el Topo'],
    hello: ['Who’s there? A potato? You’re a very handsome potato. I’m Monty. I dig.', '¿Quién anda ahí? ¿Una papa? Eres una papa muy guapa. Soy Monti. Yo cavo.'],
    swaps: [{ want: 'glasses', give: ['bell'],
      ask: ['I dropped my glasses down my own front hole, and now I can’t find my own front hole. It’s much too narrow for most potatoes.', 'Se me cayeron los lentes por el hoyo de mi casa, y ahora no encuentro el hoyo de mi casa. Es muy estrecho para casi todas las papas.'],
      thanks: ['My glasses! Oh! You’re not a potato at all. How embarrassing. Take my dinner bell. When I ring it, crows come. I only wanted soup.', '¡Mis lentes! ¡Oh! No eres una papa. Qué pena. Toma mi campana de la cena. Cuando la toco, vienen cuervos. Yo solo quería sopa.'] },
    { want: 'yarn', give: ['mitten'],
      ask: ['Now that I can see, I’ve taken up knitting! But I have no yarn. Something fluffy. Spun by an expert.', 'Ahora que veo, ¡empecé a tejer! Pero no tengo estambre. Algo esponjoso. Hilado por alguien que sepa.'],
      thanks: ['Knit one, purl two, dig three... Done! A woolly mitten! It’s very fuzzy. Things stick to it. Be careful around burrs.', 'Un derecho, dos reveses, tres hoyos... ¡Listo! ¡Un mitón de lana! Es muy peludo. Todo se le pega. Cuidado con los abrojos.'] }],
    after: ['I’m knitting a sweater for a worm. It’s mostly one sleeve.', 'Estoy tejiendo un suéter para una lombriz. Es casi pura manga.'],
  },
  skipper: {
    name: ['Skipper the Lotus Seed', 'Capi la Semilla de Loto'], gone: true,
    hello: ['Ahoy! I’m Skipper, a lotus seed. My family has always gone to sea. Or to pond.', '¡Ah del barco! Soy Capi, una semilla de loto. Mi familia siempre se ha hecho a la mar. O al estanque.'],
    swaps: [{ want: 'shell', give: ['thimble'], lesson: 'float',
      ask: ['The stream goes right to the pond, but I need a SHIP. Small. Round. Maybe a little nutty.', 'El arroyo llega hasta el estanque, pero necesito un BARCO. Pequeño. Redondo. Que huela a nuez.'],
      thanks: ['The S.S. Walnut! She’s perfect! Keep my old bathtub, it’s silver. Anchors aweigh! Come find me at the captain’s house!', '¡El buque Nuez! ¡Es perfecto! Quédate con mi vieja bañera, es plateada. ¡Leven anclas! ¡Búscame en la casa del capitán!'] }],
    after: ['', ''],
  },
  merry: {
    name: ['Merry the Berry', 'Mora la Mora'], gone: true,
    hello: ['Hello! I’m Merry! I’m plump, I’m juicy, and I would like to be EATEN, please.', '¡Hola! ¡Soy Mora! Estoy gordita, estoy jugosa y me gustaría que me COMIERAN, por favor.'],
    swaps: [{ want: 'bell', give: [], lesson: 'birds',
      ask: ['Not by you! By a BIRD. My seeds will ride in its tummy, and then... plop! New home! But how do you call a bird to dinner?', '¡No tú! Un PÁJARO. Mis semillas viajarán en su pancita y luego... ¡plop! ¡Casa nueva! Pero ¿cómo se llama a un pájaro a cenar?'],
      thanks: ['DING DING DING! Cora swoops down. GULP! “Wheeeee!” says a voice from inside Cora. Cora looks worried. She flies home.', '¡TILÍN, TILÍN, TILÍN! Cora baja volando. ¡GLUP! “¡Yujuuu!”, dice una voz dentro de Cora. Cora se ve preocupada. Vuela a casa.'] }],
    after: ['', ''],
  },
  pop: {
    name: ['Pop the Seed Pod', 'Pum la Vaina'], gone: true,
    hello: ['Shh! Don’t make me laugh. I’m a touch-me-not. I’m full of seeds and I’m under a LOT of pressure.', '¡Shh! No me hagas reír. Soy una balsamina. Estoy llena de semillas y tengo MUCHA presión.'],
    swaps: [{ want: 'feather', give: ['skate'], lesson: 'pop',
      ask: ['I’ve been trying to pop all week, but I’m too calm. I need a good TICKLE. With something soft and light.', 'Llevo toda la semana tratando de reventar, pero estoy muy tranquila. Necesito unas buenas COSQUILLAS. Con algo suave y ligero.'],
      thanks: ['Hee... hee hee... HA HA HA... POP!!! Seeds fly everywhere! One zooms out of the window! A roller skate falls off a shelf.', 'Ji... ji ji... JA JA JA... ¡¡¡PUM!!! ¡Vuelan semillas por todas partes! ¡Una sale disparada por la ventana! Un patín se cae de un estante.'] }],
    after: ['', ''],
  },
  burt: {
    name: ['Burt the Burr', 'Pinchitos el Abrojo'], gone: true,
    hello: ['Hey, pal. Name’s Burt. I’m a hugger. I’ve got two hundred little hooks and I love everybody.', 'Qué tal. Soy Pinchitos. Me gusta abrazar. Tengo doscientos ganchitos y quiero a todo el mundo.'],
    swaps: [{ want: 'mitten', give: [], lesson: 'hitch',
      ask: ['I travel by hugging somebody FUZZY. But you’re all so smooth! I just slide off. Got anything woolly?', 'Yo viajo abrazando a alguien PELUDO. ¡Pero ustedes son muy lisos! Me resbalo. ¿Tienes algo de lana?'],
      thanks: ['Ooooh, WOOL! I’m never letting go. Never ever. Okay, walk around a bit... WAIT! I smell strawberries! I’m letting go! Bye, pal!', '¡Uuuuh, LANA! Nunca me voy a soltar. Nunca jamás. A ver, camina un poco... ¡ESPERA! ¡Huele a fresas! ¡Me suelto! ¡Adiós!'] }],
    after: ['', ''],
  },
  fluff: {
    name: ['Fluff the Dandelion Seed', 'Pelusa el Diente de León'], gone: true,
    hello: ['Oh, hello up here! I’m Fluff. I was flying SO well. Then the wind stopped. Now I’m a tree, I guess.', '¡Oh, hola por acá arriba! Soy Pelusa. Iba volando TAN bien. Luego se paró el viento. Creo que ahora soy un árbol.'],
    swaps: [{ want: 'fan', give: [], lesson: 'wind',
      ask: ['I’ve got my parachute ready. All I need is a breeze. Even a small one. Even a paper one.', 'Ya tengo listo mi paracaídas. Solo necesito una brisa. Aunque sea chiquita. Aunque sea de papel.'],
      thanks: ['Whoosh! Whoosh! WHOOOOSH! I’m flyyyyyying! I can see a red roof! I can see laundry! I can see... oh, a snail on wheels!', '¡Fiu! ¡Fiu! ¡FIUUUUU! ¡Estoy volaaaando! ¡Veo un techo rojo! ¡Veo ropa limpia! ¡Veo... ay, un caracol con ruedas!'] }],
    after: ['', ''],
  },
});

const FACTS2 = {
  travel: ['Seeds travel so they don’t have to share light, water and space with their parent plant.', 'Las semillas viajan para no tener que compartir la luz, el agua y el espacio con su planta madre.'],
  ripe: ['When a sunflower’s petals dry up and its head hangs down, its seeds are ripe. One flower can hold over a thousand!', 'Cuando los pétalos del girasol se secan y su cabeza se inclina, sus semillas están maduras. ¡Una flor puede tener más de mil!'],
  wind: ['Some seeds ride the wind. A dandelion seed has its own fluffy parachute.', 'Algunas semillas viajan con el viento. La del diente de león tiene su propio paracaídas.'],
  float: ['Some seeds float. Water carries them to a new shore.', 'Algunas semillas flotan. El agua las lleva a otra orilla.'],
  hitch: ['Burrs have tiny hooks that grab onto fur and socks. They gave an inventor the idea for Velcro!', 'Los abrojos tienen ganchitos que se agarran del pelo y los calcetines. ¡Así se le ocurrió el velcro a un inventor!'],
  birds: ['Birds eat berries, and the seeds come out in their poop, far away, with a bit of fertilizer.', 'Los pájaros comen moras, y las semillas salen en su popó, muy lejos y con un poco de abono.'],
  pop: ['Some pods burst when they’re ripe and shoot their seeds away. Touch-me-nots pop at the lightest touch.', 'Algunas vainas revientan cuando maduran y lanzan sus semillas. La balsamina revienta con solo tocarla.'],
  forget: ['Squirrels bury nuts for winter and don’t dig them all up. Some of the forgotten ones grow into trees!', 'Las ardillas entierran nueces para el invierno y no las sacan todas. ¡Algunas de las olvidadas se convierten en árboles!'],
  cool: ['On hot days, bees fan their wings to keep the hive cool.', 'En los días calurosos, las abejas baten las alas para refrescar la colmena.'],
  dragonfly: ['Dragonflies are garden helpers. They catch mosquitoes in the air.', 'Las libélulas ayudan al jardín. Atrapan mosquitos en el aire.'],
  puff: ['A dandelion puff isn’t one flower’s fluff: it’s a hundred seeds or more, each ready to fly.', 'La bola blanca del diente de león son cien semillas o más, cada una lista para volar.'],
  decay: ['Mushrooms and tiny creatures turn dead wood back into soil.', 'Los hongos y otros seres diminutos convierten la madera muerta en tierra.'],
  oak: ['Oaks can live for hundreds of years, and every one of them started as an acorn.', 'Los robles pueden vivir cientos de años, y todos empezaron siendo una bellota.'],
  moles: ['Moles dig tunnels to hunt for worms and grubs. The tunnels let air into the soil.', 'Los topos cavan túneles para buscar lombrices y larvas. Los túneles dejan entrar aire a la tierra.'],
  warm: ['A greenhouse lets sunlight in and keeps the warmth from getting out, so plants can grow when it’s cold.', 'Un invernadero deja entrar la luz del sol y no deja salir el calor. Así las plantas crecen aunque haga frío.'],
  fruit: ['The part of a plant that holds its seeds is its fruit. So tomatoes, cucumbers and pumpkins are fruits!', 'La parte de la planta que guarda las semillas es el fruto. ¡Así que el tomate, el pepino y la calabaza son frutos!'],
  save: ['Save seeds from your best plant, dry them, and you can grow it again next year.', 'Guarda semillas de tu mejor planta, sécalas y podrás sembrarla otra vez el próximo año.'],
};
Object.assign(LESSONS, FACTS2);
Object.assign(TEACHES, { dragonfly: 'dragonfly', puffs: 'puff', rotlog: 'decay', oak: 'oak', pantry: 'moles', thermo: 'warm', tomato: 'fruit' });
Object.assign(HINTS, {
  travel: ['1,1', 'plant', ['Ask the big flower why its seeds want to leave.', 'Pregúntale a la gran flor por qué sus semillas quieren irse.']],
  ripe: ['1,1', 'plant', ['Look closely at the big flower’s face.', 'Mira de cerca la cara de la gran flor.']],
  wind: ['top', 'fluff', ['Somebody fluffy is stuck at the top of the Old Tree.', 'Alguien esponjoso está atorado en la punta del Árbol Viejo.']],
  float: ['1,1', 'skipper', ['A sailor is waiting by the stream.', 'Alguien espera su barco junto al arroyo.']],
  hitch: ['3,2', 'burt', ['Somebody on Mole Hill gives very clingy hugs.', 'Alguien en la Loma del Topo da abrazos muy pegajosos.']],
  birds: ['0,0', 'merry', ['A berry in Compost Corner wants to be dinner.', 'Una mora en el Rincón de la Composta quiere ser la cena.']],
  pop: ['greenhouse', 'pop', ['Somebody in the greenhouse is trying not to laugh.', 'Alguien en el invernadero trata de no reírse.']],
  forget: ['3,0', 'nico', ['Nico keeps forgetting something. That’s good news for trees!', 'A Nico siempre se le olvida algo. ¡Qué buena noticia para los árboles!']],
  cool: ['2,2', 'bee', ['How do bees cool off? Help Zuzu with the traffic.', '¿Cómo se refrescan las abejas? Ayuda a Zuzú con el tránsito.']],
  dragonfly: ['3,1', 'dragonfly', ['Somebody shiny is resting on a lily pad in Hop Creek.', 'Alguien brillante descansa en un nenúfar del Arroyo Saltarín.']],
  puff: ['3,0', 'puffs', ['Count the fluff on Acorn Hill.', 'Cuenta la pelusa en la Loma de las Bellotas.']],
  decay: ['3,0', 'rotlog', ['An old log on Acorn Hill has new neighbors.', 'Un tronco viejo de la Loma de las Bellotas tiene vecinos nuevos.']],
  oak: ['3,0', 'oak', ['Somebody very old and very tall lives on Acorn Hill.', 'Alguien muy viejo y muy alto vive en la Loma de las Bellotas.']],
  moles: ['den', 'pantry', ['What’s in Monty’s pantry? Somebody tiny could check.', '¿Qué hay en la despensa de Monti? Alguien chiquita podría mirar.']],
  warm: ['greenhouse', 'thermo', ['Is it hot in here? Check the greenhouse wall.', '¿Hace calor aquí? Mira la pared del invernadero.']],
  fruit: ['greenhouse', 'tomato', ['Somebody in the greenhouse is tired of being called a vegetable.', 'Alguien en el invernadero ya se cansó de que le digan verdura.']],
  save: ['1,1', 'plant', ['When all five travelers are growing, go back to the big flower.', 'Cuando los cinco viajeros estén creciendo, vuelve con la gran flor.']],
});

Object.assign(LOOK, {
  marble: ['A marble, a crumb, and a photo of mom. Mom would want {me} to share the marble. Not the crumb.', 'Una canica, una migaja y la foto de mamá. Mamá querría compartir la canica. La migaja no.'],
  chest2: ['The crumb is still here. Excellent.', 'La migaja sigue aquí. Excelente.'],
  acorn: ['HEAVE! The giant pumpkin rolls away down the hill. CRASH! ...It’s fine. Everything’s fine. And look, there’s an acorn!', '¡ARRIBA! La calabaza gigante se va rodando cuesta abajo. ¡CRASH! ...Todo bien. No pasó nada. ¡Y mira, una bellota!'],
  glasses: ['A tiny pair of glasses, right next to a sign that says “GLASSES GO HERE”.', 'Unos lentes chiquitos, justo al lado de un letrero que dice “LOS LENTES VAN AQUÍ”.'],
  dragonfly: ['A dragonfly! “Shh. I’m hunting. See that mosquito? ...Now you don’t.”', '¡Una libélula! “Shh. Estoy cazando. ¿Ves ese mosquito? ...Ya no.”'],
  creek: ['The creek is wide. The lily pads and a sleepy turtle might help, for somebody with springy legs. Or somebody could spin a bridge...', 'El arroyo es ancho. Los nenúfares y una tortuga dormilona pueden ayudar a alguien con patas de resorte. O alguien podría tejer un puente...'],
  creek_spider: ['Widow ties a thread to this side, floats across on the breeze and gets to work. Under, over, under, over... A bridge for everyone!', 'Widow amarra un hilo de este lado, cruza flotando con la brisa y se pone a trabajar. Abajo, arriba, abajo, arriba... ¡Un puente para todos!'],
  hole2: ['Monty’s front door. It’s the size of a cookie. {me} is not the size of a cookie.', 'La puerta de Monti. Es del tamaño de una galleta. {me} no es del tamaño de una galleta.'],
  oak: ['A gigantic oak. An acorn falls on {me}’s head. Bonk. “Sorry,” says the oak. “I’ve got thousands.”', 'Un roble gigantesco. Una bellota le cae en la cabeza a {me}. Pum. “Perdón”, dice el roble. “Tengo miles.”'],
  rotlog: ['The log is soft and crumbly, with orange mushrooms on top. “We’re remodeling,” say the mushrooms.', 'El tronco está blando y se deshace, con hongos anaranjados encima. “Estamos remodelando”, dicen los hongos.'],
  puffs: ['Fluffy white dandelions! {me} counts the seeds on one. One, two, three... forty... achoo! Start over.', '¡Dientes de león blancos y esponjosos! {me} cuenta las semillas de uno. Una, dos, tres... cuarenta... ¡achú! A empezar otra vez.'],
  pantry: ['Monty’s pantry. Jars of grubs and a plate of... spaghetti? It waves.', 'La despensa de Monti. Frascos de larvas y un plato de... ¿espagueti? Saluda.'],
  roots2: ['Dandelion roots! They go straight down, like carrots.', '¡Raíces de diente de león! Van derecho hacia abajo, como zanahorias.'],
  thermo: ['It’s freezing at night, but in here it’s like a hug. A sign says “Close the door! Were you born in a barn?”', 'De noche hace mucho frío, pero aquí es como un abrazo. Un letrero dice: “¡Cierra la puerta! ¿Naciste en un establo?”'],
  tomato: ['“People keep calling me a vegetable,” says the tomato. “I have SEEDS. Look at me. LOOK AT ME.”', '“Todos me dicen verdura”, dice el tomate. “Tengo SEMILLAS. Mírame. ¡MÍRAME!”'],
  bench: LOOK.bench,
  sprig: ['Look who’s here! A brand-new sprout, right where the seed landed. It looks thirsty.', '¡Mira quién está aquí! Un brotecito nuevo, justo donde cayó la semilla. Parece que tiene sed.'],
  sprigwet: ['Splish, splash! It stretches, it wiggles, and... TA-DA!', '¡Plis, plas! Se estira, se menea y... ¡TARÁN!'],
  sprigpond: ['A little lotus sprout! It’s in a pond. It has plenty to drink, thank you. It stretches, and... TA-DA!', '¡Un brotecito de loto! Está en un estanque. Agua no le falta, gracias. Se estira y... ¡TARÁN!'],
  sprigdone: ['It’s happy here. It has light, water and lots of room.', 'Está feliz aquí. Tiene luz, agua y mucho espacio.'],
  allhome: ['That’s all five! Every traveler has a home. Let’s go tell the big flower!', '¡Ya son los cinco! Cada viajero tiene su hogar. ¡Vamos a contarle a la gran flor!'],
  bigflower: ['“My seeds are packed and ready,” says the big flower. “But first, please help the five travelers who are stuck.”', '“Mis semillas ya hicieron las maletas”, dice la gran flor. “Pero primero ayuda a los cinco viajeros que están atorados.”'],
  bigflower2: ['The big flower is empty, and very proud. It’s going to rest now and turn into good soil.', 'La gran flor está vacía y muy orgullosa. Ahora va a descansar y a convertirse en buena tierra.'],
  homesuny: ['You go ahead! I’ll keep an eye on the flower. Tell me everything!', '¡Ve tú! Yo cuido la flor. ¡Luego me cuentas todo!'],
  home: ['Hi, {me}! I’m guarding the flower. If you need somebody who can HOP, call me!', '¡Hola, {me}! Estoy cuidando la flor. Si necesitas a alguien que SALTE, ¡llámame!'],
});

SCENES.morning = [
  ['suny', ['Good morning, flower! ...Oh no! Your petals! You’re all brown and droopy!', '¡Buenos días, flor! ...¡Ay, no! ¡Tus pétalos! ¡Estás toda café y caída!']],
  ['plant', ['Don’t worry, little one. I’m not sick. I’m FINISHED! My face is full of seeds, hundreds and hundreds of them.', 'No te preocupes, pequeño. No estoy enferma. ¡Ya TERMINÉ! Mi cara está llena de semillas, cientos y cientos.'], 'ripe'],
  ['suny', ['Hundreds of cousins! They can all live right here, with me!', '¡Cientos de primos! ¡Todos pueden vivir aquí conmigo!']],
  ['plant', ['All in one spot? They’d be pushing and shoving for sun and water. No, no. Seeds have to TRAVEL.', '¿Todos en el mismo lugar? Se pelearían por el sol y el agua. No, no. Las semillas tienen que VIAJAR.'], 'travel'],
  ['plant', ['But the garden has a traffic jam. Five travelers are stuck! Help them on their way, find where they land, and give them a drink.', 'Pero hay un embotellamiento en el jardín. ¡Cinco viajeros están atorados! Ayúdalos a irse, busca dónde caen y dales agua.']],
  ['suny', ['A rescue mission! And Tadeo says there’s a new path, east of the pond. Friends, let’s go!', '¡Una misión de rescate! Y Tadeo dice que hay un camino nuevo al este del estanque. ¡Vamos, amigos!']],
];
SCENES.fair = [
  ['suny', ['Flower! They made it! All five of them are growing!', '¡Flor! ¡Lo lograron! ¡Los cinco están creciendo!']],
  ['plant', ['Then it’s our turn. Everybody hold out your paws, wings, and... whatever those are, Shelly.', 'Entonces nos toca a nosotros. Todos pongan las patas, las alas y... lo que sea eso, Caracola.']],
  ['nico', ['I’ll bury mine! I’ll definitely remember where!', '¡Yo voy a enterrar la mía! ¡Seguro que me acuerdo dónde!']],
  ['crow', ['I’ll drop mine from very high up. For science.', 'Yo voy a soltar la mía desde muy alto. Por la ciencia.']],
  ['spider', ['I’ll hang mine by my window. I have forty windows.', 'Yo voy a colgar la mía en mi ventana. Tengo cuarenta ventanas.']],
  ['snail', ['I’ll carry mine... to the other side... of the garden. See you... next spring.', 'Yo voy a llevar la mía... al otro lado... del jardín. Nos vemos... la próxima primavera.']],
  ['suny', ['And I’ll save one, nice and dry, in the jar on my shelf. For the NEXT Moonlight Picnic.', 'Y yo voy a guardar una, bien sequita, en el frasco de mi estante. Para el PRÓXIMO Pícnic de la Luna.'], 'save'],
];

Object.assign(MAP, {
  '3,0': { name: ['Acorn Hill', 'La Loma de las Bellotas'], part: 2, exits: 'S', ground: 'leaves', path: 'dirt', paths: [[192, 216, 192, 140, 150, 130]],
    props: [['molehill', 340, 190], ['bush', 44, 60], ['bush', 338, 60], ['dandelion', 224, 180], ['dandelion', 250, 190], ['dandelion', 110, 100], ['dandelion', 230, 60], ['mushroom', 50, 176], ['grass', 100, 70], ['grass', 230, 150], ['rowgold', 114, 194]],
    look: [['oak', 'oak', 290, 146], ['rotlog', 'rotlog', 72, 130], ['puffs', 'puffs', 296, 190]], people: [['nico', 146, 116]] },
  '3,1': { name: ['Hop Creek', 'El Arroyo Saltarín'], part: 2, exits: 'NSW', ground: 'grass', path: 'sand', creek: [54, 156], pads: [[92, 146, 'pad'], [88, 84, 'pad'], [124, 112, 'turtle']], paths: [[0, 122, 40, 122], [192, 0, 192, 216], [170, 122, 192, 122]],
    props: [['reeds', 66, 60], ['reeds', 142, 190], ['reeds', 60, 190], ['tree', 330, 90], ['appletree', 270, 80], ['rowblue', 326, 192], ['rowwhite', 262, 192], ['bush', 330, 140], ['bluebell', 230, 120], ['daisy', 250, 150], ['tulip', 280, 130], ['violet', 226, 60], ['grass', 240, 180]],
    spots: [['dragonfly', 88, 86, 14, 20]], look: [], people: [] },
  '3,2': { name: ['Mole Hill', 'La Loma del Topo'], part: 2, exits: 'N', ground: 'sunny', path: 'brick', paths: [[192, 0, 192, 126, 288, 126]],
    props: [['molehill', 130, 60], ['molehill', 52, 100], ['molehill', 160, 190], ['molehill', 240, 180], ['molehill', 330, 176], ['dandelion', 90, 60], ['dandelion', 110, 110], ['dandelion', 280, 190], ['dandelion', 44, 60], ['grass', 220, 150], ['rowred', 350, 194], ['sunflower', 232, 90]],
    look: [['glasshouse', 'glasshouse', 300, 112], ['hole2', 'hole', 66, 188]], people: [['monty', 128, 150], ['burt', 60, 146]] },
  den: { name: ['Monty’s burrow', 'La madriguera de Monti'], part: 2, exits: 'S', room: 'earth', only: 'fresita', out: ['3,2', 66, 196], paths: [], props: [['rug', 192, 158], ['pebble', 330, 190]],
    look: [['pantry', 'pantry', 96, 66], ['roots2', 'roots', 290, 74]], people: [], find: [['glasses', 306, 150]] },
  greenhouse: { name: ['The greenhouse', 'El invernadero'], part: 2, exits: 'S', room: 'glass', out: ['3,2', 300, 124], paths: [], props: [['potplant', 60, 120], ['potplant', 338, 120], ['rowred', 70, 192], ['rowgold', 316, 192], ['potplant', 236, 96]],
    look: [['thermo', 'thermo', 140, 60], ['tomato', 'tomato', 300, 116], ['bench', 'bench', 116, 132]], people: [['pop', 236, 144]] },
});
// (who's waiting where in chapter 2, on the screens from chapter 1)
MAP['1,1'].people.push(['skipper', 262, 72, 2]);
MAP['0,0'].people.push(['merry', 64, 176, 2]);
MAP.top.people.push(['fluff', 200, 118, 2]);
MAP['0,0'].props = MAP['0,0'].props.filter(([n]) => n !== 'berrybush');
